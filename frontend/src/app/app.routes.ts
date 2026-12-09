import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/guards/auth.guard';
import { MainLayout } from './shared/layout/main-layout/main-layout';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'TaskFlow, le tableau Kanban de vos projets',
    loadComponent: () => import('./features/landing/landing').then(m => m.Landing)
  },
  {
    path: 'login',
    title: 'Connexion · TaskFlow',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then(m => m.Login)
  },
  {
    path: 'register',
    title: 'Créer un compte · TaskFlow',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then(m => m.Register)
  },
  {
    // Espace applicatif : session obligatoire
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Vue d’ensemble · TaskFlow',
        loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard)
      },
      {
        path: 'projects',
        title: 'Projets · TaskFlow',
        loadComponent: () =>
          import('./features/projects/project-list/project-list').then(m => m.ProjectList)
      },
      {
        path: 'projects/:id',
        title: 'Projet · TaskFlow',
        loadComponent: () =>
          import('./features/projects/project-details/project-details').then(m => m.ProjectDetails)
      },
      {
        path: 'profile',
        title: 'Profil · TaskFlow',
        loadComponent: () => import('./features/profile/profile').then(m => m.Profile)
      },
      {
        path: 'tasks',
        title: 'Tableau · TaskFlow',
        loadComponent: () => import('./features/tasks/task-list/task-list').then(m => m.TaskList)
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
