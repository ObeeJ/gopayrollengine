// End-to-end against the REAL stack: browser -> Next.js -> Go API -> Postgres/Redis.
// Needs: E2E_EMAIL, E2E_PASSWORD (an existing admin who has already set a password),
// the API on NEXT_PUBLIC_API_URL with CORS_ALLOWED_ORIGINS including the app origin.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { BASE, launch, reporter, signIn, watchErrors } from "./lib.mjs";

const { E2E_EMAIL, E2E_PASSWORD, E2E_WEBHOOK_SECRET, E2E_API_LOG, SHOTS = "." } = process.env;
const phones = {}; // first name -> phone typed into the form
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090";
if (!E2E_EMAIL || !E2E_PASSWORD) throw new Error("set E2E_EMAIL and E2E_PASSWORD");
const t = reporter();
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errs = watchErrors(page);
const stamp = Date.now().toString().slice(-6);
const MONTH = new Date().toLocaleString("en-GB", { month: "long", year: "numeric" });

await signIn(page, E2E_EMAIL, E2E_PASSWORD);
await page.waitForURL("**/overview");
await page.getByRole("heading", { name: "Home" }).waitFor();
t.check("real login lands on Overview", true);
await page.getByText("No payroll has been run yet").waitFor();
t.check("empty org shows honest empty states", true);

// ---- add staff (real DB write) ----
async function addStaff(first, last, salary) {
  await page.goto(BASE + "/staff/new");
  await page.getByLabel("First name").fill(first);
  await page.getByLabel("Last name").fill(last);
  await page.getByLabel("Email address").fill(`${first.toLowerCase()}.${stamp}@example.com`);
  phones[first] = "0803" + String(Math.floor(1e6 + Math.random() * 9e6));
  await page.getByLabel("Phone Number").fill(phones[first]);
  await page.getByLabel("Bank", { exact: true }).selectOption("058");
  await page.getByLabel("Account Number").fill(String(Math.floor(1e9 + Math.random() * 9e9)));
  await page.getByLabel("BVN (11 digits)").fill("22222222222");
  await page.getByLabel("Monthly salary (₦)").fill(salary);
  await page.getByRole("button", { name: "Save staff member" }).click();
}
await addStaff("Ada", "Bello", "250,000");
await page.getByRole("dialog").getByText("Staff details saved").waitFor({ timeout: 20000 });
t.check("add staff saved through the real API", true);
await page.getByRole("button", { name: "Done" }).click();
await page.waitForURL("**/staff");
await addStaff("Tunde", "Adeyemi", "180,000");
await page.getByRole("dialog").getByText("Staff details saved").waitFor({ timeout: 20000 });
await page.getByRole("button", { name: "Done" }).click();
await page.waitForURL("**/staff");
await page.getByRole("link", { name: "Ada Bello" }).first().waitFor();
t.check("both staff appear in the list from the database", (await page.getByRole("link", { name: "Tunde Adeyemi" }).count()) > 0);
t.check("pay shows in naira, account masked", (await page.getByText("₦250,000.00 / month").count()) > 0 && (await page.locator("main").last().innerText()).includes("****"));
await page.screenshot({ path: `${SHOTS}/live-staff.png` });

// ---- validation on the real form ----
await page.goto(BASE + "/staff/new");
await page.getByRole("button", { name: "Save staff member" }).click();
t.check("empty add-staff form is blocked with messages", (await page.getByText("Enter a first name").count()) > 0 && (await page.getByText("Choose a bank").count()) > 0);

// ---- search ----
await page.goto(BASE + "/staff");
await page.getByLabel("Search for staff").fill("tunde");
await page.getByRole("link", { name: "Tunde Adeyemi" }).first().waitFor();
t.check("search filters the list", (await page.getByRole("link", { name: "Ada Bello" }).count()) === 0);

// ---- detail + hardship review ----
await page.getByRole("link", { name: "Tunde Adeyemi" }).first().click();
await page.getByRole("heading", { name: "Tunde Adeyemi" }).waitFor();
await page.getByRole("tab", { name: "Hardship grant & Consent" }).click();
await page.getByLabel("Amount (₦)").fill("20,000");
await page.getByLabel("Reason").fill("Medical bill");
await page.getByRole("button", { name: "Review and send" }).click();
await page.getByRole("dialog").getByText("₦20,000.00").waitFor();
t.check("hardship grant review shows the amount before sending", true);
await page.getByRole("button", { name: "Back", exact: true }).click();

// consent
await page.getByRole("button", { name: "Record a consent" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Record" }).click();
await page.getByText("Consent recorded").waitFor();
await page.getByText(/Recorded \d/).first().waitFor();
t.check("consent recorded in the database and shown with its date", true);

// ---- policy & funding ----
await page.goto(BASE + "/policy");
await page.getByRole("heading", { name: "Early pay for your staff" }).waitFor();
await page.getByText("Change advanced limits").click();
await page.getByLabel("Cap per person (₦)").waitFor();
await page.getByLabel("Cap per person (₦)").fill("60,000");
await page.getByRole("button", { name: "Save advance policy" }).click();
await page.getByText("Advance policy saved").waitFor({ timeout: 15000 });
t.check("advance policy saved", true);
await page.reload();
await page.getByText("Change advanced limits").click();
await page.getByLabel("Cap per person (₦)").waitFor();
await page.waitForFunction(() => document.querySelector("input[name=absoluteCap]")?.value === "60000");
t.check("saved policy persists after reload (round trip to DB)", true);
await page.screenshot({ path: `${SHOTS}/live-policy.png`, fullPage: true });

await page.getByLabel("Contact email for the account").fill("finance@swiftlogistics.test");
await page.getByRole("button", { name: "Create funding account" }).click();
await page.getByText("Funding account created").waitFor({ timeout: 20000 });
t.check("funding account provisioned", true);

// ---- billing before payroll ----
await page.goto(BASE + "/billing");
await page.getByText("See how this bill is worked out").click();
await page.getByText("Salaries paid in this band").waitFor();
t.check("billing statement loads with the new SME rate card", (await page.getByText("1.2%").count()) > 0 && (await page.getByText("0.75%").count()) > 0);

// ---- run payroll ----
await page.goto(BASE + "/payroll");
await page.getByRole("button", { name: "Pay salaries now" }).click();
const dlg = page.getByRole("dialog");
await dlg.getByText("Haytcharr fee").waitFor();
await page.waitForFunction(() => /₦4[,\d]*\.00/.test(document.querySelector("[role=dialog]")?.textContent ?? ""), null, { timeout: 15000 });
await dlg.getByText("₦5,160.00").waitFor(); // the fee is a second request
const dtxt = await dlg.innerText();
t.check("run-payroll modal quotes the fee (₦430,000 × 1.20% = ₦5,160)", dtxt.includes("₦430,000.00") && dtxt.includes("₦5,160.00"), dtxt.match(/₦[\d,.]+/g)?.join(" "));
await page.screenshot({ path: `${SHOTS}/live-run-payroll.png` });
await dlg.getByRole("button", { name: "Confirm and send" }).click();
await page.getByText("payroll is on its way to the bank").waitFor({ timeout: 30000 });
t.check("payroll created in the database", true);
await page.getByRole("heading", { name: /payroll$/ }).first().waitFor();
await page.screenshot({ path: `${SHOTS}/live-payroll.png`, fullPage: true });

// ---- bank lifecycle: worker sends (Queued -> Sent), signed callback confirms (-> Paid) ----
if (E2E_WEBHOOK_SECRET) {
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem("prometheus-auth")).state.session.token);
  const get = (path) => fetch(`${API}/api/v1${path}`, { headers: { authorization: `Bearer ${token}` } }).then((r) => r.json());
  const list = await get("/payrolls/");
  const payrollId = list.data[0].id;
  let items = [];
  for (let i = 0; i < 30; i++) {
    items = (await get(`/payrolls/${payrollId}`)).items;
    if (items.length && items.every((x) => x.status === "processing")) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  t.check("background worker moved every payment to Sent (with the bank)", items.length === 2 && items.every((x) => x.status === "processing"), items.map((x) => x.status).join(","));
  for (const it of items) {
    const body = JSON.stringify({ eventType: "DISBURSEMENT_SUCCESSFUL", eventData: { transactionReference: it.id, batchReference: "B1", status: "SUCCESS", amount: `${it.amount / 100}.00` } });
    const sig = createHmac("sha512", E2E_WEBHOOK_SECRET).update(body).digest("hex");
    const r = await fetch(`${API}/api/v1/webhooks/monnify`, { method: "POST", headers: { "content-type": "application/json", "monnify-signature": sig }, body });
    if (r.status !== 200) throw new Error(`webhook ${r.status}`);
  }
  const forged = await fetch(`${API}/api/v1/webhooks/monnify`, { method: "POST", headers: { "content-type": "application/json", "monnify-signature": "00" }, body: "{}" });
  t.check("a forged bank callback is rejected (401)", forged.status === 401);
  await page.reload();
  await page.getByText("2 paid").first().waitFor({ timeout: 15000 });
  t.check("payroll page shows both payments Paid after the signed callbacks", (await page.getByText("Paid", { exact: true }).count()) >= 2);
  await page.screenshot({ path: `${SHOTS}/live-payroll-paid.png`, fullPage: true });

  await page.goto(BASE + "/billing");
  await page.getByText(`Your bill for ${MONTH}`).waitFor();
  await page.waitForFunction(() => document.body.innerText.includes("₦5,160.00"), null, { timeout: 15000 });
  const bt = await page.locator("main").last().innerText();
  t.check("billing counts only confirmed payouts: ₦430,000 paid -> ₦5,160 fee, ₦50 bank charges covered", bt.includes("₦430,000.00") && bt.includes("₦5,160.00") && bt.includes("₦50.00"), bt.match(/₦[\d,.]+/g)?.slice(0, 6).join(" "));
  await page.screenshot({ path: `${SHOTS}/live-billing.png`, fullPage: true });

  await page.goto(BASE + "/overview");
  await page.getByText("paid of ₦430,000.00").waitFor({ timeout: 15000 });
  t.check("Overview shows the paid payroll from the database", true);
  await page.screenshot({ path: `${SHOTS}/live-overview.png`, fullPage: true });
  await page.goto(BASE + "/payroll");
  await page.getByRole("heading", { name: /payroll$/ }).first().waitFor();
}

// ---- worker portal: sign in by code, read payslip, ask for advances ----
if (E2E_WEBHOOK_SECRET && E2E_API_LOG) {
  const wctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const w = await wctx.newPage();
  const werrs = watchErrors(w);
  await w.goto(BASE + "/worker/sign-in");
  await w.getByLabel("Phone number").fill("08000000000");
  await w.getByRole("button", { name: "Send me a code" }).click();
  await w.getByLabel("Code").waitFor();
  t.check("an unknown phone gets the same 'code sent' screen (no account enumeration)", true);
  await w.goto(BASE + "/worker/sign-in");
  await w.getByLabel("Phone number").fill(phones.Tunde);
  await w.getByRole("button", { name: "Send me a code" }).click();
  await w.getByLabel("Code").waitFor();
  await new Promise((r) => setTimeout(r, 800));
  const log = readFileSync(E2E_API_LOG, "utf8");
  const m = [...log.matchAll(/MOCK OTP for (\+234\d+): (\d+)/g)].filter((x) => x[1].endsWith(phones.Tunde.slice(1))).at(-1);
  await w.getByLabel("Code").fill("000000");
  await w.getByRole("button", { name: "Sign in" }).click();
  await w.getByText("That code is not right").waitFor();
  t.check("a wrong code is refused with a clear message", true);
  await w.getByLabel("Code").fill(m[2]);
  await w.getByRole("button", { name: "Sign in" }).click();
  await w.getByRole("heading", { name: "My pay" }).waitFor();
  t.check("worker signs in with the SMS code (real OTP in Redis)", true);
  await w.getByText(`Worked for so far (${MONTH})`).waitFor();
  await w.waitForTimeout(2500); // figures count up
  const tiles = (await w.locator("main").last().innerText()).match(/₦[\d,.]+/g)?.slice(0, 4).join(" ");
  t.check("worker sees earned pay for the month from the real API", true, tiles);

  // asking for far more than allowed -> declined with a reason (and kindness), nothing taken
  await w.getByLabel("Amount (₦)").fill("900,000");
  // Early in a month nothing is ready to collect yet, and the button is off.
  if (await w.getByRole("button", { name: "Take advance" }).isDisabled()) {
    t.check("nothing to collect yet, so the button is off", true);
  } else {
    await w.getByRole("button", { name: "Take advance" }).click();
    await w.getByText(/We could not give you that advance/).waitFor({ timeout: 15000 });
    t.check("an advance over the limit is declined with a plain reason", true, await w.getByRole("alert").first().innerText());
  }
  await w.screenshot({ path: `${SHOTS}/live-worker-declined.png`, fullPage: true });

  await w.getByRole("tab", { name: "Salary receipts" }).click();
  await w.getByText(MONTH).first().waitFor();
  t.check("payslip shows the net pay that was actually paid (₦180,000)", (await w.locator("main").innerText()).includes("₦180,000.00"));
  await w.screenshot({ path: `${SHOTS}/live-worker-payslip.png`, fullPage: true });

  await w.getByRole("tab", { name: "Savings & bills" }).click();
  await w.getByLabel("Bill").fill("Rent");
  await w.getByLabel("Amount (₦)").fill("50,000");
  await w.getByLabel("Due day").fill("28");
  await w.getByRole("button", { name: "Add", exact: true }).click();
  await w.getByText(/Rent/).first().waitFor();
  t.check("worker adds a bill and it is saved", true);
  await w.getByRole("button", { name: "Remove" }).click();
  await w.getByRole("button", { name: "Remove" }).waitFor({ state: "detached" });
  t.check("worker removes the bill", true);

  // an employer page must not be usable with a worker session
  await w.goto(BASE + "/staff");
  await w.waitForURL(/\/worker/);
  t.check("a worker who opens an employer page is sent back to the worker area", true);
  t.check("no unexpected browser errors in the worker portal", werrs.length === 0, werrs.slice(0, 2).join(" | "));
}

// second run for the same month must be refused cleanly
await page.getByRole("button", { name: "Pay salaries now" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Confirm and send" }).click();
await page.getByRole("dialog").getByRole("alert").waitFor({ timeout: 15000 });
t.check("running the same month twice is refused with a clear message", true, await page.getByRole("dialog").getByRole("alert").innerText());
await page.keyboard.press("Escape");

// ---- settings: add a viewer ----
await page.goto(BASE + "/settings");
await page.getByRole("tab", { name: "Manage Access" }).click();
await page.getByRole("button", { name: "Add team member" }).click();
await page.getByRole("dialog").getByLabel("Email address").fill(`viewer.${stamp}@swiftlogistics.test`);
await page.getByRole("dialog").getByRole("button", { name: "Add person" }).click();
const temp = await page.getByTestId("temp-password").innerText();
t.check("new user gets a one-time password shown once", temp.length >= 12);
await page.keyboard.press("Escape");
t.check("one-time password dialog ignores Escape (only the button closes it)", (await page.getByTestId("temp-password").count()) === 1);
await page.getByRole("button", { name: "I have copied it" }).click();
await page.screenshot({ path: `${SHOTS}/live-settings.png` });

// ---- viewer experience ----
const vctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const v = await vctx.newPage();
await signIn(v, `viewer.${stamp}@swiftlogistics.test`, temp);
await v.waitForURL("**/set-password");
await v.getByLabel("Temporary Password", { exact: true }).fill(temp);
await v.getByLabel("New Password", { exact: true }).fill("Viewer-Password-2026!");
await v.getByLabel("Confirm New Password", { exact: true }).fill("Viewer-Password-2026!");
await v.getByRole("button", { name: "Save password and continue" }).click();
await v.waitForURL("**/overview");
t.check("viewer completes forced password change against the real API", true);
await v.goto(BASE + "/staff");
await v.getByRole("button", { name: "Add Staff" }).first().click();
await v.getByText("You do not have permission to add staff").waitFor();
t.check("viewer sees the permission modal instead of the form", true);
await v.screenshot({ path: `${SHOTS}/live-viewer.png` });
await v.keyboard.press("Escape");
await v.goto(BASE + "/settings");
await v.getByRole("tab", { name: "Manage Access" }).click();
t.check("viewer cannot manage access", (await v.getByText("Only admins can manage access").count()) === 1);

// ---- session expiry keeps the Add staff draft ----
await page.goto(BASE + "/staff/new");
await page.getByLabel("First name").fill("Draft");
await page.getByLabel("Last name").fill("Person");
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("prometheus-auth")); s.state.session.token = "expired"; localStorage.setItem("prometheus-auth", JSON.stringify(s)); });
await page.goto(BASE + "/overview");
await page.waitForURL(/session-ended/);
await page.getByText(/What you typed on/).waitFor();
t.check("expired session says the Add staff draft was kept", (await page.getByText("Add staff").count()) > 0);
await signIn(page, E2E_EMAIL, E2E_PASSWORD);
await page.waitForURL("**/overview");

t.check("no unexpected browser errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await browser.close();
process.exit(t.done() ? 0 : 1);
