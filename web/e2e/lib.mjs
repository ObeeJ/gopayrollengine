// Tiny shared helpers for the browser tests (Playwright, no test runner needed).
import { chromium } from "playwright-core";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const BASE = process.env.E2E_BASE ?? "http://localhost:4041";

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = join(homedir(), ".cache", "ms-playwright");
  if (!existsSync(root)) return undefined;
  for (const d of readdirSync(root).filter((n) => n.startsWith("chromium_headless_shell"))) {
    const p = join(root, d, "chrome-headless-shell-linux64", "chrome-headless-shell");
    if (existsSync(p)) return p;
  }
  return undefined;
}

export async function launch() {
  return chromium.launch({ executablePath: findChrome(), args: ["--no-sandbox"] });
}

export function reporter() {
  const results = [];
  return {
    check(name, ok, extra = "") {
      results.push(!!ok);
      console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`);
    },
    done() {
      const pass = results.filter(Boolean).length;
      console.log(`\n${pass}/${results.length} passed`);
      return pass === results.length;
    },
  };
}

export async function signIn(page, email, password) {
  await page.goto(BASE + "/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Console errors that matter (ignores expected 4xx network noise). */
export function watchErrors(page) {
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon/.test(m.text()) && errs.push(m.text()));
  return errs;
}
