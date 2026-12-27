import { Routes } from '@angular/router';
import { Dashboard } from './components/dashboard';
import { Parent } from './components/parent/parent';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    component: Dashboard
  },
  {
    path: 'parent-child',
    component: Parent
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];