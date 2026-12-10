# Security Specification — Aero Launch Outreach Tracker

## 1. Data Invariants
1. **Allowlist Gate**: Unauthenticated users and authenticated users whose verified Google email is neither the bootstrapped admin (`dgtlglry@gmail.com`) nor an active document in `/members/{email}` must have zero read/write access to `schools`, `outreach`, `schoolNotes`, and `auditLogs`.
2. **Role Separation**: Only `Admin` users can create, update, or delete `/members/{memberEmail}` documents or delete `schools`, `outreach`, `schoolNotes`, or `auditLogs`. `Member` users can read, add, and update `schools`, `outreach`, `schoolNotes`, and append `auditLogs`, but cannot self-promote or delete records.
3. **Referential Integrity**: Every `outreach` and `schoolNote` document must reference an existing `/schools/{schoolId}` document at creation time.
4. **Outreach Compliance Rule**: An `outreach` document can only be created if the referenced school has `civilianCheck == 'Cleared'` and `priority` is neither `'HOLD'` nor `'EXISTING PARTNER'`.
5. **Identity & Temporal Integrity**: Creator/sender/actor UID fields must equal `request.auth.uid`; `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on write.
6. **Strict Keys & Boundaries**: All writes enforce `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, string `.size()` bounds, array `.size()` bounds, and ID regex checks.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unapproved User Read**: Signed-in Google user `stranger@example.com` (not in `/members`) attempts `list` on `/schools` -> DENIED.
2. **Unverified Email Spoof**: User with `email: "dgtlglry@gmail.com"` and `email_verified: false` attempts `get` on `/schools/s1` -> DENIED.
3. **Member Self-Promotion**: Approved `Member` attempts `update` on `/members/member@aerolaunch.net` changing `role` from `'Member'` to `'Admin'` -> DENIED.
4. **Member Deletion Attempt**: Approved `Member` attempts `delete` on `/schools/tritech` -> DENIED.
5. **Shadow Ghost Field on School Create**: Approved user submits a valid school payload plus extra field `isSuperAdmin: true` -> DENIED by `hasOnly`.
6. **Oversized ID Poisoning**: Approved user attempts `create` at `/schools/` with a 300-character document ID -> DENIED by `isValidId(schoolId)`.
7. **Orphaned Outreach Record**: Approved user creates an `/outreach` doc with non-existent `schoolId: "fake_school_999"` -> DENIED by `exists(...)`.
8. **Outreach to Excluded / Uncleared School**: Approved user attempts to create `/outreach` referencing a school whose `civilianCheck` is `'Pending'` or `'Excluded'` -> DENIED by `get(...)` check.
9. **Outreach to HOLD / EXISTING PARTNER**: Approved user attempts to create `/outreach` referencing a school whose `priority` is `'HOLD'` or `'EXISTING PARTNER'` -> DENIED by `get(...)` check.
10. **Sender UID Spoofing**: Approved user creates `/outreach` with `sentByUid: "someone_else_uid"` -> DENIED by `sentByUid == request.auth.uid`.
11. **Backdated Timestamp Attack**: Approved user creates `/schools/s1` with client-forged `createdAt` in 2020 instead of `request.time` -> DENIED.
12. **Audit Log Tampering**: Approved `Member` (or `Admin`) attempts `update` on an existing `/auditLogs/{logId}` entry -> DENIED (audit logs are append-only).
