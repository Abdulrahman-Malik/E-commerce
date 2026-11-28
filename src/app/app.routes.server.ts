
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'category-details/:id',
    renderMode: RenderMode.Client,
  },
  {
    path: 'shop/:id/:slug',
    renderMode: RenderMode.Client,
  },
  {
    path: 'brand/:id',
    renderMode: RenderMode.Client,
  },
  {
    path: 'checkout/:id',
    renderMode: RenderMode.Client,
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
