import { expect, test, jest } from '@jest/globals'
import { RendererWorker } from '@lvce-editor/rpc-registry'
import * as TextSearchNode from '../src/parts/TextSearchNode/TextSearchNode.ts'
import * as TextSearchResultType from '../src/parts/TextSearchResultType/TextSearchResultType.ts'
import { createTextSearchOptions } from '../test-fixtures/createTextSearchOptions.ts'

test('textSearch - error', async () => {
  RendererWorker.registerMockRpc({
    'SearchProcess.invoke': () => {
      throw new TypeError('x is not a function')
    },
  })

  await expect(TextSearchNode.textSearch('', '/test', 'abc', createTextSearchOptions())).rejects.toThrow(new TypeError('x is not a function'))
})

test('textSearch', async () => {
  const handler = jest.fn(() => ({
    limitHit: false,
    results: [
      {
        end: 0,
        lineNumber: 0,
        start: 0,
        text: './index.txt',
        type: TextSearchResultType.File,
      },
      {
        end: 0,
        lineNumber: 0,
        start: 0,
        text: '    <title>Document</title>\n',
        type: TextSearchResultType.Match,
      },
    ],
  }))
  using mockRpc = RendererWorker.registerMockRpc({
    'SearchProcess.invoke': handler,
  })

  expect(await TextSearchNode.textSearch('', '/test', 'abc', createTextSearchOptions())).toStrictEqual({
    limitHit: false,
    results: [
      {
        end: 0,
        lineNumber: 0,
        start: 0,
        text: './index.txt',
        type: TextSearchResultType.File,
      },
      {
        end: 0,
        lineNumber: 0,
        start: 0,
        text: '    <title>Document</title>\n',
        type: TextSearchResultType.Match,
      },
    ],
  })
  expect(mockRpc.invocations).toStrictEqual([
    [
      'SearchProcess.invoke',
      'TextSearch.search',
      {
        ripGrepArgs: [
          '--hidden',
          '--no-require-git',
          '--smart-case',
          '--stats',
          '--json',
          '--threads',
          '1',
          '--ignore-case',
          '--fixed-strings',
          '--',
          'abc',
          '.',
        ],
        searchDir: '/test',
      },
    ],
  ])
})

test('textSearch - returns no results when only open editors is enabled without file editors', async () => {
  const handler = jest.fn()
  using mockRpc = RendererWorker.registerMockRpc({
    'SearchProcess.invoke': handler,
  })

  await expect(TextSearchNode.textSearch('', '/test', 'abc', createTextSearchOptions({ openEditorUris: [] }))).resolves.toStrictEqual({
    limitHit: false,
    results: [],
  })
  expect(mockRpc.invocations).toStrictEqual([])
})

test('textSearch - limits results to open editors inside the workspace', async () => {
  const handler = jest.fn(() => ({
    limitHit: false,
    results: [],
  }))
  using mockRpc = RendererWorker.registerMockRpc({
    'SearchProcess.invoke': handler,
  })

  await expect(
    TextSearchNode.textSearch(
      '',
      '/test',
      'abc',
      createTextSearchOptions({
        openEditorUris: ['file:///test/src/app.ts', 'file:///outside/app.ts'],
      }),
    ),
  ).resolves.toStrictEqual({
    limitHit: false,
    results: [],
  })
  expect(mockRpc.invocations).toStrictEqual([
    [
      'SearchProcess.invoke',
      'TextSearch.search',
      {
        ripGrepArgs: [
          '--hidden',
          '--no-require-git',
          '--smart-case',
          '--stats',
          '--json',
          '--threads',
          '1',
          '--ignore-case',
          '--fixed-strings',
          '--',
          'abc',
          'src/app.ts',
        ],
        searchDir: '/test',
      },
    ],
  ])
})

test('textSearch - pull based (file scheme)', async () => {
  const handler = jest.fn(() => undefined)
  using mockRpc = RendererWorker.registerMockRpc({
    'SearchProcess.invoke': handler,
  })

  const result = await TextSearchNode.textSearch(
    'file',
    '/test',
    'abc',
    createTextSearchOptions({
      defaultExcludes: [],
      exclude: '',
      isCaseSensitive: false,
      threads: 1,
      useIgnoreFiles: false,
      usePullBasedSearch: true,
      useRegularExpression: false,
    }),
    undefined,
    undefined,
    'search-1',
  )

  expect(result).toStrictEqual({
    limitHit: false,
    results: [],
  })
  expect(mockRpc.invocations).toStrictEqual([
    [
      'SearchProcess.invoke',
      'TextSearch.searchPull',
      {
        ripGrepArgs: [
          '--hidden',
          '--no-require-git',
          '--smart-case',
          '--stats',
          '--json',
          '--threads',
          '1',
          '--no-ignore',
          '--ignore-case',
          '--fixed-strings',
          '--',
          'abc',
          '.',
        ],
        searchDir: '/test',
        searchId: 'search-1',
        uid: undefined,
      },
    ],
  ])
})
