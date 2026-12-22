import fs from 'node:fs';
import path from 'node:path';
import type { CollectionEntry } from 'astro:content';
import { SITE } from '../config/site';

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getPinFileSize(id: string): number {
  const pinPath = path.join(process.cwd(), 'public', 'pins', `${id}-v1.png`);
  try {
    const stat = fs.statSync(pinPath);
    return stat.size > 0 ? stat.size : 1024;
  } catch {
    throw new Error(`Missing required Pinterest pin image for RSS feed: ${pinPath}`);
  }
}

export interface BuildRssOptions {
  title: string;
  description: string;
  feedPath: string;
  entries: CollectionEntry<'checklists'>[];
}

export function buildPinterestRssXml({
  title,
  description,
  feedPath,
  entries,
}: BuildRssOptions): string {
  const sorted = [...entries].sort(
    (a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime(),
  );
  const feedUrl = `${SITE.url}${feedPath.startsWith('/') ? feedPath : `/${feedPath}`}`;
  const lastBuildDate =
    sorted.length > 0 ? sorted[0].data.publishedAt.toUTCString() : new Date().toUTCString();

  const itemsXml = sorted
    .map((entry) => {
      const link = `${SITE.url}/checklists/${entry.id}/`;
      const pinImageUrl = `${SITE.url}/pins/${entry.id}-v1.png`;
      const fileSizeBytes = getPinFileSize(entry.id);
      const pinTitle = entry.data.pinTitle.slice(0, 100);
      const pinDescription = entry.data.pinDescription.slice(0, 500);
      const pubDate = entry.data.publishedAt.toUTCString();

      return `    <item>
      <title>${escapeXml(pinTitle)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category>${escapeXml(entry.data.category)}</category>
      <description>${escapeXml(pinDescription)}</description>
      <media:content url="${escapeXml(pinImageUrl)}" type="image/png" medium="image" width="1000" height="1500" />
      <enclosure url="${escapeXml(pinImageUrl)}" type="image/png" length="${fileSizeBytes}" />
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(SITE.url)}/</link>
    <description>${escapeXml(description)}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;
}
