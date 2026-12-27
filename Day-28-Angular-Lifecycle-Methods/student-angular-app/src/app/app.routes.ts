
import { Routes } from '@angular/router';
import { Dashboard } from './components/dashboard';
import { Parent } from './components/parent/parent';
import { LifecycleDemo } from './components/lifecycle-demo/lifecycle-demo';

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
    path: 'lifecycle',
    component: LifecycleDemo
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
