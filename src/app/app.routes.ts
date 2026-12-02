import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';

export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/home-page/home-page').then((m) => m.HomePage),
      },
      {
        path: 'applications',
        loadComponent: () =>
          import('./pages/applications/my-applications/my-applications').then(
            (m) => m.MyApplications
          ),
      },
      {
        path: 'applications/new',
        loadComponent: () =>
          import('./pages/applications/applications-create/applications-create').then(
            (m) => m.ApplicationsCreate
          ),
      },
    ],
  },
];
