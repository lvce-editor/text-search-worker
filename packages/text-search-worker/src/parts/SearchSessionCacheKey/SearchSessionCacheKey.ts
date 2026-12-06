import type { TextSearchOptions } from '../TextSearchOptions/TextSearchOptions.ts'

const isFileScheme = (scheme: string): boolean => {
  return scheme === '' || scheme === 'file'
}

// Returns a key describing every search option except the query, or undefined when results
// of this kind of search cannot be refined locally (regular expressions, whole word matching,
// context lines, pull based search and non-ripgrep providers).
export const getSearchSessionCacheKey = (scheme: string, root: string, options: TextSearchOptions): string | undefined => {
  if (!isFileScheme(scheme) || options.useRegularExpression || options.matchWholeWord || options.usePullBasedSearch || options.contextLines) {
    return undefined
  }
  return JSON.stringify([
    scheme,
    root,
    options.include,
    options.exclude,
    options.defaultExcludes || [],
    options.useIgnoreFiles ?? true,
    options.isCaseSensitive,
    options.flags,
    options.openEditorUris || null,
  ])
}
