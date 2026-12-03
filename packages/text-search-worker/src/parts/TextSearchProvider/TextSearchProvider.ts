import type { TextSearchCompletionResult } from '../TextSearchCompletionResult/TextSearchCompletionResult.ts'
import type { TextSearchOptions } from '../TextSearchOptions/TextSearchOptions.ts'

export interface TextSearchProvider {
  (
    scheme: string,
    root: string,
    query: string,
    options: TextSearchOptions,
    assetDir: string,
    platform?: number,
    searchId?: string,
    uid?: number,
  ): Promise<TextSearchCompletionResult>
}
