import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { selectAccessToken } from '../features/auth/state/auth.selectors';

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(Store).selectSignal(selectAccessToken)();
  if (!token || request.url.includes('/auth/')) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
