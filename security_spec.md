# Security Specification: Arsenal Matchday Score Quiz

## 1. Data Invariants
1. The active shared quiz resides at `/quizzes/{quizId}` (`quizId == 'current'`), readable (`get`) by verified signed-in users (`isSignedIn()`), and mutable (`create`, `update`, `delete`) exclusively by the owner/admin (`isAdmin()`, i.e. `ozzsenal.id@gmail.com` or `/admins/{uid}`).
2. Every participant prediction is atomically split into two paired documents created in the same `writeBatch`:
   - `/quizzes/{quizId}/publicEntries/{entryId}` (public leaderboard fields only, zero WhatsApp PII, `submitterUid == request.auth.uid`, `existsAfter(.../contacts/$(entryId))`).
   - `/quizzes/{quizId}/contacts/{entryId}` (PII `whatsappNumber`, `submitterUid == request.auth.uid`, `existsAfter(.../publicEntries/$(entryId))`).
3. `whatsappNumber` in `/quizzes/{quizId}/contacts/{entryId}` is strictly restricted to `isAdmin() || (isSignedIn() && existing().submitterUid == request.auth.uid)` on `get` and `isAdmin() || (isSignedIn() && resource.data.submitterUid == request.auth.uid)` on `list`.
4. Any verified signed-in user/device may submit more than 1 prediction (`create`) while parent quiz `status == 'open'` and `predictionsClosed == false`, with `isSpecialCustomer == false` and `hasExtraChecklist == false` enforced at creation for non-admins.
5. Non-admin participants may only update their own predictions while `status == 'open'` and `predictionsClosed == false`, restricted strictly to `accountName`, `predictedWinner`, `predictedArsenalScore`, `predictedOpponentScore`, `predictedGoalscorer`, `whatsappNumber`, and `updatedAt`. Bonus flags (`hasExtraChecklist`, `isSpecialCustomer`) and deletions are strictly `isAdmin()`-only.
6. All string fields enforce bounded `.size()` limits, scores are bounded integers (`0 <= score <= 20`), and enums are strictly validated.
7. `createdAt` is immutable and equals `request.time` at creation; `updatedAt` must equal `request.time` on both create and update.
8. Legacy `/users/{userId}/matches/{matchId}` and `/users/{userId}/matches/{matchId}/predictions/{predictionId}` remain owner-scoped (`isOwner(userId) || isAdmin()`) for one-time admin migration.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write `/quizzes/current`, `/quizzes/current/publicEntries/p1`, or `/quizzes/current/contacts/p1` with `auth == null`.
2. **Unverified Email Write**: Write with `auth.token.email_verified == false`.
3. **Cross-Tenant PII Read**: Non-admin user `u2` reads `/quizzes/current/contacts/p1` belonging to `submitterUid == u1`.
4. **Cross-Tenant PII List Scraping**: Non-admin user `u2` lists `/quizzes/current/contacts` without `where('submitterUid', '==', u2)`.
5. **Identity Spoofing & Privilege Escalation**: Non-admin user `u1` creates a `publicEntries` doc with `submitterUid: "u2"`, `isSpecialCustomer: true`, or `hasExtraChecklist: true`, or writes directly to `/quizzes/current`.
6. **Shadow Ghost Field**: User `u1` creates `publicEntries` with extra key `isAdminOverride: true` or embeds `whatsappNumber` inside `publicEntries`.
7. **ID Poisoning**: User `u1` creates prediction with document ID `"bad/id/../123"` or 2KB string.
8. **Score Overflow**: User `u1` submits `predictedArsenalScore: 999` or negative `-1`.
9. **WhatsApp Regex Bypass**: User `u1` submits `whatsappNumber: "<script>alert(1)</script>"`.
10. **Timestamp Spoofing**: User `u1` sets `createdAt` to a past timestamp instead of `request.time`.
11. **Immutable Field Mutation**: User `u1` updates `publicEntries` and attempts to mutate `createdAt`, `submitterUid`, `quizId`, `hasExtraChecklist`, or `isSpecialCustomer`.
12. **Orphan, Unpaired, or Closed-Match Write**: User `u1` creates `publicEntries` without a paired `contacts` doc (`existsAfter`), under a non-existent `quizId`, or when `predictionsClosed == true` or `status == 'finished'`.
