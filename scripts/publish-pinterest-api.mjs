import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'checklists');
const LEDGER_PATH = path.join(ROOT, 'data', 'pinterest-published.json');

const SITE_URL = (process.env.SITE_URL || 'https://neatlist.rioota48.workers.dev').replace(/\/+$/, '');
const BOARD_ENV_MAP = {
  'home-cleaning': 'PINTEREST_BOARD_HOME_CLEANING',
  'meal-prep': 'PINTEREST_BOARD_MEAL_PREP',
  'travel-packing': 'PINTEREST_BOARD_TRAVEL_PACKING',
  'life-organization': 'PINTEREST_BOARD_LIFE_ORGANIZATION',
};

function parseArgs(argv) {
  return {
    dryRun: argv.includes('--dry-run'),
    variant: argv.includes('--variant') ? argv[argv.indexOf('--variant') + 1] || 'v2' : 'v2',
  };
}

async function refreshAccessToken() {
  const refreshToken = process.env.PINTEREST_REFRESH_TOKEN;
  const appId = process.env.PINTEREST_APP_ID;
  const appSecret = process.env.PINTEREST_APP_SECRET;
  if (!refreshToken || !appId || !appSecret) {
    return null;
  }

  const basicAuth = Buffer.from(`${appId}:${appSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    continuous_refresh: 'true',
  });

  const res = await fetch('https://api.pinterest.com/v5/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Pinterest token refresh failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (data.access_token) {
    console.log('✓ Refreshed Pinterest OAuth access token (60-day continuous refresh cycle).');
  }
  return data.access_token || null;
}

async function main() {
  const { dryRun, variant } = parseArgs(process.argv.slice(2));
  const ledger = JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8'));
  ledger.published = ledger.published || {};

  const files = fs
    .readdirSync(CONTENT_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort();

  const pending = [];
  for (const file of files) {
    const id = file.replace(/\.md$/, '');
    const key = `${id}:${variant}`;
    if (ledger.published[key]) continue;

    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const { data } = matter(raw);
    const boardEnv = BOARD_ENV_MAP[data.category];
    const boardId = boardEnv ? process.env[boardEnv] || '' : '';

    pending.push({
      id,
      key,
      category: data.category,
      boardEnv,
      boardId,
      title: String(data.pinTitle || data.title || '').slice(0, 100),
      description: String(data.pinDescription || data.seoDescription || '').slice(0, 500),
      link: `${SITE_URL}/checklists/${id}/`,
      imageUrl: `${SITE_URL}/pins/${id}-${variant}.png`,
    });
  }

  console.log(
    `Pinterest API v5 publisher (variant=${variant}): ${pending.length} unpublished pin(s) found.`,
  );
  console.log(
    'Note: New Pinterest apps start in Trial Access (sandboxed — Pins are only visible to you). Upgrade to Standard Access (with OAuth screen-recording video) before relying on public API publishing.',
  );

  if (dryRun) {
    for (const item of pending) {
      console.log(
        `  [DRY-RUN] POST /v5/pins -> ${item.key} (board env ${item.boardEnv}=${item.boardId ? 'set' : 'unset'})`,
      );
      console.log(`            image=${item.imageUrl} link=${item.link}`);
    }
    return;
  }

  let accessToken = process.env.PINTEREST_ACCESS_TOKEN || '';
  if (!accessToken) {
    accessToken = (await refreshAccessToken()) || '';
  }
  if (!accessToken) {
    console.error(
      'Missing PINTEREST_ACCESS_TOKEN (or refresh credentials). Use RSS auto-publish in Phase 1, or set credentials after Standard Access approval.',
    );
    process.exit(1);
  }

  for (const item of pending) {
    if (!item.boardId) {
      console.log(`  ↷ Skipping ${item.key}: ${item.boardEnv} is not set.`);
      continue;
    }

    const res = await fetch('https://api.pinterest.com/v5/pins', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        board_id: item.boardId,
        title: item.title,
        description: item.description,
        link: item.link,
        media_source: {
          source_type: 'image_url',
          url: item.imageUrl,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`POST /v5/pins failed for ${item.key} (${res.status}): ${errText}`);
    }

    const result = await res.json();
    ledger.published[item.key] = {
      pinId: result.id || 'unknown',
      publishedAt: new Date().toISOString(),
      boardId: item.boardId,
    };
    fs.writeFileSync(LEDGER_PATH, `${JSON.stringify(ledger, null, 2)}\n`, 'utf8');
    console.log(`  ✓ Published ${item.key} (Pin ID: ${result.id})`);
  }
}

main().catch((err) => {
  console.error('publish-pinterest-api failed:', err.message || err);
  process.exit(1);
});
