// Run against a static build. Redirect pages are generated only at build time.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4187";
const stable = require("../versions.json")[0];
const release = version => version === stable ? "" : "/" + version;

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(base).origin
      ? route.continue() : route.abort());
    async function visit(path) {
      await page.goto(base + path, { waitUntil: "commit" });
      await page.locator(".miden-search-trigger:enabled").first().waitFor();
    }

    const cargo = "/usage/cargo-miden";
    await visit("/next/reference/compiler" + cargo + "?src=test#naming");
    assert.equal(page.url(), base + "/archive/compiler" + cargo + "?src=test#naming");
    await page.locator("article #naming").waitFor();
    await page.getByText("Compiler archive.", { exact: true }).first().waitFor();
    const editions = page.locator("nav.navbar .dropdown__menu a");
    for (const [version, hash] of [["0.18", "#naming"], ["0.19", ""]]) {
      const target = release(version) + "/reference/compiler" + cargo + "?src=test" + hash;
      assert.equal(await editions.getByText(version, { exact: true }).getAttribute("href"), target);
    }

    await visit("/next/core-concepts/compiler/usage/midenc#rust-panic-strategy");
    assert.equal(page.url(), base + "/archive/compiler/usage/midenc#rust-panic-strategy");
    await page.locator("article #rust-panic-strategy").waitFor();
    const search = page.locator(".dsla-search-field").first();
    assert.match(await search.getAttribute("data-tags"), /docs-compiler-archive-current/);

    await visit("/next/reference/#compilation-pipeline");
    assert.doesNotMatch(await search.getAttribute("data-tags"), /docs-compiler-archive-current/);
    const navigation = page.locator("footer, .theme-doc-sidebar-container");
    assert.equal(await navigation.getByText("Compiler", { exact: true }).count(), 0);
    await page.waitForFunction(() => {
      const link = document.getElementById("compilation-pipeline")?.getBoundingClientRect();
      const navbar = document.querySelector("nav.navbar")?.getBoundingClientRect();
      return link && navbar && link.top >= navbar.bottom && link.bottom <= innerHeight;
    });
    await page.locator("article #compilation-pipeline").click();
    await page.waitForURL(base + "/archive/compiler/#compilation-pipeline");
    await page.locator("article #compilation-pipeline").waitFor();
    assert.deepEqual(errors, []);
    console.log("Checked Compiler bookmarks, edition links, search scope and Next navigation");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
