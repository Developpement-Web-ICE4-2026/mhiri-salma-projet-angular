import { RenderMode, ServerRoute } from '@angular/ssr';

/*
 * Pages publiques pré-rendues (SEO, premier affichage instantané).
 * L'espace applicatif dépend du JWT stocké dans le navigateur : il est
 * rendu côté client uniquement.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: 'register', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client }
];
