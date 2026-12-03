import { createReducer, on } from '@ngrx/store';
import { AuthResponse } from '../../../core/auth.models';
import * as AuthActions from './auth.actions';

export interface AuthState {
  user: AuthResponse['user'] | null;
  accessToken: string | null;
  initialized: boolean;
  loading: boolean;
  loggingOut: boolean;
  error: string | null;
}

export const initialAuthState: AuthState = {
  user: null,
  accessToken: null,
  initialized: false,
  loading: false,
  loggingOut: false,
  error: null,
};

export const authReducer = createReducer(
  initialAuthState,
  on(AuthActions.login, AuthActions.register, (state) => ({ ...state, loading: true, error: null })),
  on(AuthActions.authSucceeded, (state, { response }) => ({
    ...state,
    user: response.user,
    accessToken: response.accessToken,
    initialized: true,
    loading: false,
    loggingOut: false,
    error: null,
  })),
  on(AuthActions.authFailed, (state, { message }) => ({
    ...state, initialized: true, loading: false, loggingOut: false, error: message,
  })),
  on(AuthActions.sessionRestored, (state) => ({ ...state, initialized: true })),
  on(AuthActions.sessionRestoreFailed, (state, { message }) => ({
    ...state, initialized: true, error: message,
  })),
  on(AuthActions.logout, (state) => ({ ...state, loggingOut: true, error: null })),
  on(AuthActions.logoutSucceeded, () => ({ ...initialAuthState, initialized: true })),
  on(AuthActions.logoutFailed, (state, { message }) => ({
    ...state, loggingOut: false, error: message,
  })),
);
