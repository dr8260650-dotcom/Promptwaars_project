# Security Specification — AI Career OS

## 1. Data Invariants
1. **Owner Isolation**: Every user document (`/users/{uid}`), career profile (`/profiles/{uid}`), roadmap (`/roadmaps/{id}`), saved job (`/savedJobs/{id}`), application (`/applications/{id}`), and chat message (`/chatHistory/{id}`) belongs strictly to the authenticated, email-verified user matching `request.auth.uid`.
2. **PII Isolation**: Email addresses in `/users/{uid}` are strictly restricted to the owning user (`uid == request.auth.uid`). Public portfolio sharing uses `/publicPortfolios/{uid}` and public `/projects/{id}` (`isPublic == true`), which never store email, phone, or physical address fields.
3. **Immutable Ownership & Timestamps**: `userId` / `uid` and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time` on creation/update.
4. **Bounded Strings & Arrays**: All strings enforce `.size()` upper bounds and all arrays enforce `.size() <= MAX` bounds to prevent document bloat and resource exhaustion.
5. **Valid State Transitions**: Application `status` must strictly be one of `['Applied', 'Interview', 'Offer', 'Rejected']`. Chat `role` must be `['user', 'assistant']`.
6. **Strict Field Allowlists**: Both `create` (`keys().hasAll(...) && keys().hasOnly(...)`) and `update` (`affectedKeys().hasOnly(...)`) block shadow/ghost fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant User Read**: User B attempts `get(/users/userA)`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Project Create**: User B creates `/projects/proj1` with `userId: "userA"`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: User A creates `/profiles/userA` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write `/profiles/userB`. Expected: `PERMISSION_DENIED`.
5. **Invalid Document ID Path Poisoning**: User A writes `/projects/bad$id/with/chars` or 300-char ID. Expected: `PERMISSION_DENIED`.
6. **Ownership Hijack on Update**: User A updates `/projects/proj1` attempting to change `userId` to `"userB"`. Expected: `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User A creates `/projects/proj1` with `createdAt` set to a past client timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
8. **Invalid Application Status Enum**: User A updates `/applications/app1` with `status: "HiredByMagic"`. Expected: `PERMISSION_DENIED`.
9. **Unbounded Array / DoW Attack**: User A creates `/profiles/userA` with 100 skills in `skills` array (> 30 limit). Expected: `PERMISSION_DENIED`.
10. **Blanket List Scraping on Applications**: User B queries `collection(db, 'applications')` without `where('userId', '==', userB.uid)`. Expected: `PERMISSION_DENIED`.
11. **Private Portfolio Leak**: Anonymous or User B reads `/publicPortfolios/userA` when `isPublic == false`. Expected: `PERMISSION_DENIED`.
12. **Oversized Chat Payload**: User A creates `/chatHistory/msg1` with 25,000 character `content` (> 12,000 limit). Expected: `PERMISSION_DENIED`.
