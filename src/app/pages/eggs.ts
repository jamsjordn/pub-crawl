import { DrinkKind } from '../drinks/drink';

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
  { line: 'Where do we go now?', by: "Guns N' Roses" },
  { line: 'One more time', by: 'Daft Punk' },
  { line: 'Your disco needs you', by: 'Kylie' },
  { line: "It's a long way to the top", by: 'AC/DC' },
];

/** For last drinks. The crowd wrote the reply. */
export const LAST_DRINKS = {
  line: 'Am I ever gonna see your face again?',
  reply: 'No way, get fucked, fuck off!',
  by: 'The Angels, and every pub in Australia',
};

/** For the morning after. */
export const ALL_OVER: readonly Quote[] = [
  {
    line: 'Any boss who sacks anyone for not turning up today is a bum',
    by: 'Bob Hawke, wrong occasion, right energy',
  },
  { line: 'Hello darkness, my old friend', by: 'Simon & Garfunkel' },
  { line: "You don't have to go home but you can't stay here", by: 'Semisonic' },
  { line: "Nothing's fine, I'm torn", by: 'Natalie Imbruglia' },
];

/** For an empty crew list. */
export const NOBODY_HERE: readonly Quote[] = [
  { line: 'So where the bloody hell are you?', by: 'Lara Bingle' },
  { line: "Hello, is it me you're looking for?", by: 'Lionel Richie' },
  { line: 'Is there anybody out there?', by: 'Pink Floyd' },
  { line: 'All by myself', by: 'Eric Carmen, then Celine, then you' },
];

/** For whoever's just been booted. */
export const BOOTED: readonly Quote[] = [
  { line: "What about me? It isn't fair", by: 'Shannon Noll' },
  { line: 'Hit the road, Jack', by: 'Ray Charles' },
];

export const BOOTS: Quote = { line: "These boots are made for walkin'", by: 'Nancy Sinatra' };
/** For coming back after a boot. */
export const BACK_AGAIN: readonly Quote[] = [
  { line: 'Better the devil you know', by: 'Kylie' },
  { line: 'I get knocked down, but I get up again', by: 'Chumbawamba' },
];
export const NO_SIGNAL: Quote = { line: 'The waiting is the hardest part', by: 'Tom Petty' };

/** For the first of the night, so they stay funny. */
export const FIRST_DRINK: Partial<Record<DrinkKind, Quote>> = {
  water: { line: "Don't go chasing waterfalls", by: 'TLC' },
  mocktail: { line: "I'm keeping my baby", by: 'Madonna' },
};

function pick(quotes: readonly Quote[]): Quote {
  return quotes[Math.floor(Math.random() * quotes.length)];
}

/** Drawn once each time the app opens, so they don't change while someone's reading. */
export const EGGS = {
  whatNext: pick(WHAT_NEXT),
  allOver: pick(ALL_OVER),
  nobodyHere: pick(NOBODY_HERE),
  booted: pick(BOOTED),
  backAgain: pick(BACK_AGAIN),
};
