import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { importApp } from "./helpers/rendered-surface.mjs";
import { editor } from "./helpers/editor-harness.mjs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const jsonRes = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

// ---------------------------------------------------------------------------
// 1. PostOnce failure copy, daily limits, labels & safe URL allow-list (I/H/G)
// ---------------------------------------------------------------------------
const failureCopy = await importApp("lib/postonce/failure-copy.ts");

test("Phase 4 (I/H): safeTikTokPostUrl strictly allow-lists HTTPS official TikTok hosts", () => {
  assert.equal(
    failureCopy.safeTikTokPostUrl("https://www.tiktok.com/@voom/video/123456789"),
    "https://www.tiktok.com/@voom/video/123456789",
  );
  assert.equal(
    failureCopy.safeTikTokPostUrl("https://vm.tiktok.com/ZM8abc123/"),
    "https://vm.tiktok.com/ZM8abc123/",
  );
  assert.equal(failureCopy.safeTikTokPostUrl("http://www.tiktok.com/@voom/video/1"), null);
  assert.equal(failureCopy.safeTikTokPostUrl("javascript:alert(1)"), null);
  assert.equal(failureCopy.safeTikTokPostUrl("https://evil-tiktok.com/@voom/video/1"), null);
  assert.equal(failureCopy.safeTikTokPostUrl("https://tiktok.com.evil.example/video/1"), null);
  assert.equal(failureCopy.safeTikTokPostUrl("not a url"), null);
  assert.equal(failureCopy.safeTikTokPostUrl(null), null);
});

test("Phase 4 (I): postOnceFailureMessage explains plan daily limits, uncertain sends, and raw-code suppression", () => {
  const limit = failureCopy.postOnceFailureMessage("daily_send_limit_reached");
  assert.match(limit, /Free:\s*1/i);
  assert.match(limit, /Pro:\s*3/i);
  assert.match(limit, /Max:\s*10/i);

  const uncertain = failureCopy.postOnceFailureMessage(null, "send_uncertain");
  assert.match(uncertain, /not.*post.*twice|posted twice|check your TikTok/i);

  const unknown = failureCopy.postOnceFailureMessage("INTERNAL_STACK_SECRET_999");
  assert.doesNotMatch(unknown, /INTERNAL_STACK_SECRET_999/);
  assert.ok(unknown.length > 10);

  assert.equal(failureCopy.tiktokPrivacyLabel("SELF_ONLY"), "Only me (private)");
  assert.equal(failureCopy.tiktokPrivacyLabel("PUBLIC_TO_EVERYONE"), "Public");
});

// ---------------------------------------------------------------------------
// 2. Today metrics DST safety & greeting normalization (B/J)
// ---------------------------------------------------------------------------
const todayMetrics = await importApp("lib/voom/today-metrics.ts");

test("Phase 4 (B/J): buildTodayMetrics produces 7 distinct consecutive local dates across DST transitions", () => {
  // America/New_York springs forward on 2026-03-08 (23-hour day).
  const now = new Date("2026-03-10T04:30:00Z"); // 00:30 EDT on 2026-03-10
  const result = todayMetrics.buildTodayMetrics(
    [
      { draftId: "d1", publishedAt: "2026-03-08T15:00:00Z", interactions: 12, metrics: { reach: 100 } },
      { draftId: "d2", publishedAt: "2026-03-09T15:00:00Z", interactions: 8, metrics: { reach: 50 } },
    ],
    now,
    "America/New_York",
  );
  assert.equal(result.daily.length, 7);
  assert.equal(new Set(result.daily.map((d) => d.date)).size, 7);
  assert.deepEqual(
    result.daily.map((d) => d.date),
    ["2026-03-04", "2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"],
  );
  assert.equal(result.daily.find((d) => d.date === "2026-03-08").value, 12);
  assert.equal(result.measuredPosts, 2);

  // America/New_York falls back on 2026-11-01 (25-hour day).
  const fall = todayMetrics.buildTodayMetrics([], new Date("2026-11-03T05:30:00Z"), "America/New_York");
  assert.equal(new Set(fall.daily.map((d) => d.date)).size, 7);
  assert.equal(fall.engagement, null);
});

test("Phase 4 (B): greetingFor normalizes ICU hour 24 to 0 (morning)", () => {
  const src = read("app/app/(shell)/today/page.tsx");
  assert.match(src, /\(\(raw % 24\) \+ 24\) % 24/);
});

// ---------------------------------------------------------------------------
// 3. Content Library numeric sorting & cancelled queue accuracy (F/G)
// ---------------------------------------------------------------------------
const libraryCore = await importApp("lib/voom/content-library-core.ts");

test("Phase 4 (G): filterContent sorts ISO timestamps numerically across timezone offsets", () => {
  const base = {
    kind: "instagram_post",
    channel: "instagram",
    typeLabel: "Post",
    excerpt: "",
    hashtags: [],
    scheduledAt: null,
    createdAt: "2026-05-01T00:00:00Z",
    updatedAt: "2026-05-01T00:00:00Z",
    state: "scheduled",
    stateLabel: "Scheduled",
    bucket: "scheduled",
    origin: null,
    previewUrl: null,
    mediaName: null,
    mediaReady: true,
    failureMessage: null,
    metrics: null,
    editor: "post",
  };
  // 10:00+04:00 is 06:00Z (EARLIER than 09:00Z), though lexicographically "10" > "09".
  const earlierUtc = { ...base, id: "a", title: "Earlier", sortAt: "2026-05-01T10:00:00+04:00" };
  const laterUtc = { ...base, id: "b", title: "Later", sortAt: "2026-05-01T09:00:00Z" };
  const newest = libraryCore.filterContent([earlierUtc, laterUtc], {
    tab: "all",
    channel: "all",
    period: "all",
    query: "",
    sort: "newest",
    now: new Date("2026-05-01T00:00:00Z"),
    timeZone: "UTC",
  });
  assert.deepEqual(newest.map((i) => i.id), ["b", "a"]);
});

test("Phase 4 (G): cancelled Instagram queue row is never bucketed as scheduled", () => {
  const src = read("lib/voom/content-library.ts");
  assert.match(src, /queue\?\.status === "cancelled"[\s\S]{0,120}state = "approved"/);
});

// ---------------------------------------------------------------------------
// 4. Draft editing: dirty-close guard, clean close & Modal backdrop (E/K)
// ---------------------------------------------------------------------------
test("Phase 4 (E): LinkedInEditorModal closes cleanly without prompt, prompts before discarding unsaved text", async () => {
  const draft = { id: "li-1", content: "Original text", status: "draft", content_version: 1, proposed_publish_at: null };
  const connection = { configured: true, connected: true, id: "c1", memberSub: "sub", displayName: "Alex", status: "connected" };
  const fetch = async (url) => {
    if (String(url).includes("/status")) return jsonRes({ connection });
    if (String(url).includes("drafts?draft=li-1")) return jsonRes({ drafts: [draft], queue: [] });
    return jsonRes({ items: [] });
  };
  const ui = editor("components/voom/editor/LinkedInEditorModal.tsx", { draftId: "li-1" }, fetch);
  await ui.settle();
  await ui.settle();
  ui.change("Post text", "Unsaved edit");
  ui.close();
  assert.equal(ui.closes, 0, "dirty close must pause for confirmation");
  assert.match(ui.text(), /unsaved changes/i);
  await ui.click("Keep editing");
  assert.equal(ui.closes, 0);
  ui.close();
  await ui.click("Discard changes");
  assert.equal(ui.closes, 1);
  ui.unmount();
});

test("Phase 4 (E): SocialEditorModal prompts before discarding unsaved edits and shows Saved/Unsaved badge", async () => {
  const draft = {
    id: "soc-1",
    contentVersion: 2,
    kind: "tiktok_video",
    typeLabel: "TikTok video",
    channel: "tiktok",
    format: "video",
    title: "Hook",
    caption: "Saved caption",
    description: null,
    concept: null,
    script: [],
    status: "draft",
    scheduledAt: null,
    publishState: "draft",
    publishStateLabel: "Draft",
    madeForKids: null,
    privacy: null,
    tiktokPrivacy: null,
    tiktokPost: null,
    queueStatus: null,
    queueFailureMessage: null,
    asset: null,
  };
  const ui = editor("components/voom/modals/SocialEditorModal.tsx", { draftId: "soc-1" }, async () => jsonRes({ draft }));
  await ui.settle();
  assert.match(ui.text(), /Saved/);
  ui.close();
  assert.equal(ui.closes, 1, "clean close closes immediately");
  ui.unmount();

  const ui2 = editor("components/voom/modals/SocialEditorModal.tsx", { draftId: "soc-1" }, async () => jsonRes({ draft }));
  await ui2.settle();
  ui2.change("Caption", "Edited caption");
  assert.match(ui2.text(), /Unsaved changes/);
  ui2.close();
  assert.equal(ui2.closes, 0, "dirty close prompts");
  await ui2.click("Discard changes");
  assert.equal(ui2.closes, 1);
  ui2.unmount();
});

test("Phase 4 (D): PostEditorModal reuses idempotency key on retry and disables duplicate image generation while busy", () => {
  const src = read("components/voom/modals/PostEditorModal.tsx");
  assert.match(src, /imageIdemRef/);
  assert.match(src, /videoIdemRef/);
  assert.match(src, /if \(response\.status >= 400 && response\.status < 500\)/);
  assert.match(src, /applyPost\(body\.post, true\)/);
  assert.match(src, /disabled=\{busy !== null \|\| videoJobActive\}/);
});

// ---------------------------------------------------------------------------
// 5. Auth, Onboarding, Brand Kit & Prompts (A/C/D)
// ---------------------------------------------------------------------------
test("Phase 4 (A/C/D): Auth controlled email, onboarding progressbar/inFlightRef/logo replacement, BrandHub dirty guard, prompts", () => {
  assert.match(read("app/login/LoginForm.tsx"), /value=\{email\}/);
  assert.match(read("app/signup/SignupForm.tsx"), /confirmMismatch/);

  const ob = read("components/voom/onboarding/ThreeScreenOnboarding.tsx");
  assert.match(ob, /role="progressbar"/);
  assert.match(ob, /inFlightRef/);
  assert.match(ob, /setDraft\(current => \(\{\.\.\.current, assets: withoutAsset\(current\.assets, path\)/);
  assert.match(ob, /offeringsText/);
  assert.match(ob, /beforeunload/);

  const mut = read("lib/voom/mutations.ts");
  assert.match(mut, /hasIncomingLogo/);
  assert.match(mut, /if \(hasIncomingLogo && asset\.kind === "logo"\) continue;/);

  const bh = read("components/voom/brand/BrandHub.tsx");
  assert.match(bh, /beforeunload/);
  assert.match(bh, /confirmDiscard/);
  assert.match(bh, /voom:data-changed/);

  assert.match(read("lib/post/prompt.ts"), /generic marketing clichés/i);
  assert.match(read("lib/voom/workflow/prompt.ts"), /already-planned concepts/i);
});

// ---------------------------------------------------------------------------
// 6. Workspace isolation, migration 0106 integrity & error boundaries (A/H/I/K/L)
// ---------------------------------------------------------------------------
test("Phase 4 (L/A): Sidebar & TodayClient caches are owner-scoped and Settings uses signOutAcrossTabs + 0106 restart warning", () => {
  const sidebar = read("components/voom/shell/Sidebar.tsx");
  assert.match(sidebar, /let channelOwner: string \| null = null/);
  assert.match(sidebar, /readPostOnceConnected/);
  assert.match(sidebar, /voom:data-changed/);
  assert.doesNotMatch(sidebar, /#f6f7fb|#e4e6ec|#cfc4ff/);

  assert.match(read("components/voom/today/TodayClient.tsx"), /voom:today-notice:\$\{ownerId \|\| "anon"\}:/);

  const settings = read("app/app/(shell)/settings/page.tsx");
  assert.match(settings, /signOutAcrossTabs/);
  assert.match(settings, /confirmRestart/);
  assert.match(settings, /PostOnce/i);
  assert.match(settings, /permanently revokes/i);
});

test("Phase 4 (I): migration 0106 and vercel.json opt-out are untouched", () => {
  const m0106 = readFileSync(new URL("../supabase/migrations/0106_postonce_automatic_customer_activation.sql", import.meta.url));
  const sha = createHash("sha256").update(m0106).digest("hex");
  // Repo anonymized 0106 file at ac07195ecd7fb9a13bcb57258cda95b61e8b384c (pre-anonymized Prod SQL is 971b700e...).
  assert.equal(sha, "10369c8e7b288fec6423f9bd660e89c292a97fbd86c0142e04f589174081b0c2");
  const vercel = JSON.parse(read("vercel.json"));
  assert.equal(vercel.git?.deploymentEnabled?.["development/phase-4-customer-experience"], false);
});

test("Phase 4 (H/J/K): Connections short-circuits PostOnce, Results links to content, Modal locks scroll, skip link & error boundaries exist", () => {
  const conn = read("app/app/(shell)/connections/page.tsx");
  assert.match(conn, /isPostOnceTikTokAvailable/);
  assert.match(conn, /hasPostOnceTikTokRelease\(admin, user\.id, postOnceAvailable\)/);
  assert.doesNotMatch(conn, /lib\/postonce\/pilot/);
  assert.match(conn, /Connected via PostOnce/);

  const perf = read("components/voom/performance/PerformanceView.tsx");
  assert.match(perf, /\/app\/content\/\$\{item\.draftId\}/);
  assert.match(perf, /href="\/app\/library"/);

  const modal = read("components/voom/ui/Modal.tsx");
  assert.match(modal, /document\.body\.style\.overflow = "hidden"/);
  assert.match(modal, /\[data-escape-close='false'\]/);

  assert.match(read("components/voom/shell/AppShell.tsx"), /href="#main-content"/);
  assert.match(read("components/voom/shell/AppShell.tsx"), /id="main-content"/);
  assert.match(read("app/app/error.tsx"), /Try again/);
  assert.match(read("app/app/(shell)/error.tsx"), /Try again/);
  assert.match(read("app/not-found.tsx"), /Page not found/);
});

test("Phase 4 (F/H/L): Business timezone replaces hardcoded Asia/Dubai in queue, Instagram, and search", () => {
  assert.doesNotMatch(read("components/voom/PublishingQueue.tsx"), /Asia\/Dubai/);
  assert.doesNotMatch(read("app/app/(shell)/instagram/page.tsx"), /Asia\/Dubai/);
  assert.doesNotMatch(read("app/api/search/route.ts"), /Asia\/Dubai/);
  assert.match(read("app/api/search/route.ts"), /contentDetailHref/);
  assert.match(read("app/app/(shell)/calendar/page.tsx"), /replaceAll\("_", " "\)/);
  assert.match(read("app/app/(shell)/calendar/page.tsx"), /showAllMobile/);
  assert.match(read("app/app/(shell)/calendar/page.tsx"), /disabled=\{!snapshot\}/);
});

test("Phase 4 (H): TikTok & YouTube pages clean up event listeners and PostOnce queue merges without secrets", () => {
  const tt = read("app/app/(shell)/tiktok/page.tsx");
  assert.match(tt, /removeEventListener\("voom:data-changed", onChanged\)/);
  assert.doesNotMatch(tt, /Asia\/Dubai/);
  const yt = read("app/app/(shell)/youtube/page.tsx");
  assert.match(yt, /removeEventListener\("voom:data-changed", onChanged\)/);
  const queue = read("app/api/integrations/tiktok/queue/route.ts");
  assert.match(queue, /direct:/);
  assert.match(queue, /postonce:/);
  assert.doesNotMatch(queue, /postonce_account_id|idempotency_key|claim_token|refresh_token/);
});
