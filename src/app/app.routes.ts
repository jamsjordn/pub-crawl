import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'now' },
  {
    path: 'now',
    title: 'Now | Gooch Week',
    loadComponent: () => import('./pages/now-page').then((m) => m.NowPage),
  },
  {
    path: 'plan',
    title: 'Plan | Gooch Week',
    loadComponent: () => import('./pages/plan-page').then((m) => m.PlanPage),
  },
  {
    path: 'crew',
    title: 'Crew | Gooch Week',
    loadComponent: () => import('./pages/crew-page').then((m) => m.CrewPage),
  },
  {
    path: 'drinks',
    title: 'Drinks | Gooch Week',
    loadComponent: () => import('./pages/drinks-page').then((m) => m.DrinksPage),
  },
  { path: '**', redirectTo: 'now' },
];
