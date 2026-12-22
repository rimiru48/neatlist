import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { chromium } from 'playwright-core';
import { renderPinHtml } from './pin-templates.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'checklists');
const OUTPUT_DIR = path.join(ROOT, 'public', 'pins');

function parseArgs(argv) {
  const args = { slug: null, force: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--slug' && argv[i + 1]) {
      args.slug = argv[i + 1].replace(/\.md$/, '');
      i += 1;
    } else if (argv[i] === '--force') {
      args.force = true;
    }
  }
  return args;
}

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const resolved = execSync(`command -v ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim();
      if (resolved && fs.existsSync(resolved)) {
        return resolved;
      }
    } catch {
      // continue checking fallbacks
    }
  }

  return undefined;
}

async function main() {
  const { slug, force } = parseArgs(process.argv.slice(2));
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const files = fs
    .readdirSync(CONTENT_DIR)
    .filter((file) => file.endsWith('.md'))
    .filter((file) => (!slug ? true : file === `${slug}.md`))
    .sort();

  if (files.length === 0) {
    console.error(slug ? `No checklist found for slug: ${slug}` : 'No checklist markdown files found.');
    process.exit(1);
  }

  const jobs = [];
  for (const file of files) {
    const id = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const parsed = matter(raw);
    const variants = Array.isArray(parsed.data.pinVariants) && parsed.data.pinVariants.length > 0
      ? parsed.data.pinVariants
      : ['v1', 'v2'];

    for (const variant of variants) {
      const outPath = path.join(OUTPUT_DIR, `${id}-${variant}.png`);
      if (!force && fs.existsSync(outPath)) {
        continue;
      }
      jobs.push({ id, variant, outPath, data: parsed.data });
    }
  }

  if (jobs.length === 0) {
    console.log('All Pinterest pin PNGs are already up to date. Pass --force to re-render.');
    return;
  }

  const executablePath = findChromeExecutable();
  console.log(
    `Rendering ${jobs.length} pin(s) at 1000x1500 using ${executablePath || 'Playwright managed Chromium'}...`,
  );

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 1500 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    for (const job of jobs) {
      const html = renderPinHtml(job.variant, job.data);
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(async () => {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      });
      await page.screenshot({
        path: job.outPath,
        type: 'png',
        clip: { x: 0, y: 0, width: 1000, height: 1500 },
      });
      const stats = fs.statSync(job.outPath);
      console.log(`  ✓ ${path.relative(ROOT, job.outPath)} (${Math.round(stats.size / 1024)} KB)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('Pin rendering failed:', err);
  process.exit(1);
});
