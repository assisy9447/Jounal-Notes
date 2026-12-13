/**
 * Security Rules Specification & Dirty Dozen Verification Cases
 * Run with Firebase Emulator Suite & @firebase/rules-unit-testing when testing locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string | null; emailVerified?: boolean };
  operation: 'get' | 'list' | 'create' | 'update';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    actor: { uid: null },
    operation: 'get',
    path: 'users/alice',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User List Scraping',
    actor: { uid: 'bob', emailVerified: true },
    operation: 'list',
    path: 'users/alice/tasks',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner Spoofing on Create',
    actor: { uid: 'bob', emailVerified: true },
    operation: 'create',
    path: 'users/bob/tasks/t1',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'Spoofed task',
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Write',
    actor: { uid: 'alice', emailVerified: false },
    operation: 'create',
    path: 'users/alice/tasks/t2',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'Unverified write',
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'create',
    path: 'users/alice/tasks/t3',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'Ghost field attempt',
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning via Invalid Characters',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'create',
    path: 'users/alice/tasks/invalid$id.chars',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'Bad ID',
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'create',
    path: 'users/alice/tasks/t4',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'Forged time',
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Field Tampering on Update',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'update',
    path: 'users/alice/tasks/t1',
    payload: { ownerId: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized String Denial of Wallet',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'create',
    path: 'users/alice/tasks/t5',
    payload: {
      ownerId: 'alice',
      domain: 'work_agenda',
      title: 'x'.repeat(5000),
      done: false,
      category: 'Work',
      timeLabel: '10:00 AM',
      tag: 'Work',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unbounded Array Exhaustion',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'update',
    path: 'users/alice',
    payload: {
      trainingDaysDec: Array.from({ length: 50 }, (_, i) => i + 1),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Grocery Item Without Parent List',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'create',
    path: 'users/alice/groceryLists/missing_list/items/i1',
    payload: {
      ownerId: 'alice',
      listId: 'missing_list',
      name: 'Orphan milk',
      qty: 1,
      checked: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value Type Poisoning on Transaction Amount',
    actor: { uid: 'alice', emailVerified: true },
    operation: 'update',
    path: 'users/alice/transactions/tx1',
    payload: { amount: -500 },
    expected: 'PERMISSION_DENIED',
  },
];
