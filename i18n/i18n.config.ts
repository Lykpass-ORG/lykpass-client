// French treats 0 and 1 as singular ("0 billet"); English, German and Spanish use the default rule.
export default defineI18nConfig(() => ({
  fallbackLocale: 'en',
  pluralRules: {
    fr: (choice: number, choicesLength: number) => {
      if (choicesLength === 2) return choice > 1 ? 1 : 0
      if (choicesLength === 3) return choice === 0 ? 0 : choice === 1 ? 1 : 2
      return Math.min(choice, choicesLength - 1)
    },
  },
}))
