import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CrawlData } from '../data/crawl-data';
import { CrewEvent } from '../data/models';
import { Clock } from '../time/clock';
import { nightOf } from '../time/sydney';
import { patience } from '../ui/patience';
import { CheckInConnection, CheckInUpdate, OPEN_CHECK_INS, Sending } from './checkin-connection';
import { CrewMember, deriveCrew } from './crew-status';
import { mergePeople, nameKey, realName, tidyName, votesById } from './merge';
import { BANDWAGON, COOLDOWN_MS, tally } from './votekick';

export const ME_KEY = 'gooch-week.me';
const RETRY_MS = 15_000;

interface Remembered {
  /** Who this phone belongs to, if they've said. */
  readonly me: string | null;
  /** Mates checked in from this phone. */
  readonly mates: readonly string[];
}

/** Who's on the crawl: the organiser's list plus everyone's own check-ins. */
@Injectable({ providedIn: 'root' })
export class CrewList {
  private readonly open = inject(OPEN_CHECK_INS);
  private readonly data = inject(CrawlData);
  private readonly clock = inject(Clock);

  private readonly night = computed(() => nightOf(this.clock.now()));
  private readonly update = signal<CheckInUpdate | null>(null);
  private readonly heardFromServer = signal(false);
  private readonly attempt = signal(0);
  private readonly connection = signal<CheckInConnection | null>(null);
  private readonly remembered = signal(recall());

  readonly enabled = this.open !== null;
  /** False until this phone can check people in. */
  readonly ready = computed(() => this.connection() !== null && this.heardFromServer());
  private readonly wait = patience(this.clock.now, this.ready);
  /** Still getting tonight's check-ins, as opposed to having no signal. */
  readonly loading = computed(() => this.enabled && this.wait.loading());
  private readonly unsent = signal(0);
  /** Something from this phone hasn't reached the server yet. */
  readonly sending = computed(() => this.unsent() > 0);
  readonly live = computed(() => this.update()?.live ?? false);

  readonly crew = computed(() =>
    deriveCrew(
      mergePeople(this.data.status(), this.update()?.checkIns ?? [], this.update()?.votes ?? []),
    ),
  );
  readonly myName = computed(() => this.remembered().me);
  /** This phone's owner, once they've checked in tonight. */
  readonly me = computed(() => {
    const name = this.myName();
    return name === null ? null : this.find(name);
  });
  /** Ids of mates this phone can check in and out. */
  readonly mateIds = computed(
    () => new Set(this.remembered().mates.map((name) => this.idOf(name))),
  );
  /** Live votes against people still on the crawl, by id. */
  readonly votes = computed(() => {
    const uid = this.connection()?.uid;
    const byId = votesById(this.update()?.votes ?? [], this.data.status());
    const now = this.clock.now();
    return new Map(
      this.crew().on.flatMap(({ id, name }) => {
        const against = byId.get(id);
        const voters = against && tally(against, now).voters;
        return voters?.size
          ? [[id, { name, count: voters.size, mine: !!uid && voters.has(uid) }] as const]
          : [];
      }),
    );
  });
  /** The votes with enough behind them to ask everyone. */
  readonly bandwagons = computed(() =>
    [...this.votes()]
      .filter(([, vote]) => vote.count >= BANDWAGON)
      .map(([id, vote]) => ({ id, ...vote })),
  );
  readonly changedAt = computed(() => {
    const times = (this.update()?.checkIns ?? []).map((item) => item.at);
    return Math.max(this.data.status()?.updatedAt ?? 0, ...times) || null;
  });

  constructor() {
    const open = this.open;
    if (!open) {
      return;
    }

    // Follow tonight's check-ins, and start over when the night rolls over or the line drops.
    effect((onCleanup) => {
      const night = this.night();
      this.attempt();
      let current = true;
      let opened: CheckInConnection | null = null;
      let retry: ReturnType<typeof setTimeout> | undefined;
      const tryAgain = () => {
        if (current) {
          retry = setTimeout(() => this.attempt.update((n) => n + 1), RETRY_MS);
        }
      };
      onCleanup(() => {
        current = false;
        clearTimeout(retry);
        opened?.close();
      });
      untracked(() => {
        this.connection.set(null);
        this.heardFromServer.set(false);
        open(
          night,
          (update) => {
            // An empty copy from memory mustn't wipe a list we already have.
            if (current && (update.live || this.heardFromServer())) {
              this.update.set(update);
              this.heardFromServer.set(true);
            }
          },
          tryAgain,
        ).then((connection) => {
          if (current) {
            opened = connection;
            this.connection.set(connection);
          } else {
            connection.close();
          }
        }, tryAgain);
      });
    });

    // Last night's crew doesn't carry over.
    let shownNight = untracked(this.night);
    effect(() => {
      const night = this.night();
      if (night !== shownNight) {
        shownNight = night;
        this.update.set(null);
      }
    });

    const online = () => {
      this.wait.restart();
      if (!untracked(this.connection)) {
        this.attempt.update((n) => n + 1);
      }
    };
    window.addEventListener('online', online);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('online', online));
  }

  /** Whoever goes by this name tonight, on the crawl or not. */
  find(name: string) {
    const id = this.idOf(name);
    const { on, left } = this.crew();
    return [...on, ...left].find((member) => member.id === id) ?? null;
  }

  record(name: string, type: CrewEvent['type']) {
    const connection = this.connection();
    if (!connection) {
      throw new Error('Not connected');
    }
    return this.track(connection.add(tidyName(name), type));
  }

  /** When someone who's been booted can come back, or null if they're free to. */
  bootedUntil(member: CrewMember): number | null {
    const until = member.kicked && member.leftAt !== null ? member.leftAt + COOLDOWN_MS : 0;
    return until > this.clock.now() ? until : null;
  }

  /** Only people on the crawl get a say, and not about themselves. */
  canVote(id: string): boolean {
    const me = this.me();
    return this.ready() && !!me?.on && me.id !== id && !this.votes().get(id)?.mine;
  }

  vote(name: string) {
    const connection = this.connection();
    if (!connection) {
      throw new Error('Not connected');
    }
    return this.track(connection.vote(tidyName(name)));
  }

  /** Withdraws this phone's vote from the current round. Kicks that already happened stand. */
  async takeBackVote(id: string): Promise<void> {
    const connection = this.connection();
    if (!connection) {
      throw new Error('Not connected');
    }
    const against = votesById(this.update()?.votes ?? [], this.data.status()).get(id) ?? [];
    const lastKick = tally(against, Infinity).kickedAt.at(-1) ?? -Infinity;
    await connection.removeVotes(
      against
        .filter((vote) => vote.by === connection.uid && vote.at > lastKick)
        .map((vote) => vote.id),
    );
  }

  setMe(name: string | null): void {
    this.remember({ ...this.remembered(), me: name && tidyName(name) });
  }

  addMate(name: string): void {
    const { me, mates } = this.remembered();
    if (!mates.some((mate) => nameKey(mate) === nameKey(name))) {
      this.remember({ me, mates: [...mates, tidyName(name)] });
    }
  }

  private track(item: Sending): Sending {
    this.unsent.update((n) => n + 1);
    const done = () => this.unsent.update((n) => n - 1);
    item.sent.then(done, done);
    return item;
  }

  private idOf(name: string): string {
    return nameKey(realName(name, this.data.status()));
  }

  private remember(value: Remembered): void {
    this.remembered.set(value);
    try {
      localStorage.setItem(ME_KEY, JSON.stringify(value));
    } catch {
      // Storage blocked or full. It'll last until the app closes.
    }
  }
}

function recall(): Remembered {
  try {
    const raw = JSON.parse(localStorage.getItem(ME_KEY) ?? 'null') as Partial<Remembered> | null;
    return {
      me: typeof raw?.me === 'string' ? raw.me : null,
      mates: Array.isArray(raw?.mates)
        ? raw.mates.filter((name): name is string => typeof name === 'string')
        : [],
    };
  } catch {
    return { me: null, mates: [] };
  }
}
