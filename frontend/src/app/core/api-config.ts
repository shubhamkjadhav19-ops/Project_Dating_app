const backendOrigin = 'https://project-dating-app.onrender.com';

export function apiUrl(path: string): string {
  if (typeof window !== 'undefined'
      && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return path;
  }
  return new URL(path, backendOrigin).toString();
}

export function webSocketUrl(): string {
  const url = new URL('/ws', backendOrigin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}
