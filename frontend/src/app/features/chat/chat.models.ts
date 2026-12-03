export interface MatchSummary {
  matchId: string;
  otherUserId: string;
  otherDisplayName: string;
  otherPhotoUrl?: string | null;
  status: string;
  online: boolean;
  createdAt: string;
}

export interface MatchedProfile {
  displayName: string;
  birthDate: string;
  bio: string | null;
  gender: string;
  interestedIn: string;
  photoUrl?: string | null;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  imageUrl?: string | null;
  sentAt: string;
  readAt?: string | null;
}

export interface ChatReadReceipt {
  matchId: string;
  readerId: string;
  readAt: string;
}

export function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const message = value as Record<string, unknown>;
  return typeof message['id'] === 'string'
    && typeof message['matchId'] === 'string'
    && typeof message['senderId'] === 'string'
    && typeof message['body'] === 'string'
    && (message['imageUrl'] === undefined
      || typeof message['imageUrl'] === 'string'
      || message['imageUrl'] === null)
    && typeof message['sentAt'] === 'string'
    && (message['readAt'] === undefined
      || typeof message['readAt'] === 'string'
      || message['readAt'] === null);
}

export function isChatReadReceipt(value: unknown): value is ChatReadReceipt {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const receipt = value as Record<string, unknown>;
  return typeof receipt['matchId'] === 'string'
    && typeof receipt['readerId'] === 'string'
    && typeof receipt['readAt'] === 'string';
}
