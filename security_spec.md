# Security Specification (`security_spec.md`) — SMK YAPEK Gombong Firestore

## 1. Data Invariants
1. **Default Deny**: All paths not explicitly matched deny read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Admin Identity**: Administrative writes and PII reads require `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped Super Admin email (`junimistikos@gmail.com`) or an active document in `/admins/{request.auth.uid}` (`data.active == true`).
3. **PII Isolation**:
   - `/ppdb_applicants/{id}` stores sensitive contact/address data: public users may **only** `create` with `status == 'Menunggu Verifikasi'`; `read`, `update`, and `delete` are strictly admin-only.
   - `/ppdb_status/{id}` exposes only non-PII fields (`id`, `nisn`, `displayName`, `firstMajor`, `track`, `status`) via exact-document `get` (no public `list`).
   - `/sia_students/{id}` and `/wa_logs/{id}` store parent WhatsApp numbers: strictly admin-only.
4. **Moderation Integrity**:
   - `/alumni_testimonials/{id}` public reads return **only** `status == 'approved'`. Public submissions must have `status == 'pending'`.
   - `/news/{id}` public reads return **only** `status == 'published'`.
5. **No Oversized Payloads / Base64 Blobs**: All strings and arrays have explicit `.size()` bounds, and all IDs match `^[a-zA-Z0-9_-]+$`.
6. **Immutability**: `auth_audit_logs` are append-only (no `update` or `delete`). `registeredAt` / `createdAt` / `uid` fields cannot be spoofed or altered on update.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: `{ auth: { email: "junimistikos@gmail.com", email_verified: false } }` attempting `write` to `/school_identity/main` -> **PERMISSION_DENIED**.
2. **Self-Assigned Admin Escalation**: Non-admin user creating `/admins/{theirUid}` with `{ role: "Super Admin CMS", active: true }` -> **PERMISSION_DENIED**.
3. **PII Scraping PPDB**: Unauthenticated `list` on `/ppdb_applicants` -> **PERMISSION_DENIED**.
4. **PII Status Scraping**: Unauthenticated `list` on `/ppdb_status` -> **PERMISSION_DENIED**.
5. **PPDB Status Forgery on Submit**: Public `create` on `/ppdb_applicants/PPDB-999` with `status: "Diterima"` -> **PERMISSION_DENIED**.
6. **Shadow Field Injection on PPDB Submit**: Public `create` on `/ppdb_applicants/PPDB-998` with extra key `isAdminApproved: true` -> **PERMISSION_DENIED**.
7. **Auto-Approve Testimonial Bypass**: Public `create` on `/alumni_testimonials/testi-99` with `status: "approved"` -> **PERMISSION_DENIED**.
8. **Draft News Leak**: Unauthenticated `get` on `/news/draft-1` where `status: "draft"` -> **PERMISSION_DENIED**.
9. **Parent Phone PII Leak**: Non-admin `list` or `get` on `/sia_students` -> **PERMISSION_DENIED**.
10. **Invalid Parent Phone Format**: Admin `create` on `/sia_students/std-bad` with `parentPhone: "08123456789"` (must start with `62`) -> **PERMISSION_DENIED**.
11. **Oversized ID Poisoning**: Public `create` on `/ppdb_applicants/<200-char-invalid-id>` -> **PERMISSION_DENIED**.
12. **Audit Log Tampering**: Admin `delete` or `update` on `/auth_audit_logs/log-1` -> **PERMISSION_DENIED**.
