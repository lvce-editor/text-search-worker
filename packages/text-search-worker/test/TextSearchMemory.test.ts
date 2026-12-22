import { expect, test } from '@jest/globals'
import { RendererWorker } from '@lvce-editor/rpc-registry'
import * as TextSearchMemory from '../src/parts/TextSearchMemory/TextSearchMemory.ts'
import { createTextSearchOptions } from '../test-fixtures/createTextSearchOptions.ts'

const options = createTextSearchOptions()

test('textSearch - uses the completion result API', async () => {
  const completion = { limitHit: true, results: [] }
  using mockRpc = RendererWorker.registerMockRpc({
    'ExtensionHostTextSearch.textSearchMemory2': () => completion,
  })

  await expect(TextSearchMemory.textSearch('memfs', 'memfs://workspace', 'test', options, '/assets')).resolves.toStrictEqual(completion)
  expect(mockRpc.invocations).toStrictEqual([['ExtensionHostTextSearch.textSearchMemory2', 'memfs', 'memfs://workspace', 'test', options, '/assets']])
})

test('textSearch - falls back to the legacy result API', async () => {
  const results = [{ end: 4, lineNumber: 1, start: 0, text: 'test', type: 2 }]
  using mockRpc = RendererWorker.registerMockRpc({
    'ExtensionHostTextSearch.textSearchMemory': () => results,
    'ExtensionHostTextSearch.textSearchMemory2': () => undefined,
  })

  await expect(TextSearchMemory.textSearch('memfs', 'memfs://workspace', 'test', options, '/assets')).resolves.toStrictEqual({
    limitHit: false,
    results,
  })
  expect(mockRpc.invocations).toStrictEqual([
    ['ExtensionHostTextSearch.textSearchMemory2', 'memfs', 'memfs://workspace', 'test', options, '/assets'],
    ['ExtensionHostTextSearch.textSearchMemory', 'memfs', 'memfs://workspace', 'test', options, '/assets'],
  ])
})

test('textSearch - filters memory search results to open editor files', async () => {
  const results = [
    { end: 4, lineNumber: 1, start: 0, text: 'README.md', type: 1 },
    { end: 4, lineNumber: 1, start: 0, text: 'auth', type: 2 },
    { end: 4, lineNumber: 1, start: 0, text: 'unopened.txt', type: 1 },
    { end: 4, lineNumber: 1, start: 0, text: 'auth', type: 2 },
  ]
  const completion = { limitHit: true, results }
  const searchOptions = createTextSearchOptions({
    openEditorUris: ['memfs:///workspace/README.md'],
  })
  using mockRpc = RendererWorker.registerMockRpc({
    'ExtensionHostTextSearch.textSearchMemory2': () => completion,
  })

  await expect(TextSearchMemory.textSearch('memfs', 'memfs:///workspace', 'test', searchOptions, '/assets')).resolves.toStrictEqual({
    limitHit: true,
    results: results.slice(0, 2),
  })
  expect(mockRpc.invocations).toStrictEqual([
    ['ExtensionHostTextSearch.textSearchMemory2', 'memfs', 'memfs:///workspace', 'test', searchOptions, '/assets'],
  ])
})

test('textSearch - filters legacy memory search results to open editor files', async () => {
  const results = [
    { end: 4, lineNumber: 1, start: 0, text: 'README.md', type: 1 },
    { end: 4, lineNumber: 1, start: 0, text: 'auth', type: 2 },
    { end: 4, lineNumber: 1, start: 0, text: 'unopened.txt', type: 1 },
    { end: 4, lineNumber: 1, start: 0, text: 'auth', type: 2 },
  ]
  const searchOptions = createTextSearchOptions({
    openEditorUris: ['memfs:///workspace/README.md'],
  })
  using mockRpc = RendererWorker.registerMockRpc({
    'ExtensionHostTextSearch.textSearchMemory': () => results,
    'ExtensionHostTextSearch.textSearchMemory2': () => undefined,
  })

  await expect(TextSearchMemory.textSearch('memfs', 'memfs:///workspace', 'test', searchOptions, '/assets')).resolves.toStrictEqual({
    limitHit: false,
    results: results.slice(0, 2),
  })
  expect(mockRpc.invocations).toStrictEqual([
    ['ExtensionHostTextSearch.textSearchMemory2', 'memfs', 'memfs:///workspace', 'test', searchOptions, '/assets'],
    ['ExtensionHostTextSearch.textSearchMemory', 'memfs', 'memfs:///workspace', 'test', searchOptions, '/assets'],
  ])
})
