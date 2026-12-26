import { Signal } from '@angular/core';
import { Drink, DrinkKind } from './drink';

/**
 * Where drinks live. Components inject this class and nothing more specific, so moving from this
 * phone's storage to a shared realtime backend means writing one new subclass and changing the
 * single provider in app.config.ts.
 *
 * Writes return promises so a network-backed store can fail; `drinks` is the only read path, and
 * implementations push every change (local or remote) through it.
 */
export abstract class DrinkStore {
  /** This person's drinks, oldest first. */
  abstract readonly drinks: Signal<readonly Drink[]>;

  /** One line telling people who can see their drinks and where they're kept. */
  abstract readonly storageNotice: Signal<string>;

  abstract add(kind: DrinkKind, note?: string): Promise<Drink>;
  abstract setNote(id: string, note: string): Promise<void>;
  abstract remove(id: string): Promise<void>;
  /** Puts a removed drink back exactly as it was. */
  abstract restore(drink: Drink): Promise<void>;
}
