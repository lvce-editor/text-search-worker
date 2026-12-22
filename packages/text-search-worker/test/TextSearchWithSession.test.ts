import { beforeEach, expect, jest, test } from '@jest/globals'
import type { SearchResult } from '../src/parts/SearchResult/SearchResult.ts'
import type { TextSearchCompletionResult } from '../src/parts/TextSearchCompletionResult/TextSearchCompletionResult.ts'
import type { TextSearchProvider } from '../src/parts/TextSearchProvider/TextSearchProvider.ts'
import { createSearchSession, disposeSearchSession, reset } from '../src/parts/SearchSessions/SearchSessions.ts'
import { textSearch } from '../src/parts/TextSearch/TextSearch.ts'
import { set } from '../src/parts/TextSearchProviders/TextSearchProviders.ts'
import { createTextSearchOptions } from '../test-fixtures/createTextSearchOptions.ts'

const root = 'file:///test'

const lines = ['const file = 1', 'console.log(file)', 'const fileUrl = 2']

// minimal ripgrep emulation for short lines, see RefineSearchResults.test.ts for a complete one
const fakeSearch = (query: string): readonly SearchResult[] => {
  const results: SearchResult[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] + '\n'
    let index = line.toLowerCase().indexOf(query.toLowerCase())
    while (index !== -1) {
      results.push({
        end: index + query.length,
        endColumnIndex: index + query.length,
        lineNumber: i + 1,
        rowIndex: i,
        start: index,
        startColumnIndex: index,
        text: line,
        type: 2,
      })
      index = line.toLowerCase().indexOf(query.toLowerCase(), index + query.length)
    }
  }
  return results.length > 0 ? [{ end: 0, lineNumber: 0, start: 0, text: '/a.ts', type: 1 }, ...results] : []
}

const provider = jest.fn<TextSearchProvider>(async (scheme, root, query): Promise<TextSearchCompletionResult> => {
  return {
    limitHit: false,
    results: fakeSearch(query),
  }
})

beforeEach(() => {
  reset()
  provider.mockClear()
  set({ file: provider })
})

const search = (query: string, overrides: Parameters<typeof createTextSearchOptions>[0] = {}): Promise<TextSearchCompletionResult> => {
  return textSearch(root, query, createTextSearchOptions({ query, root, scheme: 'file', searchSessionId: 'session-1', ...overrides }), '')
}

test('refines results of the previous search when typing another character', async () => {
  await search('file')
  expect(provider).toHaveBeenCalledTimes(1)
  const result = await search('fileu')
  expect(provider).toHaveBeenCalledTimes(1)
  expect(result).toStrictEqual({ limitHit: false, results: fakeSearch('fileu') })
  const result2 = await search('fileur')
  expect(provider).toHaveBeenCalledTimes(1)
  expect(result2).toStrictEqual({ limitHit: false, results: fakeSearch('fileur') })
})

test('searches again when the query is not an extension of the previous query', async () => {
  await search('file')
  await search('fil')
  expect(provider).toHaveBeenCalledTimes(2)
  await search('const')
  expect(provider).toHaveBeenCalledTimes(3)
})

test('searches again for the same query', async () => {
  await search('file')
  await search('file')
  expect(provider).toHaveBeenCalledTimes(2)
})

test('searches again when options change', async () => {
  await search('file')
  await search('fileu', { include: '*.ts' })
  expect(provider).toHaveBeenCalledTimes(2)
})

test('does not refine regular expression searches', async () => {
  await search('file', { useRegularExpression: true })
  await search('fileu', { useRegularExpression: true })
  expect(provider).toHaveBeenCalledTimes(2)
})

test('does not refine when the limit was hit', async () => {
  provider.mockResolvedValueOnce({ limitHit: true, results: fakeSearch('file') })
  await search('file')
  await search('fileu')
  expect(provider).toHaveBeenCalledTimes(2)
})

test('does not refine without session', async () => {
  await textSearch(root, 'file', createTextSearchOptions({ scheme: 'file' }), '')
  await textSearch(root, 'fileu', createTextSearchOptions({ scheme: 'file' }), '')
  expect(provider).toHaveBeenCalledTimes(2)
})

test('sessions are independent', async () => {
  await search('file')
  await search('fileu', { searchSessionId: 'session-2' })
  expect(provider).toHaveBeenCalledTimes(2)
})

test('disposed session does not refine', async () => {
  createSearchSession('session-1')
  await search('file')
  disposeSearchSession('session-1')
  await search('fileu')
  expect(provider).toHaveBeenCalledTimes(2)
})

test('session disposed during search does not keep results', async () => {
  const { promise: searchPromise, resolve } = Promise.withResolvers<TextSearchCompletionResult>()
  provider.mockReturnValueOnce(searchPromise)
  const promise = search('file')
  disposeSearchSession('session-1')
  resolve({ limitHit: false, results: fakeSearch('file') })
  await promise
  await search('fileu')
  expect(provider).toHaveBeenCalledTimes(2)
})

test('only keeps a limited number of sessions', async () => {
  await search('file')
  for (let i = 0; i < 20; i++) {
    createSearchSession(`other-${i}`)
  }
  await search('fileu')
  expect(provider).toHaveBeenCalledTimes(2)
})
