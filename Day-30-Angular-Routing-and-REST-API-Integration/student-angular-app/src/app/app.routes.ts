import { Routes } from '@angular/router';

import { Home } from './pages/home/home';
import { Students } from './pages/students/students';
import { StudentDetail } from './pages/student-detail/student-detail';
import { AddStudent } from './pages/add-student/add-student';

export const routes: Routes = [
  {
    path: 'home',
    component: Home
  },
  {
    path: 'students',
    component: Students
  },
  {
    path: 'students/:id',
    component: StudentDetail
  },
  {
    path: 'add-student',
    component: AddStudent
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'home'
  }
];