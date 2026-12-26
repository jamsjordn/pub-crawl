import { IconName } from '../ui/icons';

export const DRINK_KINDS = ['beer', 'wine', 'spirits', 'cocktail', 'mocktail', 'water'] as const;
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
};

export const DRINK_ICONS: Record<DrinkKind, IconName> = {
  beer: 'sports_bar',
  wine: 'wine_bar',
  spirits: 'liquor',
  cocktail: 'local_bar',
  mocktail: 'nutrition',
  water: 'water_full',
};

export function countByKind(drinks: readonly Drink[]): Record<DrinkKind, number> {
  const counts = { beer: 0, wine: 0, spirits: 0, cocktail: 0, mocktail: 0, water: 0 };
  for (const drink of drinks) {
    counts[drink.kind]++;
  }
  return counts;
}
