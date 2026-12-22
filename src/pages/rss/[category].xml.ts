import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { CATEGORIES, SITE, type CategoryMeta } from '../../config/site';
import { buildPinterestRssXml } from '../../lib/rss';

export const getStaticPaths: GetStaticPaths = () => {
  return CATEGORIES.map((category) => ({
    params: { category: category.id },
    props: { category },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const category = props.category as CategoryMeta;
  const entries = (await getCollection('checklists')).filter(
    (entry) => entry.data.category === category.id,
  );

  const xml = buildPinterestRssXml({
    title: `${SITE.name} — ${category.name}`,
    description: category.description,
    feedPath: category.rssPath,
    entries,
  });

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
