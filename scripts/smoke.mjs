import assert from "node:assert/strict";
const base = process.env.SMOKE_BASE_URL || "http://localhost:3000";
const routes = [
  "",
  "services",
  "about",
  "contact",
  "start",
  "appointments",
  "secretary",
  "quote",
  "login",
  "register",
  "portal",
  "portal/cases",
  "portal/documents",
  "portal/messages",
  "portal/notifications",
  "admin",
  "admin/clients",
  "admin/cases",
  "admin/quotes",
  ...[
    "debt-settlement",
    "immigration",
    "real-estate",
    "inheritance",
    "family-law",
    "other",
  ].map((s) => `services/${s}`),
];
let count = 0;
for (const lang of ["el", "en"]) {
  for (const route of routes) {
    const response = await fetch(`${base}/${lang}/${route}`);
    assert.equal(response.status, 200, `${lang}/${route}`);
    const html = await response.text();
    assert.ok(html.includes(`lang="${lang}"`), "Document language");
    assert.ok(html.includes("ENDIKON"), "Brand");
    assert.ok(html.includes("<h1"), "Page heading");
    assert.ok(!html.includes('type="file"'), "No live file upload");
    if (route.startsWith("portal") || route.startsWith("admin") || route === "secretary")
      assert.ok(html.includes("noindex"), "Demo SEO");
    count++;
  }
}
assert.equal((await fetch(`${base}/en/not-a-page`)).status, 404);
assert.equal((await fetch(`${base}/fr`)).status, 404);
const root = await fetch(base, { redirect: "manual" });
assert.equal(root.headers.get("location"), "/el");
// Verify the adapter serves the CSS/JS chunks needed to hydrate every route.
const home = await (await fetch(`${base}/el`)).text();
const assets = new Set([...home.matchAll(/(?:src|href)="([^" ]*\/_next\/static\/[^" ]+)"/g)].map(match => match[1]));
assert.ok(assets.size > 0, "Static assets referenced");
for (const asset of assets) {
  const response = await fetch(new URL(asset.replaceAll("&amp;", "&"), base));
  assert.equal(response.status, 200, `Asset ${asset}`);
  assert.ok(!response.headers.get("content-type")?.includes("text/html"), "Asset is not an HTML fallback");
}
assert.equal((await fetch(`${base}/icon.png`)).status, 200);
assert.equal((await fetch(`${base}/apple-icon.png`)).status, 200);
const quote = await (await fetch(`${base}/en/quote?service=immigration`)).text();
assert.match(quote, /<option[^>]*value="immigration"[^>]*selected/, "Quote query selection");
const guide = await (await fetch(`${base}/el/start`)).text();
assert.match(guide, /Ξεκινήστε από τον χώρο σας/);
assert.match(guide, /name="digital-goal"/);
assert.ok(!guide.includes('name="email"'), "Guide collects no email");
const remote = await (await fetch(`${base}/en/appointments?mode=phone`)).text();
assert.match(remote, /<input[^>]*value="phone"[^>]*checked|<input[^>]*checked[^>]*value="phone"/, "Phone preference preselected");
const invalidMode = await (await fetch(`${base}/en/appointments?mode=invalid`)).text();
assert.match(invalidMode, /<input[^>]*value="online"[^>]*checked|<input[^>]*checked[^>]*value="online"/, "Invalid mode defaults to online");
console.log(
  `PASS: ${count} localized routes, demo metadata, disabled uploads, 404s, Greek redirect, static assets and quote preselection.`,
);
