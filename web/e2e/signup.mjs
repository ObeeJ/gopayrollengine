// A new business signs itself up, in a browser, against the REAL stack:
// sign up -> email code -> business details -> locked until approved.
// Needs: E2E_API_LOG (log of an API running with MOCK_MODE=true, which prints the code).
// Prints ORG_ID at the end so the caller can approve it, then run live.mjs.
import { readFileSync } from "node:fs";
import { BASE, launch, reporter, signIn, watchErrors } from "./lib.mjs";

const { E2E_EMAIL, E2E_PASSWORD, E2E_API_LOG, SHOTS = "." } = process.env;
if (!E2E_EMAIL || !E2E_PASSWORD || !E2E_API_LOG) throw new Error("set E2E_EMAIL, E2E_PASSWORD and E2E_API_LOG");
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090";
const t = reporter();
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
page.setDefaultTimeout(20000);
const errs = watchErrors(page);

await page.goto(BASE + "/sign-up");
await page.getByLabel("Business name").fill("Launch Test Stores");
await page.getByLabel("Email").fill(E2E_EMAIL);
await page.getByLabel("Choose a password").fill("short");
await page.getByRole("button", { name: "Create my account" }).click();
await page.locator("[aria-invalid=true]").first().waitFor();
t.check("a short password is refused", page.url().endsWith("/sign-up"));
await page.getByLabel("Choose a password").fill(E2E_PASSWORD);
const began = Date.now();
await page.getByRole("button", { name: "Create my account" }).click();
await page.getByRole("heading", { name: "Check your email" }).waitFor();
t.check("sign-up lands on the email code page", true, `${Date.now() - began}ms`);

await page.getByLabel("6-digit code").fill("000000");
await page.getByRole("button", { name: "Confirm my email" }).click();
await page.getByText("That code is wrong or has expired").waitFor();
t.check("a wrong email code is refused", true);
const code = readFileSync(E2E_API_LOG, "utf8").split("\n").filter((l) => l.includes(E2E_EMAIL)).join("\n").match(/code is (\d{6})/)?.[1];
if (!code) throw new Error("no code for this email in E2E_API_LOG");
await page.getByLabel("6-digit code").fill(code);
await page.getByRole("button", { name: "Confirm my email" }).click();
await page.getByRole("heading", { name: "About your business" }).waitFor();
t.check("the emailed code confirms the address", true);

await page.getByLabel("How is it registered?").selectOption({ index: 1 });
const number = page.getByLabel("Registration number");
if (await number.count()) await number.fill("RC1234567");
await page.getByLabel("Business address").fill("12 Allen Avenue, Ikeja, Lagos");
await page.getByRole("button", { name: "Continue" }).click();
await page.getByLabel("Owner's full name").fill("Test Owner");
await page.getByLabel("Owner's phone number").fill("08031234567");
await page.getByRole("button", { name: "Send for checking" }).click();
await page.getByRole("button", { name: "Look around" }).waitFor();
t.check("business details are sent for checking", true);
await page.screenshot({ path: `${SHOTS}/signup-pending.png` });

const session = await page.evaluate(() => JSON.parse(localStorage.getItem("prometheus-auth")).state.session);
const refused = await fetch(`${API}/api/v1/payrolls/`, { method: "POST", headers: { authorization: `Bearer ${session.token}`, "content-type": "application/json" }, body: "{}" });
t.check("the server itself refuses payroll until approval", refused.status === 403, String(refused.status));

const again = await (await browser.newContext()).newPage();
await signIn(again, E2E_EMAIL, E2E_PASSWORD);
await again.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
t.check("they can sign out and back in with that password", true);
t.check("no unexpected browser errors", errs.length === 0, errs.slice(0, 3).join(" | "));
console.log("ORG_ID=" + JSON.parse(Buffer.from(session.token.split(".")[1], "base64url")).org_id);
await browser.close();
process.exit(t.done() ? 0 : 1);
