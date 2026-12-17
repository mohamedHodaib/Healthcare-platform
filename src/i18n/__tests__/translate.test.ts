import { describe, expect, test } from 'vitest'
import { ar } from '../ar'
import { en, type MessageKey } from '../en'
import { detectLanguage, directionOf, isLang, translate } from '../translate'

describe('translate', () => {
  const dictionaries = [
    { title: 'First', one: 'Hi {name}', two: '{a} and {b}', twice: '{a}/{a}', empty: '' },
    { title: 'Second', fallback: 'Found', empty: 'Fallback' },
  ] as const

  test('first dictionary wins', () => expect(translate(dictionaries, 'title')).toBe('First'))
  test('one parameter', () => expect(translate(dictionaries, 'one', { name: 'Sam' })).toBe('Hi Sam'))
  test('several parameters', () => expect(translate(dictionaries, 'two', { a: 'A', b: 'B' })).toBe('A and B'))
  test('repeated placeholder', () => expect(translate(dictionaries, 'twice', { a: 'X' })).toBe('X/X'))
  test('missing parameter', () => expect(translate(dictionaries, 'two', { a: 'A' })).toBe('A and {b}'))
  test('number zero', () => expect(translate(dictionaries, 'one', { name: 0 })).toBe('Hi 0'))
  test('extra parameter', () => expect(translate(dictionaries, 'title', { extra: 1 })).toBe('First'))
  test('fallback dictionary', () => expect(translate(dictionaries, 'fallback')).toBe('Found'))
  test('missing key', () => expect(translate(dictionaries, 'absent')).toBe('absent'))
  test('empty translation wins', () => expect(translate(dictionaries, 'empty')).toBe(''))
  test.each(['toString', 'constructor'])('ignores inherited %s', key => {
    expect(translate(dictionaries, key)).toBe(key)
  })
  test('ignores inherited strings', () => {
    const inherited = Object.create({ title: 'Inherited' })
    expect(translate([inherited, ...dictionaries], 'title')).toBe('First')
  })
  test('skips non-string values', () => {
    const invalid = { title: 5 } as unknown as Record<string, string>
    expect(translate([invalid, ...dictionaries], 'title')).toBe('First')
  })
  test('literal $& and $1', () => expect(translate(dictionaries, 'one', { name: '$& $1' })).toBe('Hi $& $1'))
  test('single interpolation pass', () => {
    expect(translate(dictionaries, 'two', { a: '{b}', b: 'B' })).toBe('{b} and B')
  })
})

test.each([['ar', 'rtl'], ['en', 'ltr']] as const)('directionOf %s', (lang, direction) => {
  expect(directionOf(lang)).toBe(direction)
})

test.each(['ar', 'en'])('accepts %s', value => expect(isLang(value)).toBe(true))
test.each(['fr', 'AR', '', undefined, 5])('rejects %j', value => expect(isLang(value)).toBe(false))

const preferences = [
  ['stored wins', 'en', ['ar'], 'en'],
  ['invalid stored', 'fr', ['en'], 'en'],
  ['skip unsupported', undefined, ['fr-FR', 'ar-EG'], 'ar'],
  ['find English after French', undefined, ['fr-FR', 'en-US'], 'en'],
  ['first supported wins', undefined, ['fr', 'ar-EG', 'en'], 'ar'],
  ['English region', undefined, ['en-US'], 'en'],
  ['uppercase Arabic', undefined, ['AR'], 'ar'],
  ['uppercase Arabic before English', undefined, ['AR', 'en'], 'ar'],
  ['mixed case English', undefined, ['EN-gb'], 'en'],
  ['empty list', undefined, [], 'ar'],
  ['missing list', undefined, undefined, 'ar'],
  ['no supported language', undefined, ['fr'], 'ar'],
  ['number stored', 5, ['en'], 'en'],
  ['null stored', null, ['en'], 'en'],
] as const

test.each(preferences)('detectLanguage %s', (_, stored, browser, expected) => {
  expect(detectLanguage(stored, browser)).toBe(expected)
})

describe('dictionary parity', () => {
  const keys = Object.keys(en) as MessageKey[]
  const placeholders = (text: string) => new Set(text.match(/\{[^{}]+\}/g) ?? [])

  test('same keys', () => expect(Object.keys(ar).sort()).toEqual([...keys].sort()))
  test('same placeholders per key', () => {
    for (const key of keys) expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]))
  })
  test('no empty values', () => {
    for (const key of keys) {
      expect(en[key].trim(), key).not.toBe('')
      expect(ar[key].trim(), key).not.toBe('')
    }
  })
  test('language names match', () => {
    for (const key of keys.filter(key => key.startsWith('lang.'))) expect(ar[key], key).toBe(en[key])
  })
})
