import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  withHashLocation,
  withInMemoryScrolling,
  withPreloading,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { OPEN_CHECK_INS, OpenCheckIns } from './crew/checkin-connection';
import { FIREBASE_CONFIG, WEB_PUSH_KEY } from './data/firebase-config';
import { DrinkStore } from './drinks/drink-store';
import { OPEN_GROUP, OpenGroup } from './drinks/group-connection';
import { LocalDrinkStore } from './drinks/local-drink-store';
import { provideIcons } from './ui/icons';
import { PUSH_BACKEND, PushBackend } from './ui/push';

const config = FIREBASE_CONFIG;
// Firebase is bigger than the rest of the app, so it loads after the page is up.
const openGroup: OpenGroup | null =
  config &&
  (async (night, onUpdate, onLost) => {
    const { openFirebaseGroup } = await import('./drinks/firebase-group');
    return openFirebaseGroup(config, night, onUpdate, onLost);
  });

const openCheckIns: OpenCheckIns | null =
  config &&
  (async (night, onUpdate, onLost) => {
    const { openFirebaseCheckIns } = await import('./crew/firebase-checkins');
    return openFirebaseCheckIns(config, night, onUpdate, onLost);
  });

const pushKey = WEB_PUSH_KEY;
const push: PushBackend | null =
  config && pushKey
    ? {
        subscribe: async () => (await import('./ui/firebase-push')).subscribe(config, pushKey),
        unsubscribe: async () => (await import('./ui/firebase-push')).unsubscribe(config),
      }
    : null;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Hash URLs, because GitHub Pages can't rewrite deep links to index.html.
      withHashLocation(),
      withPreloading(PreloadAllModules),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWithDelay:1500',
    }),
    provideIcons(),
    { provide: DrinkStore, useClass: LocalDrinkStore },
    { provide: OPEN_GROUP, useValue: openGroup },
    { provide: OPEN_CHECK_INS, useValue: openCheckIns },
    { provide: PUSH_BACKEND, useValue: push },
  ],
};
