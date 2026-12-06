import type { SearchResult } from '../SearchResult/SearchResult.ts'
import * as TextSearchResultType from '../TextSearchResultType/TextSearchResultType.ts'

// These values must match the preview options used by the search process
// (packages/search-process/src/parts/TextSearch/TextSearch.ts in lvce-editor/search-process).
const charsBefore = 26
const charsAfter = 50
const seamSearchRadius = 8
const ellipsis = '...'

export const maxRefinableMatchCount = 100

interface Occurrence {
  readonly end: number
  readonly previewStart: number
  readonly start: number
}

// Known characters of a single line, collected from the preview texts of its matches.
interface LineInfo {
  readonly chars: Readonly<Record<number, string>>
  readonly lineLength: number | undefined
  readonly lineNumber: number
  readonly occurrences: readonly Occurrence[]
  readonly rowIndex: number | undefined
}

interface FileInfo {
  readonly file: SearchResult
  readonly lines: readonly LineInfo[]
}

const RE_ESCAPE = /[$()*+./?[\\\]^{|}]/g
const RE_NATURAL_SEAM = /[\s./\\_:;,()[\]{}'"-]/

const escapeRegExp = (value: string): string => {
  return value.replaceAll(RE_ESCAPE, String.raw`\$&`)
}

const equalsIgnoringCase = (a: string, b: string): boolean => {
  // unicode simple case folding, which is also what ripgrep uses for --ignore-case
  return new RegExp(`^${escapeRegExp(a)}$`, 'iu').test(b)
}

const codePointsEqual = (a: string, b: string, isCaseSensitive: boolean): boolean => {
  if (a === b) {
    return true
  }
  if (isCaseSensitive) {
    return false
  }
  return equalsIgnoringCase(a, b)
}

const NoMatch = -1
const Unknown = -2

// Checks whether query occurs at the given position.
// Returns the length of the match, NoMatch when it does not match, or Unknown when
// the required characters are not known.
const matchAt = (
  getChar: (index: number) => string | undefined,
  lineLength: number | undefined,
  position: number,
  query: string,
  isCaseSensitive: boolean,
): number => {
  if (position < 0) {
    return NoMatch
  }
  let index = position
  for (const codePoint of query) {
    if (lineLength !== undefined && index + codePoint.length > lineLength) {
      return NoMatch
    }
    let actual = ''
    for (let i = 0; i < codePoint.length; i++) {
      const char = getChar(index + i)
      if (char === undefined) {
        return Unknown
      }
      actual += char
    }
    if (!codePointsEqual(actual, codePoint, isCaseSensitive)) {
      return NoMatch
    }
    index += codePoint.length
  }
  return index - position
}

const indexOfQuery = (text: string, query: string, isCaseSensitive: boolean): number => {
  const getChar = (index: number): string | undefined => text[index]
  for (let position = 0; position + query.length <= text.length; position++) {
    if (matchAt(getChar, text.length, position, query, isCaseSensitive) > 0) {
      return position
    }
  }
  return -1
}

const isNaturalSeam = (character: string): boolean => {
  return RE_NATURAL_SEAM.test(character)
}

// Mirrors getPreviewStart of the search process. Returns undefined when required characters are unknown.
const getPreviewStart = (getChar: (index: number) => string | undefined, matchStart: number): number | undefined => {
  const preferredStart = Math.max(matchStart - charsBefore, 0)
  if (preferredStart === 0) {
    return 0
  }
  const minimumSeamIndex = Math.max(preferredStart - seamSearchRadius, 0)
  for (let seamIndex = preferredStart - 1; seamIndex >= minimumSeamIndex; seamIndex--) {
    const char = getChar(seamIndex)
    if (char === undefined) {
      return undefined
    }
    if (isNaturalSeam(char)) {
      return seamIndex + 1
    }
  }
  const maximumSeamIndex = Math.min(preferredStart + seamSearchRadius, matchStart - 1)
  for (let seamIndex = preferredStart; seamIndex <= maximumSeamIndex; seamIndex++) {
    const char = getChar(seamIndex)
    if (char === undefined) {
      return undefined
    }
    if (isNaturalSeam(char)) {
      return seamIndex + 1
    }
  }
  return preferredStart
}

const getPreviewWindow = (
  match: SearchResult,
  baseQuery: string,
  isCaseSensitive: boolean,
): { readonly previewStart: number; readonly window: string } | undefined => {
  const { end, endColumnIndex, start, startColumnIndex, text } = match
  if (typeof startColumnIndex !== 'number' || typeof endColumnIndex !== 'number') {
    return undefined
  }
  // the preview starts at the beginning of the line exactly when the match starts within the first charsBefore characters
  const prefixLength = startColumnIndex <= charsBefore ? 0 : ellipsis.length
  if (prefixLength > 0 && !text.startsWith(ellipsis)) {
    return undefined
  }
  const previewStart = startColumnIndex - start + prefixLength
  if (prefixLength === 0 ? previewStart !== 0 : previewStart <= 0) {
    return undefined
  }
  const window = text.slice(prefixLength)
  if (
    start > end ||
    end - start !== endColumnIndex - startColumnIndex ||
    previewStart + window.length < endColumnIndex ||
    !codePointsEqual(text.slice(start, end), baseQuery, isCaseSensitive)
  ) {
    return undefined
  }
  return { previewStart, window }
}

const createLineInfo = (matches: readonly SearchResult[], baseQuery: string, isCaseSensitive: boolean): LineInfo | undefined => {
  const chars: Record<number, string> = Object.create(null)
  const occurrences: Occurrence[] = []
  let lineLength: number | undefined
  for (const match of matches) {
    const previewWindow = getPreviewWindow(match, baseQuery, isCaseSensitive)
    if (!previewWindow) {
      return undefined
    }
    const { previewStart, window } = previewWindow
    for (let i = 0; i < window.length; i++) {
      chars[previewStart + i] = window[i]
    }
    const previewEnd = previewStart + window.length
    const endColumnIndex = match.endColumnIndex as number
    if (previewEnd < endColumnIndex + charsAfter) {
      // the preview was cut off by the end of the line
      lineLength = previewEnd
    }
    occurrences.push({ end: endColumnIndex, previewStart, start: match.startColumnIndex as number })
  }
  return {
    chars,
    lineLength,
    lineNumber: matches[0].lineNumber,
    occurrences,
    rowIndex: matches[0].rowIndex,
  }
}

const groupByLine = (matches: readonly SearchResult[]): readonly (readonly SearchResult[])[] => {
  const groups: SearchResult[][] = []
  for (const match of matches) {
    const lastGroup = groups.at(-1)
    if (lastGroup && lastGroup[0].lineNumber === match.lineNumber) {
      lastGroup.push(match)
    } else {
      groups.push([match])
    }
  }
  return groups
}

const groupByFile = (
  results: readonly SearchResult[],
): readonly { readonly file: SearchResult; readonly matches: readonly SearchResult[] }[] | undefined => {
  const groups: { readonly file: SearchResult; readonly matches: SearchResult[] }[] = []
  let matchCount = 0
  for (const result of results) {
    if (result.type === TextSearchResultType.File) {
      groups.push({ file: result, matches: [] })
      continue
    }
    const currentGroup = groups.at(-1)
    if (!currentGroup || result.type !== TextSearchResultType.Match) {
      return undefined
    }
    matchCount++
    if (matchCount > maxRefinableMatchCount) {
      return undefined
    }
    currentGroup.matches.push(result)
  }
  return groups
}

const collectFiles = (results: readonly SearchResult[], baseQuery: string, isCaseSensitive: boolean): readonly FileInfo[] | undefined => {
  const groups = groupByFile(results)
  if (!groups) {
    return undefined
  }
  const files: FileInfo[] = []
  for (const { file, matches } of groups) {
    const lines: LineInfo[] = []
    for (const lineMatches of groupByLine(matches)) {
      const line = createLineInfo(lineMatches, baseQuery, isCaseSensitive)
      if (!line) {
        return undefined
      }
      lines.push(line)
    }
    files.push({ file, lines })
  }
  return files
}

const getKnownPreviewStart = (line: LineInfo, matchStart: number): number | undefined => {
  // The preview start only depends on the line and the match start. When a previous match started at
  // the same position, reuse its preview start, since the seam character before it is not part of the preview.
  const occurrence = line.occurrences.find((item) => item.start === matchStart)
  if (occurrence) {
    return occurrence.previewStart
  }
  return getPreviewStart((index: number): string | undefined => line.chars[index], matchStart)
}

const createPreview = (line: LineInfo, matchStart: number, matchEnd: number): SearchResult | undefined => {
  const getChar = (index: number): string | undefined => line.chars[index]
  const previewStart = getKnownPreviewStart(line, matchStart)
  if (previewStart === undefined) {
    return undefined
  }
  const maxPreviewEnd = Math.min(matchEnd + charsAfter, line.lineLength ?? Infinity)
  let previewText = ''
  for (let index = previewStart; index < maxPreviewEnd; index++) {
    const char = getChar(index)
    if (char === undefined) {
      if (index < matchEnd) {
        return undefined
      }
      // the remaining context after the match is not known, show a slightly shorter preview
      break
    }
    previewText += char
  }
  const prefix = previewStart === 0 ? '' : ellipsis
  return {
    end: matchEnd - previewStart + prefix.length,
    endColumnIndex: matchEnd,
    lineNumber: line.lineNumber,
    ...(line.rowIndex !== undefined && { rowIndex: line.rowIndex }),
    start: matchStart - previewStart + prefix.length,
    startColumnIndex: matchStart,
    text: prefix + previewText,
    type: TextSearchResultType.Match,
  }
}

const refineLine = (line: LineInfo, query: string, queryOffset: number, isCaseSensitive: boolean): readonly SearchResult[] | undefined => {
  const getChar = (index: number): string | undefined => line.chars[index]
  // Every occurrence of the base query lies within a reported (non-overlapping) match of
  // the base query, so every occurrence of the new query starts at one of these positions.
  const candidates: Set<number> = new Set()
  for (const occurrence of line.occurrences) {
    for (let position = occurrence.start; position < occurrence.end; position++) {
      candidates.add(position - queryOffset)
    }
  }
  const sortedCandidates = [...candidates].toSorted((a, b) => a - b)
  const refined: SearchResult[] = []
  let lastEnd = -1
  for (const candidate of sortedCandidates) {
    if (candidate < lastEnd) {
      continue
    }
    const matchLength = matchAt(getChar, line.lineLength, candidate, query, isCaseSensitive)
    if (matchLength === Unknown) {
      return undefined
    }
    if (matchLength === NoMatch) {
      continue
    }
    const preview = createPreview(line, candidate, candidate + matchLength)
    if (!preview) {
      return undefined
    }
    refined.push(preview)
    lastEnd = candidate + matchLength
  }
  return refined
}

const hasLineBreak = (query: string): boolean => {
  return query.includes('\n') || query.includes('\r')
}

// Computes the results for `query` from the complete results of a previous literal search for `baseQuery`,
// without running ripgrep again. Returns undefined when the results cannot be determined exactly
// from the previous results.
export const refineSearchResults = (
  baseQuery: string,
  baseResults: readonly SearchResult[],
  query: string,
  isCaseSensitive: boolean,
): readonly SearchResult[] | undefined => {
  if (!baseQuery || query.length <= baseQuery.length || hasLineBreak(query)) {
    return undefined
  }
  const queryOffset = indexOfQuery(query, baseQuery, isCaseSensitive)
  if (queryOffset === -1) {
    return undefined
  }
  const files = collectFiles(baseResults, baseQuery, isCaseSensitive)
  if (!files) {
    return undefined
  }
  const refinedResults: SearchResult[] = []
  for (const { file, lines } of files) {
    const fileMatches: SearchResult[] = []
    for (const line of lines) {
      const lineMatches = refineLine(line, query, queryOffset, isCaseSensitive)
      if (!lineMatches) {
        return undefined
      }
      fileMatches.push(...lineMatches)
    }
    if (fileMatches.length > 0) {
      refinedResults.push(file, ...fileMatches)
    }
  }
  return refinedResults
}

export const canBeRefinementBase = (query: string, results: readonly SearchResult[], limitHit: boolean): boolean => {
  if (!query || limitHit || hasLineBreak(query)) {
    return false
  }
  let matchCount = 0
  for (const result of results) {
    if (result.type === TextSearchResultType.Match) {
      matchCount++
    }
  }
  return matchCount <= maxRefinableMatchCount
}
