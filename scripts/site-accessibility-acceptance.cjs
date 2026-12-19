/* Local-only automated WCAG 2/2.1 A/AA sweep; not manual certification. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const axe = require.resolve(process.env.AXE_MODULE || "axe-core/axe.min.js");
const base = new URL(process.env.SITE_ACCEPTANCE_URL || "http://127.0.0.1:4174/contributor-ops/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Loopback only");
const routes = process.env.SITE_ACCEPTANCE_DOCS === "1" ? ["/docs", ...["product-overview","architecture","local-development","environment-setup","github-pages-deployment","safety-policy","monetization-plan","roadmap"].map(slug => "/docs/"+slug)] : ["/","/features","/showcase","/demo","/launch","/try","/recruiter","/share","/adoption","/quality","/contribute","/pricing","/docs","/safety","/roadmap","/waitlist","/contact","/privacy","/terms","/acceptable-use","/ai-disclosure","/github-data-usage","/does-not-exist"];
async function run() {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH, args:["--no-sandbox","--disable-dev-shm-usage"]}: {});
  const findings = []; let scans = 0;
  try {
    for (const theme of ["dark","light"]) for (const palette of ["aurora","graphite","forest"]) {
      const page = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce",colorScheme:theme});
      await page.route("**/*", r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
      await page.addInitScript(({theme,palette}) => {localStorage.setItem("contributorops_theme",theme);localStorage.setItem("contributorops_palette",palette);},{theme,palette});
      for (const route of routes) {
        await page.goto(new URL("#"+route,base).href); await page.reload();
        await page.locator("main h1, main h2").first().waitFor();
        await page.locator(".route-loading").waitFor({state:"hidden"});
        await page.waitForFunction(({theme,palette})=>document.documentElement.dataset.theme===theme&&document.documentElement.dataset.palette===palette,{theme,palette});
        if (process.env.SITE_ACCEPTANCE_DOCS === "1" && route !== "/docs") {
          const broken = await page.locator(".docs-toc-link").evaluateAll(links => links.filter(link => {
            const id = decodeURIComponent(link.getAttribute("href").split("#").pop());
            return !document.getElementById(id);
          }).map(link => link.textContent));
          assert.deepEqual(broken, [], "Every docs heading link must resolve: " + route);
        }
        await page.addScriptTag({path:axe});
        const result = await page.evaluate(()=>axe.run({runOnly:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}));
        scans++;
        for (const v of result.violations) findings.push({theme,palette,route,id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))});
      }
      if (process.env.SITE_ACCEPTANCE_DOCS === "1") {
        await page.goto(new URL("#/docs/architecture",base).href);
        await page.locator(".docs-toc-link").first().waitFor();
        assert.ok(await page.locator(".docs-sidebar a[href*='architecture']").count(), "Architecture is in sidebar");
        await page.locator(".docs-toc-link").first().click();
        await page.waitForFunction(() => location.hash.startsWith("#/docs/architecture#") && document.activeElement?.matches(".docs-markdown h2,.docs-markdown h3"));
        await page.reload();
        await page.waitForFunction(() => location.hash.startsWith("#/docs/architecture#") && document.activeElement?.matches(".docs-markdown h2,.docs-markdown h3"));
      }
      await page.close();
      console.log(JSON.stringify({theme,palette,scans,findings:findings.length}));
    }
  } finally {
    await browser.close();
    console.log(JSON.stringify({scans,findings},null,2));
  }
  assert.equal(findings.length,0,"Accessibility violations require review");
}
run().catch(error=>{console.error(error);process.exitCode=1;});
