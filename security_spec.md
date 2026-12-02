# Security Specification — PENGINGAT TUGAS KULIAH

## 1. Data Invariants
1. **Isolasi Total per Pengguna**: Setiap dokumen pada `/users/{userId}` dan subkoleksi `/users/{userId}/tasks/{taskId}` hanya dapat dibaca (`get`, `list`) maupun ditulis (`create`, `update`, `delete`) oleh pengguna terautentikasi dengan email terverifikasi (`request.auth.token.email_verified == true`) yang memiliki `request.auth.uid == userId`.
2. **Integritas Identitas Pemilik**: Pada dokumen tugas (`/users/{userId}/tasks/{taskId}`), field `userId` wajib sama dengan `request.auth.uid` saat pembuatan dan bersifat kekal (*immutable*) saat pembaruan.
3. **Integritas Waktu Server**: Field `createdAt` wajib sama dengan `request.time` saat pembuatan dan tidak dapat diubah setelahnya. Field `updatedAt` wajib sama dengan `request.time` pada setiap pembuatan dan pembaruan.
4. **Ketat Tipe & Batas Panjang**: Seluruh string (`title`, `course`, `lecturer`, `deadlineDate`, `deadlineTime`, `description`, `completedAt`) memiliki batas panjang maksimum dan format regex (`YYYY-MM-DD`, `HH:mm`) serta status enum (`pending` | `completed`).
5. **Larangan Ghost Field**: Semua operasi `create` memvalidasi `keys().hasAll(...)` dan `keys().hasOnly(...)`; semua operasi `update` memvalidasi `affectedKeys().hasOnly(...)` per aksi spesifik.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `get` atau `list` ke `/users/userA/tasks` tanpa `request.auth`.
2. **Cross-User Read**: `userB` mencoba `get` atau `list` ke `/users/userA/tasks`.
3. **Cross-User Create**: `userB` mencoba `create` tugas ke `/users/userA/tasks/task1`.
4. **UID Spoofing**: `userA` mencoba `create` tugas ke `/users/userA/tasks/task1` dengan payload `userId: "userB"`.
5. **Unverified Email Write**: Pengguna dengan `email_verified: false` mencoba `create` atau `update` tugas.
6. **Shadow / Ghost Field Injection**: `userA` menyertakan field tambahan `isAdmin: true` atau `role: "superadmin"` saat `create` atau `update`.
7. **ID Poisoning**: `userA` mencoba `create` dokumen dengan `taskId` berisi karakter ilegal atau panjang > 128 karakter.
8. **Invalid Deadline Format**: `userA` mengirim `deadlineDate: "besok"` atau `deadlineTime: "25:99"` / `"99:999"`.
9. **Oversized Description (DoW Attack)**: `userA` mengirim `description` sepanjang > 2000 karakter.
10. **Invalid Status Enum**: `userA` mengirim `status: "archived"` atau `status: 123`.
11. **Timestamp Forgery / Mutation**: `userA` mencoba memalsukan `createdAt` dengan waktu lampau saat `create`, atau mengubah `createdAt` saat `update`.
12. **Immutable Owner Mutation**: `userA` mencoba mengubah `userId` menjadi `"userB"` saat `update`.
