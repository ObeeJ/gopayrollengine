import { ApiError, api, nav } from "@/lib/api";
import { useAuth } from "@/stores/auth";

const session = { token: "tok-1", orgId: "o", userId: "u", role: "admin", mustChangePassword: false };
const respond = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);

let replace: jest.SpyInstance;
beforeEach(() => {
  // jsdom cannot navigate, so watch the redirect instead of performing it.
  replace = jest.spyOn(nav, "replace").mockImplementation(() => {});
  window.history.pushState({}, "", "/staff/new?a=1");
  useAuth.setState({ session });
  global.fetch = jest.fn();
});

afterEach(() => jest.restoreAllMocks());

describe("api()", () => {
  it("sends the bearer token and JSON body", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(200, { ok: true }));
    await api("/employees/", { body: { a: 1 } });
    const [url, init] = (fetch as jest.Mock).mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/employees\/$/);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok-1");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe('{"a":1}');
  });

  it("uses GET when there is no body", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(200, {}));
    await api("/payrolls/");
    expect((fetch as jest.Mock).mock.calls[0][1].method).toBe("GET");
  });

  it("adds a fresh Idempotency-Key when asked, or uses the one you give", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(200, {}));
    await api("/x", { body: {}, idempotent: true });
    await api("/x", { body: {}, idempotent: true });
    await api("/x", { body: {}, idempotent: "mine" });
    const keys = (fetch as jest.Mock).mock.calls.map((c) => c[1].headers["Idempotency-Key"]);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[2]).toBe("mine");
  });

  it("does not send a token on public calls (login)", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(200, {}));
    await api("/auth/login", { body: {}, public: true });
    expect((fetch as jest.Mock).mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  // TODO(auth): re-enable with the 401 handling in lib/api.ts
  it.skip("a 401 on a signed-in call ends the session and returns to sign-in with the path", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(401, { error: "unauthorized" }));
    await expect(api("/employees/")).rejects.toBeInstanceOf(ApiError);
    expect(useAuth.getState().session).toBeNull();
    expect(replace).toHaveBeenCalledTimes(1);
    const url = replace.mock.calls[0][0] as string;
    expect(url).toContain("/sign-in?reason=session-ended");
    expect(decodeURIComponent(url)).toContain("from=/staff/new?a=1");
  });

  // TODO(auth): re-enable with the 401 handling in lib/api.ts
  it.skip("tells the sign-in screen when an Add staff draft was kept", async () => {
    sessionStorage.setItem("draft:add-staff", "{}");
    (fetch as jest.Mock).mockReturnValue(respond(401, {}));
    await expect(api("/employees/")).rejects.toThrow();
    expect(replace.mock.calls[0][0]).toContain("&kept=Add%20staff");
  });

  it("handle401 leaves the session alone (wrong current password is not an expired session)", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(401, { error: "current password is incorrect" }));
    await expect(api("/auth/password", { body: {}, handle401: true })).rejects.toMatchObject({ status: 401, message: "current password is incorrect" });
    expect(useAuth.getState().session).not.toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a 401 on the login call itself shows an error, never redirects", async () => {
    (fetch as jest.Mock).mockReturnValue(respond(401, { error: "invalid credentials" }));
    await expect(api("/auth/login", { body: {}, public: true })).rejects.toMatchObject({ status: 401 });
    expect(replace).not.toHaveBeenCalled();
  });

  it("turns a dead network into a friendly ApiError(0)", async () => {
    (fetch as jest.Mock).mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(api("/x")).rejects.toMatchObject({ status: 0, message: expect.stringContaining("couldn't reach the server") });
  });

  it("surfaces the server's error message, with a fallback", async () => {
    (fetch as jest.Mock).mockReturnValueOnce(respond(409, { error: "an employee with this email or phone already exists" }));
    await expect(api("/employees/", { body: {} })).rejects.toMatchObject({ status: 409, message: "an employee with this email or phone already exists" });
    (fetch as jest.Mock).mockReturnValueOnce(Promise.resolve({ ok: false, status: 500, json: () => Promise.reject(new Error("not json")) } as Response));
    await expect(api("/x")).rejects.toMatchObject({ status: 500, message: "Request failed (500)" });
  });
});
