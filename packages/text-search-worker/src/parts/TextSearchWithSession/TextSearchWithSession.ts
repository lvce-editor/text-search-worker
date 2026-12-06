import type { TextSearchCompletionResult } from '../TextSearchCompletionResult/TextSearchCompletionResult.ts'
import type { TextSearchOptions } from '../TextSearchOptions/TextSearchOptions.ts'
import type { TextSearchProvider } from '../TextSearchProvider/TextSearchProvider.ts'
import * as RefineSearchResults from '../RefineSearchResults/RefineSearchResults.ts'
import * as SearchSessionCacheKey from '../SearchSessionCacheKey/SearchSessionCacheKey.ts'
import * as SearchSessions from '../SearchSessions/SearchSessions.ts'

export const textSearchWithSession = async (
  sessionId: string,
  provider: TextSearchProvider,
  scheme: string,
  root: string,
  query: string,
  options: TextSearchOptions,
  assetDir: string,
  platform?: number,
  searchId?: string,
  uid?: number,
): Promise<TextSearchCompletionResult> => {
  const session = SearchSessions.getOrCreate(sessionId)
  const cacheKey = SearchSessionCacheKey.getSearchSessionCacheKey(scheme, root, options)
  const { base } = session
  if (cacheKey !== undefined && base && base.cacheKey === cacheKey) {
    const refinedResults = RefineSearchResults.refineSearchResults(base.query, base.results, query, options.isCaseSensitive)
    if (refinedResults) {
      return {
        limitHit: false,
        results: refinedResults,
      }
    }
  }
  const result = await provider(scheme, root, query, options, assetDir, platform, searchId, uid)
  const canBeBase =
    cacheKey !== undefined && Array.isArray(result.results) && RefineSearchResults.canBeRefinementBase(query, result.results, result.limitHit)
  SearchSessions.setBase(
    sessionId,
    canBeBase
      ? {
          cacheKey,
          query,
          results: result.results,
        }
      : undefined,
  )
  return result
}
