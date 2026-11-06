import { useAuth } from "@/stores/auth";
import { useToasts } from "@/stores/toast";

describe("auth store", () => {
  beforeEach(() => useAuth.setState({ session: null }));
  const s = { token: "t", orgId: "o", userId: "u", role: "admin", mustChangePassword: true };

  it("signs in and out", () => {
    useAuth.getState().signIn(s);
    expect(useAuth.getState().session?.token).toBe("t");
    useAuth.getState().signOut();
    expect(useAuth.getState().session).toBeNull();
  });
  it("setToken swaps the token and clears the must-change flag", () => {
    useAuth.getState().signIn(s);
    useAuth.getState().setToken("t2", false);
    expect(useAuth.getState().session).toMatchObject({ token: "t2", mustChangePassword: false, role: "admin" });
  });
  it("setToken does nothing when nobody is signed in", () => {
    useAuth.getState().setToken("t2", false);
    expect(useAuth.getState().session).toBeNull();
  });
  it("persists the session to localStorage under a stable key", () => {
    useAuth.getState().signIn(s);
    expect(JSON.parse(localStorage.getItem("prometheus-auth")!).state.session.token).toBe("t");
  });
});

describe("toast store", () => {
  beforeEach(() => { jest.useFakeTimers(); useToasts.setState({ toasts: [] }); });
  afterEach(() => jest.useRealTimers());

  it("shows a toast then removes it after a few seconds", () => {
    useToasts.getState().push("Saved");
    expect(useToasts.getState().toasts).toHaveLength(1);
    jest.advanceTimersByTime(5000);
    expect(useToasts.getState().toasts).toHaveLength(0);
  });
  it("keeps at most four on screen", () => {
    for (let i = 0; i < 8; i++) useToasts.getState().push(`m${i}`);
    expect(useToasts.getState().toasts).toHaveLength(4);
    expect(useToasts.getState().toasts.at(-1)?.message).toBe("m7");
  });
  it("defaults to success and supports error", () => {
    useToasts.getState().push("a");
    useToasts.getState().push("b", "error");
    expect(useToasts.getState().toasts.map((t) => t.tone)).toEqual(["success", "error"]);
  });
});
