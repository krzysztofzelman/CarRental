import { Routes } from '@angular/router';

export const VEHICLES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./vehicles-page.component').then((module) => module.VehiclesPageComponent),
    data: { titleKey: 'nav.vehicles' },
  },
];
