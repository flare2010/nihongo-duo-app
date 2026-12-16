import type { JlptLevel, WordItem } from '../types';
import wordsN3Data from './wordsN3.json';
import wordsN4Data from './wordsN4.json';
import wordsN5Data from './wordsN5.json';

export const WORDS_N5: WordItem[] = wordsN5Data as WordItem[];
export const WORDS_N4: WordItem[] = wordsN4Data as WordItem[];
export const WORDS_N3: WordItem[] = wordsN3Data as WordItem[];

export const WORDS_BY_LEVEL: Record<JlptLevel, WordItem[]> = {
  N5: WORDS_N5,
  N4: WORDS_N4,
  N3: WORDS_N3,
  N2: [],
  N1: [],
};
