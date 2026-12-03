import type { SearchResult } from '../SearchResult/SearchResult.ts'
import * as InvokeSearchProcess from '../InvokeSearchProcess/InvokeSearchProcess.ts'

export const getIncrementalResults = async (searchId: string, minLineY: number, maxLineY: number): Promise<readonly SearchResult[]> => {
  return (await InvokeSearchProcess.invoke('TextSearch.getIncrementalResults', searchId, minLineY, maxLineY)) as readonly SearchResult[]
}
