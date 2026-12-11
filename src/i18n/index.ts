import ca from './ca.json';
import es from './es.json';
import en from './en.json';
import type { Dict, Locale } from './t';

export const dictionaries: Record<Locale, Dict> = { ca, es, en };

export * from './t';
