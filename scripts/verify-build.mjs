import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PINS_DIR = path.join(ROOT, 'public', 'pins');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'checklists');
const SITE_URL = (process.env.SITE_URL || 'https://neatlist.rioota48.workers.dev').replace(/\/+$/, '');
const CATEGORIES = ['home-cleaning', 'meal-prep', 'travel-packing', 'life-organization'];

function assert(condition, message) {
  if (!condition) {
    throw new Error(`VERIFY FAIL: ${message}`);
  }
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert(buf.length > 24 && buf.subarray(0, 8).equals(pngSig), `Invalid PNG signature: ${filePath}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height, size: buf.length };
}

function checkXmlWellFormedBasics(xml, label) {
  assert(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `${label}: missing XML declaration`);
  assert(
    xml.includes('<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"'),
    `${label}: missing RSS 2.0 or xmlns:media namespace`,
  );
  // Ensure no bare unescaped ampersands outside known XML entities
  const badAmp = xml.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g);
  assert(!badAmp, `${label}: found unescaped '&' characters`);
  assert(xml.includes('<media:content ') && xml.includes('width="1000" height="1500"'), `${label}: missing 1000x1500 media:content`);
  assert(/<enclosure [^>]*length="[1-9][0-9]+"/.test(xml), `${label}: missing enclosure with valid non-zero byte length`);
  assert(xml.includes(`<link>${SITE_URL}`), `${label}: missing item/channel link matching ${SITE_URL}`);
  assert(!xml.includes('<feed '), `${label}: must be RSS 2.0, not Atom`);
}

function main() {
  console.log('Running NeatList build & pipeline verification...');

  const slugs = fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();
  assert(slugs.length >= 4, `Expected at least 4 checklist entries, found ${slugs.length}`);

  // 1. Verify PNG pin assets (1000x1500)
  let checkedPins = 0;
  for (const slug of slugs) {
    for (const variant of ['v1', 'v2']) {
      const pinPath = path.join(PINS_DIR, `${slug}-${variant}.png`);
      assert(fs.existsSync(pinPath), `Missing pin PNG: ${pinPath}`);
      const { width, height, size } = readPngDimensions(pinPath);
      assert(width === 1000 && height === 1500, `${pinPath} is ${width}x${height}, expected 1000x1500`);
      assert(size > 10_000, `${pinPath} unexpectedly small (${size} bytes)`);
      checkedPins += 1;
    }
  }
  console.log(`  ✓ Verified ${checkedPins} PNG pin images (all valid 1000x1500 PNGs)`);

  // 2. Verify RSS XML feeds
  const rssFiles = ['rss.xml', ...CATEGORIES.map((c) => `rss/${c}.xml`)];
  for (const rel of rssFiles) {
    const full = path.join(DIST, rel);
    assert(fs.existsSync(full), `Missing RSS feed: ${full}`);
    const xml = fs.readFileSync(full, 'utf8');
    checkXmlWellFormedBasics(xml, rel);
    const itemsCount = (xml.match(/<item>/g) || []).length;
    const mediaCount = (xml.match(/<media:content /g) || []).length;
    assert(itemsCount >= 1, `${rel}: must contain at least 1 <item>`);
    assert(itemsCount === mediaCount, `${rel}: expected 1 media:content per item (${itemsCount} items vs ${mediaCount} media tags)`);
  }
  console.log(`  ✓ Verified ${rssFiles.length} Pinterest-compliant RSS 2.0 XML feeds`);

  // 3. Verify static output artifacts & pages
  for (const rel of ['sitemap-index.xml', '_headers', 'robots.txt', 'index.html', 'about/index.html', 'privacy-policy/index.html', 'disclosure/index.html', 'contact/index.html']) {
    assert(fs.existsSync(path.join(DIST, rel)), `Missing dist artifact: ${rel}`);
  }
  for (const slug of slugs) {
    assert(fs.existsSync(path.join(DIST, 'checklists', slug, 'index.html')), `Missing checklist page: /checklists/${slug}/`);
  }
  console.log(`  ✓ Verified sitemap, headers, robots.txt, legal pages, and ${slugs.length} checklist HTML pages`);

  // 4. Verify CLI scripts dry-runs & CSV uniqueness
  execFileSync(process.execPath, [path.join(__dirname, 'generate-post.mjs'), '--dry-run'], {
    cwd: ROOT,
    stdio: 'pipe',
  });
  console.log('  ✓ generate-post.mjs --dry-run passed');

  execFileSync(process.execPath, [path.join(__dirname, 'export-pinterest-csv.mjs')], {
    cwd: ROOT,
    stdio: 'pipe',
  });
  const csvPath = path.join(ROOT, 'generated', 'pinterest-bulk.csv');
  assert(fs.existsSync(csvPath), 'Missing generated/pinterest-bulk.csv');
  const csvLines = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
  assert(csvLines.length === slugs.length + 1, `Expected ${slugs.length + 1} CSV lines, got ${csvLines.length}`);
  const links = new Set();
  for (const line of csvLines.slice(1)) {
    const match = line.match(/https?:\/\/[^,"]+\/checklists\/[^,"]+\//);
    assert(match, `Could not parse Link column in CSV row: ${line}`);
    assert(!links.has(match[0]), `Duplicate Link found in CSV: ${match[0]}`);
    links.add(match[0]);
  }
  console.log(`  ✓ export-pinterest-csv.mjs passed (${links.size} unique pin links)`);

  execFileSync(process.execPath, [path.join(__dirname, 'publish-pinterest-api.mjs'), '--dry-run'], {
    cwd: ROOT,
    stdio: 'pipe',
  });
  console.log('  ✓ publish-pinterest-api.mjs --dry-run passed');

  console.log('\nAll verification checks passed!');
}

main();
