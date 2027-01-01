/**
 * Firestore Security Rules Test Specification (Dirty Dozen Matrix)
 * Verifies every invariant declared in security_spec.md against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Unverified admin email spoof blocked on /school_identity/main',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin self-escalation on /admins/{uid}',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unauthenticated list on /ppdb_applicants (PII)',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unauthenticated list scraping on /ppdb_status',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public PPDB submit forging status=Diterima',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Public PPDB submit injecting shadow key isAdminApproved=true',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Public testimonial submit forging status=approved',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unauthenticated read on draft /news/draft-1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Non-admin read/list on /sia_students (parent WA PII)',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid parentPhone not starting with 62 on /sia_students',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized / invalid document ID on /ppdb_applicants',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Update or delete on immutable /auth_audit_logs',
    expected: 'PERMISSION_DENIED',
  },
] as const;
