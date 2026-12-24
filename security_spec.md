# Security Specification: J.A.R.V.I.S-x-shresth Firestore Rules

## 1. Data Invariants
1. **Strict User Isolation (PII & Private Chats)**: A user profile (`/users/{userId}`), conversation (`/users/{userId}/conversations/{conversationId}`), message (`/users/{userId}/conversations/{conversationId}/messages/{messageId}`), and AI memory (`/users/{userId}/memories/{memoryId}`) can ONLY be read, listed, created, updated, or deleted by the verified Firebase user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Parent Relational Integrity (Master Gate)**: A message cannot be created inside a conversation unless the parent conversation document exists and its `userId` strictly matches `request.auth.uid`.
3. **Immutability & Temporal Integrity**: `uid`, `userId`, `id`, `conversationId`, and `createdAt` are immutable after document creation. All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
4. **No Shadow Fields & Resource Bounds**: Every write validates exact allowed keys via `hasAll` + `hasOnly` (on create) and `affectedKeys().hasOnly(...)` (on update), strict ID regex `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and explicit `.size()` limits on every string field.
5. **No Message Tampering**: Persisted messages are append-only (updates forbidden; only create, read, list, delete by owner are allowed).
6. **Zero Cross-User List Scraping**: Every `allow list` rule enforces `resource.data.userId == request.auth.uid` (and `userId == request.auth.uid`) directly without `get()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/alice/conversations/conv_1` with `auth = null`.
2. **Cross-User Conversation Read**: `GET /users/alice/conversations/conv_1` authenticated as `bob`.
3. **Cross-User List Scraping**: `LIST /users/alice/conversations` authenticated as `bob`.
4. **Unverified Email Write**: `CREATE /users/alice/conversations/conv_1` as `alice` with `email_verified: false`.
5. **Identity Spoofing on Create**: `CREATE /users/alice/conversations/conv_1` as `alice` with `{ userId: "bob", ... }`.
6. **Shadow / Ghost Field Injection**: `CREATE /users/alice/conversations/conv_1` with extra field `isAdmin: true`.
7. **Client Timestamp Forgery**: `CREATE /users/alice/conversations/conv_1` with `createdAt` set to a past client timestamp (`!= request.time`).
8. **ID Poisoning**: `CREATE /users/alice/conversations/../../evil$id` with invalid characters or > 128 chars.
9. **Denial-of-Wallet Oversized Text**: `CREATE /users/alice/conversations/conv_1/messages/m1` with `text` > 12,000 chars.
10. **Immutable Owner Mutation on Update**: `UPDATE /users/alice/conversations/conv_1` attempting to change `userId` or `createdAt`.
11. **Message Tampering**: `UPDATE /users/alice/conversations/conv_1/messages/m1` attempting to modify historical `text`.
12. **Orphaned Message Write**: `CREATE /users/alice/conversations/nonexistent_conv/messages/m1` where parent conversation does not exist.
