import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AuthState } from './auth.reducer';

export const selectAuthState = createFeatureSelector<AuthState>('auth');
export const selectAccessToken = createSelector(selectAuthState, (state) => state.accessToken);
export const selectAuthLoading = createSelector(selectAuthState, (state) => state.loading);
export const selectLoggingOut = createSelector(selectAuthState, (state) => state.loggingOut);
export const selectAuthError = createSelector(selectAuthState, (state) => state.error);
export const selectCurrentUser = createSelector(selectAuthState, (state) => state.user);
