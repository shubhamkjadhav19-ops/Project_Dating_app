import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from '@ngrx/store';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { PresenceClientService } from '../../core/presence-client.service';
import { selectCurrentUser, selectLoggingOut, selectAuthError } from '../auth/state/auth.selectors';
import * as AuthActions from '../auth/state/auth.actions';
import { MatchSummary } from '../chat/chat.models';
import { Profile } from '../profile/profile.models';

interface IncomingRequestSummary {
  requestId: string;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [DatePipe, RouterLink, RouterLinkActive, RouterOutlet, MatButtonModule],
  template: `
    <div class="dashboard-shell">
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard" aria-label="Pairly dashboard">
          <span class="brand-mark">p</span><span>pairly</span>
        </a>

        <p class="nav-label">MENU</p>
        <nav class="navigation" aria-label="Main navigation">
          <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            <span>Dashboard</span>
          </a>
          <a routerLink="/dashboard/discover" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 8.8 2.5Z"/></svg>
            <span>Discover</span>
          </a>
          <a routerLink="/dashboard/matches" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.8 19c.5-3 2.8-4.7 6.2-4.7s5.8 1.7 6.2 4.7M15 14.7c3.5-.2 5.7 1.3 6.2 3.8"/></svg>
            <span>Matches</span>
          </a>
          <a routerLink="/dashboard/messages" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m5 7 7 5 7-5"/></svg>
            <span>Messages</span>
          </a>
          <a routerLink="/dashboard" fragment="reports">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V5M16 20v-8M22 20V8"/></svg>
            <span>Reports</span>
          </a>
          <a routerLink="/dashboard/settings" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.5 2.6-1.8-.7a8 8 0 0 1-1.5.9l-.3 1.9h-3l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.7-1.5-2.6 1.5-1.2a7 7 0 0 1 0-1.8l-1.5-1.2 1.5-2.6 1.8.7a8 8 0 0 1 1.5-.9l.3-1.9h3l.3 1.9a8 8 0 0 1 1.5.9l1.8-.7 1.5 2.6-1.5 1.2a7 7 0 0 1 0 1.8Z"/></svg>
            <span>Settings</span>
          </a>
        </nav>

        <div class="sidebar-bottom">
          <div class="help-card">
            <span class="help-icon">?</span>
            <strong>Need a hand?</strong>
            <span>Visit your profile to update your account.</span>
            <a routerLink="/dashboard/settings">Account settings <span aria-hidden="true">→</span></a>
          </div>
          <button class="logout" type="button" [disabled]="loggingOut()" (click)="logout()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
            <span>{{ loggingOut() ? 'Logging out…' : 'Log out' }}</span>
          </button>
        </div>
      </aside>

      <section class="content">
        <header class="topbar">
          <div class="breadcrumb"><span>Pages</span><span aria-hidden="true">/</span>
            <strong>{{ pageTitle() }}</strong>
          </div>
          <a class="account" routerLink="/dashboard/settings" aria-label="Open account settings">
            <span class="account-avatar">
              @if (accountPhotoUrl()) {
                <img [src]="accountPhotoUrl()" alt="">
              } @else {
                {{ initials() }}
              }
            </span>
            <span class="account-email">{{ currentUser()?.email }}</span>
          </a>
        </header>

        <div class="page-content">
          @if (isDashboardOverview()) {
          @if (authError()) {
            <p class="alert" role="alert">{{ authError() }}</p>
          }
          @if (loading()) {
            <section class="loading-card" aria-live="polite">Loading your dashboard…</section>
          } @else if (error()) {
            <section class="loading-card">
              <p class="alert" role="alert">{{ error() }}</p>
              <button mat-button type="button" (click)="load()">Try again</button>
            </section>
          } @else {
            <section class="welcome">
              <div>
                <p class="eyebrow">YOUR PAIRLY SPACE</p>
                <h1>Good connections start here.</h1>
                <p>Make time for meaningful conversations and see where they lead.</p>
                <a mat-flat-button class="discover-button" routerLink="/dashboard/discover">Discover people <span aria-hidden="true">→</span></a>
              </div>
              <div class="welcome-art" aria-hidden="true">
                <span class="art-heart">♡</span><span class="art-sparkle">✦</span><span class="art-dot"></span>
              </div>
            </section>

            <section class="stats" aria-label="Your activity">
              <article class="stat-card">
                <span class="stat-icon matches-icon" aria-hidden="true">♡</span>
                <span class="stat-label">Your matches</span>
                <strong>{{ matches().length }}</strong>
                <a routerLink="/dashboard/matches">View matches <span aria-hidden="true">→</span></a>
              </article>
              <article class="stat-card">
                <span class="stat-icon online-icon" aria-hidden="true">●</span>
                <span class="stat-label">Online now</span>
                <strong>{{ onlineMatchCount() }}</strong>
                <span class="stat-note">of your connections</span>
              </article>
              <article class="stat-card">
                <span class="stat-icon request-icon" aria-hidden="true">✉</span>
                <span class="stat-label">New requests</span>
                <strong>{{ incomingRequests().length }}</strong>
                <a routerLink="/dashboard/discover">Review requests <span aria-hidden="true">→</span></a>
              </article>
            </section>

            <div class="section-grid">
              <section class="panel messages-panel" id="messages">
                <div class="panel-heading">
                  <div><p class="eyebrow">KEEP THE SPARK GOING</p><h2>Your conversations</h2></div>
                  <a mat-button routerLink="/dashboard/matches">All matches <span aria-hidden="true">→</span></a>
                </div>
                @if (recentMatches().length === 0) {
                  <div class="empty-state">
                    <span class="empty-icon" aria-hidden="true">♡</span>
                    <strong>Your conversations start with a connection.</strong>
                    <p>Discover people and send a request to get started.</p>
                    <a mat-button routerLink="/dashboard/discover">Explore people</a>
                  </div>
                } @else {
                  <div class="conversation-list">
                    @for (match of recentMatches(); track match.matchId) {
                      <a class="conversation" [routerLink]="['/dashboard/messages', match.matchId]">
                        <span class="person-avatar">
                          @if (matchPhotoUrls()[match.matchId]) {
                            <img [src]="matchPhotoUrls()[match.matchId]" alt="">
                          } @else {
                            {{ initials(match.otherDisplayName) }}
                          }
                          <i [class.online]="presence.isOnline(match.otherUserId, match.online)"></i>
                        </span>
                        <span class="person-info">
                          <strong>{{ match.otherDisplayName }}</strong>
                          <span>{{ presence.isOnline(match.otherUserId, match.online) ? 'Online now' : 'Connected ' + (match.createdAt | date:'mediumDate') }}</span>
                        </span>
                        <span class="chat-link">Open chat <span aria-hidden="true">→</span></span>
                      </a>
                    }
                  </div>
                }
              </section>

              <section class="panel report-panel" id="reports">
                <div class="panel-heading">
                  <div><p class="eyebrow">A LITTLE RECAP</p><h2>Connection report</h2></div>
                  <span class="report-mark" aria-hidden="true">↗</span>
                </div>
                <p class="report-intro">A snapshot of your Pairly activity.</p>
                <div class="report-row"><span>Accepted connections</span><strong>{{ matches().length }}</strong></div>
                <div class="report-row"><span>Connections online</span><strong>{{ onlineMatchCount() }}</strong></div>
                <div class="report-row"><span>Requests waiting for you</span><strong>{{ incomingRequests().length }}</strong></div>
                <a class="report-action" routerLink="/dashboard/discover">Manage your connections <span aria-hidden="true">→</span></a>
              </section>
            </div>
          }
          }
          <router-outlet />
        </div>
      </section>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; color: #263248; }
    .dashboard-shell { display: grid; grid-template-columns: 88px minmax(0, 1fr); min-height: 100vh;
      background-color: #e9e9f8;
      background-image: repeating-radial-gradient(ellipse at 18% 24%, transparent 0 42px, #ffffff35 44px 45px, transparent 47px 76px); }
    .sidebar { position: sticky; top: 0; display: flex; width: 100%; min-width: 0; height: 100vh; height: 100dvh;
      min-height: min(620px, 100vh); min-height: min(620px, 100dvh); flex-direction: column;
      align-items: center; padding: 22px 10px 14px; background: #191a20; color: #f6f7fb; }
    .brand { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 0; color: #f6f7fb; font-size: 21px;
      font-weight: 750; letter-spacing: -.05em; text-decoration: none; }
    .brand-mark { display: grid; width: 40px; height: 40px; place-items: center; border-radius: 13px;
      background: linear-gradient(140deg, #ed7770, #9d68bd); color: #fff; font-size: 23px; font-weight: 800; }
    .brand > span:not(.brand-mark) { display: none; }
    .nav-label { display: none; }
    .navigation { display: grid; width: 100%; gap: 7px; margin-top: 30px; }
    .navigation a { display: grid; min-height: 58px; justify-items: center; align-content: center; gap: 5px; padding: 7px 3px;
      border-radius: 11px; color: #a7adbb; font-size: 9px; text-decoration: none; transition: background .15s, color .15s; }
    .navigation a:hover { background: #2a2b33; color: #fff; }
    .navigation a.active { background: #34353e; color: #fff; font-weight: 600; }
    .navigation svg, .logout svg { width: 19px; height: 19px; flex: 0 0 auto; fill: none; stroke: currentColor;
      stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
    .sidebar-bottom { width: 100%; margin-top: auto; }
    .help-card { display: none; gap: 8px; margin: 0 2px 18px; padding: 15px; border: 1px solid #eef0f6;
      border-radius: 14px; background: #fafbfe; }
    .help-icon { display: grid; width: 25px; height: 25px; place-items: center; border-radius: 50%; background: #edf2ff; color: #6678c8; font-weight: 700; }
    .help-card strong { font-size: 12px; }
    .help-card > span:not(.help-icon) { color: #8490a2; font-size: 11px; line-height: 1.5; }
    .help-card a { color: #6879ca; font-size: 11px; font-weight: 600; text-decoration: none; }
    .logout { display: flex; width: 100%; min-height: 54px; flex-direction: column; align-items: center; justify-content: center; gap: 5px; padding: 7px 3px;
      border: 0; border-radius: 10px; background: transparent; color: #a7adbb; font: inherit; font-size: 9px; text-align: center; cursor: pointer; }
    .logout:hover:not(:disabled) { background: #2a2b33; color: #fff; }
    .logout:disabled { cursor: wait; opacity: .65; }
    .content { min-width: 0; }
    .topbar { display: flex; min-height: 72px; align-items: center; justify-content: space-between; gap: 18px; padding: 0 clamp(22px, 4vw, 56px);
      border-bottom: 1px solid #edf0f5; background: #fff; }
    .breadcrumb { display: flex; align-items: center; gap: 10px; color: #9aa4b4; font-size: 12px; }
    .breadcrumb strong { color: #36445a; font-weight: 600; }
    .account { display: flex; min-width: 0; align-items: center; gap: 9px; color: #56647a; font-size: 12px; text-decoration: none; }
    .account-avatar { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border-radius: 50%;
      overflow: hidden; background: #e9edfb; color: #6a75b7; font-size: 12px; font-weight: 700; }
    .account-avatar img { width: 100%; height: 100%; object-fit: cover; }
    .account-email { overflow: hidden; max-width: 220px; text-overflow: ellipsis; white-space: nowrap; }
    .page-content { width: min(100%, 1500px); margin: 0 auto; padding: 30px clamp(22px, 4vw, 56px) 48px; }
    .welcome { position: relative; display: flex; min-height: 220px; align-items: center; justify-content: space-between; overflow: hidden;
      padding: 34px 42px; border-radius: 20px; background: linear-gradient(112deg, #fff4f1 0%, #f6f1ff 58%, #eef5ff 100%); }
    .welcome > div:first-child { position: relative; z-index: 1; max-width: 580px; }
    .eyebrow { margin: 0 0 9px; color: #8d78ba; font-size: 10px; font-weight: 750; letter-spacing: .15em; }
    h1 { margin: 0; color: #29364d; font-size: clamp(24px, 3vw, 34px); letter-spacing: -.045em; }
    .welcome p:not(.eyebrow) { margin: 10px 0 20px; color: #7d8798; font-size: 13px; line-height: 1.6; }
    .discover-button { min-height: 40px; padding: 0 17px; border-radius: 10px; background: linear-gradient(110deg, #6d8ce5, #8975d5); color: white; font-size: 12px; }
    .welcome-art { position: relative; width: 195px; height: 165px; flex: 0 0 195px; margin-right: 5%; }
    .art-heart { position: absolute; top: 14px; left: 45px; color: #d78da6; font-size: 132px; line-height: 1; transform: rotate(-12deg); }
    .art-sparkle { position: absolute; top: 5px; right: 12px; color: #b39bd7; font-size: 31px; }
    .art-dot { position: absolute; right: 30px; bottom: 8px; width: 14px; height: 14px; border-radius: 50%; background: #efb589; }
    .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin: 22px 0; }
    .stat-card { display: grid; grid-template-columns: 40px 1fr; align-items: center; column-gap: 12px; row-gap: 2px;
      min-height: 118px; padding: 18px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; }
    .stat-icon { display: grid; width: 38px; height: 38px; grid-row: 1 / span 3; place-items: center; border-radius: 12px; font-size: 19px; }
    .matches-icon { background: #fff0ef; color: #e47b79; }
    .online-icon { background: #ebf8f0; color: #43aa77; font-size: 12px; }
    .request-icon { background: #f0edff; color: #8573c5; }
    .stat-label { color: #7d8798; font-size: 11px; }
    .stat-card strong { color: #29364d; font-size: 25px; line-height: 1.1; }
    .stat-card a, .stat-note { color: #8993a3; font-size: 10px; text-decoration: none; }
    .stat-card a:hover { color: #6879ca; }
    .section-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(280px, .85fr); gap: 18px; align-items: start; }
    .panel { min-width: 0; padding: 22px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; scroll-margin-top: 20px; }
    .panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .panel-heading .eyebrow { margin-bottom: 5px; font-size: 9px; }
    h2 { margin: 0; color: #303d53; font-size: 17px; letter-spacing: -.02em; }
    .panel-heading a { flex: 0 0 auto; color: #7481c9; font-size: 11px; }
    .empty-state { display: grid; justify-items: center; padding: 30px 12px 20px; text-align: center; }
    .empty-icon { display: grid; width: 43px; height: 43px; place-items: center; border-radius: 14px; background: #fff1f0; color: #dd7779; font-size: 24px; }
    .empty-state strong { margin-top: 12px; color: #4a566a; font-size: 12px; }
    .empty-state p { margin: 7px 0 10px; color: #8993a3; font-size: 11px; }
    .empty-state a { color: #7481c9; font-size: 11px; }
    .conversation-list { display: grid; margin-top: 14px; }
    .conversation { display: flex; min-width: 0; align-items: center; gap: 12px; padding: 13px 2px; border-top: 1px solid #f0f2f6; color: inherit; text-decoration: none; }
    .conversation:hover .chat-link { color: #5f70c3; }
    .person-avatar { position: relative; display: grid; width: 40px; height: 40px; flex: 0 0 40px; place-items: center; border-radius: 50%;
      background: linear-gradient(145deg, #84d3d5, #9293db); color: #fff; font-size: 12px; font-weight: 700; }
    .person-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
    .person-avatar i { position: absolute; z-index: 1; right: -1px; bottom: 0; width: 11px; height: 11px;
      border: 2px solid #fff; border-radius: 50%; background: #b8c0cc; }
    .person-avatar i.online { background: #40b77a; }
    .person-info { display: grid; min-width: 0; flex: 1; gap: 4px; }
    .person-info strong { overflow: hidden; color: #414e63; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .person-info > span { color: #929bab; font-size: 10px; }
    .chat-link { flex: 0 0 auto; color: #8893a3; font-size: 10px; }
    .report-mark { display: grid; width: 32px; height: 32px; place-items: center; border-radius: 10px; background: #f1efff; color: #8072c2; }
    .report-intro { margin: 16px 0; color: #9099a8; font-size: 11px; }
    .report-row { display: flex; justify-content: space-between; gap: 10px; padding: 13px 0; border-top: 1px solid #f0f2f6; color: #778397; font-size: 11px; }
    .report-row strong { color: #39475d; font-size: 12px; }
    .report-action { display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; padding: 12px; border-radius: 9px; background: #f5f6fd;
      color: #6f7bc3; font-size: 10px; font-weight: 600; text-decoration: none; }
    .loading-card { min-height: 240px; display: grid; place-content: center; justify-items: center; padding: 24px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; color: #768297; }
    .alert { color: #a53d47; font-size: 12px; }
    @media (max-width: 1100px) {
      .dashboard-shell { grid-template-columns: 80px minmax(0, 1fr); }
      .sidebar { padding-inline: 8px; }
      .welcome { padding-inline: 30px; }
      .section-grid { grid-template-columns: minmax(0, 1.2fr) minmax(250px, .8fr); gap: 14px; }
      .panel { padding: 18px; }
    }
    @media (max-width: 820px) {
      .dashboard-shell { grid-template-columns: minmax(0, 1fr); }
      .sidebar { position: static; display: grid; grid-template-columns: minmax(86px, max-content) minmax(0, 1fr) 48px;
        align-items: center; gap: 0 10px; height: auto; min-height: 0; padding: 8px 12px; border-right: 0; border-bottom: 0; }
      .brand { grid-column: 1; justify-content: flex-start; padding: 0; }
      .brand > span:not(.brand-mark) { display: inline; }
      .nav-label { display: none; }
      .sidebar-bottom { grid-column: 3; display: flex; justify-content: flex-end; width: auto; margin: 0; }
      .help-card { display: none; }
      .logout { width: 48px; min-height: 42px; flex-direction: column; gap: 3px; padding: 3px; }
      .navigation { grid-column: 2; display: flex; min-width: 0; width: 100%; gap: 4px; margin: 0; overflow-x: auto;
        scrollbar-width: none; }
      .navigation::-webkit-scrollbar { display: none; }
      .navigation a { min-height: 46px; flex: 0 0 auto; gap: 5px; padding: 6px 9px; font-size: 10px; }
      .navigation svg { width: 16px; height: 16px; }
    }
    @media (max-width: 640px) {
      .topbar { min-height: 60px; padding-inline: 16px; }
      .account-email { max-width: 130px; }
      .page-content { padding: 18px 14px 32px; }
      .welcome { min-height: 190px; padding: 24px; }
      .welcome-art { position: absolute; right: 0; bottom: -5px; width: 110px; height: 120px; opacity: .35; }
      .art-heart { top: 12px; left: 15px; font-size: 96px; }
      .art-sparkle { right: 9px; font-size: 22px; }
      .stats { grid-template-columns: 1fr; gap: 10px; margin: 14px 0; }
      .stat-card { min-height: 90px; }
      .section-grid { grid-template-columns: 1fr; }
      .panel { padding: 17px; }
    }
    @media (max-width: 560px) {
      .sidebar { grid-template-columns: minmax(0, 1fr) 48px; grid-template-rows: auto auto; padding: 8px 10px; }
      .brand { grid-column: 1; grid-row: 1; }
      .sidebar-bottom { grid-column: 2; grid-row: 1; }
      .navigation { grid-column: 1 / -1; grid-row: 2; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 3px; margin-top: 8px; overflow: visible; }
      .navigation a { min-height: 40px; padding: 4px 2px; }
    }
  `],
})
export class DashboardPageComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly store = inject(Store);
  readonly router = inject(Router);
  readonly presence = inject(PresenceClientService);
  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly loggingOut = this.store.selectSignal(selectLoggingOut);
  readonly authError = this.store.selectSignal(selectAuthError);
  readonly matches = signal<MatchSummary[]>([]);
  readonly incomingRequests = signal<IncomingRequestSummary[]>([]);
  readonly accountPhotoUrl = signal<string | null>(null);
  readonly matchPhotoUrls = signal<Record<string, string>>({});
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly onlineMatchCount = computed(() => this.matches()
    .filter((match) => this.presence.isOnline(match.otherUserId, match.online)).length);
  readonly recentMatches = computed(() => [...this.matches()]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 4));
  private accountPhotoObjectUrl: string | null = null;
  private readonly matchPhotoObjectUrls: string[] = [];

  isDashboardOverview(): boolean {
    return this.router.url.split(/[?#]/, 1)[0] === '/dashboard';
  }

  pageTitle(): string {
    const path = this.router.url.split(/[?#]/, 1)[0];
    if (path.startsWith('/dashboard/messages')) {
      return 'Messages';
    }
    const titles: Record<string, string> = {
      discover: 'Discover',
      matches: 'Matches',
      settings: 'Settings',
    };
    return titles[path.split('/').pop() ?? ''] ?? 'Dashboard';
  }

  ngOnInit(): void {
    this.load();
    this.loadAccountPhoto();
  }

  ngOnDestroy(): void {
    if (this.accountPhotoObjectUrl) {
      URL.revokeObjectURL(this.accountPhotoObjectUrl);
    }
    this.matchPhotoObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  @HostListener('window:profile-photo-updated')
  onProfilePhotoUpdated(): void {
    this.loadAccountPhoto();
  }

  initials(name: string | null | undefined = this.currentUser()?.email): string {
    return name?.trim().charAt(0).toUpperCase() || 'P';
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      matches: this.http.get<MatchSummary[]>('/api/v1/matches'),
      incoming: this.http.get<IncomingRequestSummary[]>('/api/v1/friend-requests/incoming'),
    }).subscribe({
      next: ({ matches, incoming }) => {
        this.matches.set(matches);
        matches.forEach((match) => {
          if (match.otherPhotoUrl) {
            this.http.get(match.otherPhotoUrl, { responseType: 'blob' }).subscribe({
              next: (image) => {
                const url = URL.createObjectURL(image);
                this.matchPhotoObjectUrls.push(url);
                this.matchPhotoUrls.update((current) => ({ ...current, [match.matchId]: url }));
              },
            });
          }
        });
        this.incomingRequests.set(incoming);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load your dashboard. Please check your connection and try again.');
        this.loading.set(false);
      },
    });
  }

  private loadAccountPhoto(): void {
    this.http.get<Profile>('/api/v1/profiles/me').subscribe({
      next: (profile) => {
        if (!profile.photoUrl) {
          return;
        }
        this.http.get(profile.photoUrl, { responseType: 'blob' }).subscribe({
          next: (image) => {
            if (this.accountPhotoObjectUrl) {
              URL.revokeObjectURL(this.accountPhotoObjectUrl);
            }
            this.accountPhotoObjectUrl = URL.createObjectURL(image);
            this.accountPhotoUrl.set(this.accountPhotoObjectUrl);
          },
        });
      },
    });
  }

  logout(): void {
    if (!this.loggingOut()) {
      this.store.dispatch(AuthActions.logout());
    }
  }
}
