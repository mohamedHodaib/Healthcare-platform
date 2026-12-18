import { describe, expect, it } from 'vitest'
import {
  applyDocumentLanguage,
  languageStorageKey,
  readStoredLanguage,
  resolveInitialLanguage,
  storeLanguage,
} from '../browser'

function fakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem(key: string, value: string) {
      data.set(key, value)
    },
  }
}

const blockedStorage = {
  getItem(): never {
    throw new Error('Read blocked')
  },
  setItem(): never {
    throw new Error('Write blocked')
  },
}

describe('readStoredLanguage', () => {
  it('returns the stored value unchanged', () => {
    const storage = fakeStorage()
    storage.setItem('language', 'xx')
    expect(readStoredLanguage(storage)).toBe('xx')
  })

  it('returns null when the key is absent', () => {
    expect(readStoredLanguage(fakeStorage())).toBeNull()
  })

  it('returns null when getItem throws', () => {
    expect(readStoredLanguage(blockedStorage)).toBeNull()
  })

  it('returns null when storage is undefined', () => {
    expect(readStoredLanguage(undefined)).toBeNull()
  })

  it('reads exactly the key language', () => {
    const keys: string[] = []
    expect(languageStorageKey).toBe('language')
    readStoredLanguage({ getItem(key) { keys.push(key); return null } })
    expect(keys).toEqual(['language'])
  })
})

describe('storeLanguage', () => {
  it('writes under language and returns true', () => {
    const storage = fakeStorage()
    expect(storeLanguage(storage, 'ar')).toBe(true)
    expect(storage.getItem('language')).toBe('ar')
  })

  it('returns false when setItem throws', () => {
    expect(storeLanguage(blockedStorage, 'en')).toBe(false)
  })

  it('returns false when storage is undefined', () => {
    expect(storeLanguage(undefined, 'en')).toBe(false)
  })
})

describe('applyDocumentLanguage', () => {
  it('sets ar and rtl', () => {
    const root = { lang: '', dir: '' }
    applyDocumentLanguage(root, 'ar')
    expect(root).toEqual({ lang: 'ar', dir: 'rtl' })
  })

  it('sets en and ltr', () => {
    const root = { lang: '', dir: '' }
    applyDocumentLanguage(root, 'en')
    expect(root).toEqual({ lang: 'en', dir: 'ltr' })
  })

  it('updates both fields on the same object from ar to en', () => {
    const root = { lang: '', dir: '' }
    applyDocumentLanguage(root, 'ar')
    expect(root).toEqual({ lang: 'ar', dir: 'rtl' })
    applyDocumentLanguage(root, 'en')
    expect(root).toEqual({ lang: 'en', dir: 'ltr' })
  })
})

describe('resolveInitialLanguage', () => {
  it('prefers stored en over browser ar', () => {
    const storage = fakeStorage()
    storage.setItem('language', 'en')
    expect(resolveInitialLanguage(storage, ['ar'])).toBe('en')
  })

  it('falls back from stored xx to en-US', () => {
    const storage = fakeStorage()
    storage.setItem('language', 'xx')
    expect(resolveInitialLanguage(storage, ['en-US'])).toBe('en')
  })

  it('uses en-GB when storage throws', () => {
    expect(resolveInitialLanguage(blockedStorage, ['en-GB'])).toBe('en')
  })

  it('defaults to ar without storage or browser languages', () => {
    expect(resolveInitialLanguage(undefined, undefined)).toBe('ar')
  })

  it('round trips saved en with browser ar', () => {
    const storage = fakeStorage()
    expect(storeLanguage(storage, 'en')).toBe(true)
    expect(resolveInitialLanguage(storage, ['ar'])).toBe('en')
  })
})
