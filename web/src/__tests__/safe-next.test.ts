import { safeNext } from "@/lib/safe-next";

const O = "http://localhost:4041";

describe("safeNext (open-redirect guard)", () => {
  it.each([
    ["/staff/new?x=1#a", "/staff/new?x=1#a"],
    ["/overview", "/overview"],
    ["/./staff", "/staff"],
    ["/%0d%0aSet-Cookie:x", "/%0d%0aSet-Cookie:x"],
  ])("keeps the same-site path %p", (i, o) => expect(safeNext(i, O)).toBe(o));

  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "/\t/evil.com",
    "/.//evil.com",
    "/..//evil.com",
    "/a/..//evil.com",
    "",
    "evil.com",
  ])("falls back for the attack %p", (i) => expect(safeNext(i, O)).toBe("/overview"));

  it("falls back for null", () => expect(safeNext(null, O)).toBe("/overview"));
});
