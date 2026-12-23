# Firestore Security Specification

## 1. Data Invariants
1. **Unique Username Claim**: Every `/usernames/{usernameLower}` document ID must match `^[a-z0-9_]{3,20}$`, be permanently bound to `uid == request.auth.uid`, and never be updated or deleted by clients.
2. **Atomic Profile + Claim Creation**: A `/profiles/{userId}` document can only be created for `userId == request.auth.uid` when a matching `/usernames/{usernameLower}` document exists (or is created in the same batch via `existsAfter`/`getAfter`) owned by `request.auth.uid`.
3. **Immutable Profile Identity**: Once created, `uid`, `username`, `usernameLower`, and `createdAt` on `/profiles/{userId}` cannot change; only `bestScore` and `updatedAt` (`request.time`) can be updated by the owner.
4. **Private Account Isolation**: `/users/{userId}` can only be read (`get`), created, or updated by `request.auth.uid == userId`; `list` and `delete` are forbidden.
5. **Deterministic Two-Player Friendships**: Every `/friendships/{pairId}` has `pairId == participants[0] + '_' + participants[1]` with `participants.size() == 2`, distinct `requesterId` and `recipientId` matching those two UIDs, verified recipient existence in `/profiles/{recipientId}`, `status == 'pending'` on create, and only `recipientId` may transition `pending -> accepted`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/usernames/subhan`, `/profiles/uid1`, `/users/uid1`, or `/friendships/uid1_uid2`.
2. Blanket `list` query on `/usernames` or `/profiles` to scrape all usernames or players.
3. Hijacking `/usernames/target` by submitting `uid` belonging to another user.
4. Shadow field injection on `/profiles/{uid}` create (`{ ..., isAdmin: true }`).
5. Mutating `username` or `bestScore: -50` or `bestScore: 999999999` on `/profiles/{uid}` update.
6. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
7. Reading another user's `/users/{otherUid}` private account doc.
8. Creating `/friendships/{pairId}` with `status: 'accepted'` directly (skipping pending consent).
9. Creating `/friendships/{pairId}` with `requesterId != request.auth.uid` (spoofing someone else's friend request).
10. Creating `/friendships/{uid}_{uid}` (self-friend request) or mismatched `pairId` vs `participants`.
11. Requester accepting their own pending friend request (`request.auth.uid == existing().requesterId`).
12. `list` query on `/friendships` without filtering where `request.auth.uid in participants`.
