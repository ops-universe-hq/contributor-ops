/* Keyboard-driven headless Chromium regression; not an assistive-device audit. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.SITE_ACCEPTANCE_URL || "http://127.0.0.1:4174/contributor-ops/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Loopback only");
async function run() {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {});
  let checks = 0, traversals = 0;
  try {
    for (const viewport of [{width:1366,height:768},{width:390,height:844},{width:320,height:640}]) {
      const page = await browser.newPage({viewport,reducedMotion:"reduce",colorScheme:"dark"});
      await page.route("**/*", r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
      await page.goto(base.href);
      await page.locator("main h1").waitFor();
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(()=>document.activeElement?.className),"skip-link");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(()=>document.activeElement?.id),"main-content"); checks++;
      const appearance=page.getByRole("button",{name:"Appearance settings"});
      await appearance.focus(); await page.keyboard.press("Enter");
      await page.locator("#appearance-panel").waitFor();
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("name")),"appearance-mode");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Escape");
      assert.equal(await appearance.getAttribute("aria-expanded"),"false");
      assert.ok(await appearance.evaluate(el=>el===document.activeElement)); checks++;
      const search=page.getByRole("button",{name:"Search K shortcut"});
      await search.focus(); await page.keyboard.press("Control+k");
      await page.getByRole("dialog").waitFor();
      assert.ok(await page.getByRole("textbox",{name:"Search pages"}).evaluate(el=>el===document.activeElement));
      for(const input of ["architecture","noresultzzq"]) {
        await page.getByRole("textbox",{name:"Search pages"}).focus();
        await page.getByRole("textbox",{name:"Search pages"}).fill(input);
        const resultCount = await page.locator(".universe-search-results a").count();
        assert.ok(input === "architecture" ? resultCount > 0 : resultCount === 0, "Expected populated and empty result states");
        for(const direction of ["Tab","Shift+Tab"]) for(let i=0;i<20;i++){
          await page.keyboard.press(direction);
          assert.ok(await page.evaluate(()=>Boolean(document.activeElement?.closest("dialog"))),"search focus escaped "+viewport.width);
          traversals++;
        }
      }
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({state:"hidden"});
      assert.ok(await search.evaluate(el=>el===document.activeElement)); checks++;
      if(viewport.width<500){
        const menu=page.getByRole("button",{name:"Toggle navigation"});
        await menu.focus(); await page.keyboard.press("Enter");
        await page.waitForFunction(()=>document.activeElement?.matches("#site-navigation a"));
        await page.keyboard.press("Tab");
        assert.ok(await page.evaluate(()=>Boolean(document.activeElement?.closest("#site-navigation"))));
        await page.keyboard.press("Escape");
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        assert.ok(await menu.evaluate(el=>el===document.activeElement)); checks++;
        await page.keyboard.press("Enter");
        await page.waitForFunction(()=>document.activeElement?.matches("#site-navigation a"));
        await page.keyboard.press("Tab"); await page.keyboard.press("Enter");
        await page.waitForURL("**/#/features");
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        assert.equal(await page.evaluate(()=>document.activeElement?.id),"main-content"); checks++;
      }
      await page.close();
    }
  } finally { await browser.close(); }
  console.log(JSON.stringify({checks, traversals, focusEscapes:0, viewports:[1366,390,320]},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1});
