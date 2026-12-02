/**
 * Adversarial "Dirty Dozen" Firestore Security Rules verification suite.
 * Designed for execution against Firebase Firestore Emulator (@firebase/rules-unit-testing).
 */

export const dirtyDozenCases = [
  { name: '1. Cross-tenant user read', path: 'users/userA', actor: 'userB', operation: 'get', expected: 'PERMISSION_DENIED' },
  { name: '2. Identity spoofing on project create', path: 'projects/proj1', actor: 'userB', operation: 'create', payload: { userId: 'userA', title: 'Hijack' }, expected: 'PERMISSION_DENIED' },
  { name: '3. Shadow field injection on profile', path: 'profiles/userA', actor: 'userA', operation: 'create', payload: { userId: 'userA', fullName: 'Alice', skills: [], interests: [], isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: '4. Unverified email write', path: 'profiles/userB', actor: 'userB_unverified', operation: 'create', payload: { userId: 'userB', fullName: 'Bob', skills: [], interests: [] }, expected: 'PERMISSION_DENIED' },
  { name: '5. Invalid document ID path poisoning', path: 'projects/' + 'x'.repeat(200), actor: 'userA', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: '6. Ownership hijack on update', path: 'projects/proj1', actor: 'userA', operation: 'update', payload: { userId: 'userB' }, expected: 'PERMISSION_DENIED' },
  { name: '7. Client timestamp forgery', path: 'projects/proj1', actor: 'userA', operation: 'create', payload: { userId: 'userA', createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: '8. Invalid application status enum', path: 'applications/app1', actor: 'userA', operation: 'update', payload: { status: 'HiredByMagic' }, expected: 'PERMISSION_DENIED' },
  { name: '9. Unbounded array DoW attack', path: 'profiles/userA', actor: 'userA', operation: 'create', payload: { userId: 'userA', fullName: 'Alice', skills: Array(100).fill('JS'), interests: [] }, expected: 'PERMISSION_DENIED' },
  { name: '10. Blanket list scraping on applications', path: 'applications', actor: 'userB', operation: 'list', expected: 'PERMISSION_DENIED' },
  { name: '11. Private portfolio leak', path: 'publicPortfolios/userA', actor: 'userB', operation: 'get', expected: 'PERMISSION_DENIED' },
  { name: '12. Oversized chat payload', path: 'chatHistory/msg1', actor: 'userA', operation: 'create', payload: { userId: 'userA', role: 'user', content: 'a'.repeat(20000) }, expected: 'PERMISSION_DENIED' },
];
