import { getClient, withRetry } from './client.js';

function plainText(rich = []) {
  if (!Array.isArray(rich)) return '';
  return rich.map((item) => item?.plain_text || '').join('');
}

function titleFromPage(page) {
  const props = page?.properties || {};
  for (const value of Object.values(props)) {
    if (value?.type === 'title') {
      const text = plainText(value.title);
      if (text) return text;
    }
  }
  return 'Untitled';
}

function titleFromDatabase(database) {
  const text = plainText(database?.title || []);
  return text || 'Untitled Database';
}

function summarizeBlock(block) {
  const type = block?.type;
  if (!type) return '';

  const withRichText = [
    'paragraph',
    'heading_1',
    'heading_2',
    'heading_3',
    'bulleted_list_item',
    'numbered_list_item',
    'to_do',
    'toggle',
    'quote',
    'callout',
    'code',
  ];

  if (withRichText.includes(type)) {
    const text = plainText(block[type]?.rich_text || []);
    if (!text) return '';
    if (type === 'heading_1') return `# ${text}`;
    if (type === 'heading_2') return `## ${text}`;
    if (type === 'heading_3') return `### ${text}`;
    if (type === 'bulleted_list_item') return `- ${text}`;
    if (type === 'numbered_list_item') return `1. ${text}`;
    if (type === 'to_do') return `${block[type]?.checked ? '[x]' : '[ ]'} ${text}`;
    if (type === 'quote') return `> ${text}`;
    return text;
  }

  if (type === 'divider') return '---';
  if (type === 'child_page') return `[[${block.child_page?.title || 'Untitled'}]]`;
  if (type === 'bookmark') return block.bookmark?.url || '';

  return '';
}

function mapSearchResult(item) {
  if (item.object === 'page') {
    return {
      object: 'page',
      id: item.id,
      title: titleFromPage(item),
      url: item.url,
      lastEditedTime: item.last_edited_time,
    };
  }

  if (item.object === 'database') {
    return {
      object: 'database',
      id: item.id,
      title: titleFromDatabase(item),
      url: item.url,
      lastEditedTime: item.last_edited_time,
    };
  }

  return {
    object: item.object,
    id: item.id || '',
    title: 'Unsupported object',
    url: item.url || '',
    lastEditedTime: item.last_edited_time || null,
  };
}

async function listBlockTexts(blockId, maxBlocks = 100) {
  const notion = getClient();
  const response = await withRetry(() =>
    notion.blocks.children.list({
      block_id: blockId,
      page_size: maxBlocks,
    })
  );

  return {
    hasMore: response.has_more,
    nextCursor: response.next_cursor,
    lines: response.results.map(summarizeBlock).filter(Boolean),
  };
}

export async function testConnection() {
  const notion = getClient();
  const me = await withRetry(() => notion.users.me());
  return {
    userId: me.id,
    userName: me.name,
    userType: me.type,
  };
}

export async function searchWorkspace(query, limit = 10) {
  const notion = getClient();
  const response = await withRetry(() =>
    notion.search({
      ...(query ? { query } : {}),
      page_size: limit,
    })
  );

  return {
    total: response.results.length,
    results: response.results.map(mapSearchResult),
  };
}

export async function getPage(pageId, options = {}) {
  const notion = getClient();
  const includeBlocks = options.includeBlocks !== false;
  const maxBlocks = Number.isInteger(options.maxBlocks) ? options.maxBlocks : 100;

  const page = await withRetry(() => notion.pages.retrieve({ page_id: pageId }));
  const result = {
    id: page.id,
    title: titleFromPage(page),
    url: page.url,
    createdTime: page.created_time,
    lastEditedTime: page.last_edited_time,
    parent: page.parent,
    properties: page.properties,
  };

  if (!includeBlocks) return result;

  const blocks = await listBlockTexts(pageId, maxBlocks);
  return {
    ...result,
    blocks,
  };
}

export async function queryDatabase(databaseId, limit = 10) {
  const notion = getClient();
  const response = await withRetry(() =>
    notion.databases.query({
      database_id: databaseId,
      page_size: limit,
    })
  );

  return {
    total: response.results.length,
    pages: response.results.map((page) => ({
      id: page.id,
      title: titleFromPage(page),
      url: page.url,
      createdTime: page.created_time,
      lastEditedTime: page.last_edited_time,
    })),
  };
}

export async function createPageUnderPage(parentPageId, title, content = '') {
  const notion = getClient();

  const children = content
    ? [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content,
                },
              },
            ],
          },
        },
      ]
    : [];

  const page = await withRetry(() =>
    notion.pages.create({
      parent: { page_id: parentPageId },
      properties: {
        title: {
          title: [
            {
              type: 'text',
              text: {
                content: title,
              },
            },
          ],
        },
      },
      children,
    })
  );

  return {
    id: page.id,
    url: page.url,
    title,
  };
}

async function getDatabaseTitleProperty(databaseId) {
  const notion = getClient();
  const database = await withRetry(() => notion.databases.retrieve({ database_id: databaseId }));
  const entries = Object.entries(database.properties || {});
  const titleEntry = entries.find(([, value]) => value?.type === 'title');
  if (!titleEntry) {
    throw new Error('No title property found in database');
  }
  return titleEntry[0];
}

export async function createPageInDatabase(databaseId, title, content = '') {
  const notion = getClient();
  const titleProperty = await getDatabaseTitleProperty(databaseId);

  const children = content
    ? [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content,
                },
              },
            ],
          },
        },
      ]
    : [];

  const page = await withRetry(() =>
    notion.pages.create({
      parent: { database_id: databaseId },
      properties: {
        [titleProperty]: {
          title: [
            {
              type: 'text',
              text: {
                content: title,
              },
            },
          ],
        },
      },
      children,
    })
  );

  return {
    id: page.id,
    url: page.url,
    title,
  };
}

export async function appendParagraph(pageId, text) {
  const notion = getClient();
  const response = await withRetry(() =>
    notion.blocks.children.append({
      block_id: pageId,
      children: [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: text,
                },
              },
            ],
          },
        },
      ],
    })
  );

  return {
    blockCount: response.results.length,
  };
}
