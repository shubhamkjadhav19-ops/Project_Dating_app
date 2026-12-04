import { HttpInterceptorFn } from '@angular/common/http';
import { apiUrl } from './api-config';

export const apiBaseUrlInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) {
    return next(request);
  }

  return next(request.clone({
    url: apiUrl(request.url),
    withCredentials: true,
  }));
};
