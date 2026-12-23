import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadFontDataUri(relativePath) {
  const fullPath = path.join(ROOT, 'node_modules', relativePath);
  const buffer = fs.readFileSync(fullPath);
  return `data:font/woff2;base64,${buffer.toString('base64')}`;
}

let cachedFontCss = null;

function getFontCss() {
  if (cachedFontCss) return cachedFontCss;
  const fraunces600 = loadFontDataUri('@fontsource/fraunces/files/fraunces-latin-600-normal.woff2');
  const fraunces700 = loadFontDataUri('@fontsource/fraunces/files/fraunces-latin-700-normal.woff2');
  const sans400 = loadFontDataUri('@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2');
  const sans500 = loadFontDataUri('@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff2');
  const sans600 = loadFontDataUri('@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2');
  const sans700 = loadFontDataUri('@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2');

  cachedFontCss = `
    @font-face {
      font-family: 'Fraunces';
      font-style: normal;
      font-weight: 600;
      src: url('${fraunces600}') format('woff2');
    }
    @font-face {
      font-family: 'Fraunces';
      font-style: normal;
      font-weight: 700;
      src: url('${fraunces700}') format('woff2');
    }
    @font-face {
      font-family: 'Plus Jakarta Sans';
      font-style: normal;
      font-weight: 400;
      src: url('${sans400}') format('woff2');
    }
    @font-face {
      font-family: 'Plus Jakarta Sans';
      font-style: normal;
      font-weight: 500;
      src: url('${sans500}') format('woff2');
    }
    @font-face {
      font-family: 'Plus Jakarta Sans';
      font-style: normal;
      font-weight: 600;
      src: url('${sans600}') format('woff2');
    }
    @font-face {
      font-family: 'Plus Jakarta Sans';
      font-style: normal;
      font-weight: 700;
      src: url('${sans700}') format('woff2');
    }
  `;
  return cachedFontCss;
}

export const CATEGORY_THEMES = {
  'home-cleaning': {
    label: 'HOME & CLEANING',
    accent: '#2F5D4E',
    accentDark: '#214237',
    soft: '#E4EFEA',
    highlight: '#C4633E',
    canvas: '#F8F5EE',
  },
  'meal-prep': {
    label: 'MEAL PREP & KITCHEN',
    accent: '#A64B2A',
    accentDark: '#7F381E',
    soft: '#F7E9E2',
    highlight: '#2F5D4E',
    canvas: '#FAF5EE',
  },
  'travel-packing': {
    label: 'TRAVEL & PACKING',
    accent: '#284A69',
    accentDark: '#1C354C',
    soft: '#E5EDF5',
    highlight: '#C4633E',
    canvas: '#F6F5F0',
  },
  'life-organization': {
    label: 'LIFE & MOVING',
    accent: '#4B5533',
    accentDark: '#363E24',
    soft: '#EBF0E0',
    highlight: '#B35331',
    canvas: '#F8F6EE',
  },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(text, maxLen) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.55 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function countTotalItems(data) {
  const sections = Array.isArray(data.checklistSections) ? data.checklistSections : [];
  return sections.reduce((sum, section) => sum + (Array.isArray(section.items) ? section.items.length : 0), 0);
}

function collectPreviewItems(data, limit = 6) {
  const items = [];
  for (const section of data.checklistSections || []) {
    for (const item of section.items || []) {
      items.push({
        text: truncate(item.text, 82),
        section: section.heading,
      });
      if (items.length >= limit) return items;
    }
  }
  return items;
}

function getDomainLabel() {
  const siteUrl = process.env.SITE_URL || 'https://neatlist.rioota48.workers.dev';
  try {
    return new URL(siteUrl).hostname.toUpperCase();
  } catch {
    return 'NEATLIST.RIOOTA48.WORKERS.DEV';
  }
}

export function renderPinV1(data) {
  const theme = CATEGORY_THEMES[data.category] || CATEGORY_THEMES['home-cleaning'];
  const totalItems = countTotalItems(data);
  const previewItems = collectPreviewItems(data, 6);
  const remainingCount = Math.max(0, totalItems - previewItems.length);
  const headline = truncate(data.pinHook || data.title, 54);
  const subhook = truncate(data.pinSubhook || data.seoDescription, 118);
  const badge = esc((data.pinBadge || 'FREE PRINTABLE').toUpperCase());
  const domain = esc(getDomainLabel());
  const headlineSize = headline.length > 34 ? '68px' : headline.length > 26 ? '74px' : '82px';

  const itemRows = previewItems
    .map(
      (item, idx) => `
      <div class="check-row">
        <div class="check-box ${idx === 0 ? 'checked' : ''}">
          ${
            idx === 0
              ? `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`
              : ''
          }
        </div>
        <div class="check-text">${esc(item.text)}</div>
      </div>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    ${getFontCss()}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1000px;
      height: 1500px;
      overflow: hidden;
      background: ${theme.canvas};
      color: #1F2421;
      font-family: 'Plus Jakarta Sans', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: 1000px;
      height: 1500px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 64px 66px 56px;
      background:
        radial-gradient(circle at 90% 8%, ${theme.soft} 0%, transparent 40%),
        radial-gradient(circle at 8% 92%, ${theme.soft} 0%, transparent 38%),
        ${theme.canvas};
    }
    .top-strip {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 18px;
      background: ${theme.accent};
    }
    .header {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding-top: 12px;
    }
    .eyebrow-row {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 26px;
    }
    .eyebrow-line {
      width: 44px;
      height: 2px;
      background: ${theme.accent};
      opacity: 0.45;
    }
    .eyebrow {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: ${theme.accent};
    }
    .headline {
      font-family: 'Fraunces', serif;
      font-weight: 700;
      font-size: ${headlineSize};
      line-height: 1.06;
      letter-spacing: -0.025em;
      color: #1C211E;
      max-width: 850px;
      margin-bottom: 22px;
    }
    .subhook {
      font-size: 26px;
      font-weight: 500;
      line-height: 1.42;
      color: #49524C;
      max-width: 780px;
      margin-bottom: 28px;
    }
    .meta-strip {
      display: inline-flex;
      align-items: center;
      background: ${theme.soft};
      border: 2px solid rgba(31, 36, 33, 0.08);
      border-radius: 999px;
      padding: 12px 28px;
      gap: 20px;
      font-size: 20px;
      font-weight: 700;
      color: ${theme.accentDark};
      letter-spacing: 0.02em;
    }
    .meta-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: ${theme.highlight};
    }
    .card-wrap {
      position: relative;
      margin: 26px 0 22px;
    }
    .card-back {
      position: absolute;
      inset: 14px -12px -14px 14px;
      background: ${theme.soft};
      border-radius: 28px;
      border: 2px solid rgba(31, 36, 33, 0.07);
    }
    .card {
      position: relative;
      background: #FFFFFF;
      border-radius: 28px;
      border: 2px solid #E3DBD0;
      box-shadow: 0 22px 48px rgba(31, 36, 33, 0.08);
      padding: 36px 42px 30px;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 20px;
      border-bottom: 2px solid #EFEAE0;
      margin-bottom: 12px;
    }
    .card-kicker {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: ${theme.accent};
      text-transform: uppercase;
    }
    .badge {
      background: ${theme.highlight};
      color: #FFFFFF;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 8px 18px;
      border-radius: 8px;
    }
    .check-row {
      display: flex;
      align-items: center;
      gap: 20px;
      padding: 15px 0;
      border-bottom: 1.5px solid #F1ECE3;
    }
    .check-row:last-child {
      border-bottom: none;
    }
    .check-box {
      flex: 0 0 32px;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: 3px solid ${theme.accent};
      background: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .check-box.checked {
      background: ${theme.accent};
    }
    .check-text {
      font-size: 24px;
      font-weight: 600;
      line-height: 1.3;
      color: #242A26;
    }
    .card-more {
      margin-top: 16px;
      padding-top: 18px;
      border-top: 2px dashed #DDD4C6;
      text-align: center;
      font-size: 21px;
      font-weight: 700;
      color: ${theme.accent};
      letter-spacing: 0.03em;
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 18px;
      border-top: 2px solid #E3DBD0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: 11px;
      background: ${theme.accent};
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-name {
      font-family: 'Fraunces', serif;
      font-weight: 700;
      font-size: 30px;
      color: #1F2421;
      letter-spacing: -0.02em;
    }
    .domain-pill {
      font-size: 19px;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: #545D57;
    }
  </style>
</head>
<body>
  <div class="canvas">
    <div class="top-strip"></div>

    <div class="header">
      <div class="eyebrow-row">
        <span class="eyebrow-line"></span>
        <span class="eyebrow">${esc(theme.label)}</span>
        <span class="eyebrow-line"></span>
      </div>
      <h1 class="headline">${esc(headline)}</h1>
      <p class="subhook">${esc(subhook)}</p>
      <div class="meta-strip">
        <span>${totalItems} Checkable Tasks</span>
        <span class="meta-dot"></span>
        <span>${esc(data.estimatedTime)}</span>
        <span class="meta-dot"></span>
        <span>Print or Tap Live</span>
      </div>
    </div>

    <div class="card-wrap">
      <div class="card-back"></div>
      <div class="card">
        <div class="card-top">
          <span class="card-kicker">Inside This Checklist</span>
          <span class="badge">${badge}</span>
        </div>
        ${itemRows}
        ${
          remainingCount > 0
            ? `<div class="card-more">+ ${remainingCount} more step-by-step items &amp; tips inside</div>`
            : `<div class="card-more">Full printable PDF &amp; interactive checklist inside</div>`
        }
      </div>
    </div>

    <div class="footer">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FAF8F4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5"/>
          </svg>
        </div>
        <span class="brand-name">NeatList</span>
      </div>
      <span class="domain-pill">${domain}</span>
    </div>
  </div>
</body>
</html>`;
}

export function renderPinV2(data) {
  const theme = CATEGORY_THEMES[data.category] || CATEGORY_THEMES['home-cleaning'];
  const totalItems = countTotalItems(data);
  const headline = truncate(data.pinHook || data.title, 50);
  const domain = esc(getDomainLabel());
  const headlineSize = headline.length > 32 ? '68px' : headline.length > 24 ? '76px' : '84px';

  const hasSchedule = Array.isArray(data.scheduleTable) && data.scheduleTable.length >= 3;
  const rows = hasSchedule
    ? data.scheduleTable.slice(0, 6).map((row) => ({
        tag: truncate(row.block, 18),
        body: truncate(row.task, 64),
        meta: truncate(row.duration, 14),
      }))
    : (data.checklistSections || []).slice(0, 4).map((sec, i) => ({
        tag: `Part ${i + 1}`,
        body: truncate(sec.heading, 64),
        meta: `${(sec.items || []).length} steps`,
      }));

  const gridTitle = hasSchedule ? 'YOUR AT-A-GLANCE SCHEDULE' : 'WHAT IS INCLUDED INSIDE';
  const rowsHtml = rows
    .map(
      (row) => `
      <div class="grid-row">
        <div class="grid-tag">${esc(row.tag)}</div>
        <div class="grid-body">${esc(row.body)}</div>
        <div class="grid-time">${esc(row.meta)}</div>
      </div>`,
    )
    .join('\n');

  const tipsCount = Array.isArray(data.proTips) ? data.proTips.length : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    ${getFontCss()}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1000px;
      height: 1500px;
      overflow: hidden;
      background: #FAF7F1;
      color: #1F2421;
      font-family: 'Plus Jakarta Sans', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      width: 1000px;
      height: 1500px;
      display: flex;
      flex-direction: column;
      background: #FAF7F1;
    }
    .hero-block {
      background: ${theme.accent};
      color: #FAF8F4;
      padding: 56px 68px 88px;
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    .pill-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      margin-bottom: 34px;
    }
    .cat-tag {
      font-size: 19px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: rgba(250, 248, 244, 0.88);
    }
    .save-tag {
      background: rgba(255, 255, 255, 0.16);
      border: 1.5px solid rgba(255, 255, 255, 0.32);
      color: #FFFFFF;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 9px 20px;
      border-radius: 999px;
    }
    .headline {
      font-family: 'Fraunces', serif;
      font-weight: 700;
      font-size: ${headlineSize};
      line-height: 1.05;
      letter-spacing: -0.025em;
      color: #FFFFFF;
      margin-bottom: 20px;
      max-width: 850px;
    }
    .subhook {
      font-size: 26px;
      font-weight: 400;
      line-height: 1.4;
      color: rgba(250, 248, 244, 0.9);
      max-width: 780px;
    }
    .body-area {
      position: relative;
      z-index: 2;
      flex: 1;
      padding: 0 60px 50px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      margin-top: -46px;
    }
    .schedule-card {
      background: #FFFFFF;
      border-radius: 26px;
      border: 2px solid #E2DACE;
      box-shadow: 0 24px 52px rgba(31, 36, 33, 0.1);
      padding: 32px 38px 22px;
    }
    .grid-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 18px;
      border-bottom: 2px solid #EFEAE0;
      margin-bottom: 6px;
    }
    .grid-kicker {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: ${theme.accent};
    }
    .grid-count {
      font-size: 18px;
      font-weight: 700;
      color: ${theme.highlight};
    }
    .grid-row {
      display: grid;
      grid-template-columns: 184px 1fr 112px;
      align-items: center;
      gap: 18px;
      padding: 17px 0;
      border-bottom: 1.5px solid #F1ECE3;
    }
    .grid-row:last-child {
      border-bottom: none;
    }
    .grid-tag {
      background: ${theme.soft};
      color: ${theme.accentDark};
      font-size: 18px;
      font-weight: 700;
      padding: 9px 14px;
      border-radius: 10px;
      text-align: center;
    }
    .grid-body {
      font-size: 23.5px;
      font-weight: 600;
      line-height: 1.3;
      color: #212623;
    }
    .grid-time {
      font-size: 19px;
      font-weight: 700;
      color: #5C655F;
      text-align: right;
    }
    .bonus-bar {
      margin-top: 24px;
      background: ${theme.soft};
      border: 2px solid rgba(31, 36, 33, 0.08);
      border-radius: 20px;
      padding: 22px 34px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .bonus-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .bonus-val {
      font-family: 'Fraunces', serif;
      font-weight: 700;
      font-size: 36px;
      color: ${theme.accentDark};
      line-height: 1;
    }
    .bonus-label {
      font-size: 17px;
      font-weight: 600;
      color: #4D5650;
      letter-spacing: 0.02em;
    }
    .bonus-divider {
      width: 2px;
      height: 48px;
      background: rgba(31, 36, 33, 0.12);
    }
    .cta-line {
      text-align: center;
      font-size: 22px;
      font-weight: 700;
      color: ${theme.accentDark};
      letter-spacing: 0.02em;
      margin: 22px 0 18px;
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 20px;
      border-top: 2px solid #E2DACE;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand-mark {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      background: ${theme.accent};
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .brand-name {
      font-family: 'Fraunces', serif;
      font-weight: 700;
      font-size: 29px;
      color: #1F2421;
    }
    .domain-pill {
      font-size: 19px;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: #545D57;
    }
  </style>
</head>
<body>
  <div class="canvas">
    <div class="hero-block">
      <div class="pill-row">
        <span class="cat-tag">${esc(theme.label)}</span>
        <span class="save-tag">SAVE FOR LATER</span>
      </div>
      <h1 class="headline">${esc(headline)}</h1>
      <p class="subhook">${esc(truncate(data.pinSubhook || data.seoDescription, 110))}</p>
    </div>

    <div class="body-area">
      <div>
        <div class="schedule-card">
          <div class="grid-header">
            <span class="grid-kicker">${gridTitle}</span>
            <span class="grid-count">${esc(data.frequency || 'Printable')}</span>
          </div>
          ${rowsHtml}
        </div>

        <div class="bonus-bar">
          <div class="bonus-item">
            <span class="bonus-val">${totalItems}</span>
            <span class="bonus-label">Checklist Items</span>
          </div>
          <div class="bonus-divider"></div>
          <div class="bonus-item">
            <span class="bonus-val">${esc(data.difficulty || 'Easy')}</span>
            <span class="bonus-label">Effort Level</span>
          </div>
          <div class="bonus-divider"></div>
          <div class="bonus-item">
            <span class="bonus-val">${tipsCount || 4}</span>
            <span class="bonus-label">Practical Tips</span>
          </div>
        </div>

        <div class="cta-line">Tap to get the free printable checklist &amp; interactive tracker →</div>
      </div>

      <div class="footer">
        <div class="brand">
          <div class="brand-mark">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#FAF8F4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5"/>
            </svg>
          </div>
          <span class="brand-name">NeatList</span>
        </div>
        <span class="domain-pill">${domain}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function renderPinHtml(variant, data) {
  if (variant === 'v2') return renderPinV2(data);
  return renderPinV1(data);
}
