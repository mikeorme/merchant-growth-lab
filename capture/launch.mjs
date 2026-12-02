// Launch Chromium, falling back to any Chromium already installed in the sandbox.
// Cloud sandboxes preinstall a browser build that can differ from the one this repo's Playwright expects,
// and downloading the expected build may be blocked.
import { chromium } from 'playwright';
import fs from 'node:fs';
export async function launchBrowser() {
  try { return await chromium.launch(); } catch (first) {
    const root = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
    const dirs = fs.existsSync(root) ? fs.readdirSync(root).filter((d) => /^chromium(_headless_shell)?-\d+$/.test(d)).sort().reverse() : [];
    for (const d of dirs) for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell']) {
      const p = `${root}/${d}/${rel}`;
      if (fs.existsSync(p)) { try { return await chromium.launch({ executablePath: p }); } catch { /* try the next one */ } }
    }
    throw first;
  }
}
