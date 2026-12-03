import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PresenceClientService } from '../../core/presence-client.service';

interface Person {
  userId: string;
  displayName: string;
  gender: string;
  bio: string | null;
  online: boolean;
}

interface IncomingRequest {
  requestId: string;
  requesterId: string;
  requesterDisplayName: string;
  requesterOnline: boolean;
  status: string;
  createdAt: string;
}

interface OutgoingRequest {
  requestId: string;
  recipientId: string;
  status: string;
  createdAt: string;
}

interface DecisionResponse {
  requestId: string;
  status: string;
  matchId: string | null;
}

@Component({
  selector: 'app-connections-page',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatProgressSpinnerModule, RouterLink],
  template: `
    <main class="page">
      <nav>
        <a mat-button routerLink="/dashboard/settings">← Profile</a>
        <a mat-button routerLink="/dashboard/matches">Matches and chat</a>
      </nav>
      <header class="page-heading">
        <p class="eyebrow">MEET SOMEONE NEW</p>
        <h1>Connections</h1>
        <p class="intro">Send a request to start a conversation. Chat opens after they accept.</p>
      </header>

      @if (loading()) {
        <section class="loading-card" aria-live="polite">
          <mat-spinner diameter="32" />
          <span>Loading your connections…</span>
        </section>
      } @else {
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

        <div class="connections-grid">
          <section class="section-panel incoming-panel" aria-labelledby="incoming-heading">
            <div class="panel-heading">
              <div><p class="eyebrow">YOUR INBOX</p><h2 id="incoming-heading">Requests for you</h2></div>
            </div>
            @if (incoming().length === 0) {
              <p class="empty">No incoming requests right now.</p>
            } @else {
              <div class="list">
                @for (request of incoming(); track request.requestId) {
                  <article class="card">
                    <div class="person">
                      <strong>{{ request.requesterDisplayName }}</strong>
                      <span class="presence" [class.online]="presence.isOnline(request.requesterId, request.requesterOnline)">
                        <i></i>{{ presence.isOnline(request.requesterId, request.requesterOnline) ? 'Online' : 'Offline' }}
                      </span>
                    </div>
                    <div class="actions">
                      <button mat-flat-button class="accept" [disabled]="busyId() === request.requestId"
                              (click)="decide(request, true)">Accept</button>
                      <button mat-button [disabled]="busyId() === request.requestId"
                              (click)="decide(request, false)">Reject</button>
                    </div>
                  </article>
                }
              </div>
            }
          </section>

          <section class="section-panel outgoing-panel" aria-labelledby="outgoing-heading">
            <div class="panel-heading">
              <div><p class="eyebrow">STAY IN THE LOOP</p><h2 id="outgoing-heading">Sent requests</h2></div>
            </div>
            @if (outgoing().length === 0) {
              <p class="empty">You have no pending sent requests.</p>
            } @else {
              <div class="list">
                @for (request of outgoing(); track request.requestId) {
                  <article class="card">
                    <span>Waiting for a response</span>
                    <time>{{ request.createdAt | date:'mediumDate' }}</time>
                  </article>
                }
              </div>
            }
          </section>

          <section class="section-panel people-panel" aria-labelledby="people-heading">
            <div class="panel-heading">
              <div><p class="eyebrow">A FRESH CONNECTION</p><h2 id="people-heading">People to discover</h2></div>
            </div>
            @if (people().length === 0) {
              <p class="empty">There are no new profiles to show.</p>
            } @else {
              <div class="list">
                @for (person of people(); track person.userId) {
                  <article class="card profile">
                    <div class="person">
                      <strong>{{ person.displayName }}</strong>
                      <span class="presence" [class.online]="presence.isOnline(person.userId, person.online)">
                        <i></i>{{ presence.isOnline(person.userId, person.online) ? 'Online' : 'Offline' }}
                      </span>
                      @if (person.gender) { <span>{{ person.gender }}</span> }
                      @if (person.bio) { <p>{{ person.bio }}</p> }
                    </div>
                    <button mat-flat-button class="accept" [disabled]="busyId() === person.userId"
                            (click)="sendRequest(person)">Send request</button>
                  </article>
                }
              </div>
            }
          </section>
        </div>
      }
    </main>
  `,
  styles: [`
    .page { min-height: 0; display: block; padding: 0; color: #263248; }
    :host-context(app-dashboard-page) nav { display: none; }
    nav { display: flex; justify-content: space-between; margin: -8px 0 18px; }
    nav a { color: #7481c9; }
    .page-heading { margin-bottom: 20px; }
    .eyebrow { margin: 0 0 5px; color: #8d78ba; font-size: 9px; font-weight: 750; letter-spacing: .15em; }
    h1 { margin: 0; color: #29364d; font-size: clamp(24px, 3vw, 34px); letter-spacing: -.045em; }
    .intro { margin: 8px 0 0; color: #7d8798; font-size: 13px; line-height: 1.6; }
    .connections-grid { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(260px, .85fr);
      grid-template-areas: "incoming outgoing" "people people"; gap: 18px; align-items: start; }
    .section-panel { min-width: 0; padding: 22px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; }
    .incoming-panel { grid-area: incoming; }
    .outgoing-panel { grid-area: outgoing; }
    .people-panel { grid-area: people; }
    .panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .panel-heading .eyebrow { margin-bottom: 5px; }
    h2 { margin: 0; color: #303d53; font-size: 17px; letter-spacing: -.02em; }
    .list { display: grid; margin-top: 12px; }
    .card { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 18px;
      padding: 14px 2px; border-top: 1px solid #f0f2f6; background: transparent; transition: background .15s; }
    .card:hover { background: #f8f9fd; }
    .person { display: grid; gap: 5px; min-width: 0; }
    .person strong { color: #414e63; font-size: 12px; }
    .person p { margin: 0; color: #8993a3; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
    .person > span:last-child:not(.presence) { color: #8993a3; font-size: 11px; }
    .presence { display: flex; align-items: center; gap: 6px; color: #929bab; font-size: 10px; }
    .presence i { width: 8px; height: 8px; border-radius: 50%; background: #b8c0cc; }
    .presence.online i { background: #40b77a; }
    .actions { display: flex; flex: 0 0 auto; align-items: center; gap: 5px; }
    .accept { min-height: 36px; border-radius: 9px; background: linear-gradient(110deg, #6d8ce5, #8975d5); color: white; font-size: 11px; }
    .actions button[mat-button] { color: #8993a3; font-size: 11px; }
    time { color: #8993a3; font-size: 11px; }
    .empty { margin: 14px 0 0; padding: 16px 12px; border-radius: 10px; background: #f8f9fd; color: #8993a3; font-size: 11px; }
    .loading-card { min-height: 200px; display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 24px; border: 1px solid #edf0f5; border-radius: 15px; background: #fff; color: #768297; font-size: 12px; }
    .error { color: #a53d47; font-size: 12px; }
    @media (max-width: 820px) {
      .connections-grid { grid-template-columns: 1fr; grid-template-areas: "incoming" "people" "outgoing"; gap: 14px; }
      .section-panel { padding: 18px; }
    }
    @media (max-width: 520px) {
      .page-heading { margin-bottom: 16px; }
      .card.profile { align-items: flex-start; flex-direction: column; gap: 12px; }
      .actions { width: 100%; justify-content: flex-start; }
      .section-panel { padding: 16px; }
    }
  `],
})
export class ConnectionsPageComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly presence = inject(PresenceClientService);
  readonly people = signal<Person[]>([]);
  readonly incoming = signal<IncomingRequest[]>([]);
  readonly outgoing = signal<OutgoingRequest[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  sendRequest(person: Person): void {
    this.busyId.set(person.userId);
    this.error.set(null);
    this.http.post('/api/v1/friend-requests', { recipientUserId: person.userId }).subscribe({
      next: () => {
        this.people.update((people) => people.filter((candidate) => candidate.userId !== person.userId));
        this.loadOutgoing();
        this.busyId.set(null);
      },
      error: () => {
        this.error.set(`Unable to send a request to ${person.displayName}. Please try again.`);
        this.busyId.set(null);
      },
    });
  }

  decide(request: IncomingRequest, accept: boolean): void {
    this.busyId.set(request.requestId);
    this.error.set(null);
    const action = accept ? 'accept' : 'reject';
    this.http.post<DecisionResponse>(`/api/v1/friend-requests/${request.requestId}/${action}`, {}).subscribe({
      next: () => {
        this.incoming.update((requests) => requests.filter((candidate) => candidate.requestId !== request.requestId));
        this.busyId.set(null);
      },
      error: () => {
        this.error.set(`Unable to ${action} this request. Please refresh and try again.`);
        this.busyId.set(null);
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      people: this.http.get<Person[]>('/api/v1/people'),
      incoming: this.http.get<IncomingRequest[]>('/api/v1/friend-requests/incoming'),
      outgoing: this.http.get<OutgoingRequest[]>('/api/v1/friend-requests/outgoing'),
    }).subscribe({
      next: (result) => {
        this.people.set(result.people);
        this.incoming.set(result.incoming);
        this.outgoing.set(result.outgoing);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load connections. Please try again.');
        this.loading.set(false);
      },
    });
  }

  private loadOutgoing(): void {
    this.http.get<OutgoingRequest[]>('/api/v1/friend-requests/outgoing').subscribe({
      next: (requests) => this.outgoing.set(requests),
      error: () => this.error.set('Request sent, but the outgoing list could not be refreshed.'),
    });
  }
}
