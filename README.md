# Gooch Week

A phone-first web app for a pub crawl on Sunday 27 December 2026: what's on now, the plan, who's
on the crawl, and a drinks tally with a group total. Built with Angular and Angular Material, hosted on
GitHub Pages at <https://jamesjordan.dev/pub-crawl/>.

The repo and site are public. Use first names or nicknames only in the data files.

## Editing the data

Both files live in `data/` and can be edited straight from GitHub on a phone. Commit to `main` and
the site updates once the deploy finishes. Open apps check for changes every 30 seconds.

Times are ISO 8601 with Sydney's summer offset: `2026-12-27T13:00:00+11:00`.

### `data/status.json`

```json
{
  "updatedAt": "2026-12-27T14:10:00+11:00",
  "banner": "Running 20 minutes late",
  "merge": { "James": "Jimbo" },
  "hide": ["Some Joker"],
  "people": [
    {
      "id": "example",
      "name": "Example",
      "log": [
        { "at": "2026-12-27T12:05:00+11:00", "type": "in" },
        { "at": "2026-12-27T14:10:00+11:00", "type": "out" }
      ]
    }
  ]
}
```

- `updatedAt`: when you made the change. Shown on the Crew page.
- `banner`: a message shown across the top of every page, or `null` for none.
- `merge`: optional. Shows everything logged under the first name as the second.
- `hide`: optional. Names to leave off the list, whoever added them.
- `people`: people the organiser has checked in. Most check themselves in on the Crew page, and
  matching names are joined up automatically, ignoring case. Add someone the first time. `id` must be unique.
- `log`: append an `in` when they join the crawl and an `out` when they leave it. It's for the crawl
  as a whole, not each venue. If they come back, add another `in`; don't delete old entries.

### `data/itinerary.json`

A `stops` list, in visiting order. Each stop has:

| Field          | Notes                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `id`           | Unique, any text                                                                                               |
| `name`         | Venue name. Used with `address` for the Google Maps link                                                       |
| `start`, `end` | Optional date-times as above. No `start` shows "Time to be confirmed"; no `end` runs until the next timed stop |
| `approx`       | Optional. `true` shows the times as "About"                                                                    |
| `address`      | Text                                                                                                           |
| `note`         | Optional text                                                                                                  |
| `status`       | `"confirmed"` or `"tbc"`                                                                                       |

`menus` is optional: a list of `{ "name", "items" }`, where each item has a `name` and, if known, a
`price` and an `about`, all text. A stop with menus gets a Menu button.
`menuUrl` is an optional https link to the venue's own menu, and gets a button too.

### If you make a typo

Invalid JSON fails the deploy, so the last good version stays up. If a single stop or person is
missing something essential, the app skips that entry and shows the rest.

## Development

Needs Node 24.15+ or 26+.

```sh
npm install
npm start                      # http://localhost:4200
npm test -- --watch=false
npm run build
```

The service worker only runs in production builds.

- `src/app/time`: the clock, Sydney time formatting, and working out where the crawl is up to
- `src/app/data`: loading and validating the JSON files
- `src/app/crew`: turning check-in logs into who's on and who's left
- `src/app/drinks`: the drinks tally
- `src/app/pages`: the four screens

Each person's drinks are stored in their browser's `localStorage`. The group total adds up the
counts from every phone through Firebase Firestore, with anonymous sign-in. Only the number of each
type is sent, never names or notes. Anyone who opens the site can add to it.

Self check-ins live there too, as a name, a time and in or out. Each night starts empty at 5 am.
Anyone who opens the site can read and add them, and a phone can undo its own.

- `src/app/data/firebase-config.ts`: which Firebase project. Set it to `null` to turn the group
  total and self check-ins off.
- `firestore.rules`: who can read and write. It isn't deployed from here, so paste any change into
  the Firebase console under Firestore Database, Rules.

## When it's over

The 2026 crawl is finished, so the app is read-only. `final` in `data/status.json` holds the group's
score and hides everything that adds or changes anything, `people` holds the final crew list,
`FIREBASE_CONFIG` is `null`, and `firestore.rules` locks the database. To run another one, remove
`final`, empty `people`, and restore the other two files from before the "Shut it down" commit.

## Votekick

Anyone on the crawl can vote to boot someone else from the Crew page, one vote per phone, which
they can take back while the vote is running. A couple of
votes within half an hour puts a banner up for everyone with the app open, and enough of them boots
the person off. The app never says how many that is; see `src/app/crew/votekick.ts`. Votes lapse after
half an hour without another. Whoever's booted can check back in after half an hour, and the count
starts again. To let someone back early, add an `in` to `data/status.json`.

## Notifications

After each deploy, `scripts/notify.mjs` compares the banner and the stop times with what it last saw
and notifies everyone who's opted in: the banner as written, or "Still at X until Y, then heading to
Z" when times change. Other edits are silent. It needs a repo secret, `FIREBASE_SERVICE_ACCOUNT`,
holding the JSON key from Firebase's project settings, and `WEB_PUSH_KEY` in
`src/app/data/firebase-config.ts`. Without the secret it does nothing.

iPhones only allow notifications once the site is on the home screen.

`scripts/leavers.mjs` announces people who check themselves out. The Leavers workflow keeps it
watching until 5 am. Start it from the Actions tab on the day.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`, or by hand from the Actions tab. In
the repo's Settings, under Pages, set the source to **GitHub Actions** once.

The built app is cached against a fingerprint of everything except `data/` and Markdown files. A
data-only change reuses that build, swaps in the new JSON and deploys, without installing or
building anything. During a burst of changes GitHub cancels all but the newest waiting deploy; those
cancelled runs are normal.

**Moving to a custom domain:** set `BASE_HREF` to `/` at the top of the workflow, and set the domain
under Settings, Pages. Drinks already logged stay with the old address, so avoid moving mid-crawl.
