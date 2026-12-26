export interface Quote {
  readonly line: string;
  readonly by: string;
}

/** For when the plan runs out. */
export const WHAT_NEXT: readonly Quote[] = [
  { line: 'The rest is still unwritten', by: 'Natasha Bedingfield' },
  { line: "Nothing's fine, I'm torn", by: 'Natalie Imbruglia' },
  { line: 'Should I stay or should I go?', by: 'The Clash' },
  { line: "Don't stop me now", by: 'Queen' },
  { line: 'We have the chance to turn the pages over', by: 'John Farnham' },
];

/** For the morning after. */
export const ALL_OVER: readonly Quote[] = [
  {
    line: 'Any boss who sacks anyone for not turning up today is a bum',
    by: 'Bob Hawke, wrong occasion, right energy',
  },
  { line: "You don't have to go home but you can't stay here", by: 'Semisonic' },
  { line: "Nothing's fine, I'm torn", by: 'Natalie Imbruglia' },
];

/** For an empty crew list. */
export const NOBODY_HERE: readonly Quote[] = [
  { line: 'So where the bloody hell are you?', by: 'Lara Bingle' },
  { line: 'Is there anybody out there?', by: 'Pink Floyd' },
  { line: 'All by myself', by: 'Eric Carmen, then Celine, then you' },
];

function pick(quotes: readonly Quote[]): Quote {
  return quotes[Math.floor(Math.random() * quotes.length)];
}

/** Drawn once each time the app opens, so they don't change while someone's reading. */
export const EGGS = {
  whatNext: pick(WHAT_NEXT),
  allOver: pick(ALL_OVER),
  nobodyHere: pick(NOBODY_HERE),
};
