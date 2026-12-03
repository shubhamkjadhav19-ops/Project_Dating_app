import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { filter, map, take } from 'rxjs';
import { selectAuthState } from '../features/auth/state/auth.selectors';

export const authGuard: CanActivateFn = () => {
  const store = inject(Store);
  const router = inject(Router);
  return store.select(selectAuthState).pipe(
    filter((state) => state.initialized),
    take(1),
    map((state) => state.accessToken ? true : router.createUrlTree(['/'])),
  );
};

export const guestGuard: CanActivateFn = () => {
  const store = inject(Store);
  const router = inject(Router);
  return store.select(selectAuthState).pipe(
    filter((state) => state.initialized),
    take(1),
    map((state) => state.accessToken ? router.createUrlTree(['/dashboard']) : true),
  );
};
