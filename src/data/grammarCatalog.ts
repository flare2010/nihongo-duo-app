import type { GrammarItem, JlptLevel } from '../types';
import grammarN3Data from './grammarN3.json';
import grammarN4Data from './grammarN4.json';
import grammarN5Data from './grammarN5.json';

export const GRAMMAR_N5: GrammarItem[] = grammarN5Data as GrammarItem[];
export const GRAMMAR_N4: GrammarItem[] = grammarN4Data as GrammarItem[];
export const GRAMMAR_N3: GrammarItem[] = grammarN3Data as GrammarItem[];

export const GRAMMAR_BY_LEVEL: Record<JlptLevel, GrammarItem[]> = {
  N5: GRAMMAR_N5,
  N4: GRAMMAR_N4,
  N3: GRAMMAR_N3,
  N2: [],
  N1: [],
};
