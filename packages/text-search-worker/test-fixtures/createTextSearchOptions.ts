import type { TextSearchOptions } from '../src/parts/TextSearchOptions/TextSearchOptions.ts'

export const createTextSearchOptions = (overrides: Readonly<Partial<TextSearchOptions>> = {}): TextSearchOptions => ({
  assetDir: '',
  exclude: '',
  flags: 0,
  include: '',
  isCaseSensitive: false,
  limit: 0,
  matchWholeWord: false,
  query: '',
  root: '',
  scheme: '',
  threads: 1,
  usePullBasedSearch: false,
  useRegularExpression: false,
  ...overrides,
})
