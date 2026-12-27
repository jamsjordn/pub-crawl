import { IconName } from '../ui/icons';

/** Counted alongside the drinks, but never as drinks. */
export const EXTRA_KINDS = ['cigarette', 'bag', 'piss', 'shit'] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];

/** Counted on this phone only. Never sent to the group. */
export const PRIVATE_KINDS: readonly DrinkKind[] = ['bag'];

/** Everything the Drinks page counts. */
export const DRINK_KINDS = [
  'beer',
  'wine',
  'spirits',
  'cocktail',
  'mocktail',
  'water',
  ...EXTRA_KINDS,
] as const;
export type DrinkKind = (typeof DRINK_KINDS)[number];

export interface Drink {
  readonly id: string;
  readonly at: number;
  readonly kind: DrinkKind;
  /** Exactly what it was, in the drinker's words. Empty when they didn't say. */
  readonly note: string;
}

export const DRINK_LABELS: Record<DrinkKind, string> = {
  beer: 'Beer',
  wine: 'Wine',
  spirits: 'Spirits',
  cocktail: 'Cocktail / other',
  mocktail: 'Mocktail',
  water: 'Water',
  cigarette: 'Cigarette',
  bag: 'Bag',
  piss: 'Piss',
  shit: 'Shit',
};

export const DRINK_ICONS: Record<DrinkKind, IconName> = {
  beer: 'sports_bar',
  wine: 'wine_bar',
  spirits: 'liquor',
  cocktail: 'local_bar',
  mocktail: 'nutrition',
  water: 'water_full',
  cigarette: 'smoking_rooms',
  bag: 'shopping_bag',
  piss: 'wc',
  shit: 'gastroenterology',
};

export function isExtra(kind: DrinkKind): kind is ExtraKind {
  return (EXTRA_KINDS as readonly DrinkKind[]).includes(kind);
}

export function noneOfAnything(): Record<DrinkKind, number> {
  return Object.fromEntries(DRINK_KINDS.map((kind) => [kind, 0])) as Record<DrinkKind, number>;
}

export function countByKind(drinks: readonly Drink[]): Record<DrinkKind, number> {
  const counts = noneOfAnything();
  for (const drink of drinks) {
    counts[drink.kind]++;
  }
  return counts;
}
