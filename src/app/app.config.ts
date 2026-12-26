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
import { DrinkStore } from './drinks/drink-store';
import { FIREBASE_CONFIG } from './drinks/firebase-config';
import { OPEN_GROUP, OpenGroup } from './drinks/group-connection';
import { LocalDrinkStore } from './drinks/local-drink-store';
import { provideIcons } from './ui/icons';

const config = FIREBASE_CONFIG;
// Firebase is bigger than the rest of the app, so it only loads once the Drinks page needs it.
const openGroup: OpenGroup | null =
  config &&
  (async (night, onUpdate, onLost) => {
    const { openFirebaseGroup } = await import('./drinks/firebase-group');
    return openFirebaseGroup(config, night, onUpdate, onLost);
  });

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
  ],
};
