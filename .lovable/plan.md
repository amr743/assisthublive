

## Fix Build Errors Across Edge Functions

There are 9 TypeScript errors across 5 edge function files. Here is the fix for each:

### 1. `supabase/functions/delete-user/index.ts` (2 errors)
- **Line 49**: `roleData?.role` returns `{} | null` because the Supabase client infers a generic type. Fix by casting `roleData` to a typed object.
- **Line 80**: The `supabaseAdmin` client type mismatch. Fix by typing the function parameter more loosely.

**Fix**: Change `getUserRole` to accept `any` for the client parameter and cast the role result to `string`.

### 2. `supabase/functions/full-call-audit/index.ts` (1 error)
- **Line 149**: `base64Encode` expects `string | ArrayBuffer`, not `Uint8Array`.

**Fix**: Pass `arrayBuffer` directly instead of wrapping in `Uint8Array`.

### 3. `supabase/functions/transcribe-call/index.ts` (1 error)
- **Line 37**: Same `base64Encode(bytes)` issue -- `Uint8Array` not assignable.

**Fix**: Pass the raw `ArrayBuffer` to `base64Encode` instead of wrapping in `Uint8Array`.

### 4. `supabase/functions/kb-smart-search/index.ts` (4 errors)
- **Lines 107, 116**: `.catch()` does not exist on `PromiseLike<void>` (the Supabase `.insert()` returns a `PromiseLike`, not a full `Promise`).
- Implicit `any` on `err` parameters.

**Fix**: Wrap each insert call in `Promise.resolve(...)` so `.then().catch()` chain works, and type `err` as `unknown`.

### 5. `supabase/functions/seed-kb-articles/index.ts` (1 error)
- **Line 666**: `EdgeRuntime` is not available in Deno/Supabase edge functions.

**Fix**: Replace `EdgeRuntime.waitUntil(...)` with a simple fire-and-forget async IIFE (just call the async function without awaiting, with a `.catch()` for safety).

### Files Modified
- `supabase/functions/delete-user/index.ts`
- `supabase/functions/full-call-audit/index.ts`
- `supabase/functions/transcribe-call/index.ts`
- `supabase/functions/kb-smart-search/index.ts`
- `supabase/functions/seed-kb-articles/index.ts`

No database changes or new dependencies needed.
