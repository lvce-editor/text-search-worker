import type { SearchResult } from '../SearchResult/SearchResult.ts'

export interface SearchSessionBase {
  readonly cacheKey: string
  readonly query: string
  readonly results: readonly SearchResult[]
}

export interface SearchSession {
  readonly base: SearchSessionBase | undefined
  readonly id: string
}
