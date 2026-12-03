import { Injectable, signal } from '@angular/core';
import { Client } from '@stomp/stompjs';

interface PresenceUpdate {
  userId: string;
  online: boolean;
}

@Injectable({ providedIn: 'root' })
export class PresenceClientService {
  readonly updates = signal<ReadonlyMap<string, boolean>>(new Map());
  private client: Client | null = null;
  private token: string | null = null;

  connect(token: string | null): void {
    if (token === this.token) {
      return;
    }
    this.token = token;
    if (this.client) {
      void this.client.deactivate();
      this.client = null;
    }
    if (!token) {
      this.updates.set(new Map());
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const client = new Client({
      brokerURL: `${protocol}//${window.location.host}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        client.subscribe('/topic/presence', (frame) => this.receive(frame.body));
      },
    });
    this.client = client;
    client.activate();
  }

  isOnline(userId: string, initialValue = false): boolean {
    const updates = this.updates();
    return updates.has(userId) ? updates.get(userId) === true : initialValue;
  }

  private receive(body: string): void {
    let update: unknown;
    try {
      update = JSON.parse(body);
    } catch {
      return;
    }
    if (!this.isPresenceUpdate(update)) {
      return;
    }
    this.updates.update((current) => {
      const next = new Map(current);
      next.set(update.userId, update.online);
      return next;
    });
  }

  private isPresenceUpdate(value: unknown): value is PresenceUpdate {
    if (typeof value !== 'object' || value === null) {
      return false;
    }
    const update = value as Record<string, unknown>;
    return typeof update['userId'] === 'string' && typeof update['online'] === 'boolean';
  }
}
