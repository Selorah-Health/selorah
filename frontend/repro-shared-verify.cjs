const { chromium } = require('playwright');
const fs = require('fs');

const URL = 'http://127.0.0.1:4173/shared/ac88594a-68a5-49d3-b9be-afd426812398';
const OUT = '/tmp/opencode/selorah-shared';

async function openRecord(page) {
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('text=Who is viewing this record?', { timeout: 20000 });
  const name = page.getByRole('textbox', { name: 'Full name' });
  if (await name.count()) {
    await name.fill('Dr. Ada Reviewer');
    await page.getByRole('textbox', { name: 'License or staff number' }).fill('MD-10293');
    await page.getByRole('textbox', { name: 'Facility (optional)' }).fill('Selorah Test Clinic');
    await page.getByRole('button', { name: 'Open patient record' }).click();
  } else {
    await page.getByRole('button', { name: 'Open full record' }).first().click();
    await page.waitForSelector('text=Who is viewing this record?', { timeout: 10000 });
    await page.getByRole('textbox', { name: 'Full name' }).fill('Dr. Ada Reviewer');
    await page.getByRole('textbox', { name: 'License or staff number' }).fill('MD-10293');
    await page.getByRole('textbox', { name: 'Facility (optional)' }).fill('Selorah Test Clinic');
    await page.getByRole('button', { name: 'Open patient record' }).click();
  }
  await page.waitForSelector('text=Clinical records', { timeout: 20000 });
  await page.waitForTimeout(600);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  for (const theme of ['light', 'dark']) {
    for (const [label, width, height] of [['mobile', 390, 844], ['tablet', 768, 1024], ['desktop', 1440, 1000]]) {
      const context = await browser.newContext({ viewport: { width, height } });
      await context.addInitScript((value) => localStorage.setItem('selorah_theme', value), theme);
      const page = await context.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') console.log(`[${theme}/${label}] console error:`, msg.text());
      });
      await openRecord(page);
      const info = await page.evaluate(() => {
        const vw = window.innerWidth;
        const root = document.querySelector('.shared-record');
        const main = document.querySelector('#root > div > main');
        const all = [...document.querySelectorAll('main *')];
        const wide = all
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              tag: el.tagName,
              cls: typeof el.className === 'string' ? el.className.slice(0, 100) : '',
              text: (el.textContent || '').trim().slice(0, 50),
              x: Math.round(r.x),
              right: Math.round(r.right),
              width: Math.round(r.width),
            };
          })
          .filter((x) => x.width > vw + 1 || x.right > vw + 1)
          .slice(0, 12);
        return {
          vw,
          docWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          rootWidth: root ? Math.round(root.getBoundingClientRect().width) : null,
          mainWidth: main ? Math.round(main.getBoundingClientRect().width) : null,
          mainClass: main ? main.className : null,
          wide,
          htmlClass: document.documentElement.className,
          rootBg: root ? getComputedStyle(root).backgroundColor : null,
        };
      });
      console.log(`${theme}/${label}`, JSON.stringify(info));
      await page.screenshot({ path: `${OUT}/${theme}-${label}-viewport.png`, fullPage: false });
      await context.close();
    }
  }

  await browser.close();
  console.log('done', OUT);
})();
