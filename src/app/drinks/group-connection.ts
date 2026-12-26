import { InjectionToken } from '@angular/core';
import { DrinkKind } from './drink';

export type Tally = Readonly<Record<DrinkKind, number>>;

export interface GroupUpdate {
  /** What the group has for this phone, or null if it hasn't sent anything tonight. */
  readonly mine: Tally | null;
  /** Everyone else's tallies, unnamed. */
  readonly others: readonly Tally[];
  /** False when this came from memory because the server can't be reached. */
  readonly live: boolean;
}

export interface GroupConnection {
  /** Replaces this phone's tally. Waits for a signal if there isn't one. */
  send(tally: Tally): Promise<void>;
  close(): void;
}

/** Joins one night's tally. Rejects, or calls `onLost`, when it needs opening again. */
export type OpenGroup = (
  night: string,
  onUpdate: (update: GroupUpdate) => void,
  onLost: () => void,
) => Promise<GroupConnection>;

/** Null when no shared backend is set up. */
export const OPEN_GROUP = new InjectionToken<OpenGroup | null>('OPEN_GROUP');
