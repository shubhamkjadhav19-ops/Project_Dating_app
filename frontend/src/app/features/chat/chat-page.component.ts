import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { MatButtonModule } from '@angular/material/button';
import { Client } from '@stomp/stompjs';
import { Subscription } from 'rxjs';
import { PresenceClientService } from '../../core/presence-client.service';
import { selectAccessToken, selectCurrentUser } from '../auth/state/auth.selectors';
import { ChatMessage, isChatMessage, isChatReadReceipt, MatchSummary, MatchedProfile } from './chat.models';
import { Profile } from '../profile/profile.models';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule],
  template: `
    <main class="page">
      <section class="messenger">
        <aside class="sidebar" aria-label="Conversations">
          <div class="sidebar-heading">
            <div>
              <p class="eyebrow">PAIRLY MESSAGES</p>
              <h1>Your chats</h1>
            </div>
            <a mat-button routerLink="/dashboard/settings" class="profile-link">Profile</a>
          </div>

          <label class="search">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Search..." [value]="search()" (input)="updateSearch($event)">
          </label>

          <div class="conversation-list">
            @if (matchesLoading()) {
              <p class="list-message">Loading chats…</p>
            } @else if (matchesError()) {
              <p class="list-message" role="alert">{{ matchesError() }}</p>
            } @else if (filteredMatches().length === 0) {
              <p class="list-message">No chats found yet.</p>
            } @else {
              @for (match of filteredMatches(); track match.matchId) {
                <a class="conversation" [class.selected]="match.matchId === matchId()"
                   [routerLink]="['/dashboard/messages', match.matchId]">
                  <span class="avatar">
                    @if (matchPhotoUrls()[match.matchId]) {
                      <img class="avatar-photo" [src]="matchPhotoUrls()[match.matchId]" alt="">
                    } @else {
                      {{ initials(match.otherDisplayName) }}
                    }
                    <i [class.online]="presence.isOnline(match.otherUserId, match.online)"></i>
                  </span>
                  <span class="conversation-info">
                    <span class="conversation-title">
                      <strong>{{ match.otherDisplayName }}</strong>
                      <time>{{ lastMessageFor(match)?.sentAt | date:'shortTime' }}</time>
                    </span>
                    <span class="presence-text">{{ conversationPreview(match) }}</span>
                  </span>
                </a>
              }
            }
          </div>
        </aside>

        <section class="conversation-panel">
          @if (activeMatch(); as match) {
            <header class="header">
              <a mat-button routerLink="/dashboard/matches" class="mobile-back" aria-label="Back to matches">← Chats</a>
              <span class="avatar header-avatar">
                @if (matchPhotoUrls()[match.matchId]) {
                  <img class="avatar-photo" [src]="matchPhotoUrls()[match.matchId]" alt="">
                } @else {
                  {{ initials(match.otherDisplayName) }}
                }
                <i [class.online]="presence.isOnline(match.otherUserId, match.online)"></i>
              </span>
              <div class="header-person">
                <h2>Chat with {{ match.otherDisplayName }}</h2>
                <p>{{ presence.isOnline(match.otherUserId, match.online) ? 'Online' : 'Your conversation' }}</p>
              </div>
              <span class="connection" [class.live]="connected()">
                <i></i>{{ connected() ? 'Live' : 'Reconnecting' }}
              </span>
              <button type="button" class="profile-action" (click)="openProfile()">View profile</button>
            </header>

            <section class="messages" #messageList aria-label="Messages" aria-live="polite">
              @if (loading()) {
                <p class="empty">Loading your conversation…</p>
              } @else if (messages().length === 0) {
                <p class="empty">Say hello to start the conversation.</p>
              }
              @for (message of messages(); track message.id) {
                <article class="message-row" [class.mine]="message.senderId === currentUser()?.id">
                  @if (message.senderId !== currentUser()?.id) {
                    <span class="message-avatar">
                      @if (matchPhotoUrls()[match.matchId]) {
                        <img class="avatar-photo" [src]="matchPhotoUrls()[match.matchId]" alt="">
                      } @else {
                        {{ initials(match.otherDisplayName) }}
                      }
                    </span>
                  }
                  <div class="bubble">
                    @if (message.body) { <p>{{ message.body }}</p> }
                    @if (message.imageUrl) {
                      @if (messageImageUrls()[message.id]) {
                        <img class="shared-image" [src]="messageImageUrls()[message.id]" alt="Image shared in chat">
                      } @else if (messageImageErrors()[message.id]) {
                        <span class="image-loading" role="status">Image unavailable</span>
                      } @else {
                        <span class="image-loading">Loading image…</span>
                      }
                    }
                    <div class="message-meta">
                      <time>{{ message.sentAt | date:'shortTime' }}</time>
                      @if (message.senderId === currentUser()?.id) {
                        <span class="receipt" [class.seen]="message.readAt"
                              [attr.aria-label]="message.readAt ? 'Seen by recipient' : 'Sent, not yet seen'">
                          {{ message.readAt ? 'Seen ✓✓' : 'Sent ✓' }}
                        </span>
                      }
                    </div>
                  </div>
                  @if (message.senderId === currentUser()?.id) {
                    <span class="message-avatar self-avatar">
                      @if (ownPhotoUrl()) {
                        <img class="avatar-photo" [src]="ownPhotoUrl()" alt="">
                      } @else {
                        {{ initials(currentUser()?.email ?? '') }}
                      }
                    </span>
                  }
                </article>
              }
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            </section>

            <form class="composer" [formGroup]="form" (ngSubmit)="send()">
              <textarea formControlName="body" maxlength="2000" rows="1"
                        placeholder="Type your message..." aria-label="Type your message"
                        (keydown.enter)="onEnter($event)"></textarea>
              <span class="character-count">{{ form.controls.body.value.length }}/2000</span>
              <label class="attach-image" [class.uploading]="imageSending()">
                {{ imageSending() ? 'Uploading…' : 'Photo' }}
                <input type="file" accept="image/jpeg,image/png" [disabled]="imageSending()"
                       aria-label="Share an image" (change)="sendImage($event)">
              </label>
              <button mat-flat-button type="submit" [disabled]="sending() || form.invalid">
                {{ sending() ? 'Sending…' : 'Send' }}
              </button>
            </form>
          } @else {
            <section class="no-chat">
              <span class="empty-avatar">p</span>
              <h2>Select a conversation</h2>
              <p>Choose someone from your chats to see your messages.</p>
              <a mat-button routerLink="/dashboard/matches">View matches</a>
            </section>
          }
        </section>

        <aside class="details-panel" aria-label="Connection details">
          @if (activeMatch(); as match) {
            <h2>Connection details</h2>
            <div class="details-profile">
              <span class="details-avatar">
                @if (matchPhotoUrls()[match.matchId]) {
                  <img class="avatar-photo" [src]="matchPhotoUrls()[match.matchId]" alt="">
                } @else {
                  {{ initials(match.otherDisplayName) }}
                }
              </span>
              <strong>{{ match.otherDisplayName }}</strong>
              <span class="status-chip" [class.online]="presence.isOnline(match.otherUserId, match.online)">
                <i></i>{{ presence.isOnline(match.otherUserId, match.online) ? 'Online now' : 'Offline' }}
              </span>
            </div>
            <section class="details-section">
              <h3>Connection</h3>
              <div class="details-row"><span>Connected</span><strong>{{ match.createdAt | date:'mediumDate' }}</strong></div>
              <div class="details-row"><span>Chat</span><strong>{{ connected() ? 'Live' : 'Reconnecting' }}</strong></div>
            </section>
            <section class="safety-card">
              <strong>Feeling uncomfortable?</strong>
              <p>You can manage or block this connection at any time.</p>
              <a mat-button routerLink="/dashboard/matches">Manage connection</a>
            </section>
          } @else {
            <h2>Connection details</h2>
            <p class="details-empty">Select a conversation to view connection details.</p>
          }
        </aside>
      </section>
      @if (profileOpen()) {
        <div class="profile-backdrop" (click)="closeProfile()">
          <section class="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="matched-profile-title"
                   (click)="$event.stopPropagation()">
            <button type="button" class="profile-close" aria-label="Close profile" (click)="closeProfile()">×</button>
            @if (profileLoading()) {
              <p class="profile-message">Loading profile…</p>
            } @else if (profileError()) {
              <p class="profile-message error" role="alert">{{ profileError() }}</p>
            } @else if (matchedProfile(); as profile) {
              <div class="profile-photo-large">
                @if (matchedProfilePhotoUrl()) {
                  <img [src]="matchedProfilePhotoUrl()" [alt]="profile.displayName">
                } @else {
                  <span>{{ initials(profile.displayName) }}</span>
                }
              </div>
              <h2 id="matched-profile-title">
                {{ profile.displayName }}@if (matchedProfileAge() !== null) { <span>, {{ matchedProfileAge() }}</span> }
              </h2>
              <p class="profile-gender">{{ profile.gender }}</p>
              @if (profile.bio) { <p class="profile-bio">{{ profile.bio }}</p> }
            }
          </section>
        </div>
      }
    </main>
  `,
  styles: [`
    .page { min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #f2f4f8; }
    .messenger { width: min(100%, 1450px); height: min(88vh, 900px); height: min(88dvh, 900px); grid-template-rows: minmax(0, 1fr);
      min-height: min(620px, calc(100vh - 48px)); min-height: min(620px, calc(100dvh - 48px)); display: grid;
      grid-template-columns: 280px minmax(0, 1fr) 230px; overflow: hidden; border: 1px solid #e8ebf1;
      border-radius: 18px; background: #fff; box-shadow: 0 22px 65px #27334e14; }
    .sidebar { display: flex; min-width: 0; flex-direction: column; color: #273248;
      background: #fff; border-right: 1px solid #e9edf3; }
    .sidebar-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 24px 20px 18px; }
    .eyebrow { margin: 0 0 5px; color: #7783d3; font-size: 10px; font-weight: 700; letter-spacing: .15em; }
    h1 { margin: 0; font-size: 24px; }
    .profile-link { color: #6f7bd1; font-size: 12px; }
    .search { display: flex; align-items: center; gap: 10px; margin: 0 16px 16px; padding: 0 12px;
      border-radius: 10px; background: #f3f5f9; color: #718096; }
    .search span { font-size: 20px; line-height: 1; }
    .search input { width: 100%; height: 42px; border: 0; outline: 0; color: #28354a; background: transparent; }
    .search input::placeholder { color: #9aa5b5; }
    .conversation-list { flex: 1; min-height: 0; overflow-y: auto; }
    .conversation-list, .messages { scrollbar-color: #c5ccd8 transparent; scrollbar-width: thin; }
    .conversation-list::-webkit-scrollbar, .messages::-webkit-scrollbar { width: 8px; }
    .conversation-list::-webkit-scrollbar-thumb, .messages::-webkit-scrollbar-thumb {
      border: 2px solid transparent; border-radius: 8px; background: #c5ccd8; background-clip: padding-box;
    }
    .conversation { display: flex; align-items: center; gap: 13px; padding: 14px 17px; color: #28354a;
      text-decoration: none; transition: background .15s ease; }
    .conversation:hover, .conversation.selected { background: #f2f4fc; }
    .avatar { position: relative; display: grid; flex: 0 0 52px; place-items: center; width: 52px; height: 52px;
      border: 2px solid #fff; border-radius: 50%; background: linear-gradient(145deg, #80d5dc, #8692df);
      color: #fff; font-size: 17px; font-weight: 700; }
    .avatar i { position: absolute; right: -1px; bottom: 0; width: 13px; height: 13px; border: 2px solid #fff;
      border-radius: 50%; background: #b5bdc9; }
    .avatar i.online { background: #39bd75; }
    .avatar-photo { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: inherit; object-fit: cover; }
    .conversation-info { display: grid; flex: 1; min-width: 0; gap: 5px; }
    .conversation-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .conversation-info strong { overflow: hidden; font-size: 14px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
    .conversation-title time { flex: 0 0 auto; color: #98a2b1; font-size: 10px; }
    .presence-text { overflow: hidden; color: #8290a4; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
    .list-message { padding: 18px; color: #7d899a; font-size: 13px; }
    .conversation-panel { display: flex; min-width: 0; min-height: 0; flex-direction: column; color: #29364a; background: #fff; }
    .details-panel { display: flex; min-width: 0; min-height: 0; flex-direction: column; gap: 20px; overflow-y: auto; padding: 22px 16px;
      border-left: 1px solid #e9edf3; background: #fbfbff; color: #29364a; }
    .details-panel h2 { margin: 0; font-size: 15px; }
    .details-profile { display: grid; justify-items: center; gap: 9px; padding: 8px 0 18px; border-bottom: 1px solid #e9edf3; }
    .details-avatar { position: relative; display: grid; width: 68px; height: 68px; place-items: center; overflow: hidden;
      border-radius: 20px; background: linear-gradient(145deg, #80d5dc, #8692df); color: #fff; font-size: 23px; font-weight: 700; }
    .details-profile strong { font-size: 14px; }
    .status-chip { display: inline-flex; align-items: center; gap: 6px; color: #8a94a3; font-size: 10px; }
    .status-chip i { width: 7px; height: 7px; border-radius: 50%; background: #b5bdc9; }
    .status-chip.online i { background: #39bd75; }
    .details-section { display: grid; gap: 12px; }
    .details-section h3 { margin: 0; color: #8c96a6; font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .details-row { display: flex; flex-direction: column; gap: 4px; }
    .details-row span { color: #8994a4; font-size: 10px; }
    .details-row strong { color: #3b4658; font-size: 11px; font-weight: 600; }
    .safety-card { margin-top: auto; padding: 13px; border-radius: 12px; background: #f0efff; }
    .safety-card strong { font-size: 11px; }
    .safety-card p, .details-empty { color: #8792a3; font-size: 10px; line-height: 1.5; }
    .safety-card a { min-height: 32px; padding: 0 8px; border-radius: 8px; background: #8272db; color: #fff; font-size: 10px; }
    .header { display: flex; min-height: 82px; align-items: center; gap: 14px; padding: 14px 22px;
      border-bottom: 1px solid #e9edf3; background: #fff; }
    .header-avatar { flex-basis: 50px; width: 50px; height: 50px; }
    .header-avatar i { border-color: #fff; }
    .profile-action { flex: 0 0 auto; padding: 8px 11px; border: 1px solid #e3e5f1; border-radius: 9px;
      background: #fff; color: #6558a8; font: inherit; font-size: 11px; cursor: pointer; }
    .header-person h2 { margin: 0; font-size: 16px; font-weight: 600; }
    .header-person p { margin: 4px 0 0; color: #8491a4; font-size: 11px; }
    .connection { display: flex; align-items: center; gap: 7px; margin-left: auto; color: #8994a4; font-size: 11px; }
    .connection i { width: 8px; height: 8px; border-radius: 50%; background: #e4ad55; }
    .connection.live i { background: #39bd75; }
    .mobile-back { display: none; color: #6675ce; }
    .messages { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 15px; overflow-y: scroll;
      overscroll-behavior: contain; padding: 22px 24px;
      background: #fff; }
    .message-row { display: flex; align-items: flex-end; gap: 9px; }
    .message-row.mine { justify-content: flex-end; }
    .message-avatar { position: relative; display: grid; flex: 0 0 30px; place-items: center; width: 30px; height: 30px;
      overflow: hidden;
      border: 1px solid #e6eaf0; border-radius: 50%; background: linear-gradient(145deg, #80d5dc, #8692df);
      color: #fff; font-size: 10px; font-weight: 700; }
    .self-avatar { background: linear-gradient(145deg, #8098d2, #a58bd0); }
    .bubble { max-width: min(72%, 570px); padding: 10px 13px 7px; border-radius: 18px 18px 18px 5px;
      background: #f0f2f6; color: #303b4d; overflow-wrap: anywhere; }
    .mine .bubble { border-radius: 18px 18px 5px 18px; background: #e5efff; color: #283b56; }
    .bubble p { margin: 0 0 5px; white-space: pre-wrap; }
    .shared-image { display: block; max-width: min(100%, 300px); max-height: 320px; margin: 0 0 6px;
      border-radius: 12px; object-fit: contain; }
    .image-loading { display: block; padding: 14px; color: #78859a; font-size: 12px; }
    .message-meta { display: flex; justify-content: flex-end; align-items: center; gap: 7px;
      color: #8a94a3; font-size: 10px; }
    .mine .message-meta { color: #74839b; }
    .receipt.seen { color: #398acb; font-weight: 700; }
    .mine .receipt.seen { color: #247ec0; }
    .empty { margin: auto; color: #8994a5; text-align: center; }
    .error { align-self: center; padding: 8px 12px; border-radius: 8px; background: #fff0f0; color: #a43c45; font-size: 12px; }
    .composer { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 8px 12px;
      padding: 12px 18px; border-top: 1px solid #e9edf3; background: #fff; }
    .composer textarea { width: 100%; min-height: 44px; max-height: 120px; box-sizing: border-box; resize: vertical;
      padding: 12px 14px; border: 1px solid #e7eaf0; border-radius: 12px; outline: 0;
      background: #f7f8fb; color: #29364a; font: inherit; }
    .composer textarea::placeholder { color: #98a2b2; }
    .composer textarea:focus { border-color: #94a0ed; }
    .character-count { grid-column: 1; justify-self: end; color: #98a2b1; font-size: 10px; }
    .attach-image { position: relative; display: grid; grid-column: 2; grid-row: 1 / span 2; min-width: 58px;
      min-height: 42px; place-items: center; overflow: hidden; border: 1px solid #e7eaf0; border-radius: 11px;
      color: #6675bd; font-size: 11px; cursor: pointer; }
    .attach-image input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
    .attach-image.uploading { color: #8a94a3; cursor: wait; }
    .composer button { grid-column: 3; grid-row: 1 / span 2; min-width: 82px; min-height: 44px; border-radius: 12px;
      background: linear-gradient(110deg, #6d8ce5, #8975d5); color: #fff; }
    .no-chat { display: grid; flex: 1; place-content: center; justify-items: center; padding: 24px; text-align: center; }
    .empty-avatar { display: grid; width: 60px; height: 60px; place-items: center; border-radius: 20px;
      background: linear-gradient(145deg, #80d5dc, #8692df); color: #fff; font-size: 32px; font-weight: 800; }
    .no-chat h2 { margin: 18px 0 4px; font-size: 20px; }
    .no-chat p { color: #8290a4; font-size: 13px; }
    .no-chat a { color: #6878d1; }
    .profile-backdrop { position: fixed; z-index: 20; inset: 0; display: grid; place-items: center;
      padding: 20px; background: #17182480; }
    .profile-dialog { position: relative; width: min(100%, 420px); max-height: min(90vh, 700px); overflow-y: auto;
      padding: 28px; border-radius: 22px; background: #fff; box-shadow: 0 25px 80px #10122340; text-align: center; }
    .profile-close { position: absolute; top: 10px; right: 12px; width: 36px; height: 36px; border: 0;
      border-radius: 50%; background: #f1f2f7; color: #536076; font-size: 24px; cursor: pointer; }
    .profile-photo-large { display: grid; width: 164px; height: 164px; margin: 0 auto 16px; place-items: center;
      overflow: hidden; border-radius: 24px; background: linear-gradient(145deg, #80d5dc, #8692df);
      color: #fff; font-size: 48px; font-weight: 700; }
    .profile-photo-large img { width: 100%; height: 100%; object-fit: cover; }
    .profile-dialog h2 { margin: 0; color: #29364a; font-size: 23px; }
    .profile-gender { margin: 7px 0; color: #6c78c7; font-size: 13px; }
    .profile-bio { margin: 14px 0 0; color: #6c7788; line-height: 1.6; white-space: pre-wrap; }
    .profile-message { padding: 40px 10px; color: #687487; }
    .profile-message.error { color: #a43c45; }
    @media (max-width: 980px) {
      .messenger { grid-template-columns: 280px minmax(0, 1fr); }
      .details-panel { display: none; }
    }
    @media (max-width: 760px) {
      .page { padding: 12px; }
      .messenger { grid-template-columns: 250px minmax(0, 1fr); }
      .sidebar-heading { padding-inline: 14px; }
      .conversation { padding-inline: 12px; }
      .messages { padding: 18px 14px; }
    }
    @media (max-width: 560px) {
      .page { padding: 0; }
      .messenger { width: 100%; height: 100vh; min-height: 100vh; grid-template-columns: 1fr; border: 0; border-radius: 0; }
      .sidebar { display: none; }
      .mobile-back { display: inline-flex; margin-left: -10px; }
      .header { gap: 9px; padding: 10px; }
      .header-avatar { flex-basis: 42px; width: 42px; height: 42px; }
      .header-person h2 { font-size: 14px; }
      .connection { font-size: 10px; }
      .messages { padding: 16px 10px; }
      .bubble { max-width: 78%; }
      .composer { padding: 10px; }
      .profile-action { padding: 7px; font-size: 10px; }
      .composer { gap: 8px 6px; padding: 10px 6px; }
      .composer button { min-width: 60px; }
      .attach-image { min-width: 48px; }
    }
    :host-context(app-dashboard-page) .page { height: calc(100vh - 150px); height: calc(100dvh - 150px);
      min-height: min(420px, calc(100vh - 150px)); min-height: min(420px, calc(100dvh - 150px));
      display: block; padding: 0; background: transparent; }
    :host-context(app-dashboard-page) .messenger { width: 100%; height: 100%; min-height: 0; }
    @media (max-width: 820px) {
      :host-context(app-dashboard-page) .page { height: calc(100dvh - 213px); min-height: min(360px, calc(100dvh - 213px)); }
    }
    @media (max-width: 560px) {
      :host-context(app-dashboard-page) .page { height: calc(100dvh - 266px); min-height: min(300px, calc(100dvh - 266px)); }
      :host-context(app-dashboard-page) .messenger { height: 100%; min-height: 0; }
      :host-context(app-dashboard-page) .mobile-back { display: none; }
      :host-context(app-dashboard-page) .header-person { min-width: 0; flex: 1; }
      :host-context(app-dashboard-page) .header-person h2 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    }
  `],
})
export class ChatPageComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  readonly presence = inject(PresenceClientService);
  private readonly token = this.store.selectSignal(selectAccessToken);
  readonly currentUser = this.store.selectSignal(selectCurrentUser);
  readonly matches = signal<MatchSummary[]>([]);
  readonly matchesLoading = signal(true);
  readonly matchesError = signal<string | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly matchPhotoUrls = signal<Record<string, string>>({});
  readonly ownPhotoUrl = signal<string | null>(null);
  readonly messageImageUrls = signal<Record<string, string>>({});
  readonly messageImageErrors = signal<Record<string, boolean>>({});
  readonly loading = signal(true);
  readonly sending = signal(false);
  readonly connected = signal(false);
  readonly error = signal<string | null>(null);
  readonly search = signal('');
  readonly imageSending = signal(false);
  readonly profileOpen = signal(false);
  readonly profileLoading = signal(false);
  readonly profileError = signal<string | null>(null);
  readonly matchedProfile = signal<MatchedProfile | null>(null);
  readonly matchedProfilePhotoUrl = signal<string | null>(null);
  readonly matchedProfileAge = computed(() => {
    const birthDate = this.matchedProfile()?.birthDate;
    if (!birthDate) {
      return null;
    }
    const born = new Date(`${birthDate}T00:00:00`);
    const today = new Date();
    if (Number.isNaN(born.getTime())) {
      return null;
    }
    return today.getFullYear() - born.getFullYear()
      - Number(today.getMonth() < born.getMonth()
        || (today.getMonth() === born.getMonth() && today.getDate() < born.getDate()));
  });
  readonly matchId = signal('');
  readonly activeMatch = computed(() => this.matches().find((match) => match.matchId === this.matchId()) ?? null);
  readonly filteredMatches = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.matches().filter((match) => match.otherDisplayName.toLowerCase().includes(query));
  });
  readonly form = this.formBuilder.nonNullable.group({
    body: ['', [Validators.required, Validators.maxLength(2000)]],
  });
  @ViewChild('messageList') private messageList?: ElementRef<HTMLElement>;
  private client: Client | null = null;
  private routeSubscription: Subscription | null = null;
  private messageLoadSequence = 0;
  private readonly profileObjectUrls: string[] = [];
  private readonly messageObjectUrls = new Map<string, string>();
  private loadedProfileMatchId: string | null = null;

  ngOnInit(): void {
    this.loadMatches();
    this.loadOwnPhoto();
    this.routeSubscription = this.route.paramMap.subscribe((params) => {
      const matchId = params.get('matchId') ?? '';
      if (matchId) {
        this.activateMatch(matchId);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSubscription?.unsubscribe();
    if (this.client) {
      void this.client.deactivate();
    }
    this.profileObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.messageObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  onEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (!keyboardEvent.shiftKey) {
      keyboardEvent.preventDefault();
      this.send();
    }
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    this.markAsRead();
  }

  updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.search.set(input.value);
    }
  }

  initials(name: string): string {
    return name.trim().slice(0, 1).toUpperCase() || '?';
  }

  lastMessageFor(match: MatchSummary): ChatMessage | null {
    if (match.matchId !== this.matchId()) {
      return null;
    }
    return this.messages().at(-1) ?? null;
  }

  conversationPreview(match: MatchSummary): string {
    const lastMessage = this.lastMessageFor(match);
    if (lastMessage) {
      const sender = lastMessage.senderId === this.currentUser()?.id ? 'You: ' : '';
      return `${sender}${lastMessage.body || 'Photo'}`;
    }
    return this.presence.isOnline(match.otherUserId, match.online)
      ? 'Online now'
      : 'Start a conversation';
  }

  send(): void {
    if (this.form.invalid || this.sending()) {
      this.form.markAllAsTouched();
      return;
    }
    const body = this.form.controls.body.value.trim();
    if (!body) {
      return;
    }
    const matchId = this.matchId();
    this.sending.set(true);
    this.error.set(null);
    this.http.post<ChatMessage>(`/api/v1/matches/${matchId}/messages`, { body }).subscribe({
      next: (message) => {
        if (message.matchId === matchId && matchId === this.matchId()) {
          this.appendMessage(message);
          this.form.reset();
        }
        this.sending.set(false);
      },
      error: (error: HttpErrorResponse) => {
        if (matchId === this.matchId()) {
          this.error.set(error.status === 403 || error.status === 404
            ? 'You can only send messages in an active match.'
            : 'Message could not be sent. Please try again.');
        }
        this.sending.set(false);
      },
    });
  }

  sendImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.imageSending()) {
      return;
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.error.set('Choose a JPEG or PNG image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.error.set('Choose an image that is 5 MB or smaller.');
      return;
    }
    const body = new FormData();
    body.append('image', file);
    const matchId = this.matchId();
    this.imageSending.set(true);
    this.error.set(null);
    this.http.post<ChatMessage>(`/api/v1/matches/${matchId}/messages/image`, body).subscribe({
      next: (message) => {
        if (message.matchId === matchId && matchId === this.matchId()) {
          this.appendMessage(message);
        }
        this.imageSending.set(false);
      },
      error: (error: HttpErrorResponse) => {
        if (matchId === this.matchId()) {
          this.error.set(error.status === 413
            ? 'Choose an image that is 5 MB or smaller.'
            : error.status === 403 || error.status === 404
              ? 'Images can only be shared in an active match.'
              : 'Image could not be shared. Please try again.');
        }
        this.imageSending.set(false);
      },
    });
  }

  openProfile(): void {
    const matchId = this.matchId();
    if (!matchId) {
      return;
    }
    this.profileOpen.set(true);
    this.profileError.set(null);
    if (this.loadedProfileMatchId === matchId && this.matchedProfile()) {
      return;
    }
    this.profileLoading.set(true);
    this.matchedProfile.set(null);
    this.matchedProfilePhotoUrl.set(null);
    this.http.get<MatchedProfile>(`/api/v1/matches/${matchId}/profile`).subscribe({
      next: (profile) => {
        if (matchId !== this.matchId()) {
          return;
        }
        this.matchedProfile.set(profile);
        this.loadedProfileMatchId = matchId;
        this.profileLoading.set(false);
        if (profile.photoUrl) {
          this.loadProtectedImage(profile.photoUrl, (url) => this.matchedProfilePhotoUrl.set(url));
        }
      },
      error: (error: HttpErrorResponse) => {
        this.profileError.set(error.status === 403 || error.status === 404
          ? 'This profile is no longer available.'
          : 'Unable to load this profile. Please try again.');
        this.profileLoading.set(false);
      },
    });
  }

  closeProfile(): void {
    this.profileOpen.set(false);
  }

  private connect(): void {
    const token = this.token();
    const matchId = this.matchId();
    if (!token || !matchId) {
      this.error.set('Sign in again to open this conversation.');
      return;
    }
    if (this.client) {
      void this.client.deactivate();
      this.client = null;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${protocol}//${window.location.host}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (this.client !== client) {
          return;
        }
        this.connected.set(true);
        this.error.set(null);
        client.subscribe(`/topic/matches/${matchId}`, (frame) => this.receive(frame.body));
        client.subscribe(`/topic/matches/${matchId}/receipts`, (frame) => this.receiveReceipt(frame.body));
        this.markAsRead();
      },
      onDisconnect: () => {
        if (this.client === client) {
          this.connected.set(false);
        }
      },
      onWebSocketClose: () => {
        if (this.client === client) {
          this.connected.set(false);
          this.error.set('Live connection lost. Reconnecting…');
        }
      },
      onWebSocketError: () => {
        if (this.client === client) {
          this.connected.set(false);
          this.error.set('Live connection failed. Reconnecting…');
        }
      },
      onStompError: () => {
        if (this.client === client) {
          this.connected.set(false);
          this.error.set('Live connection interrupted. Reconnecting…');
        }
      },
    });
    this.client = client;
    client.activate();
  }

  private loadMatches(): void {
    this.http.get<MatchSummary[]>('/api/v1/matches').subscribe({
      next: (matches) => {
        this.matches.set(matches);
        matches.forEach((match) => {
          if (match.otherPhotoUrl) {
            this.loadProtectedImage(match.otherPhotoUrl, (url) => {
              this.matchPhotoUrls.update((current) => ({ ...current, [match.matchId]: url }));
            });
          }
        });
        this.matchesLoading.set(false);
      },
      error: () => {
        this.matchesError.set('Unable to load your conversations.');
        this.matchesLoading.set(false);
      },
    });
  }

  private loadOwnPhoto(): void {
    this.http.get<Profile>('/api/v1/profiles/me').subscribe({
      next: (profile) => {
        if (profile.photoUrl) {
          this.loadProtectedImage(profile.photoUrl, (url) => this.ownPhotoUrl.set(url));
        }
      },
    });
  }

  private loadProtectedImage(url: string, onLoaded: (objectUrl: string) => void): void {
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (image) => {
        const objectUrl = URL.createObjectURL(image);
        this.profileObjectUrls.push(objectUrl);
        onLoaded(objectUrl);
      },
      error: () => undefined,
    });
  }

  private activateMatch(matchId: string): void {
    if (this.matchId() === matchId) {
      return;
    }
    this.matchId.set(matchId);
    this.profileOpen.set(false);
    this.profileError.set(null);
    this.matchedProfile.set(null);
    this.matchedProfilePhotoUrl.set(null);
    this.messages.set([]);
    this.messageImageUrls.set({});
    this.messageImageErrors.set({});
    this.messageObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.messageObjectUrls.clear();
    this.loading.set(true);
    this.error.set(null);
    this.connected.set(false);
    const loadSequence = ++this.messageLoadSequence;
    this.http.get<ChatMessage[]>(`/api/v1/matches/${matchId}/messages`).subscribe({
      next: (messages) => {
        if (loadSequence !== this.messageLoadSequence) {
          return;
        }
        this.messages.set(messages);
        messages.forEach((message) => this.loadMessageImage(message));
        this.loading.set(false);
        this.markAsRead();
        this.scrollToLatest();
      },
      error: (error: HttpErrorResponse) => {
        if (loadSequence !== this.messageLoadSequence) {
          return;
        }
        this.error.set(error.status === 403 || error.status === 404
          ? 'Chat is available only to participants in an active match.'
          : 'Unable to load this conversation.');
        this.loading.set(false);
      },
    });
    this.connect();
  }

  private receive(body: string): void {
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      this.error.set('Received an unreadable chat update.');
      return;
    }
    if (!isChatMessage(payload)) {
      this.error.set('Received an invalid chat update.');
      return;
    }
    if (payload.matchId !== this.matchId()) {
      return;
    }
    this.appendMessage(payload);
    if (payload.senderId !== this.currentUser()?.id) {
      this.markAsRead();
    }
  }

  private receiveReceipt(body: string): void {
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      this.error.set('Received an unreadable read receipt.');
      return;
    }
    if (!isChatReadReceipt(payload) || payload.matchId !== this.matchId()) {
      this.error.set('Received an invalid read receipt.');
      return;
    }
    this.messages.update((messages) => messages.map((message) => {
      if (message.senderId !== payload.readerId
          || message.readAt
          || Date.parse(message.sentAt) > Date.parse(payload.readAt)) {
        return message;
      }
      return { ...message, readAt: payload.readAt };
    }));
  }

  private markAsRead(): void {
    if (document.visibilityState !== 'visible'
        || !this.messages().some((message) => message.senderId !== this.currentUser()?.id && !message.readAt)) {
      return;
    }
    this.http.post<void>(`/api/v1/matches/${this.matchId()}/messages/read`, {}).subscribe({
      error: () => this.error.set('Unable to update message read status.'),
    });
  }

  private appendMessage(message: ChatMessage): void {
    this.messages.update((current) => {
      if (current.some((existing) => existing.id === message.id)) {
        return current;
      }
      return [...current, message].sort(
        (first, second) => Date.parse(first.sentAt) - Date.parse(second.sentAt),
      );
    });
    this.loadMessageImage(message);
    this.scrollToLatest();
  }

  private loadMessageImage(message: ChatMessage): void {
    if (!message.imageUrl || this.messageObjectUrls.has(message.id)) {
      return;
    }
    this.http.get(message.imageUrl, { responseType: 'blob' }).subscribe({
      next: (image) => {
        const objectUrl = URL.createObjectURL(image);
        this.messageObjectUrls.set(message.id, objectUrl);
        this.messageImageUrls.update((current) => ({ ...current, [message.id]: objectUrl }));
        this.scrollToLatest();
      },
      error: () => {
        this.messageImageErrors.update((current) => ({ ...current, [message.id]: true }));
      },
    });
  }

  private scrollToLatest(): void {
    requestAnimationFrame(() => {
      const element = this.messageList?.nativeElement;
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    });
  }
}
