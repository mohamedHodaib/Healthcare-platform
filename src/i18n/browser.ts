import { detectLanguage, directionOf, type Lang } from './translate'

export const languageStorageKey = 'language'
type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>

// Privacy settings can block storage reads and writes, and a full quota can block writes.
// Catch these errors so language selection still works without persistence.
export function readStoredLanguage(storage: StorageReader | undefined): string | null {
  try {
    return storage?.getItem(languageStorageKey) ?? null
  } catch {
    return null
  }
}

export function storeLanguage(storage: StorageWriter | undefined, lang: Lang): boolean {
  if (!storage) return false
  try {
    storage.setItem(languageStorageKey, lang)
    return true
  } catch {
    return false
  }
}

export function applyDocumentLanguage(root: { lang: string; dir: string }, lang: Lang): void {
  root.lang = lang
  root.dir = directionOf(lang)
}

export function resolveInitialLanguage(
  storage: StorageReader | undefined,
  navigatorLanguages: readonly string[] | undefined,
): Lang {
  return detectLanguage(readStoredLanguage(storage), navigatorLanguages)
}
