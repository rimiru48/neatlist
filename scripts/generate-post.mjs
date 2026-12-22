import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const QUEUE_PATH = path.join(ROOT, 'data', 'keyword-queue.json');
const CONTENT_DIR = path.join(ROOT, 'src', 'content', 'checklists');

const VALID_CATEGORIES = [
  'home-cleaning',
  'meal-prep',
  'travel-packing',
  'life-organization',
];

const ARTICLE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'seoDescription',
    'pinTitle',
    'pinDescription',
    'pinHook',
    'pinSubhook',
    'pinBadge',
    'estimatedTime',
    'frequency',
    'difficulty',
    'bestFor',
    'checklistSections',
    'scheduleTable',
    'proTips',
    'recommendedSupplies',
    'faqs',
    'tags',
    'bodyMarkdown',
  ],
  properties: {
    title: { type: 'string' },
    seoDescription: { type: 'string' },
    pinTitle: { type: 'string' },
    pinDescription: { type: 'string' },
    pinHook: { type: 'string' },
    pinSubhook: { type: 'string' },
    pinBadge: { type: 'string' },
    estimatedTime: { type: 'string' },
    frequency: { type: 'string' },
    difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Thorough'] },
    bestFor: { type: 'string' },
    checklistSections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['heading', 'items'],
        properties: {
          heading: { type: 'string' },
          estimatedMinutes: { type: 'integer' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['text'],
              properties: {
                text: { type: 'string' },
                note: { type: 'string' },
              },
            },
          },
        },
      },
    },
    scheduleTable: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['block', 'task', 'duration'],
        properties: {
          block: { type: 'string' },
          task: { type: 'string' },
          duration: { type: 'string' },
        },
      },
    },
    proTips: { type: 'array', items: { type: 'string' } },
    recommendedSupplies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'why', 'searchQuery'],
        properties: {
          name: { type: 'string' },
          why: { type: 'string' },
          searchQuery: { type: 'string' },
        },
      },
    },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'answer'],
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
        },
      },
    },
    tags: { type: 'array', items: { type: 'string' } },
    bodyMarkdown: { type: 'string' },
  },
};

function parseArgs(argv) {
  const args = { count: 1, dryRun: false, category: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--count' && argv[i + 1]) {
      args.count = Math.max(1, Number.parseInt(argv[i + 1], 10) || 1);
      i += 1;
    } else if (argv[i] === '--dry-run') {
      args.dryRun = true;
    } else if (argv[i] === '--category' && argv[i + 1]) {
      args.category = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function getLeadTargetMonth(now = new Date()) {
  const currentMonth = now.getUTCMonth() + 1; // 1..12
  return ((currentMonth + 2 - 1) % 12) + 1; // 2 months ahead for Pinterest indexing
}

function selectTopics(queue, { count, category }) {
  const leadMonth = getLeadTargetMonth();
  const pending = queue.filter((item) => {
    if (item.status !== 'pending') return false;
    if (category && item.category !== category) return false;
    return true;
  });

  const scored = pending.map((item, index) => {
    const months = Array.isArray(item.targetMonths) ? item.targetMonths : [];
    const seasonalMatch = !item.evergreen && months.includes(leadMonth);
    const priority = seasonalMatch ? 0 : item.evergreen ? 1 : 2;
    return { item, priority, index };
  });

  scored.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.index - b.index));
  return { leadMonth, selected: scored.slice(0, count).map((entry) => entry.item) };
}

function buildPrompt(topic) {
  return `You are the senior editor for NeatList, a practical English lifestyle website publishing printable & interactive checklists for US, UK, Canadian, and Australian Pinterest readers.

Write one complete, genuinely useful, original checklist article matching this assignment:
- Topic: ${topic.topic}
- Primary Keyword: ${topic.primaryKeyword}
- Category: ${topic.category}
- Seasonal/Evergreen Note: ${topic.evergreen ? 'Evergreen year-round guide' : `Seasonal lead-time target months: ${(topic.targetMonths || []).join(', ')}`}

Requirements:
1. Write crisp, natural American English aimed at busy households—zero fluff, zero robotic filler, zero clichés.
2. title: Clear, compelling article headline (max 70 chars). Include "(Printable)" or a clear benefit.
3. seoDescription: Concise summary (120–160 chars) explaining what readers get.
4. pinTitle: Pinterest-searchable title (max 95 chars).
5. pinDescription: Natural Pinterest description (200–420 chars) weaving in the primary keyword plus a clear benefit & call to action.
6. pinHook: Short punchy headline for a 1000x1500 vertical Pin graphic (max 40 chars).
7. pinSubhook: One calm supporting sentence for the Pin graphic (max 100 chars).
8. pinBadge: Short 2-word uppercase badge such as "FREE PRINTABLE", "STEP-BY-STEP", "PACKING GUIDE", or "ROOM-BY-ROOM" (max 18 chars).
9. checklistSections: Provide 4 realistic sections with 4–5 concrete, checkable items per section (16–20 items total). Include short helpful notes on select items.
10. scheduleTable: Provide 4–6 concise time/step blocks (block, task, duration) summarizing the timeline or phases.
11. proTips: 4–5 genuinely practical tips readers wouldn't have thought of immediately.
12. recommendedSupplies: 3–4 everyday helpful tools (name, why, searchQuery for Amazon US search). Never invent prices or fake product links.
13. faqs: 4 concise, genuinely useful Q&As.
14. bodyMarkdown: 300–450 words of practical editorial guidance using ## / ### headings and short bullets. Do NOT repeat the full checklist verbatim and do NOT include frontmatter or YAML.
15. Follow real-world safety/accuracy defaults (e.g., USDA food storage 3–4 days refrigerated, airline lithium battery cabin rules).

Return ONLY valid JSON conforming strictly to the schema.`;
}

function clampString(value, maxLen) {
  const clean = String(value ?? '').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd();
}

function validateArticle(article) {
  if (!article || typeof article !== 'object') {
    throw new Error('LLM output is not a JSON object.');
  }
  const requiredStrings = [
    'title',
    'seoDescription',
    'pinTitle',
    'pinDescription',
    'pinHook',
    'pinSubhook',
    'pinBadge',
    'estimatedTime',
    'frequency',
    'difficulty',
    'bestFor',
    'bodyMarkdown',
  ];
  for (const field of requiredStrings) {
    if (!article[field] || typeof article[field] !== 'string' || !article[field].trim()) {
      throw new Error(`Missing or empty required string field: ${field}`);
    }
  }
  if (!['Easy', 'Moderate', 'Thorough'].includes(article.difficulty)) {
    article.difficulty = 'Easy';
  }
  if (!Array.isArray(article.checklistSections) || article.checklistSections.length < 2) {
    throw new Error('checklistSections must contain at least 2 sections.');
  }
  for (const sec of article.checklistSections) {
    if (!sec.heading || !Array.isArray(sec.items) || sec.items.length < 3) {
      throw new Error(`Section "${sec.heading || 'unknown'}" must have at least 3 checklist items.`);
    }
  }
  if (!Array.isArray(article.proTips) || article.proTips.length < 3) {
    throw new Error('proTips must contain at least 3 items.');
  }
  if (!Array.isArray(article.faqs) || article.faqs.length < 3) {
    throw new Error('faqs must contain at least 3 items.');
  }

  article.seoDescription = clampString(article.seoDescription, 195);
  article.pinTitle = clampString(article.pinTitle, 100);
  article.pinDescription = clampString(article.pinDescription, 500);
  article.pinHook = clampString(article.pinHook, 78);
  article.pinSubhook = clampString(article.pinSubhook, 138);
  article.pinBadge = clampString(article.pinBadge, 30);
  return article;
}

async function generateWithGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing. Set it in your environment or GitHub Secrets.');
  }
  const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ARTICLE_JSON_SCHEMA,
    },
  });
  const text = interaction.output_text;
  if (!text) {
    throw new Error('Gemini Interactions API returned empty output_text.');
  }
  return JSON.parse(text);
}

async function generateWithOpenAI(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is missing. Set it in your environment or GitHub Secrets.');
  }
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.65,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You output strictly valid JSON matching the requested schema.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${body}`);
  }
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI API returned empty message content.');
  }
  return JSON.parse(content);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.category && !VALID_CATEGORIES.includes(args.category)) {
    throw new Error(`Invalid category "${args.category}". Expected one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  const { leadMonth, selected } = selectTopics(queue, args);

  if (selected.length === 0) {
    console.log('No pending topics remain in data/keyword-queue.json.');
    return;
  }

  console.log(
    `Target seasonal lead month: ${leadMonth} (2 months ahead). Selected ${selected.length} topic(s):`,
  );
  for (const topic of selected) {
    console.log(`  - [${topic.category}] ${topic.slug} :: "${topic.topic}" (evergreen=${Boolean(topic.evergreen)})`);
  }

  if (args.dryRun) {
    console.log('Dry run complete — no LLM calls made and no files modified.');
    return;
  }

  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  const todayIso = new Date().toISOString().slice(0, 10);

  for (const topic of selected) {
    console.log(`\nGenerating "${topic.slug}" via ${provider}...`);
    const prompt = buildPrompt(topic);
    const rawArticle =
      provider === 'openai'
        ? await generateWithOpenAI(prompt)
        : await generateWithGemini(prompt);
    const article = validateArticle(rawArticle);

    const frontmatter = {
      title: article.title,
      seoDescription: article.seoDescription,
      category: topic.category,
      publishedAt: todayIso,
      updatedAt: todayIso,
      pinTitle: article.pinTitle,
      pinDescription: article.pinDescription,
      pinHook: article.pinHook,
      pinSubhook: article.pinSubhook,
      pinBadge: article.pinBadge,
      estimatedTime: article.estimatedTime,
      frequency: article.frequency,
      difficulty: article.difficulty,
      bestFor: article.bestFor,
      checklistSections: article.checklistSections,
      scheduleTable: Array.isArray(article.scheduleTable) ? article.scheduleTable : [],
      proTips: article.proTips,
      recommendedSupplies: Array.isArray(article.recommendedSupplies)
        ? article.recommendedSupplies
        : [],
      faqs: article.faqs,
      tags: Array.isArray(article.tags) ? article.tags : [topic.primaryKeyword],
      pinVariants: ['v1', 'v2'],
    };

    const markdown = matter.stringify(`${article.bodyMarkdown.trim()}\n`, frontmatter);
    const outPath = path.join(CONTENT_DIR, `${topic.slug}.md`);
    fs.writeFileSync(outPath, markdown, 'utf8');
    console.log(`  ✓ Wrote ${path.relative(ROOT, outPath)}`);

    const queueEntry = queue.find((item) => item.slug === topic.slug);
    if (queueEntry) {
      queueEntry.status = 'published';
      queueEntry.publishedAt = todayIso;
    }
    fs.writeFileSync(QUEUE_PATH, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');

    execFileSync(process.execPath, [path.join(__dirname, 'render-pins.mjs'), '--slug', topic.slug, '--force'], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }

  console.log('\nGeneration pipeline complete.');
}

main().catch((err) => {
  console.error('generate-post failed:', err.message || err);
  process.exit(1);
});
