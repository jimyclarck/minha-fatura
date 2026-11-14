# Security Specification - Minha Fatura Fácil

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to `userId` (`ownerId == request.auth.uid == userId`).
2. Only authenticated users with verified email (`request.auth.token.email_verified == true`) can read or write their own data.
3. No credit card numbers, CVV, CPF, or raw PDF files are stored in Firestore.
4. `Person` documents require `nome` (1..80 chars), `cor` (`^#[0-9A-Fa-f]{6}$`), valid `ownerId`, and server-enforced timestamps.
5. `Invoice` documents require valid `mesReferencia` (`^\d{4}-\d{2}$`), `titulo` (1..120 chars), `ownerId`, and server-enforced timestamps.
6. `InvoiceItem` documents require `exists(/users/{userId}/invoices/{invoiceId})` on create, `invoiceId == path invoiceId`, valid `tipo` in the strict allowlist, non-negative `valor`, and bounded string lengths.
7. `ownerId`, `invoiceId`, and `createdAt` are immutable after creation.
8. Only the verified owner (`request.auth.uid == userId && email_verified == true`) can delete their `/users/{userId}` profile and owned subcollections.

## 2. "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1/invoices/inv1`. -> Expected: PERMISSION_DENIED.
2. Cross-user read/list to `/users/uid2/invoices` while authenticated as `uid1`. -> Expected: PERMISSION_DENIED.
3. Cross-user write setting `ownerId: "uid2"` inside `/users/uid1/people/p1`. -> Expected: PERMISSION_DENIED.
4. Unverified email user writing a `Person` or `Invoice`. -> Expected: PERMISSION_DENIED.
5. Shadow field injection (`isAdmin: true` or `extraField: "hack"`) on `Invoice` create. -> Expected: PERMISSION_DENIED.
6. Shadow field update (`affectedKeys` containing `ownerId` or `createdAt`) on `InvoiceItem` update. -> Expected: PERMISSION_DENIED.
7. Spoofed client timestamp (`createdAt: Timestamp(2020-01-01)`) instead of `request.time`. -> Expected: PERMISSION_DENIED.
8. Resource exhaustion / ID poisoning with 500-char `invoiceId` or `estabelecimento` > 160 chars. -> Expected: PERMISSION_DENIED.
9. Invalid `tipo: "hack_type"` or negative `valor: -50` on `InvoiceItem`. -> Expected: PERMISSION_DENIED.
10. Orphan `InvoiceItem` created under a non-existent `invoiceId`. -> Expected: PERMISSION_DENIED.
11. Invalid hex color `cor: "javascript:alert(1)"` on `Person`. -> Expected: PERMISSION_DENIED.
12. `Invoice` update trying to mutate immutable `ownerId` or `createdAt`. -> Expected: PERMISSION_DENIED.
