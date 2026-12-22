import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
import { buildPinterestRssXml } from '../lib/rss';

export const GET: APIRoute = async () => {
  const entries = await getCollection('checklists');
  const xml = buildPinterestRssXml({
    title: `${SITE.name} — Printable Checklists`,
    description: SITE.description,
    feedPath: '/rss.xml',
    entries,
  });

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
