export interface Vote {
  readonly id: string;
  readonly target: string;
  /** The phone that voted. */
  readonly by: string;
  readonly at: number;
}

/** This many votes and everyone gets asked to join in. */
export const BANDWAGON = 2;
/** This many and they're off the crawl. Never shown in the app; half the fun is not knowing. */
export const KICKED = 5;
/** Votes go stale after this long without another one. */
export const VOTE_WINDOW_MS = 30 * 60_000;

/** How long before someone who's been booted can check back in. */
export const COOLDOWN_MS = 30 * 60_000;

export interface Tribunal {
  /** Phones with a vote that still counts. */
  readonly voters: ReadonlySet<string>;
  /** Every time the vote went all the way. */
  readonly kickedAt: readonly number[];
}

/**
 * Tallies the votes against one person. The first few have to land within the same half hour; from
 * then on the bandwagon rolls for as long as each vote comes within half an hour of the last. A
 * kick, or running out of steam, wipes the slate.
 */
export function tally(votes: readonly Vote[], now: number): Tribunal {
  const kickedAt: number[] = [];
  let live: Vote[] = [];
  const expire = (at: number) => {
    const last = live.at(-1);
    if (live.length >= BANDWAGON) {
      if (last && at - last.at > VOTE_WINDOW_MS) {
        live = [];
      }
    } else {
      live = live.filter((vote) => at - vote.at <= VOTE_WINDOW_MS);
    }
  };
  for (const vote of [...votes].sort((a, b) => a.at - b.at)) {
    expire(vote.at);
    if (live.some((existing) => existing.by === vote.by)) {
      continue;
    }
    live.push(vote);
    if (live.length === KICKED) {
      kickedAt.push(vote.at);
      live = [];
    }
  }
  expire(now);
  return { voters: new Set(live.map((vote) => vote.by)), kickedAt };
}
