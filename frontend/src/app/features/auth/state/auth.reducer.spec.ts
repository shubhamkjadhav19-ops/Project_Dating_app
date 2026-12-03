import {
  authSucceeded,
  login,
  logout,
  logoutFailed,
  logoutSucceeded,
  sessionRestoreFailed,
  sessionRestored,
} from './auth.actions';
import { authReducer, initialAuthState } from './auth.reducer';

describe('authReducer', () => {
  it('clears stale errors and marks an authentication attempt as loading', () => {
    const state = authReducer({ ...initialAuthState, error: 'previous error' },
      login({ credentials: { email: 'person@example.com', password: 'a-secure-password' } }));

    expect(state.loading).toBeTrue();
    expect(state.error).toBeNull();
  });

  it('stores the returned user and token only in application state', () => {
    const response = {
      accessToken: 'access-token',
      tokenType: 'Bearer' as const,
      expiresAt: '2026-01-01T00:15:00Z',
      user: {
        id: 'b6921839-15df-46ea-b544-98e42afc28fa',
        email: 'person@example.com',
        status: 'ACTIVE',
        createdAt: '2026-01-01T00:00:00Z',
      },
    };

    const state = authReducer({ ...initialAuthState, loading: true }, authSucceeded({ response }));

    expect(state.accessToken).toBe('access-token');
    expect(state.user?.email).toBe('person@example.com');
    expect(state.loading).toBeFalse();
  });

  it('keeps the session until the server confirms logout', () => {
    const state = authReducer({ ...initialAuthState, accessToken: 'token' }, logout());
    expect(state.accessToken).toBe('token');
    expect(state.loggingOut).toBeTrue();

    const loggedOut = authReducer(state, logoutSucceeded());
    expect(loggedOut).toEqual({ ...initialAuthState, initialized: true });
  });

  it('keeps the session and surfaces an error if logout fails', () => {
    const state = authReducer({ ...initialAuthState, accessToken: 'token', loggingOut: true },
      logoutFailed({ message: 'Logout failed.' }));
    expect(state.accessToken).toBe('token');
    expect(state.loggingOut).toBeFalse();
    expect(state.error).toBe('Logout failed.');
  });

  it('marks an absent refresh session as initialized', () => {
    const state = authReducer(initialAuthState, sessionRestored());
    expect(state.initialized).toBeTrue();
    expect(state.accessToken).toBeNull();
  });

  it('surfaces errors while restoring a session', () => {
    const state = authReducer(initialAuthState,
      sessionRestoreFailed({ message: 'Unable to restore the session.' }));
    expect(state.initialized).toBeTrue();
    expect(state.error).toBe('Unable to restore the session.');
  });
});
