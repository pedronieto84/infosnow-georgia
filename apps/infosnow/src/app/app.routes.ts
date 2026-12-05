import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'estacion/:slug',
    loadComponent: () =>
      import('./features/resort-detail/resort-detail.component').then(
        (m) => m.ResortDetailComponent
      ),
  },
  {
    path: 'comparador',
    loadComponent: () =>
      import('./features/comparador/comparador.component').then(
        (m) => m.ComparadorComponent
      ),
  },
  {
    path: 'historico',
    loadComponent: () =>
      import('./features/historico/historico.component').then(
        (m) => m.HistoricoComponent
      ),
  },
  {
    path: 'webcams',
    loadComponent: () =>
      import('./features/webcams/webcams.component').then(
        (m) => m.WebcamsComponent
      ),
  },
  {
    path: 'videos',
    loadComponent: () =>
      import('./features/videos/videos.component').then(
        (m) => m.VideosComponent
      ),
  },
  {
    path: 'opiniones',
    loadComponent: () =>
      import('./features/opiniones/opiniones.component').then(
        (m) => m.OpinionesComponent
      ),
  },
  {
    path: 'comunidad',
    loadComponent: () =>
      import('./features/comunidad/comunidad.component').then(
        (m) => m.ComunidadComponent
      ),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin/admin.component').then((m) => m.AdminComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
