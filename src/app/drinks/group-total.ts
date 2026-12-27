import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Clock } from '../time/clock';
import { nightOf } from '../time/sydney';
import { patience } from '../ui/patience';
import { DRINK_KINDS, DrinkKind, PRIVATE_KINDS, countByKind, noneOfAnything } from './drink';
import { DrinkStore } from './drink-store';
import { GroupConnection, GroupUpdate, OPEN_GROUP, Tally } from './group-connection';

/** The most of any one kind the group total accepts from a phone. Matches firestore.rules. */
const MAX_COUNT = 50;
const RETRY_MS = 15_000;

/**
 * Tonight's drinks across everyone's phones. This phone's own list stays the source of truth: only
 * its counts are sent, and they're sent again whenever the group's copy disagrees.
 */
@Injectable({ providedIn: 'root' })
export class GroupTotal {
  private readonly open = inject(OPEN_GROUP);
  private readonly store = inject(DrinkStore);
  private readonly clock = inject(Clock);

  private readonly night = computed(() => nightOf(this.clock.now()));
  private readonly mine = computed<Tally>(
    () => {
      const night = this.night();
      const counts = countByKind(
        this.store.drinks().filter((drink) => nightOf(drink.at) === night),
      );
      for (const kind of DRINK_KINDS) {
        counts[kind] = PRIVATE_KINDS.includes(kind) ? 0 : Math.min(counts[kind], MAX_COUNT);
      }
      return counts;
    },
    { equal: sameTally },
  );
  private readonly update = signal<GroupUpdate | null>(null);
  private readonly heardFromServer = signal(false);
  private readonly attempt = signal(0);
  private connection: GroupConnection | null = null;
  /** The tally last sent, so a refused one isn't sent over and over. */
  private sent: Tally | null = null;

  readonly enabled = this.open !== null;

  /** Null until the group has been reached. */
  readonly total = computed(() => {
    const update = this.update();
    if (!update || !this.heardFromServer()) {
      return null;
    }
    const all = [...update.others, this.mine()];
    const count = (kind: DrinkKind) => all.reduce((total, tally) => total + tally[kind], 0);
    const sum = (tally: Tally) =>
      tally.beer + tally.wine + tally.spirits + tally.cocktail + tally.mocktail;
    return {
      drinks: all.reduce((total, tally) => total + sum(tally), 0),
      waters: count('water'),
      extras: { cigarette: count('cigarette'), bag: 0, piss: count('piss'), shit: count('shit') },
      live: update.live,
    };
  });

  private readonly wait = patience(
    this.clock.now,
    computed(() => this.total() !== null),
  );
  /** Still getting the total, as opposed to having no signal. */
  readonly loading = this.wait.loading;

  constructor() {
    const open = this.open;
    if (!open) {
      return;
    }

    // Join tonight's tally, and again when the night rolls over or the connection drops.
    effect((onCleanup) => {
      const night = this.night();
      this.attempt();
      let current = true;
      let connection: GroupConnection | null = null;
      let retry: ReturnType<typeof setTimeout> | undefined;
      const tryAgain = () => {
        if (current) {
          retry = setTimeout(() => this.attempt.update((n) => n + 1), RETRY_MS);
        }
      };
      onCleanup(() => {
        current = false;
        clearTimeout(retry);
        connection?.close();
        this.connection = null;
      });
      untracked(() => {
        this.sent = null;
        this.update.set(null);
        this.heardFromServer.set(false);
        open(
          night,
          (update) => {
            if (current) {
              this.update.set(update);
              if (update.live) {
                this.heardFromServer.set(true);
              }
            }
          },
          tryAgain,
        ).then((opened) => {
          if (current) {
            connection = this.connection = opened;
            this.sync();
          } else {
            opened.close();
          }
        }, tryAgain);
      });
    });

    effect(() => {
      this.mine();
      this.update();
      untracked(() => this.sync());
    });

    const window = globalThis.window;
    const online = () => {
      this.wait.restart();
      if (!this.connection) {
        this.attempt.update((n) => n + 1);
      }
    };
    window.addEventListener('online', online);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('online', online));
  }

  private sync(): void {
    const update = this.update();
    const mine = this.mine();
    // Wait for the server's word first, or a stale zero could look like a disagreement.
    if (!this.connection || !update || !this.heardFromServer()) {
      return;
    }
    const wanted = update.mine ?? EMPTY;
    if (sameTally(mine, wanted) || (this.sent && sameTally(mine, this.sent))) {
      return;
    }
    this.sent = mine;
    // A refused write leaves the group's copy as it was; the next drink tries again.
    this.connection.send(mine).catch(() => undefined);
  }
}

const EMPTY: Tally = noneOfAnything();

function sameTally(a: Tally, b: Tally): boolean {
  return DRINK_KINDS.every((kind) => a[kind] === b[kind]);
}
