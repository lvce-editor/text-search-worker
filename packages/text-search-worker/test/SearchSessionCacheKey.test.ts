import { expect, test } from '@jest/globals'
import { getSearchSessionCacheKey } from '../src/parts/SearchSessionCacheKey/SearchSessionCacheKey.ts'
import { createTextSearchOptions } from '../test-fixtures/createTextSearchOptions.ts'

test('getSearchSessionCacheKey - literal file search', () => {
  const options = createTextSearchOptions()
  expect(getSearchSessionCacheKey('file', 'file:///test', options)).toBeDefined()
  expect(getSearchSessionCacheKey('', '/test', options)).toBeDefined()
})

test('getSearchSessionCacheKey - does not depend on the query', () => {
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ query: 'a' }))).toBe(
    getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ query: 'ab' })),
  )
})

test('getSearchSessionCacheKey - depends on other options', () => {
  const key = getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions())
  expect(getSearchSessionCacheKey('file', 'file:///other', createTextSearchOptions())).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ include: '*.ts' }))).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ exclude: 'dist' }))).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ isCaseSensitive: true }))).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ defaultExcludes: ['node_modules'] }))).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ useIgnoreFiles: false }))).not.toBe(key)
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ openEditorUris: ['file:///test/a.txt'] }))).not.toBe(key)
})

test('getSearchSessionCacheKey - unsupported searches', () => {
  expect(getSearchSessionCacheKey('memfs', 'memfs:///test', createTextSearchOptions())).toBeUndefined()
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ useRegularExpression: true }))).toBeUndefined()
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ matchWholeWord: true }))).toBeUndefined()
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ contextLines: 2 }))).toBeUndefined()
  expect(getSearchSessionCacheKey('file', 'file:///test', createTextSearchOptions({ usePullBasedSearch: true }))).toBeUndefined()
})
