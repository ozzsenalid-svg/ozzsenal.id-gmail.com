/**
 * Security Rules Verification Suite (Dirty Dozen Payloads)
 * Covers Identity, Integrity, PII Isolation, and State Transition invariants
 * defined in security_spec.md and firestore.rules.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '01_unauthenticated_write',
    auth: null,
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_unverified_email_write',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: false } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_cross_tenant_pii_get',
    auth: { uid: 'user2', token: { email: 'user2@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_cross_tenant_list_scraping',
    auth: { uid: 'user2', token: { email: 'user2@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_identity_spoofing_owner_id',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    data: { ownerId: 'user2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_shadow_ghost_field_injection',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    data: { isVerifiedAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_id_poisoning_invalid_chars',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/invalid$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_score_boundary_overflow',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    data: { predictedArsenalScore: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_whatsapp_xss_pattern_violation',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    data: { whatsappNumber: '<script>alert(1)</script>' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_timestamp_spoofing',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'create',
    data: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_immutable_field_mutation',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/current/predictions/pred1',
    operation: 'update',
    data: { matchId: 'other_match' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_orphan_prediction_write',
    auth: { uid: 'user1', token: { email: 'user1@example.com', email_verified: true } },
    path: '/users/user1/matches/non_existent/predictions/pred1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
];
