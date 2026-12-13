# Alba Routine Tracker — Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections belongs exclusively to `{userId}` (`request.auth.uid == userId`), and `ownerId` inside every document must strictly equal `request.auth.uid`.
2. **Verified Authentication**: All read/write operations require a signed-in user with `request.auth.token.email_verified == true`.
3. **Parent Integrity (Master Gate)**: Every subcollection write verifies that the parent `/users/{userId}` document exists (and `/groceryLists/{listId}/items/{itemId}` verifies that the parent `groceryLists/{listId}` document exists with matching `ownerId`).
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Sizes & Arrays**: All strings enforce `.size()` upper bounds, all IDs match `^[a-zA-Z0-9_\-]+$`, `trainingDaysDec.size() <= 31`, and `selfCareDays.size() <= 7`.
6. **No Ghost Fields**: Creates enforce both `keys().hasAll(...)` and `keys().hasOnly(...)`; updates enforce `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous client attempts `get` on `/users/alice`.
2. **Cross-User Read**: Authenticated `bob` attempts `get` or `list` on `/users/alice/tasks`.
3. **Owner Spoofing on Create**: `bob` creates `/users/bob/tasks/t1` with `ownerId: "alice"`.
4. **Unverified Email Write**: User with `email_verified: false` attempts to create a task.
5. **Shadow / Ghost Field Injection**: `alice` creates or updates a task with extra field `isAdmin: true`.
6. **ID Poisoning**: `alice` attempts to write `/users/alice/tasks/bad..id$with/chars` or >128 char ID.
7. **Timestamp Forgery**: `alice` creates a task with a client-forged `createdAt` not equal to `request.time`.
8. **Immutable Field Tampering**: `alice` updates `createdAt` or `ownerId` on an existing task.
9. **Oversized String DoW Attack**: `alice` sets `title` to a 5,000-character string.
10. **Array Exhaustion**: `alice` updates `trainingDaysDec` with 50 items (exceeding max 31).
11. **Orphaned Grocery Item**: `alice` creates `/users/alice/groceryLists/nonexistent/items/i1`.
12. **Value Type Poisoning**: `alice` updates `amount` on a transaction to a negative number or string.

## 3. Master Source of Truth & Relationship Map
- `/users/{userId}` is the root workspace container for user `{userId}`.
- `/users/{userId}/tasks/{taskId}`, `events`, `groceryLists`, `meals`, `workouts`, `transactions` derive ownership from `{userId}` and verify parent `/users/{userId}` exists.
- `/users/{userId}/groceryLists/{listId}/items/{itemId}` derives ownership from `{userId}` and verifies parent `/users/{userId}/groceryLists/{listId}` exists and `listId` matches path.
