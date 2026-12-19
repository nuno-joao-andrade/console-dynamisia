# Launch Blockers: Finished-Until Specs

*Status:* Pre-launch polish  
*Scope:* Portfolio video playback, profile completion (82% stall), and test-data purge  

---

## 1. Portfolio Video Playback ("Coloured Box")

### Problem
Creators upload a portfolio clip and see a static coloured box that does not play—destroying first impressions.

### Finished Until
*Done when* a creator can upload a standard video file (MP4/MOV/WebM), see clear upload/transcode progress, and play it smoothly with audio and controls on both their own profile and public/employer views—with no coloured-box fallback on valid media.

### Implementation Checklist
- [ ] *Storage & URLs:* Confirm uploaded assets persist to durable object storage (not ephemeral local paths or expired signed URLs) and return a valid Content-Type (video/mp4, video/webm, etc.).
- [ ] *Codec / Transcoding:* Ensure H.264/AAC MP4 (or browser-compatible HLS/MP4 output) is generated or validated; reject or transcode unsupported codecs (e.g., raw ProRes/HEVC-only desktop exports) with an actionable message.
- [ ] *Player Component:* Replace any placeholder/coloured-box container with a real <video> (or player wrapper) wired to poster, controls, preload="metadata", error boundary logging, and playsInline for mobile.
- [ ] *CORS & Range Requests:* Verify HTTP 206 Partial Content (Accept-Ranges: bytes) and CORS headers so scrubbing/seeking works without stalling.
- [ ] *Corrupt/Failed State:* If processing fails, show a retry/re-upload state with a human-readable reason—never a silent coloured rectangle.

### Verification (QA)
- [ ] Upload MP4, MOV, and WebM clips; confirm playback, audio, scrubbing, and fullscreen on desktop + mobile Safari/Chrome.
- [ ] View the same creator profile in an incognito/logged-out or employer session.
- [ ] Confirm zero console/network 403/404/CORS errors on media requests.

---

## 2. Profile Completion Stuck at 82% (Practice-Clip Dead End)

### Problem
Onboarding stalls at 82% because the practice-clip step has no working completion path or escape hatch.

### Finished Until
*Done when* every profile-completion weight sums to 100%, completing (or intentionally skipping, if allowed by product rules) the practice-clip step updates the persisted completion state immediately, and a user can reach 100% and enter the main app without dead ends.

### Implementation Checklist
- [ ] *Math Audit:* Reconcile frontend and backend completion formulas so the sum of all steps equals 100% (no orphaned 18% bucket).
- [ ] *Practice-Clip Flow:* Fix submit/save/next handlers, API response handling, and state invalidation so finishing a practice clip persists practice_clip_completed = true (or equivalent).
- [ ] *Dead-End Guard:* Add explicit loading, error, retry, and (if applicable) "Skip for now / Do this later" actions; ensure browser back/refresh does not trap the user.
- [ ] *Idempotency:* Re-visiting or re-recording a practice clip should not regress completion percentage.

### Verification (QA)
- [ ] Start from a fresh test account, walk through onboarding to 82%, complete the practice clip, refresh the page, and confirm 100% + unlocked state.
- [ ] Test error/timeout simulation on the practice-clip upload to confirm recovery instead of a frozen step.

---

## 3. Purge Old Test Junk ("patotoe", "donut with ice", Nonsense Posts)

### Problem
Placeholder/test jobs and nonsense posts remain visible in production feeds, search, and listings.

### Finished Until
*Done when* all known synthetic/test records are removed or archived from production databases and search indexes, seed scripts are gated away from production environments, and automated/manual checks confirm zero test artifacts in public views.

### Implementation Checklist
- [ ] *Targeted Cleanup:* Query and delete/soft-delete/archive test jobs (including "patotoe", "donut with ice"), dummy creators, and nonsense posts—plus cascading dependent rows (applications, comments, media, feed items) if required.
- [ ] *Search & Cache Invalidation:* Re-index search/Algolia/Elasticsearch and purge CDN/SSR/Redis feed caches so deleted items do not linger.
- [ ] *Environment Guardrails:* Block seed/fixture scripts from running against production (NODE_ENV=production / explicit DB host checks) and tag internal QA fixtures with is_test = true + exclude them from public queries.
- [ ] *Auth / Hygiene Check:* Confirm no test accounts or leftover draft/unmoderated posts leak into public discovery feeds.

### Verification (QA)
- [ ] Search public job boards, feeds, and creator directories for "patotoe", "donut", "test", and recent dummy timestamps—confirm 0 results.
- [ ] Verify total counts and pagination match expected real records.



### email system
 the email system has changed use an email server: Configuração do cliente de correio
  tech@dynamisia.com — Copiar a ligação do assistente de configuração

  Separadores: Configuração da descoberta automática | Thunderbird | Gmail | Outlook | iOS Mail | ...

  Nome de utilizador do servidor de mensagens: tech@dynamisia.com
  Servidor de mensagens de saída do servidor (requer autenticação): mail.dynamisia.com
  Servidor de mensagens: mail.dynamisia.com
  Protocolos de mensagens de saída suportadas: SMTP
  Protocolos de mensagens suportadas: POP3, IMAP
  Portas:
  POP3: 995
  IMAP: 993
  SMTP: 465

  password: [STORED IN GCP SECRET MANAGER: smtp-password]

  create a bucket with the email templates for all the functionalities that send email


### max file account usage in size 400mb in the cloud storage

the uploads have a max upload size combined of 400MB







