/**
 * Phase 0 Payload-First Security Test Specification for J.A.R.V.I.S-x-shresth Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of private conversation',
    operation: 'get',
    path: '/users/alice/conversations/conv_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user read of another user PII profile',
    operation: 'get',
    path: '/users/alice',
    auth: { uid: 'bob', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user list scraping of conversations',
    operation: 'list',
    path: '/users/alice/conversations',
    auth: { uid: 'bob', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email user attempting write',
    operation: 'create',
    path: '/users/alice/conversations/conv_1',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: false },
    payload: {
      id: 'conv_1',
      userId: 'alice',
      title: 'Test',
      language: 'en',
      lastMessagePreview: '',
      messageCount: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing: userId mismatch on create',
    operation: 'create',
    path: '/users/alice/conversations/conv_2',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'conv_2',
      userId: 'bob',
      title: 'Spoofed',
      language: 'en',
      lastMessagePreview: '',
      messageCount: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection (isAdmin: true)',
    operation: 'create',
    path: '/users/alice/conversations/conv_3',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'conv_3',
      userId: 'alice',
      title: 'Shadow',
      language: 'en',
      lastMessagePreview: '',
      messageCount: 0,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client timestamp forgery (createdAt != request.time)',
    operation: 'create',
    path: '/users/alice/memories/mem_1',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'mem_1',
      userId: 'alice',
      fact: 'Prefers concise answers',
      category: 'preference',
      sourceConversationId: 'conv_1',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/users/alice/conversations/bad$id!@#',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'bad$id!@#',
      userId: 'alice',
      title: 'Bad ID',
      language: 'en',
      lastMessagePreview: '',
      messageCount: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Denial-of-wallet oversized message text (> 12000 chars)',
    operation: 'create',
    path: '/users/alice/conversations/conv_1/messages/msg_big',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'msg_big',
      conversationId: 'conv_1',
      userId: 'alice',
      role: 'user',
      text: 'A'.repeat(12500),
      timestampLabel: '12:00',
      language: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable owner/createdAt mutation on conversation update',
    operation: 'update',
    path: '/users/alice/conversations/conv_1',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { userId: 'bob', title: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Historical message tampering via update',
    operation: 'update',
    path: '/users/alice/conversations/conv_1/messages/msg_1',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { text: 'Rewritten history' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned message creation under non-existent conversation',
    operation: 'create',
    path: '/users/alice/conversations/does_not_exist/messages/msg_orphan',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: {
      id: 'msg_orphan',
      conversationId: 'does_not_exist',
      userId: 'alice',
      role: 'user',
      text: 'Orphaned write',
      timestampLabel: '12:00',
      language: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
];
