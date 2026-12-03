import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, mergeMap, of, tap } from 'rxjs';
import { AuthResponse } from '../../../core/auth.models';
import * as AuthActions from './auth.actions';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = '/api/v1/auth';

  readonly login$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.login),
    mergeMap(({ credentials }) => this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      map((response) => AuthActions.authSucceeded({ response, redirectToDashboard: true })),
      catchError((error: HttpErrorResponse) => of(AuthActions.authFailed({
        message: error.error?.message ?? error.error?.detail ?? 'Unable to sign in. Check your details and try again.',
      }))),
    )),
  ));

  readonly register$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.register),
    mergeMap(({ credentials }) => this.http.post<AuthResponse>(`${this.apiUrl}/register`, credentials).pipe(
      map((response) => AuthActions.authSucceeded({ response, redirectToDashboard: true })),
      catchError((error: HttpErrorResponse) => of(AuthActions.authFailed({
        message: error.error?.message ?? error.error?.detail ?? 'Unable to create your account. Please try again.',
      }))),
    )),
  ));

  readonly authSuccessNavigation$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.authSucceeded),
    tap(({ redirectToDashboard }) => {
      if (redirectToDashboard) {
        void this.router.navigateByUrl('/dashboard');
      }
    }),
  ), { dispatch: false });

  readonly logout$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.logout),
    exhaustMap(() => this.http.post<void>(`${this.apiUrl}/logout`, {}, { withCredentials: true }).pipe(
      map(() => AuthActions.logoutSucceeded()),
      catchError(() => of(AuthActions.logoutFailed({
        message: 'Unable to log out. Check your connection and try again.',
      }))),
    )),
  ));

  readonly logoutNavigation$ = createEffect(() => this.actions$.pipe(
    ofType(AuthActions.logoutSucceeded),
    tap(() => void this.router.navigateByUrl('/')),
  ), { dispatch: false });
}
