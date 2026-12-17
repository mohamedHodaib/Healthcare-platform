export const languages = ['ar', 'en'] as const
export type Lang = typeof languages[number]
type Dictionary = Readonly<Record<string, string>>

export function isLang(value: unknown): value is Lang {
  return languages.some(lang => lang === value)
}

export function directionOf(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr'
}

export function translate(
  dictionaries: readonly Dictionary[],
  key: string,
  params?: Record<string, string | number>,
): string {
  for (const dictionary of dictionaries) {
    if (!Object.hasOwn(dictionary, key)) continue
    const message = dictionary[key]
    if (typeof message !== 'string') continue
    if (!params) return message

    return message.replace(/\{([^{}]+)\}/g, (placeholder, name: string) => {
      if (!Object.hasOwn(params, name)) return placeholder
      return String(params[name])
    })
  }
  return key
}

export function detectLanguage(
  stored: unknown,
  navigatorLanguages: readonly string[] | undefined,
): Lang {
  if (isLang(stored)) return stored
  for (const tag of navigatorLanguages ?? []) {
    const primary = tag.split('-')[0].toLowerCase()
    if (isLang(primary)) return primary
  }
  return 'ar'
}
