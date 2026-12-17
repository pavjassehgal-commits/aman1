# Arena Phase 4 customer experience

Start from development/phase-4-customer-experience. This is a standalone development snapshot. It has no deployment history or private receipts.

The Production application corresponds to release 4178f22ed98290b8e14ad3f6f76e940340940020, including resumable uploads, queue status, publishing safeguards, plan limits and the corrected worker schedule. Migration 0106 adds automatic activation for eligible businesses. The original Production SQL file (before anonymizing one comment) has SHA-256 971b700e4d56b257e3ccb410a499eda3e45d48ae63783062d090f543b2f10c03.

Production already has 0106. Do not reapply it, install another schedule or repeat live sends. Keep the branch opt-out in vercel.json. Use isolated fixtures for development and keep Track B separate.

The expired YouTube diagnostic uses synthetic identifiers. Historical examples and tests have been anonymized. Only comments differ in migrations 0023, 0041 and 0106, and the 0106 rollback. Compare executable SQL when reviewing those files.

## Phase 4 local batch (arena/cbb8dcee-voom-real)

- Base commit: `ac07195ecd7fb9a13bcb57258cda95b61e8b384c` (`development/phase-4-customer-experience`).
- Database migrations: **none added or modified**. `supabase/migrations/0106_postonce_automatic_customer_activation.sql` remains untouched (anonymized repository SHA-256 `10369c8e7b288fec6423f9bd660e89c292a97fbd86c0142e04f589174081b0c2`; original pre-anonymized Production SQL SHA-256 `971b700e4d56b257e3ccb410a499eda3e45d48ae63783062d090f543b2f10c03`). `vercel.json` retains `"development/phase-4-customer-experience": false`.
- Implemented consolidated Workstreams A–L locally (PostOnce TikTok queue/connection/failure-copy/safe-URL integration without widening `pilot.ts` or `lib/social/readiness.ts`; Home DST-safe metrics, midnight greeting, owner-scoped notices; Library numeric sorting, cancelled-queue accuracy, unclipped menu, tab sync, Clear filters; Content detail failure banner + TikTok/PostOnce history + Results link; Calendar week tz/counts, collision-free keys, expandable mobile list, actionable empty cells; business timezone in PublishingQueue, Instagram, TikTok, and Search; Results links + YouTube feature gating; Auth controlled email + confirm-password mismatch; Onboarding progressbar, `inFlightRef`, offerings input preservation, functional asset removal, logo replacement on restart; BrandHub dirty-discard confirm + `beforeunload` + inline section notices; MARA prompt relevance/anti-repetition polish; Modal scroll lock + backdrop-to-close guard for editors; editor dirty-close guards, `Saved`/`Unsaved changes` badges, idempotent retry keys in `PostEditorModal`, safe JSON parsing, `loadSeqRef` + non-auto-switching PostOnce cue in `TikTokPostSheet`; Sidebar owner-scoped cache, PostOnce merge, dark-safe CSS tokens; AppShell skip link; Settings `0106` restart warning + `signOutAcrossTabs`; `app/app/error.tsx`, `app/app/(shell)/error.tsx`, `app/not-found.tsx`).
- Regression test added: `tests/phase4-customer-experience.test.mjs` (15 tests covering all 12 spec areas). `tests/postonce-tiktok-adapter.test.mjs` `ALLOWED` registry updated for the reviewed read-only PostOnce UI/API imports.
- Not pushed, no PR opened, no Vercel deployment, no live DB/OAuth/provider calls.

