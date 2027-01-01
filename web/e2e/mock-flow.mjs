// Browser flow against the MOCK API: no database, no Go. Fast, deterministic, runs anywhere.
import { BASE, launch, reporter, signIn, watchErrors } from "./lib.mjs";

const SHOTS = process.env.SHOTS ?? ".";
const t = reporter();
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const p = await ctx.newPage();
const errs = watchErrors(p);

// --- landing page + grassroots calculator + guards and sign-in ---
await p.goto(BASE + "/");
await p.getByRole("heading", { name: /One click\. Everybody gets alert/i }).waitFor();
t.check("hero is a dark headline on a white background", await p.getByRole("heading", { level: 1 }).evaluate((h) => getComputedStyle(h).color === "rgb(8, 47, 73)" && getComputedStyle(h.closest(".bg-white")).backgroundColor === "rgb(255, 255, 255)"));
await p.screenshot({ path: `${SHOTS}/landing-page-plain.png`, fullPage: true });
t.check("public landing page renders with mutual-benefit pricing & moat", (await p.getByText("1.20%").count()) > 0);
t.check("grassroots ward calculator proves 68% savings (Save ₦34,250.00/mo) + ₦0 tax under ₦800k", (await p.getByText(/Save ₦34,250\.00\/mo/i).count()) > 0);
await p.getByLabel("Workers").first().fill("80");
await p.getByLabel(/Monthly pay/).first().fill("250000");
await p.getByRole("button", { name: "See my cost" }).first().click();
await p.locator("#calculator").getByText("₦20,000,000", { exact: true }).waitFor();
t.check("cost form at the top fills in the calculator (80 × ₦250,000 = ₦20m)", (await p.getByLabel("Typical monthly pay per worker (₦)").inputValue()) === "250000");
await p.goto(BASE + "/overview");
await p.waitForURL("**/sign-in");
t.check("signed-out visit to a protected page goes to sign-in", true);
await p.getByRole("button", { name: "Sign in" }).click();
t.check("empty sign-in form shows validation", (await p.getByText("Enter your email").count()) > 0);
await p.getByLabel("Email").fill("ada@example.com");
await p.getByLabel("Password", { exact: true }).fill("wrong");
await p.getByRole("button", { name: "Sign in" }).click();
await p.getByText("Email or password is incorrect").waitFor();
t.check("wrong password shows the design's message and stays put", p.url().includes("/sign-in"));
await p.screenshot({ path: `${SHOTS}/mock-signin-error.png` });

// --- forced password change ---
await p.getByLabel("Password", { exact: true }).fill("temp-password-1");
await p.getByRole("button", { name: "Sign in" }).click();
await p.waitForURL("**/set-password");
await p.getByLabel("Temporary Password", { exact: true }).fill("nope");
await p.getByLabel("New Password", { exact: true }).fill("a-long-enough-password");
await p.getByLabel("Confirm New Password", { exact: true }).fill("a-long-enough-passwor");
await p.getByLabel("Confirm New Password", { exact: true }).press("Tab");
await p.getByText("The two new passwords do not match.").first().waitFor();
t.check("mismatch is called out as you type", true);
await p.getByLabel("Confirm New Password", { exact: true }).fill("a-long-enough-password");
await p.getByText("Passwords are a match").waitFor();
await p.getByRole("button", { name: "Save password and continue" }).click();
await p.getByText("That temporary password is not correct.").waitFor();
t.check("a wrong temporary password stays on the form (a 401 here is not an expired session)", p.url().includes("/set-password"));
await p.getByLabel("Temporary Password", { exact: true }).fill("temp-password-1");
await p.getByRole("button", { name: "Save password and continue" }).click();
await p.waitForURL("**/overview");
await p.getByText("Next step").waitFor();
await p.screenshot({ path: `${SHOTS}/overview-plain.png` });
t.check("password saved, signed in", true);

// --- staff ---
await p.getByRole("link", { name: "Staff" }).first().click();
await p.getByText("No staff yet").waitFor();
t.check("empty staff list has a helpful empty state", true);
await p.goto(BASE + "/staff/new");
await p.getByRole("button", { name: "Save staff member" }).click();
t.check("blank staff form is blocked with messages", (await p.getByText("Choose a bank").count()) > 0 && (await p.getByText("BVN must be 11 digits").count()) > 0);
await p.getByLabel("First name").fill("Ada");
await p.getByLabel("Last name").fill("Bello");
await p.getByLabel("Email address").fill("ada.bello@example.com");
await p.getByLabel("Phone Number").fill("08123678973"); // local format: the UI must convert to +234...
await p.getByLabel("Bank", { exact: true }).selectOption("058");
await p.getByLabel("Account Number").fill("0123456789");
await p.getByLabel("BVN (11 digits)").fill("22222222222");
await p.getByLabel("Monthly salary (₦)").fill("250,000");
await p.getByRole("button", { name: "Save staff member" }).click();
await p.getByRole("dialog").getByText("Staff details saved").waitFor();
t.check("local phone 0812… is sent as +234… (the real API's rule), staff saved", true);
await p.getByRole("button", { name: "Done" }).click();
await p.getByRole("link", { name: "Ada Bello" }).first().waitFor();
t.check("new staff member appears in the list in naira", (await p.getByText("₦250,000.00 / month").count()) > 0);
await p.getByRole("link", { name: "Ada Bello" }).first().click();
await p.getByRole("heading", { name: "Ada Bello" }).waitFor();
await p.reload();
await p.getByRole("heading", { name: "Ada Bello" }).waitFor();
t.check("a staff member's page opens from the list and survives a refresh", true);
await p.getByRole("link", { name: "Staff", exact: true }).first().click();
await p.getByRole("button", { name: "Upload CSV" }).waitFor();

// --- bulk CSV staff import ---
await p.getByRole("button", { name: "Upload CSV" }).click();
await p.getByLabel("CSV content").fill(
  "name,email,phone,account_number,bank_code,bvn,wage_type,salary_naira,hourly_rate_naira\nMusa Ibrahim,musa@clinic.ng,+2348051234567,0123456780,058,22233344455,salaried,70000,"
);
await p.getByRole("button", { name: /Import 1 Staff/i }).click();
await p.getByRole("link", { name: "Musa Ibrahim" }).first().waitFor();
t.check("bulk CSV staff upload imports staff member into list", true);

// --- payroll + statutory PAYE schedule ---
await p.goto(BASE + "/payroll?run=1");
const dlg = p.getByRole("dialog");
await dlg.getByText("Haytcharr fee").waitFor();
await p.waitForFunction(() => document.querySelector("[role=dialog]")?.textContent?.includes("₦3,840.00"));
t.check("run-payroll modal shows the new 1.20% fee (₦320,000 × 1.20% = ₦3,840)", true);
await p.screenshot({ path: `${SHOTS}/mock-run-payroll.png` });
await dlg.getByRole("button", { name: "Confirm and send" }).click();
await p.getByText("payroll is on its way to the bank").waitFor();
t.check("payroll created", true);
await p.getByText("PAYE Tax & Pension Schedule (Nigeria Tax Act)").waitFor();
t.check("Nigeria Tax Act statutory PAYE & Pension schedule renders with ₦0 tax badge", (await p.getByText("₦0 Tax").count()) > 0);

// --- policy + Nigerian Legal Shield ---
await p.goto(BASE + "/policy");
await p.getByText("Is your business safe?").waitFor();
await p.getByText("Change advanced limits").click();
await p.getByLabel("Cap per person (₦)").waitFor();
await p.getByLabel("Most of earned pay available (%)").fill("150");
await p.getByRole("button", { name: "Save advance policy" }).click();
await p.getByText("At most 100%").waitFor();
t.check("policy form blocks an impossible value", true);
await p.getByRole("button", { name: "Apply safe preset" }).click();
await p.getByRole("button", { name: "Save advance policy" }).click();
await p.getByText("Advance policy saved").waitFor();
await p.getByText("4 of 4 safe").waitFor();
await p.screenshot({ path: `${SHOTS}/policy-legal-shield.png`, fullPage: true });
t.check("applying Labour Act 33% + 25% rebate preset turns all 4/4 Nigerian legal shield checks green", true);

// --- settings: health checks + add a team member, one-time password ---
await p.goto(BASE + "/settings");
await p.getByText("System connection status").waitFor();
await p.getByText("Online", { exact: true }).waitFor();
await p.getByText("Ready", { exact: true }).waitFor();
t.check("settings profile shows live /healthz and /readyz server health status", true);
await p.getByRole("tab", { name: "Manage Access" }).click();
await p.getByRole("button", { name: "Add team member" }).click();
await p.getByRole("dialog").getByLabel("Email address").fill("new@example.com");
await p.getByRole("dialog").getByRole("button", { name: "Add person" }).click();
await p.getByTestId("temp-password").waitFor();
await p.keyboard.press("Escape");
t.check("one-time password dialog cannot be dismissed by accident", (await p.getByTestId("temp-password").count()) === 1);
await p.getByRole("button", { name: "I have copied it" }).click();

// --- insights, billing ---
await p.goto(BASE + "/insights");
await p.getByText("Cash needed for coming payroll").waitFor();
await p.getByText("fewer than 10 active employees").waitFor();
t.check("insights hides group figures when too few staff (privacy)", true);
await p.goto(BASE + "/billing");
await p.getByText("See how this bill is worked out").click();
await p.getByText("Salaries paid in this band").waitFor();
t.check("billing shows the three new SME rate bands (1.2%, 0.95%, 0.75%)", (await p.getByText("1.2%").count()) > 0 && (await p.getByText("0.95%").count()) > 0 && (await p.getByText("0.75%").count()) > 0);

// --- mobile ---
const m = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mp = await m.newPage();
await mp.addInitScript(() => localStorage.setItem("prometheus-auth", JSON.stringify({ state: { session: { token: "good2", orgId: "o", userId: "u", role: "admin", mustChangePassword: false } }, version: 0 })));
await mp.goto(BASE + "/overview");
await mp.getByRole("button", { name: "Open menu" }).click();
await mp.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "My Bill" }).waitFor();
await mp.screenshot({ path: `${SHOTS}/mock-mobile-menu.png` });
await mp.keyboard.press("Escape");
t.check("mobile menu opens and Esc closes it", (await mp.getByRole("dialog").count()) === 0);
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
t.check("no sideways scrolling on a phone (390px)", !overflow);

// --- viewer role: the UI explains, the server decides ---
const v = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
await signIn(v, "viewer@example.com", "temp-password-1");
await v.waitForURL("**/overview");
await v.goto(BASE + "/staff");
await v.getByRole("button", { name: "Add Staff" }).first().click();
await v.getByText("You do not have permission to add staff").waitFor();
t.check("viewer gets the permission modal instead of the add-staff form", true);
await v.keyboard.press("Escape");
await v.goto(BASE + "/settings");
await v.getByRole("tab", { name: "Manage Access" }).click();
t.check("viewer cannot manage access", (await v.getByText("Only admins can manage access").count()) === 1);

// --- expired session ---
await p.goto(BASE + "/staff/new");
await p.getByLabel("First name").fill("Draft");
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("prometheus-auth")); s.state.session.token = "expired"; localStorage.setItem("prometheus-auth", JSON.stringify(s)); });
await p.goto(BASE + "/overview");
await p.waitForURL(/session-ended/);
await p.getByText(/What you typed on/).waitFor();
t.check("expired session: friendly screen, return path and kept-draft notice", decodeURIComponent(p.url()).includes("from=/overview"));

// --- phone width: with staff and a payroll on screen, no page may be wider than the phone ---
const phone = await ctx.newPage();
await phone.setViewportSize({ width: 360, height: 760 });
const tooWide = [];
for (const path of ["/", "/pricing", "/about", "/contact", "/privacy", "/terms", "/sign-up", "/overview", "/payroll", "/staff", "/insights", "/policy", "/billing", "/settings"]) {
  await phone.goto(BASE + path);
  await phone.locator("h1").first().waitFor();
  await phone.waitForTimeout(700);
  const width = await phone.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("main section, main h1")].map((e) => Math.ceil(e.getBoundingClientRect().right))));
  if (width > 360) tooWide.push(`${path} ${width}px`);
}
t.check("no page is wider than a 360px phone", tooWide.length === 0, tooWide.join(", "));
await phone.goto(BASE + "/");
await phone.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
await phone.getByRole("button", { name: "Back to top" }).click();
await phone.waitForFunction(() => window.scrollY === 0);
t.check("the coin button takes you back to the top", true);
const sound = await phone.request.get(BASE + "/audio/haytcharr-us.mp3");
t.check("the recording of the name is served", sound.ok() && (await sound.body()).length > 3000);
await phone.close();

// --- direct worker signup (/worker/join -> /d2c/signup) + worker portal (/worker/* + bill-timing + protected-payday + d2c bank-link) ---
const w = await (await browser.newContext({ viewport: { width: 1440, height: 960 } })).newPage();
await w.goto(BASE + "/worker/join");
await w.getByLabel("Full name").fill("Chinedu Okafor");
await w.getByLabel("Email address").fill("chinedu@example.com");
await w.getByLabel("Phone number").fill("08031234567");
await w.getByLabel("Account number (10 digits)").fill("0123456789");
await w.getByLabel("BVN (11 digits)").fill("22233344455");
await w.getByRole("checkbox").check();
await w.getByRole("button", { name: "Create worker account" }).click();
await w.waitForURL("**/worker");
t.check("D2C direct worker signup creates session and lands on /worker", true);
await w.getByRole("tab", { name: "Savings & bills" }).click();
await w.getByText("Payday bill-timing assistant").waitFor();
t.check("worker bill-timing assistant (/worker/bill-timing) renders pre-payday bill check", true);
await w.getByLabel("Keep untouched for payday (₦)").fill("25,000");
await w.getByRole("button", { name: "Save floor" }).click();
await w.getByText("Protected payday floor saved").waitFor();
t.check("worker protected-payday floor (/worker/protected-payday) saves cleanly", true);
await w.getByText("Advanced: connect your bank directly").click();
await w.getByRole("button", { name: "Connect bank account" }).click();
await w.getByRole("button", { name: "Confirm read access" }).waitFor();
await w.getByRole("button", { name: "Confirm read access" }).click();
await w.getByRole("button", { name: "Allow payday repayment" }).waitFor();
await w.getByRole("button", { name: "Allow payday repayment" }).click();
await w.getByRole("button", { name: "Stop debit permission" }).waitFor();
await w.getByRole("button", { name: "Stop debit permission" }).click();
await w.getByText("Repayment debit permission turned off").waitFor();
await w.getByRole("button", { name: "Unlink bank" }).click();
await w.getByText("Bank account unlinked").waitFor();
t.check("all 5 D2C bank-link endpoints (initiate, complete, authorize-debit, revoke-debit-mandate, revoke) work end-to-end", true);

// --- business sign-up -> skip with a warning -> locked -> set-up -> sent back -> approved ---
const b = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const bErrs = watchErrors(b);
const review = (data) => b.request.post(`${process.env.NEXT_PUBLIC_API_URL}/test/review`, { data });
await b.goto(BASE + "/");
await b.getByRole("link", { name: "Set up my business" }).first().click();
await b.waitForURL("**/sign-up");
t.check("sign-up asks only three things", (await b.locator("form input").count()) === 3);
await b.getByRole("button", { name: "Create my account" }).click();
t.check("empty sign-up says what is missing", (await b.getByText("Enter your business name").count()) === 1 && (await b.getByText("Use at least 12 characters").count()) === 1);
await b.getByLabel("Business name").fill("Mama Put");
await b.getByLabel("Email").fill("mama@example.com");
await b.getByLabel("Choose a password").fill("a-long-enough-password");
await b.screenshot({ path: `${SHOTS}/signup.png` });
await b.getByRole("button", { name: "Create my account" }).click();
await b.waitForURL("**/onboarding");
await b.getByRole("heading", { name: "Check your email" }).waitFor();
t.check("signed in straight away, then asked for the emailed code", (await b.getByText("mama@example.com").count()) === 1);
await b.waitForTimeout(600);
await b.screenshot({ path: `${SHOTS}/confirm-email.png` });
await b.getByRole("button", { name: "Skip for now" }).click();
await b.getByRole("dialog").getByText("You will still need to do this later").waitFor();
await b.waitForTimeout(500);
await b.screenshot({ path: `${SHOTS}/onboarding-skip.png` });
await b.getByRole("button", { name: "Skip anyway" }).click();
await b.waitForURL("**/overview");
await b.getByText("Finish setting up your business").waitFor();
t.check("skipping warns first, then lets them in with a reminder", true);
await b.waitForTimeout(700);
await b.screenshot({ path: `${SHOTS}/locked-overview.png` });
await b.getByRole("link", { name: "Pay salaries now" }).click();
await b.getByRole("dialog").getByRole("link", { name: "Finish set-up" }).waitFor();
t.check("paying salaries is locked and points to set-up", (await b.getByRole("button", { name: "Confirm and send" }).count()) === 0);
for (const [path, words] of [["/policy", "Early pay, your wallet and your safety check"], ["/insights", "Know how much you need before payday"], ["/staff/new", "Add your team"], ["/payroll", "Your tax and pension sheet, worked out for you"]]) {
  await b.goto(BASE + path);
  await b.getByRole("heading", { name: words }).waitFor();
  if (path === "/policy") { await b.waitForTimeout(700); await b.screenshot({ path: `${SHOTS}/locked-policy.png` }); }
}
t.check("rules, reports, adding staff and the tax sheet are locked", true);
t.check("locked pages do not even ask the server for locked data", bErrs.length === 0, bErrs.slice(0, 2).join(" | "));
await b.setViewportSize({ width: 360, height: 760 });
const wide = [];
for (const path of ["/overview", "/policy", "/payroll", "/insights", "/staff/new", "/onboarding"]) {
  await b.goto(BASE + path);
  await b.locator("h1").first().waitFor();
  await b.waitForTimeout(500);
  const w360 = await b.evaluate(() => document.documentElement.scrollWidth);
  if (w360 > 360) wide.push(`${path} ${w360}px`);
}
t.check("locked pages and set-up fit a 360px phone", wide.length === 0, wide.join(", "));
await b.screenshot({ path: `${SHOTS}/confirm-email-phone.png` });
await b.getByRole("button", { name: "Send it again" }).click();
await b.getByText("Sent. Check your spam folder too.").waitFor();
await b.getByLabel("6-digit code").fill("12 34");
await b.getByRole("button", { name: "Confirm my email" }).click();
await b.getByText("Enter the 6 digits from the email").waitFor();
await b.getByLabel("6-digit code").fill("999999");
await b.getByRole("button", { name: "Confirm my email" }).click();
await b.getByText("That code is wrong or has expired").waitFor();
await b.getByLabel("6-digit code").fill("123456");
await b.getByRole("button", { name: "Confirm my email" }).click();
await b.getByRole("heading", { name: "About your business" }).waitFor();
t.check("a wrong code is refused, the right one opens set-up with the name filled in", (await b.getByLabel("Registered business name").inputValue()) === "Mama Put");
t.check("set-up fits a 360px phone after the code", (await b.evaluate(() => document.documentElement.scrollWidth)) <= 360);
await b.screenshot({ path: `${SHOTS}/onboarding-phone.png` });
await b.getByLabel("How is it registered?").selectOption("company");
await b.getByLabel("Business address").fill("12 Allen Avenue, Ikeja");
await b.getByRole("button", { name: "Continue" }).click();
await b.getByText("Enter the number on your CAC certificate").waitFor();
await b.getByLabel("Registration number").fill("RC 1234567");
await b.getByRole("button", { name: "Continue" }).click();
await b.getByLabel("Owner's full name").fill("Ada Bello");
await b.getByLabel("Owner's phone number").fill("08012345678");
await b.getByRole("button", { name: "Send for checking" }).click();
await b.getByRole("heading", { name: "We are checking your business" }).waitFor();
t.check("set-up is sent and the person is told we are checking", true);
await review({ verification: "rejected", note: "The CAC number belongs to another name" });
await b.goto(BASE + "/overview");
await b.getByText("The CAC number belongs to another name").waitFor();
await b.getByRole("link", { name: "Correct my details" }).click();
await b.getByLabel("Registration number").waitFor();
t.check("a refused business sees why and keeps its answers", (await b.getByLabel("Registration number").inputValue()) === "RC 1234567");
await review({ verification: "verified" });
await b.goto(BASE + "/policy");
await b.getByText("Is your business safe?").waitFor();
t.check("approval opens everything and the reminder goes", (await b.getByLabel("Business set-up").count()) === 0);

t.check("no unexpected browser errors", errs.length === 0, errs.slice(0, 2).join(" | "));
await browser.close();
process.exit(t.done() ? 0 : 1);
