import { expect, test } from '@jest/globals'
import * as GetTextSearchRipGrepArgs from '../src/parts/GetTextSearchRipGrepArgs/GetTextSearchRipGrepArgs.ts'

test('getRipGrepArgs - threads', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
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
    'test',
    '.',
  ])
})

test('getRipGrepArgs - isCaseSensitive', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      isCaseSensitive: true,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--case-sensitive',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - context lines', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      contextLines: 2,
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--context',
    '2',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - disabled context lines', () => {
  const args = GetTextSearchRipGrepArgs.getRipGrepArgs({
    contextLines: 0,
    isCaseSensitive: false,
    searchString: 'test',
    threads: 1,
    useRegularExpression: false,
  })

  expect(args).not.toContain('--context')
})

test('getRipGrepArgs - useRegularExpression', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: true,
    }),
  ).toStrictEqual(['--hidden', '--no-require-git', '--smart-case', '--stats', '--json', '--threads', '1', '--ignore-case', '--regexp', 'test', '.'])
})

test('getRipGrepArgs - matchWholeWord', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      isCaseSensitive: false,
      matchWholeWord: true,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--ignore-case',
    '--word-regexp',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - exclude', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      exclude: '.git,node_modules',
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    '!**/.git/**',
    '--glob',
    '!**/node_modules/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - include', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      include: '*.ts, src/**',
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    '*.ts',
    '--glob',
    'src/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - include directory', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      include: 'packages/build',
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    'packages/build',
    '--glob',
    'packages/build/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - explicit paths', () => {
  const result = GetTextSearchRipGrepArgs.getRipGrepArgs({
    isCaseSensitive: false,
    paths: ['src/app.ts', 'README.md'],
    searchString: 'test',
    threads: 1,
    useRegularExpression: false,
  })

  expect(result.slice(-2)).toStrictEqual(['src/app.ts', 'README.md'])
})

test('getRipGrepArgs - default excludes when UseIgnoreFiles is enabled', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      defaultExcludes: ['.git', 'node_modules'],
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useIgnoreFiles: true,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    '!**/.git/**',
    '--glob',
    '!**/node_modules/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - ignores ignore files when UseIgnoreFiles is disabled', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useIgnoreFiles: false,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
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
    'test',
    '.',
  ])
})

test('getRipGrepArgs - merges default excludes and exclude value', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      defaultExcludes: ['.git', 'node_modules'],
      exclude: 'dist,.git',
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    '!**/.git/**',
    '--glob',
    '!**/node_modules/**',
    '--glob',
    '!**/dist/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - preserves search exclude glob patterns', () => {
  expect(
    GetTextSearchRipGrepArgs.getRipGrepArgs({
      defaultExcludes: ['**/excluded', '**/package-lock.json'],
      isCaseSensitive: false,
      searchString: 'test',
      threads: 1,
      useRegularExpression: false,
    }),
  ).toStrictEqual([
    '--hidden',
    '--no-require-git',
    '--smart-case',
    '--stats',
    '--json',
    '--threads',
    '1',
    '--glob',
    '!**/excluded',
    '--glob',
    '!**/excluded/**',
    '--glob',
    '!**/package-lock.json',
    '--glob',
    '!**/package-lock.json/**',
    '--ignore-case',
    '--fixed-strings',
    '--',
    'test',
    '.',
  ])
})

test('getRipGrepArgs - does not expand exclude glob patterns ending in /**', () => {
  const args = GetTextSearchRipGrepArgs.getRipGrepArgs({
    defaultExcludes: ['src/**'],
    isCaseSensitive: false,
    searchString: 'test',
    threads: 1,
    useRegularExpression: false,
  })

  expect(args).toContain('!src/**')
  expect(args).not.toContain('!src/**/**')
})
