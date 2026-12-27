import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrewList } from '../crew/crew-list';
import { VoteAction } from '../crew/vote-action';
import { CrawlData } from '../data/crawl-data';
import { Stop } from '../data/models';
import { Clock } from '../time/clock';
import { CrewPage } from './crew-page';
import { EGGS } from './eggs';
import { hero } from './hero';

describe('last drinks', () => {
  const at = (time: string) => Date.parse(`2026-12-${time}:00+11:00`);
  const stop = { id: 'a', name: 'A', start: at('27T18:00'), end: at('27T19:00') } as Stop;

  it.each([
    ['27T19:30', 'What now?'],
    ['27T21:59', 'What now?'],
    ['27T22:00', 'Last drinks'],
    ['28T04:59', 'Last drinks'],
    ['28T05:00', "That's a wrap"],
  ])('at %s says %s', (time, eyebrow) => {
    expect(hero([stop], at(time)).eyebrow).toBe(eyebrow);
  });
});

describe('checking back in', () => {
  it.each([
    [true, 'in', true],
    [false, 'in', false],
    [true, 'out', false],
  ] as const)('booted %s, checking %s: sings %s', (kicked, type, sings) => {
    const open = vi.fn((_message: string) => ({ onAction: () => ({ subscribe: () => {} }) }));
    const list = {
      myName: () => 'Jo',
      live: () => true,
      find: () => ({ kicked }),
      record: () => ({ sent: Promise.resolve(), undo: () => Promise.resolve() }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: CrewList, useValue: list },
        { provide: CrawlData, useValue: {} },
        { provide: Clock, useValue: {} },
        { provide: VoteAction, useValue: {} },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    TestBed.runInInjectionContext(() => new CrewPage())['record']('Jo', type);
    expect(open.mock.calls[0][0].includes(EGGS.backAgain.line)).toBe(sings);
  });
});
