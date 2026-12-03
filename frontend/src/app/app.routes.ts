import { Routes } from '@angular/router';
import { AuthPageComponent } from './features/auth/auth-page.component';
import { authGuard, guestGuard } from './core/auth.guard';
import { ProfilePageComponent } from './features/profile/profile-page.component';
import { MatchesPageComponent } from './features/chat/matches-page.component';
import { ChatPageComponent } from './features/chat/chat-page.component';
import { ConnectionsPageComponent } from './features/connections/connections-page.component';
import { DashboardPageComponent } from './features/dashboard/dashboard-page.component';

export const routes: Routes = [
  { path: '', component: AuthPageComponent, canActivate: [guestGuard] },
  {
    path: 'dashboard',
    component: DashboardPageComponent,
    canActivate: [authGuard],
    children: [
      { path: 'discover', component: ConnectionsPageComponent },
      { path: 'matches', component: MatchesPageComponent },
      { path: 'messages/:matchId', component: ChatPageComponent },
      { path: 'messages', component: MatchesPageComponent, data: { pageTitle: 'Messages' } },
      { path: 'settings', component: ProfilePageComponent },
    ],
  },
  { path: 'profile', redirectTo: '/dashboard/settings' },
  { path: 'matches', redirectTo: '/dashboard/matches' },
  { path: 'connections', redirectTo: '/dashboard/discover' },
  { path: 'chat/:matchId', redirectTo: '/dashboard/messages/:matchId' },
  { path: '**', redirectTo: '' },
];
