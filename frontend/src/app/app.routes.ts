import { Routes } from '@angular/router';

import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { Dashboard } from './features/dashboard/dashboard';

import { ProjectList } from './features/projects/project-list/project-list';
import { ProjectDetails } from './features/projects/project-details/project-details';

import { TaskList } from './features/tasks/task-list/task-list';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: Login
  },
  {
    path: 'register',
    component: Register
  },
  {
    path: 'dashboard',
    component: Dashboard
  },
  {
    path: 'projects',
    component: ProjectList
  },
  {
    path: 'projects/:id',
    component: ProjectDetails
  },
  {
    path: 'tasks',
    component: TaskList
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];