import type { SearchResult } from '../SearchResult/SearchResult.ts'
import * as InvokeSearchProcess from '../InvokeSearchProcess/InvokeSearchProcess.ts'

export const getPullResults = async (searchId: string): Promise<readonly SearchResult[]> => {
  return (await InvokeSearchProcess.invoke('TextSearch.getPullResults', searchId)) as readonly SearchResult[]
}
