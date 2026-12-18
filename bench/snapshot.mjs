// node snapshot.mjs <url> <steps-file>
// Opens the page, runs the optional Playwright steps and prints the ARIA snapshot of the page.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const [url, stepsFile] = process.argv.slice(2);
const steps = stepsFile ? readFileSync(stepsFile, 'utf8') : '';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(url);
  if (steps.trim()) {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
    try {
      await new AsyncFunction('page', steps)(page);
    } catch (e) {
      console.log(`Steps failed: ${String(e.message).split('\n').slice(0, 8).join('\n')}\n\nSnapshot at the moment of failure:`);
    }
  }
  console.log(await page.locator('body').ariaSnapshot());
} finally {
  await browser.close();
}
