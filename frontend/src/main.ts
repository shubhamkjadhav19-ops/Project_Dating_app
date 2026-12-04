import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAppInitializer, inject } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideStore, Store } from '@ngrx/store';
import { catchError, firstValueFrom, of, tap } from 'rxjs';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { AuthResponse } from './app/core/auth.models';
import { authReducer } from './app/features/auth/state/auth.reducer';
import { AuthEffects } from './app/features/auth/state/auth.effects';
import * as AuthActions from './app/features/auth/state/auth.actions';
import { apiBaseUrlInterceptor } from './app/core/api-base-url.interceptor';
import { authTokenInterceptor } from './app/core/auth-token.interceptor';

bootstrapApplication(AppComponent, {
  providers: [
    provideAnimations(),
    provideHttpClient(withInterceptors([apiBaseUrlInterceptor, authTokenInterceptor])),
    provideAppInitializer(() => {
      const http = inject(HttpClient);
      const store = inject(Store);
      return firstValueFrom(http.post<AuthResponse>('/api/v1/auth/refresh', {}, { withCredentials: true }).pipe(
        tap((response) => store.dispatch(AuthActions.authSucceeded({ response }))),
        catchError((error: HttpErrorResponse) => {
          if (error.status === 401) {
            store.dispatch(AuthActions.sessionRestored());
          } else {
            store.dispatch(AuthActions.sessionRestoreFailed({
              message: 'Unable to restore your session. Please sign in again.',
            }));
          }
          return of(null);
        }),
      ));
    }),
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled' })),
    provideStore({ auth: authReducer }),
    provideEffects([AuthEffects]),
  ],
}).catch((error: unknown) => console.error(error));
