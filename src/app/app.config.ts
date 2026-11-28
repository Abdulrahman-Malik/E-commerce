
import {
  ApplicationConfig,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';

import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';

import { provideClientHydration } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';

import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { NgxSpinnerModule } from 'ngx-spinner';
import { provideToastr } from '@openng/ngx-toastr';

import { routes } from './app.routes';

import { loadingInterceptor } from './core/interceptors/loading-interceptor';
import { errorInterceptor } from './core/interceptors/error-interceptor';
import { headerInterceptor } from './core/interceptors/header-interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    // Animations
    provideAnimations(),

    // Router
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
      withViewTransitions(),
      withComponentInputBinding()
    ),

    provideClientHydration(),

    // Spinner
    importProvidersFrom(NgxSpinnerModule),

    // Toastr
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

    // HTTP Interceptors
    provideHttpClient(
      withInterceptors([
        loadingInterceptor,
        errorInterceptor,
        headerInterceptor,
      ]),
    ),
  ],
};
