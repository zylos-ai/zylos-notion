/**
 * Tests for zylos-notion core logic.
 * Runs with: node --test --experimental-test-module-mocks
 *
 * Uses mock.module to replace @notionhq/client before notion.js loads.
 */

import { describe, it, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// --- Mock @notionhq/client ---
const mockClient = {
  users: { me: mock.fn() },
  search: mock.fn(),
  pages: { retrieve: mock.fn(), create: mock.fn() },
  blocks: { children: { list: mock.fn(), append: mock.fn() } },
  databases: { retrieve: mock.fn(), query: mock.fn() },
};

mock.module('@notionhq/client', {
  namedExports: {
    Client: class {
      constructor() {
        return mockClient;
      }
    },
    isNotionClientError: () => false,
  },
});

// Set env before importing
process.env.NOTION_API_KEY = 'ntn_test_key';

const { testConnection, searchWorkspace, getPage, appendParagraph, createPageUnderPage, chunkText } = await import('./notion.js');

describe('testConnection', () => {
  beforeEach(() => {
    mockClient.users.me.mock.resetCalls();
  });

  it('returns user info', async () => {
    mockClient.users.me.mock.mockImplementation(async () => ({
      id: 'u1', name: 'Test Bot', type: 'bot',
    }));

    const result = await testConnection();
    assert.equal(result.userId, 'u1');
    assert.equal(result.userName, 'Test Bot');
    assert.equal(result.userType, 'bot');
  });
});

describe('searchWorkspace', () => {
  beforeEach(() => {
    mockClient.search.mock.resetCalls();
  });

  it('maps page results', async () => {
    mockClient.search.mock.mockImplementation(async () => ({
      results: [{
        object: 'page', id: 'p1', url: 'https://notion.so/p1',
        last_edited_time: '2026-01-01T00:00:00Z',
        properties: { Name: { type: 'title', title: [{ plain_text: 'My Page' }] } },
      }],
    }));

    const result = await searchWorkspace('test', 5);
    assert.equal(result.total, 1);
    assert.equal(result.results[0].title, 'My Page');
    assert.equal(result.results[0].object, 'page');
  });

  it('maps database results', async () => {
    mockClient.search.mock.mockImplementation(async () => ({
      results: [{
        object: 'database', id: 'db1', url: 'https://notion.so/db1',
        last_edited_time: '2026-01-01T00:00:00Z',
        title: [{ plain_text: 'My DB' }],
      }],
    }));

    const result = await searchWorkspace('db', 5);
    assert.equal(result.results[0].title, 'My DB');
  });
});

describe('getPage', () => {
  beforeEach(() => {
    mockClient.pages.retrieve.mock.resetCalls();
    mockClient.blocks.children.list.mock.resetCalls();
  });

  it('fetches page with blocks', async () => {
    mockClient.pages.retrieve.mock.mockImplementation(async () => ({
      id: 'p1', url: 'https://notion.so/p1',
      created_time: '2026-01-01', last_edited_time: '2026-01-02',
      parent: { type: 'workspace' },
      properties: { title: { type: 'title', title: [{ plain_text: 'Test Page' }] } },
    }));

    mockClient.blocks.children.list.mock.mockImplementation(async () => ({
      results: [
        { type: 'paragraph', paragraph: { rich_text: [{ plain_text: 'Hello world' }] } },
        { type: 'heading_1', heading_1: { rich_text: [{ plain_text: 'Section' }] } },
      ],
      has_more: false, next_cursor: null,
    }));

    const result = await getPage('p1');
    assert.equal(result.title, 'Test Page');
    assert.equal(result.blocks.lines.length, 2);
    assert.equal(result.blocks.lines[0], 'Hello world');
    assert.equal(result.blocks.lines[1], '# Section');
  });

  it('skips blocks when includeBlocks=false', async () => {
    mockClient.pages.retrieve.mock.mockImplementation(async () => ({
      id: 'p1', url: 'https://notion.so/p1',
      created_time: '2026-01-01', last_edited_time: '2026-01-02',
      parent: { type: 'workspace' },
      properties: { title: { type: 'title', title: [{ plain_text: 'No Blocks' }] } },
    }));

    const result = await getPage('p1', { includeBlocks: false });
    assert.equal(result.blocks, undefined);
  });

  it('follows pagination cursors', async () => {
    mockClient.pages.retrieve.mock.mockImplementation(async () => ({
      id: 'p1', url: 'https://notion.so/p1',
      created_time: '2026-01-01', last_edited_time: '2026-01-02',
      parent: { type: 'workspace' },
      properties: { title: { type: 'title', title: [{ plain_text: 'Paginated' }] } },
    }));

    let callCount = 0;
    mockClient.blocks.children.list.mock.mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return {
          results: [{ type: 'paragraph', paragraph: { rich_text: [{ plain_text: 'Page 1' }] } }],
          has_more: true, next_cursor: 'cursor_2',
        };
      }
      return {
        results: [{ type: 'paragraph', paragraph: { rich_text: [{ plain_text: 'Page 2' }] } }],
        has_more: false, next_cursor: null,
      };
    });

    const result = await getPage('p1', { maxBlocks: 200 });
    assert.equal(result.blocks.lines.length, 2);
    assert.deepEqual(result.blocks.lines, ['Page 1', 'Page 2']);
    assert.equal(result.blocks.hasMore, false);
  });
});

describe('appendParagraph', () => {
  beforeEach(() => {
    mockClient.blocks.children.append.mock.resetCalls();
  });

  it('appends text as blocks', async () => {
    mockClient.blocks.children.append.mock.mockImplementation(async () => ({
      results: [{ id: 'b1' }],
    }));

    const result = await appendParagraph('p1', 'Hello');
    assert.equal(result.blockCount, 1);
  });

  it('returns 0 for empty text', async () => {
    const result = await appendParagraph('p1', '');
    assert.equal(result.blockCount, 0);
  });
});

describe('createPageUnderPage', () => {
  beforeEach(() => {
    mockClient.pages.create.mock.resetCalls();
  });

  it('creates page with content', async () => {
    mockClient.pages.create.mock.mockImplementation(async () => ({
      id: 'new1', url: 'https://notion.so/new1',
    }));

    const result = await createPageUnderPage('parent1', 'My Note', 'Some content');
    assert.equal(result.title, 'My Note');
    assert.equal(result.url, 'https://notion.so/new1');

    const callArgs = mockClient.pages.create.mock.calls[0].arguments[0];
    assert.equal(callArgs.children.length, 1);
  });

  it('creates page without content', async () => {
    mockClient.pages.create.mock.mockImplementation(async () => ({
      id: 'new2', url: 'https://notion.so/new2',
    }));

    await createPageUnderPage('parent1', 'Empty Note');
    const callArgs = mockClient.pages.create.mock.calls[0].arguments[0];
    assert.equal(callArgs.children.length, 0);
  });
});

describe('chunkText', () => {
  it('returns single chunk for short text', () => {
    assert.deepEqual(chunkText('hello', 10), ['hello']);
  });

  it('splits at paragraph boundary when possible', () => {
    const text = 'aaa\n\nbbb\n\nccc';
    // maxLen=10: 'aaa\n\nbbb\n\n' — paragraph break at index 8, cut includes \n\n
    const chunks = chunkText(text, 10);
    assert.equal(chunks[0], 'aaa\n\nbbb\n\n');
    assert.equal(chunks[1], 'ccc');
  });

  it('falls back to newline boundary', () => {
    const text = 'aaaa\nbbbb\ncccc';
    // maxLen=11: no \n\n, newline at pos 9, cut at 10 (includes \n)
    const chunks = chunkText(text, 11);
    assert.equal(chunks[0], 'aaaa\nbbbb\n');
    assert.equal(chunks[1], 'cccc');
  });

  it('does not split surrogate pairs', () => {
    // 𝕳 is U+1D573, encoded as surrogate pair \uD835\uDD73
    const text = 'a'.repeat(9) + '𝕳' + 'b'.repeat(5);
    // maxLen=10: offset 10 lands between surrogates of 𝕳 — should step back
    const chunks = chunkText(text, 10);
    assert.ok(!chunks[0].endsWith('\uD835'), 'should not end with high surrogate');
    assert.equal(chunks[0], 'a'.repeat(9));
  });
});
