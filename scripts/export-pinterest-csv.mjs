import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'checklists');
const OUTPUT_PATH = path.join(ROOT, 'generated', 'pinterest-bulk.csv');

const SITE_URL = (process.env.SITE_URL || 'https://neatlist.rioota48.workers.dev').replace(/\/+$/, '');

const BOARD_NAMES = {
  'home-cleaning': 'Cleaning Schedules & Home Reset Checklists',
  'meal-prep': 'Meal Prep Checklists & Kitchen Routines',
  'travel-packing': 'Packing Lists & Travel Checklists',
  'life-organization': 'Moving & Life Organization Checklists',
};

function csvEscape(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function main() {
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });

  const files = fs
    .readdirSync(CONTENT_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort();

  const header = [
    'Title',
    'Media URL',
    'Pinterest board',
    'Thumbnail',
    'Description',
    'Link',
    'Publish date',
    'Keywords',
  ];

  const rows = [header.join(',')];
  const seenLinks = new Set();
  const baseDate = new Date();
  baseDate.setUTCHours(14, 0, 0, 0); // 9am EST / 10am EDT default slot

  let offsetDays = 1;
  for (const file of files) {
    const id = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const { data } = matter(raw);
    const link = `${SITE_URL}/checklists/${id}/`;

    // Pinterest Bulk CSV rejects duplicate Link URLs within the same upload file
    if (seenLinks.has(link)) {
      continue;
    }
    seenLinks.add(link);

    const v2Path = path.join(ROOT, 'public', 'pins', `${id}-v2.png`);
    const variant = fs.existsSync(v2Path) ? 'v2' : 'v1';
    const mediaUrl = `${SITE_URL}/pins/${id}-${variant}.png`;
    const publishDate = new Date(baseDate.getTime() + offsetDays * 86400_000);
    offsetDays += 1;

    const title = String(data.pinTitle || data.title || '').slice(0, 100);
    const description = String(data.pinDescription || data.seoDescription || '').slice(0, 500);
    const board = BOARD_NAMES[data.category] || 'Printable Checklists';
    const keywords = Array.isArray(data.tags) ? data.tags.join(', ') : '';

    rows.push(
      [
        title,
        mediaUrl,
        board,
        '',
        description,
        link,
        publishDate.toISOString(),
        keywords,
      ]
        .map(csvEscape)
        .join(','),
    );
  }

  fs.writeFileSync(OUTPUT_PATH, `${rows.join('\n')}\n`, 'utf8');
  console.log(`Exported ${rows.length - 1} unique pin row(s) to ${path.relative(ROOT, OUTPUT_PATH)}`);
}

main();
