import { isChatMessage } from './chat.models';

describe('isChatMessage', () => {
  it('accepts a live message when the server omits its null readAt field', () => {
    expect(isChatMessage({
      id: 'message-id',
      matchId: 'match-id',
      senderId: 'sender-id',
      body: 'Hello',
      sentAt: '2026-12-02T10:00:00Z',
    })).toBeTrue();
  });

  it('accepts read status when present', () => {
    expect(isChatMessage({
      id: 'message-id',
      matchId: 'match-id',
      senderId: 'sender-id',
      body: 'Hello',
      sentAt: '2026-12-02T10:00:00Z',
      readAt: null,
    })).toBeTrue();
  });

  it('accepts an image-only message with a protected image URL', () => {
    expect(isChatMessage({
      id: 'message-id',
      matchId: 'match-id',
      senderId: 'sender-id',
      body: '',
      imageUrl: '/api/v1/matches/match-id/messages/message-id/image',
      sentAt: '2026-12-02T10:00:00Z',
    })).toBeTrue();
  });

  it('rejects a message with an invalid image URL type', () => {
    expect(isChatMessage({
      id: 'message-id',
      matchId: 'match-id',
      senderId: 'sender-id',
      body: '',
      imageUrl: 3,
      sentAt: '2026-12-02T10:00:00Z',
    })).toBeFalse();
  });
});
