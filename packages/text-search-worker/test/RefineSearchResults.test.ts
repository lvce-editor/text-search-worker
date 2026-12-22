import { expect, test } from '@jest/globals'
import type { SearchResult } from '../src/parts/SearchResult/SearchResult.ts'
import { canBeRefinementBase, maxRefinableMatchCount, refineSearchResults } from '../src/parts/RefineSearchResults/RefineSearchResults.ts'

// Reference implementation of the search process output (ripgrep --fixed-strings + toTextSearchResult).
const charsBefore = 26
const charsAfter = 50

const RE_NATURAL_SEAM = /[\s./\\_:;,()[\]{}'"-]/
const RE_ESCAPE = /[$()*+./?[\\\]^{|}]/g

const isNaturalSeam = (character: string): boolean => {
  return RE_NATURAL_SEAM.test(character)
}

const getPreviewStart = (text: string, matchStart: number): number => {
  const preferredStart = Math.max(matchStart - charsBefore, 0)
  if (preferredStart === 0) {
    return 0
  }
  const minimumSeamIndex = Math.max(preferredStart - 8, 0)
  for (let seamIndex = preferredStart - 1; seamIndex >= minimumSeamIndex; seamIndex--) {
    if (isNaturalSeam(text[seamIndex])) {
      return seamIndex + 1
    }
  }
  const maximumSeamIndex = Math.min(preferredStart + 8, matchStart - 1)
  for (let seamIndex = preferredStart; seamIndex <= maximumSeamIndex; seamIndex++) {
    if (isNaturalSeam(text[seamIndex])) {
      return seamIndex + 1
    }
  }
  return preferredStart
}

const escapeRegExp = (value: string): string => {
  return value.replaceAll(RE_ESCAPE, String.raw`\$&`)
}

const search = (
  files: Readonly<Record<string, readonly string[]>>,
  query: string,
  isCaseSensitive: boolean,
  lineTerminator = '\n',
): readonly SearchResult[] => {
  const results: SearchResult[] = []
  const regex = new RegExp(escapeRegExp(query), isCaseSensitive ? 'gu' : 'giu')
  for (const [path, lines] of Object.entries(files)) {
    const fileResults: SearchResult[] = []
    for (let i = 0; i < lines.length; i++) {
      // ripgrep includes the line terminator in the line text
      const line = lines[i] + lineTerminator
      for (const match of line.matchAll(regex)) {
        const startColumnIndex = match.index
        const endColumnIndex = match.index + match[0].length
        const previewStart = getPreviewStart(line, startColumnIndex)
        const previewEnd = Math.min(endColumnIndex + charsAfter, line.length)
        const prefix = previewStart === 0 ? '' : '...'
        fileResults.push({
          end: endColumnIndex - previewStart + prefix.length,
          endColumnIndex,
          lineNumber: i + 1,
          rowIndex: i,
          start: startColumnIndex - previewStart + prefix.length,
          startColumnIndex,
          text: prefix + line.slice(previewStart, previewEnd),
          type: 2,
        })
      }
    }
    if (fileResults.length > 0) {
      results.push({ end: 0, lineNumber: 0, start: 0, text: path, type: 1 }, ...fileResults)
    }
  }
  return results
}

const withoutText = (results: readonly SearchResult[]): readonly unknown[] => {
  return results.map(({ text, ...rest }) => rest)
}

const expectRefinedToMatchFreshSearch = (refined: readonly SearchResult[], fresh: readonly SearchResult[]): void => {
  expect(withoutText(refined)).toStrictEqual(withoutText(fresh))
  for (let i = 0; i < refined.length; i++) {
    // the preview after the match can be slightly shorter when the rest of a long line is unknown
    expect(fresh[i].text.startsWith(refined[i].text)).toBe(true)
    expect(refined[i].text.length).toBeGreaterThanOrEqual(refined[i].end)
  }
}

test('refineSearchResults - typing another character', () => {
  const files = {
    '/a.ts': ["import { fileURLToPath } from 'node:url'", 'const here = dirname(fileURLToPath(import.meta.url))'],
    '/b.ts': ['const file = 1', 'console.log(file)'],
  }
  const base = search(files, 'file', false)
  const refined = refineSearchResults('file', base, 'fileu', false)
  expect(refined).toStrictEqual(search(files, 'fileu', false))
  expect(refined).toStrictEqual([
    { end: 0, lineNumber: 0, start: 0, text: '/a.ts', type: 1 },
    expect.objectContaining({ endColumnIndex: 14, lineNumber: 1, startColumnIndex: 9 }),
    expect.objectContaining({ endColumnIndex: 26, lineNumber: 2, startColumnIndex: 21 }),
  ])
})

test('refineSearchResults - removes files without matches', () => {
  const files = {
    '/a.txt': ['abc'],
    '/b.txt': ['abd'],
  }
  const refined = refineSearchResults('ab', search(files, 'ab', true), 'abd', true)
  expect(refined).toStrictEqual(search(files, 'abd', true))
  expect(refined?.[0].text).toBe('/b.txt')
})

test('refineSearchResults - prepending a character', () => {
  const files = { '/a.txt': ['xabc yabc abc', 'abc'] }
  expect(refineSearchResults('abc', search(files, 'abc', true), 'yabc', true)).toStrictEqual(search(files, 'yabc', true))
})

test('refineSearchResults - case insensitive', () => {
  const files = { '/a.txt': ['Foo FOOBAR foobar fOoBaR', 'ΣΊΣΥΦΟΣ σίσυφος'] }
  expect(refineSearchResults('foo', search(files, 'foo', false), 'fooB', false)).toStrictEqual(search(files, 'fooB', false))
  expect(refineSearchResults('σί', search(files, 'σί', false), 'σίσ', false)).toStrictEqual(search(files, 'σίσ', false))
})

test('refineSearchResults - case sensitive does not match other case', () => {
  const files = { '/a.txt': ['Foo FOOBAR foobar fooBar'] }
  expect(refineSearchResults('foo', search(files, 'foo', true), 'fooB', true)).toStrictEqual(search(files, 'fooB', true))
})

test('refineSearchResults - overlapping occurrences of the base query', () => {
  const files = { '/a.txt': ['aaaa', 'aaab aab', 'abab abab'] }
  expect(refineSearchResults('aa', search(files, 'aa', true), 'aab', true)).toStrictEqual(search(files, 'aab', true))
  expect(refineSearchResults('aa', search(files, 'aa', true), 'aaa', true)).toStrictEqual(search(files, 'aaa', true))
  expect(refineSearchResults('ab', search(files, 'ab', true), 'abab', true)).toStrictEqual(search(files, 'abab', true))
  expect(refineSearchResults('b', search(files, 'b', true), 'bab', true)).toStrictEqual(search(files, 'bab', true))
})

test('refineSearchResults - emoji', () => {
  const files = { '/a.txt': ['👍 ok 👍👍 ok'] }
  expect(refineSearchResults('👍', search(files, '👍', true), '👍👍', true)).toStrictEqual(search(files, '👍👍', true))
})

test('refineSearchResults - query must extend the previous query', () => {
  const files = { '/a.txt': ['abc'] }
  const base = search(files, 'abc', true)
  expect(refineSearchResults('abc', base, 'abc', true)).toBeUndefined()
  expect(refineSearchResults('abc', base, 'ab', true)).toBeUndefined()
  expect(refineSearchResults('abc', base, 'abd', true)).toBeUndefined()
  expect(refineSearchResults('', base, 'abc', true)).toBeUndefined()
  expect(refineSearchResults('abc', base, 'ABCD', true)).toBeUndefined()
  expect(refineSearchResults('abc', base, 'abc\nd', true)).toBeUndefined()
})

test('refineSearchResults - falls back when preceding characters are unknown', () => {
  const line = 'x'.repeat(60) + 'abc'
  const files = { '/a.txt': [line] }
  const base = search(files, 'abc', true)
  expect(refineSearchResults('abc', base, 'x'.repeat(30) + 'abc', true)).toBeUndefined()
})

test('refineSearchResults - falls back when following characters are unknown', () => {
  const files = { '/a.txt': ['abc' + 'x'.repeat(100)] }
  const base = search(files, 'abc', true)
  expect(refineSearchResults('abc', base, 'abc' + 'x'.repeat(60), true)).toBeUndefined()
})

test('refineSearchResults - long line keeps known preview', () => {
  const files = { '/a.txt': ['abcd' + 'y'.repeat(100)] }
  const refined = refineSearchResults('abc', search(files, 'abc', true), 'abcd', true)
  expect(refined).toBeDefined()
  expectRefinedToMatchFreshSearch(refined || [], search(files, 'abcd', true))
})

test('refineSearchResults - line without line terminator', () => {
  const files = { '/a.txt': ['ab ab'] }
  expect(refineSearchResults('ab', search(files, 'ab', true, ''), 'abc', true)).toStrictEqual([])
})

test('refineSearchResults - falls back when the preview start cannot be computed', () => {
  const files = { '/a.txt': ['x'.repeat(40) + 'yabc'] }
  expect(refineSearchResults('abc', search(files, 'abc', true), 'yabc', true)).toBeUndefined()
})

test('refineSearchResults - computes preview start of a new match position', () => {
  const files = { '/a.txt': ['z'.repeat(40) + 'b' + 'z'.repeat(20) + 'ab'] }
  expect(refineSearchResults('b', search(files, 'b', true), 'ab', true)).toStrictEqual(search(files, 'ab', true))
})

test('refineSearchResults - unsupported results', () => {
  expect(
    refineSearchResults(
      'a',
      [
        { end: 0, lineNumber: 0, start: 0, text: '/a.txt', type: 1 },
        { end: 1, endColumnIndex: 41, lineNumber: 1, start: 0, startColumnIndex: 40, text: 'a', type: 2 },
      ],
      'ab',
      true,
    ),
  ).toBeUndefined()
  expect(refineSearchResults('a', [{ end: 1, lineNumber: 1, start: 0, text: 'a', type: 2 }], 'ab', true)).toBeUndefined()
  expect(
    refineSearchResults(
      'a',
      [
        { end: 0, lineNumber: 0, start: 0, text: '/a.txt', type: 1 },
        { end: 1, lineNumber: 1, start: 0, text: 'a', type: 3 },
      ],
      'ab',
      true,
    ),
  ).toBeUndefined()
  expect(
    refineSearchResults(
      'a',
      [
        { end: 0, lineNumber: 0, start: 0, text: '/a.txt', type: 1 },
        { end: 1, lineNumber: 1, start: 0, text: 'a', type: 2 },
      ],
      'ab',
      true,
    ),
  ).toBeUndefined()
  expect(
    refineSearchResults(
      'a',
      [
        { end: 0, lineNumber: 0, start: 0, text: '/a.txt', type: 1 },
        { end: 1, endColumnIndex: 1, lineNumber: 1, start: 0, startColumnIndex: 0, text: 'b', type: 2 },
      ],
      'ab',
      true,
    ),
  ).toBeUndefined()
  expect(
    refineSearchResults(
      'a',
      [
        { end: 0, lineNumber: 0, start: 0, text: '/a.txt', type: 1 },
        { end: 1, endColumnIndex: 5, lineNumber: 1, start: 0, startColumnIndex: 4, text: 'a', type: 2 },
      ],
      'ab',
      true,
    ),
  ).toBeUndefined()
})

test('refineSearchResults - too many results', () => {
  const files = {
    '/a.txt': 'abc\n'
      .repeat(maxRefinableMatchCount + 1)
      .split('\n')
      .slice(0, -1),
  }
  const base = search(files, 'ab', true)
  expect(refineSearchResults('ab', base, 'abc', true)).toBeUndefined()
  expect(canBeRefinementBase('ab', base, false)).toBe(false)
})

test('canBeRefinementBase', () => {
  const files = { '/a.txt': ['abc'] }
  const base = search(files, 'ab', true)
  expect(canBeRefinementBase('ab', base, false)).toBe(true)
  expect(canBeRefinementBase('ab', base, true)).toBe(false)
  expect(canBeRefinementBase('', base, false)).toBe(false)
  expect(canBeRefinementBase('a\nb', base, false)).toBe(false)
})

const createRandom = (seed: number): (() => number) => {
  let state = seed
  return (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return state / 2_147_483_648
  }
}

test('refineSearchResults - matches a fresh search for random inputs', () => {
  const random = createRandom(42)
  const alphabet = ['a', 'b', 'A', 'B', ' ', '.', 'x', 'ß', 'é', 'É']
  const randomString = (minLength: number, maxLength: number): string => {
    const length = minLength + Math.floor(random() * (maxLength - minLength + 1))
    let result = ''
    for (let i = 0; i < length; i++) {
      result += alphabet[Math.floor(random() * alphabet.length)]
    }
    return result
  }
  let refinedCount = 0
  for (let iteration = 0; iteration < 3000; iteration++) {
    const files: Record<string, string[]> = {}
    const fileCount = 1 + Math.floor(random() * 3)
    for (let i = 0; i < fileCount; i++) {
      files[`/file-${i}.txt`] = Array.from({ length: 1 + Math.floor(random() * 4) }, () => randomString(0, 140))
    }
    const isCaseSensitive = random() < 0.5
    const baseQuery = randomString(1, 3)
    const query = random() < 0.7 ? baseQuery + randomString(1, 3) : randomString(1, 2) + baseQuery + randomString(0, 2)
    const base = search(files, baseQuery, isCaseSensitive)
    const refined = refineSearchResults(baseQuery, base, query, isCaseSensitive)
    if (!refined) {
      continue
    }
    refinedCount++
    expectRefinedToMatchFreshSearch(refined, search(files, query, isCaseSensitive))
  }
  expect(refinedCount).toBeGreaterThan(500)
})
