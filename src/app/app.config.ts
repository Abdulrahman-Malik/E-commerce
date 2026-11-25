import {
  ApplicationConfig,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';

import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';

import { provideClientHydration } from '@angular/platform-browser';
import { NgxSpinnerModule } from 'ngx-spinner';
import { provideToastr } from 'ngx-toastr';

import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';

import { loadingInterceptor } from './core/interceptors/loading-interceptor';
import { errorInterceptor } from './core/interceptors/error-interceptor';
import { headerInterceptor } from './core/interceptors/header-interceptor';
import { provideAnimations } from '@angular/platform-browser/animations';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    provideToastr(),
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
      withViewTransitions(),
    ),

    provideClientHydration(),

    importProvidersFrom(NgxSpinnerModule),

    provideToastr({
      timeOut: 3500,
      positionClass: 'toast-top-right',
      progressBar: true,
      closeButton: true,
      newestOnTop: true,
      preventDuplicates: true,
      toastClass: 'ngx-toastr premium-toast',
      enableHtml: false,
      tapToDismiss: true,
      progressAnimation: 'decreasing',
    }),

    provideHttpClient(withInterceptors([loadingInterceptor, errorInterceptor, headerInterceptor])),
  ],
};
