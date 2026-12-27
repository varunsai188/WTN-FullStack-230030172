import { Routes } from '@angular/router';
import { Home, StudentList, StudentDetail, AddStudent } from './pages';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
  { path: 'students', component: StudentList },
  { path: 'students/:id', component: StudentDetail },
  { path: 'add-student', component: AddStudent },
  { path: '**', redirectTo: 'home' }
];
