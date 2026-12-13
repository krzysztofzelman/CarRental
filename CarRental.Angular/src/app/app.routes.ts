import { Routes } from '@angular/router';
import { AppShellComponent } from './layout/shell/app-shell.component';

export const routes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-page.component').then(
            (module) => module.DashboardPageComponent,
          ),
        data: { titleKey: 'nav.dashboard' },
      },
      {
        path: 'vehicles',
        loadChildren: () =>
          import('./features/vehicles/vehicles.routes').then((module) => module.VEHICLES_ROUTES),
      },
      {
        path: 'rentals',
        loadComponent: () =>
          import('./features/coming-soon/coming-soon-page.component').then(
            (module) => module.ComingSoonPageComponent,
          ),
        data: { titleKey: 'nav.rentals', comingSoonSection: 'nav.rentals' },
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./features/coming-soon/coming-soon-page.component').then(
            (module) => module.ComingSoonPageComponent,
          ),
        data: { titleKey: 'nav.customers', comingSoonSection: 'nav.customers' },
      },
      {
        path: 'statistics',
        loadComponent: () =>
          import('./features/coming-soon/coming-soon-page.component').then(
            (module) => module.ComingSoonPageComponent,
          ),
        data: { titleKey: 'nav.statistics', comingSoonSection: 'nav.statistics' },
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/coming-soon/coming-soon-page.component').then(
            (module) => module.ComingSoonPageComponent,
          ),
        data: { titleKey: 'nav.settings', comingSoonSection: 'nav.settings' },
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/not-found/not-found-page.component').then(
            (module) => module.NotFoundPageComponent,
          ),
        data: { titleKey: 'common.notFoundTitle' },
      },
    ],
  },
];
