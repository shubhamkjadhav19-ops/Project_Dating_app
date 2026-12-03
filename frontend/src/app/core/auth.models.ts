export interface User {
  id: string;
  email: string;
  status: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: User;
}

export interface Credentials {
  email: string;
  password: string;
}
