export const en = {
  'common.loading': 'Loading…',
  'common.retry': 'Retry',
  'common.language': 'Language',
  'lang.en': 'English',
  'lang.ar': 'العربية',
  'common.stepOf': 'Step {current} of {total}',
} as const

export type MessageKey = keyof typeof en
