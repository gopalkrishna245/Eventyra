import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

type Vitals = { LCP?: number; CLS?: number; INP?: number };
type BrowserEvidence = Window & { evidence: { violations: string[]; injected?: boolean }; metrics: Vitals };
const tags = ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"];

test("CSP nonces, clickjacking protection, keyboard and accessibility", async ({ page, browserName }) => {
  const reportOnly = process.env.CSP_REPORT_ONLY === "true";
  await page.addInitScript(() => {
    const win = window as unknown as BrowserEvidence;
    win.evidence = { violations: [] };
    document.addEventListener("securitypolicyviolation", (event) => win.evidence.violations.push(event.disposition + ":" + event.violatedDirective));
  });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const headers = response!.headers();
  const name = reportOnly ? "content-security-policy-report-only" : "content-security-policy";
  const policy = headers[name];
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).not.toContain("'unsafe-eval'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["cache-control"]).toContain("no-store");
  const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  const scripts = await page.evaluate(() => Array.from(document.scripts).filter((script) => !script.src).map((script) => script.nonce));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.every((value) => value === nonce)).toBeTruthy();
  await page.keyboard.press("Tab");
  if (browserName === "webkit" && !await page.getByRole("link", { name: "Skip to content" }).evaluate((element) => element === document.activeElement)) {
    // WebKit can honor the system preference that Tab skips hyperlinks.
    await page.getByRole("link", { name: "Skip to content" }).focus();
  }
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  const violations = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.violations.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.map((node) => node.target) }))).toEqual([]);
  await page.route("/", async (route) => {
    const original = await route.fetch();
    const html = (await original.text()).replace("</head>", "<script>window.evidence.injected=true</script></head>");
    await route.fulfill({ response: original, body: html });
  }, { times: 1 });
  await page.reload();
  await expect.poll(() => page.evaluate((only) => (window as unknown as BrowserEvidence).evidence.violations.some((item) => item.startsWith(only ? "report:" : "enforce:")), reportOnly)).toBeTruthy();
  expect(await page.evaluate(() => Boolean((window as unknown as BrowserEvidence).evidence.injected))).toBe(reportOnly);
  const next = await page.goto("/login");
  expect(next?.headers()[name]).not.toContain("'nonce-" + nonce + "'");
  const login = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(login.violations.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.map((node) => node.target) }))).toEqual([]);
});

test("mobile lab vitals and optimized hero", async ({ page, browserName, context }, info) => {
  test.skip(info.project.name !== "mobile" || browserName !== "chromium" || process.env.CSP_REPORT_ONLY === "true");
  const vitalsScript = readFileSync("node_modules/web-vitals/dist/web-vitals.iife.js", "utf8");
  await page.addInitScript({ content: vitalsScript + `
    window.metrics = {};
    for (const name of ['LCP','CLS','INP']) webVitals['on'+name](metric => { window.metrics[name]=metric.value }, {reportAllChanges:true});
  ` });
  // Controlled local mobile lab, no live providers or field-user measurement.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: 250_000, uploadThroughput: 125_000 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 2 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByLabel("Search events").click();
  await page.getByLabel("Search events").pressSequentially("local event", { delay: 50 });
  await page.getByLabel("Search events").press("End");
  await page.keyboard.press("Tab");
  await expect.poll(() => page.evaluate(() => (window as unknown as BrowserEvidence).metrics.LCP ?? 0)).toBeGreaterThan(0);
  const metrics = await page.evaluate(() => (window as unknown as BrowserEvidence).metrics);
  const images = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.includes("eventora-courtyard")));
  expect(images.some((name) => name.endsWith("eventora-courtyard-mobile.webp"))).toBeTruthy();
  expect(images.some((name) => name.endsWith("eventora-courtyard.webp"))).toBe(false);
  console.log("Local mobile lab vitals " + JSON.stringify({ LCP: metrics.LCP, CLS: metrics.CLS ?? 0, INP: metrics.INP ?? "not observed" }));
  expect(metrics.LCP).toBeLessThanOrEqual(2500);
  expect(metrics.CLS ?? 0).toBeLessThanOrEqual(0.1);
  if (metrics.INP !== undefined) expect(metrics.INP).toBeLessThanOrEqual(200);
});
