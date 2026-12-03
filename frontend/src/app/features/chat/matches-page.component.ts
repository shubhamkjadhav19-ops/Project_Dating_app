import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatchSummary } from './chat.models';
import { PresenceClientService } from '../../core/presence-client.service';

@Component({
  selector: 'app-matches-page',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatProgressSpinnerModule, RouterLink],
  template: `
    <main class="page">
      <nav class="standalone-nav">
        <a mat-button routerLink="/dashboard/settings" class="back">← Profile</a>
      </nav>
      <header class="page-heading">
        <p class="eyebrow">YOUR CONNECTIONS</p>
        <h1>{{ pageTitle() }}</h1>
        <p class="intro">You can chat after they accept your request.</p>
        <a mat-button routerLink="/dashboard/discover" class="connections-link">View requests and discover people</a>
      </header>

      @if (loading()) {
        <section class="loading-card" aria-live="polite">
          <mat-spinner diameter="32" />
          <span>Loading your matches…</span>
        </section>
      } @else if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      } @else if (matches().length === 0) {
        <section class="section-panel empty-state">
          <span class="empty-icon" aria-hidden="true">♡</span>
          <strong>No matches yet</strong>
          <p>Your conversations will appear here after a request is accepted.</p>
          <a mat-flat-button class="discover-button" routerLink="/dashboard/discover">Discover people</a>
        </section>
      } @else {
        <section class="section-panel" aria-labelledby="matches-heading">
          <div class="panel-heading">
            <div><p class="eyebrow">KEEP THE SPARK GOING</p><h2 id="matches-heading">Your matches</h2></div>
            <a mat-button class="discover-link" routerLink="/dashboard/discover">Discover people <span aria-hidden="true">→</span></a>
          </div>
          <div class="list">
            @for (match of matches(); track match.matchId) {
              <article class="match">
                <span class="avatar" aria-hidden="true">
                  @if (photoUrls()[match.matchId]) {
                    <img [src]="photoUrls()[match.matchId]" alt="">
                  } @else {
                    {{ match.otherDisplayName.slice(0, 1).toUpperCase() }}
                  }
                </span>
                <div class="details">
                  <strong>{{ match.otherDisplayName }}</strong>
                  <span class="presence" [class.online]="presence.isOnline(match.otherUserId, match.online)">
                    <i></i>{{ presence.isOnline(match.otherUserId, match.online) ? 'Online' : 'Offline' }}
                  </span>
                  <span class="connected">Connected {{ match.createdAt | date:'mediumDate' }}</span>
                </div>
                <div class="match-actions">
                  <a mat-button class="open" [routerLink]="['/dashboard/messages', match.matchId]">Open chat <span aria-hidden="true">→</span></a>
                  <button mat-button class="block" [disabled]="blockingId() === match.otherUserId"
                          (click)="block(match)">Block</button>
                </div>
              </article>
            }
          </div>
        </section>
      }
      @if (actionMessage()) { <p class="success" role="status">{{ actionMessage() }}</p> }
    </main>
  `,
  styles: [`
    .page { min-height: 0; display: block; padding: 0; color: #263248; }
    :host-context(app-dashboard-page) .standalone-nav { display: none; }
    .standalone-nav { margin: -8px 0 18px; }
    .back { color: #7481c9; }
    .page-heading { margin-bottom: 20px; }
    .eyebrow { margin: 0 0 8px; color: #8d78ba; font-size: 11px; font-weight: 750; letter-spacing: .15em; }
    h1 { margin: 0; color: #29364d; font-size: clamp(34px, 6.5vw, 50px); line-height: 1.05; letter-spacing: -.045em; }
    .intro { margin: 14px 0 10px; color: #7d8798; font-size: clamp(14px, 2.4vw, 18px); line-height: 1.6; }
    .connections-link { margin-left: -12px; color: #7481c9; font-size: 11px; }
    .section-panel { min-width: 0; padding: 22px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; }
    .panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .panel-heading .eyebrow { margin-bottom: 5px; }
    h2 { margin: 0; color: #303d53; font-size: 17px; letter-spacing: -.02em; }
    .discover-link { flex: 0 0 auto; color: #7481c9; font-size: 11px; }
    .list { display: grid; margin-top: 12px; }
    .match { display: flex; min-width: 0; align-items: center; gap: 12px; padding: 14px 2px;
      border-top: 1px solid #f0f2f6; background: transparent; color: inherit; transition: background .15s; }
    .match:hover { background: #f8f9fd; }
    .avatar { position: relative; display: grid; place-items: center; width: 40px; height: 40px; flex: 0 0 40px;
      overflow: hidden; border-radius: 50%;
      background: linear-gradient(145deg, #80d5dc, #8692df); color: #fff; font-weight: 700; }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .details { display: grid; min-width: 0; flex: 1; gap: 4px; }
    .details strong { overflow: hidden; color: #414e63; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
    .details > span { color: #929bab; font-size: 10px; }
    .presence { display: flex; align-items: center; gap: 6px; }
    .presence i { width: 8px; height: 8px; border-radius: 50%; background: #b8c0cc; }
    .presence.online i { background: #40b77a; }
    .match-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 4px; }
    .open { color: #7481c9; font-size: 10px; }
    .block { color: #a53d47; font-size: 10px; }
    .connected { color: #929bab; }
    .loading-card { min-height: 200px; display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 24px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; color: #768297; font-size: 12px; }
    .empty-state { display: grid; justify-items: center; padding: 38px 20px; text-align: center; }
    .empty-icon { display: grid; width: 43px; height: 43px; place-items: center; border-radius: 14px; background: #fff0ef; color: #e47b79; font-size: 24px; }
    .empty-state strong { margin-top: 12px; color: #4a566a; font-size: 13px; }
    .empty-state p { margin: 7px 0 14px; color: #8993a3; font-size: 11px; }
    .discover-button { min-height: 38px; padding: 0 16px; border-radius: 9px; background: linear-gradient(110deg, #6d8ce5, #8975d5); color: #fff; font-size: 11px; }
    .error { color: #a53d47; font-size: 12px; }
    .success { padding: 10px 12px; border-radius: 9px; background: #eaf6ed; color: #1d5e36; font-size: 12px; }
    @media (max-width: 540px) {
      .page-heading { margin-bottom: 16px; }
      .section-panel { padding: 17px; }
      .match { flex-wrap: wrap; gap: 9px; padding: 12px 2px; }
      .match-actions { width: 100%; justify-content: flex-end; }
      .open, .block { min-width: 0; padding: 0 6px; }
      .panel-heading { align-items: flex-start; }
      .discover-link { padding-inline: 5px; }
    }
  `],
})
export class MatchesPageComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly presence = inject(PresenceClientService);
  readonly pageTitle = signal('Matches');
  readonly matches = signal<MatchSummary[]>([]);
  readonly photoUrls = signal<Record<string, string>>({});
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly blockingId = signal<string | null>(null);
  private readonly photoObjectUrls: string[] = [];

  ngOnDestroy(): void {
    this.photoObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  ngOnInit(): void {
    const pageTitle = this.route.snapshot.data['pageTitle'];
    if (typeof pageTitle === 'string') {
      this.pageTitle.set(pageTitle);
    }
    this.loadMatches();
  }

  block(match: MatchSummary): void {
    this.blockingId.set(match.otherUserId);
    this.error.set(null);
    this.actionMessage.set(null);
    this.http.post<void>(`/api/v1/users/me/blocks/${match.otherUserId}`, {}).subscribe({
      next: () => {
        this.matches.update((matches) => matches.filter((candidate) => candidate.matchId !== match.matchId));
        this.actionMessage.set(`${match.otherDisplayName} has been blocked. Chat is disabled.`);
        this.blockingId.set(null);
      },
      error: () => {
        this.error.set(`Unable to block ${match.otherDisplayName}. Please try again.`);
        this.blockingId.set(null);
      },
    });
  }

  private loadMatches(): void {
    this.http.get<MatchSummary[]>('/api/v1/matches').subscribe({
      next: (matches) => {
        this.matches.set(matches);
        matches.forEach((match) => {
          if (match.otherPhotoUrl) {
            this.http.get(match.otherPhotoUrl, { responseType: 'blob' }).subscribe({
              next: (image) => {
                const url = URL.createObjectURL(image);
                this.photoObjectUrls.push(url);
                this.photoUrls.update((current) => ({ ...current, [match.matchId]: url }));
              },
            });
          }
        });
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load your matches. Please try again.');
        this.loading.set(false);
      },
    });
  }
}
