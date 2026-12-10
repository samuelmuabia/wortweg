import type { AppLanguage } from '../types/content';

export function t(lang: AppLanguage, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
}
