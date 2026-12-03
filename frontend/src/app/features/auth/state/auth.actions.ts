import { createAction, props } from '@ngrx/store';
import { AuthResponse, Credentials } from '../../../core/auth.models';

export const login = createAction('[Auth] Login', props<{ credentials: Credentials }>());
export const register = createAction('[Auth] Register', props<{ credentials: Credentials }>());
export const authSucceeded = createAction(
  '[Auth] Succeeded',
  props<{ response: AuthResponse; redirectToDashboard?: boolean }>(),
);
export const authFailed = createAction('[Auth] Failed', props<{ message: string }>());
export const sessionRestored = createAction('[Auth] Session Restored');
export const sessionRestoreFailed = createAction('[Auth] Session Restore Failed', props<{ message: string }>());
export const logout = createAction('[Auth] Logout');
export const logoutSucceeded = createAction('[Auth] Logout Succeeded');
export const logoutFailed = createAction('[Auth] Logout Failed', props<{ message: string }>());
