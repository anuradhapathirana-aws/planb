# API Reference — Plan B International

All endpoints are versioned under `/api/v1/`. Base URL in local dev: `http://localhost:8001/api/v1`.

## Two areas, two actor types, two auth modes

| Prefix | Actor | Guard | Credential | Controllers | Routes |
|---|---|---|---|---|---|
| `/api/v1/admin/*` | `App\Models\User` (staff) | `sanctum` (provider `users`) | SPA cookie session from `web/` | `App\Http\Controllers\Admin\*` | `routes/api.php` |
| `/api/v1/student/*` | `App\Models\Student` | `student` (provider `students`) | `Authorization: Bearer <token>` from `mobile/` | `App\Http\Controllers\Student\*` | `routes/api_student.php` |

The two are kept strictly apart. Sanctum does **not** do this on its own — see `backend/CLAUDE.md` §1 for the mechanism and `tests/Feature/GuardIsolationTest.php` for the proof. A student's token gets 401 on every admin endpoint and vice versa.

**Admin auth (cookie).** Call `GET {APP_URL}/sanctum/csrf-cookie` once before the first mutating request (sets the `XSRF-TOKEN` cookie; send its value back as the `X-XSRF-TOKEN` header — axios does this automatically with `withXSRFToken: true`).

**Student auth (bearer).** No CSRF cookie, no session. Sign in, store the returned token securely (`expo-secure-store` on mobile — never `AsyncStorage`), and send it as `Authorization: Bearer <token>` on every request. Tokens expire after `STUDENT_TOKEN_TTL_DAYS` (default 30) and are rotated via `POST /student/auth/refresh`.

## Admin Auth

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/admin/login` | guest | `{ email, password }` → `{ data: AdminUser }`. Rate-limited 6/min. Locks account after 5 failed attempts (NFR-008). |
| POST | `/admin/logout` | session | |
| GET | `/admin/me` | session | Current admin user + roles. |
| GET | `/admin/unlock/{user}` | signed URL | From the account-locked email; clears the lock. |

## Student Management

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/students` | any admin role | Query: `search, status(all\|active\|blocked\|registered\|pending), visa_status, cv(all\|uploaded\|built\|none), sort(student_id\|full_name\|created_at\|registered_at), direction(asc\|desc), per_page, page`. Paginated. Every student record carries `active_cv: { source: uploaded\|built, file_name, updated_at } \| null` — the student's one CV. |
| GET | `/admin/students/stats` | any admin role | `{ total, registered, pending_registration, blocked, new_this_month }`. |
| GET | `/admin/students/next-id` | Super Admin | `{ student_id }` — preview of the ID the next create would get. Not reserved: a concurrent create or CSV import can still take it first. |
| POST | `/admin/students` | Super Admin | Create — all fields optional; `student_id` is generated server-side (`PB-#####`, sequential) and any client-supplied `student_id` is ignored. |
| GET | `/admin/students/{student}` | any admin role | |
| PUT | `/admin/students/{student}` | Super Admin, Support Agent | |
| DELETE | `/admin/students/{student}` | Super Admin | Soft delete. |
| POST | `/admin/students/{student}/block` | Super Admin, Support Agent | |
| POST | `/admin/students/{student}/unblock` | Super Admin, Support Agent | |
| POST | `/admin/students/{student}/photo` | Super Admin, Support Agent | Multipart `photo` (jpeg/png, max 2MB). Re-encoded via Intervention Image (600×600 cover crop) before storage; replaces any existing photo (single-file Media Library collection). |
| DELETE | `/admin/students/{student}/photo` | Super Admin, Support Agent | Removes the profile photo. |
| POST | `/admin/students/{student}/cv` | Super Admin, Support Agent | Multipart `cv` (PDF only — extension *and* sniffed mime, max 5MB). Stored on the private `student_documents` disk; replaces any existing CV (single-file collection). **Becomes the student's CV** (`cv_source = uploaded`), even over one they built — which is kept. |
| DELETE | `/admin/students/{student}/cv` | Super Admin, Support Agent | Removes the uploaded CV. The student's built CV, if any, becomes their CV. |
| POST | `/admin/students/{student}/profile-video` | Super Admin, Support Agent | Multipart `profile_video` (mp4/mov, max 10MB). The "3 minutes" is guidance shown in the UI, not a server rule — reading a duration would need ffprobe. Private disk, single file. |
| DELETE | `/admin/students/{student}/profile-video` | Super Admin, Support Agent | Removes the profile video. |
| GET | `/admin/students/{student}/documents/{document}/link` | any admin role | `{document}` is `cv` or `profile-video`. Returns `{ url, expires_at }` — a 30-minute signed link to `GET /v1/students/{student}/documents/{document}`, which sits outside the auth group (a `<video>` element and a PDF viewer send no cookies, so the signature is the authorization). 404 when nothing is on file. `StudentResource` never carries a file URL: it exposes `cv` / `profile_video` as `{ has_file, file_name, file_size_bytes, uploaded_at }`. |
| GET | `/admin/students/{student}/built-cv/pdf` | any admin role | The CV the student wrote in the CV Builder, as the same PDF they download (`application/pdf`, `attachment`, `Cache-Control: private, no-store`). Streamed through the admin session — no signed link exists. 404 unless the built CV is the student's CV in use (`active_cv.source = built`): a CV the student set aside is not shown to staff, and `documents/cv/link` likewise 404s unless the upload is in use. The record's `cv` field is reported only while the upload is in use. Throttled 20/min. |
| POST | `/admin/students/import` | Super Admin | Multipart `file` (CSV, max 2MB). Header row: `student_id` (required), `full_name`, `email`, `contact_number` (optional). Returns `{ imported, skipped, failed, errors: [{row, student_id, message}] }`. Existing `student_id`s are skipped, not errored. |

## Industries & Professions (FR-ADM-012)

Master data for the Student form's Industry → Profession cascading select. No hard delete — `activate`/`deactivate` toggle `is_active` instead (inactive entries drop out of the Student form but stay valid for students who already reference them).

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/industries` | any admin role | Query: `search, is_active(1\|0), sort(name\|created_at), direction, per_page, page`. Paginated. |
| POST | `/admin/industries` | Super Admin, Content Manager | `{ name }`. |
| GET | `/admin/industries/{industry}` | any admin role | |
| PUT | `/admin/industries/{industry}` | Super Admin, Content Manager | `{ name }`. |
| POST | `/admin/industries/{industry}/activate` | Super Admin, Content Manager | |
| POST | `/admin/industries/{industry}/deactivate` | Super Admin, Content Manager | |
| GET | `/admin/professions` | any admin role | Query: `search, industry_id, is_active(1\|0), sort(name\|created_at), direction, per_page, page`. Paginated. `industry_id` powers the Student form's cascading select (called with `is_active=1&per_page=100`, no pagination UI). |
| POST | `/admin/professions` | Super Admin, Content Manager | `{ industry_id, name }`. `name` unique per industry, not globally. |
| GET | `/admin/professions/{profession}` | any admin role | |
| PUT | `/admin/professions/{profession}` | Super Admin, Content Manager | `{ industry_id, name }`. |
| POST | `/admin/professions/{profession}/activate` | Super Admin, Content Manager | |
| POST | `/admin/professions/{profession}/deactivate` | Super Admin, Content Manager | |

Student Management's `industry_id`/`profession_id` fields (replacing the old free-text `profession_category`) are validated together: `profession_id` must belong to the given `industry_id` when both are present.

## Course Module (FR-ADM-008 / 008a / 008b)

Hierarchy: **Course Category → Course Programme → Topic → Video**. The SRS's 8 phases (Appendix A) are modelled as 8 programmes under one category.

Categories follow the same activate/deactivate-instead-of-delete pattern as industries. Programmes are soft-deleted.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/course-categories` | any admin role | Query: `search, is_active(1\|0), sort(name\|sort_order\|created_at), direction, per_page, page`. **A tree:** paginates top-level categories only, each with its sub-categories nested in `children` (in `sort_order`). With a filter, a parent is listed when it or any child matches; a matching parent keeps all its children, otherwise only the matching ones. Each row carries `parent_id`, `name_si`, `icon_image_url` and `programmes_count` (courses placed directly on it). |
| POST | `/admin/course-categories` | Super Admin, Content Manager | `{ parent_id?, name, name_si?, description?, icon?, selling_mode? }`. `selling_mode`: a main category takes `single` (default) or `bundle` (`inherit` is a 422); a sub-category also takes `inherit` (default — follow the main category) or a bundle of its own. Left out, a category moved between levels gets the sensible default. Rows carry `selling_mode`. `parent_id` null = main category; otherwise it must be a live **top-level** category (two levels only, 422 on `parent_id`). `name` is unique among its siblings, not globally. `icon` is one of `App\Enums\CourseCategoryIcon` or null (422 `Pick an icon from the list.` otherwise). `sort_order` is assigned server-side (appended last among its siblings). |
| GET | `/admin/course-categories/{category}` | any admin role | |
| PUT | `/admin/course-categories/{category}` | Super Admin, Content Manager | Same body as POST. Sending `icon: null` clears a chosen icon. A category with sub-categories cannot be given a parent (422). Moving to the top level drops an uploaded icon image. |
| DELETE | `/admin/course-categories/{category}` | Super Admin | **Soft-deletes** the category, its sub-categories and every course in them (each through the normal course delete, so Bunny videos are cleaned up). **422 `category`** — and nothing is deleted — while any student is enrolled in one of those courses, or has a `pending` / `awaiting_verification` order for one of those courses or for the category's bundle. 204 on success. |
| POST | `/admin/course-categories/{category}/icon-image` | Super Admin, Content Manager | Multipart `icon_image`: PNG only (content + extension), max 1 MB. Centre-cropped to 256×256 and re-encoded as PNG. **Sub-categories only** — 422 on a top-level category. Returns the category. |
| DELETE | `/admin/course-categories/{category}/icon-image` | Super Admin, Content Manager | Removes the uploaded icon; the picked `icon` (or the name guess) shows again. |
| POST | `/admin/course-categories/{category}/activate` | Super Admin, Content Manager | |
| POST | `/admin/course-categories/{category}/deactivate` | Super Admin, Content Manager | Switching a **parent** off hides its whole branch (sub-categories and their courses) from students without touching the children's own switches. Hidden courses leave the catalogue and cannot be bought (`isPurchasable()`), but **students already enrolled keep them**. |
| GET | `/admin/course-categories/{category}/course-order` | any admin role | The courses sitting **directly** in this category (not its sub-categories), drafts included, in their "Course 1, Course 2…" order. `{ data: [programme rows with position] }`. |
| PUT | `/admin/course-categories/{category}/course-order` | Super Admin, Content Manager | `{ programme_ids: [..] }` — **every** course in the category, each once, in the new order. Position in the array is the order; saved as `sort_order` 1..N. **422 `programme_ids`** for a partial list (a stale screen), **422 `programme_ids.N`** for a course from another category or a repeat. Returns the list as GET does. |

### Course programmes

`store`/`update` take the **whole tree in one request** — programme, its topics and each topic's video *metadata*. Video files are not in this payload (see below). Topic and video position in the submitted arrays becomes their `sort_order`, and responses return them in that order, so array index identifies a row.

On `update`, a topic/video carrying an `id` is updated in place, one without an `id` is created, and anything missing from the payload is deleted (a deleted video's uploaded file goes with it). An `id` belonging to a different programme is rejected with a 422 rather than silently duplicated.

**Bilingual titles.** A programme, a topic and a lesson each take a Sinhala title alongside the English one — `name` / `name_si`, `title` / `title_si`. The Sinhala one is optional at every level and has no uniqueness rule; blank or null means "not translated yet" and the student API serves the English one instead. These admin endpoints always return **both**, raw and untranslated, because the form edits both — sending a fallback here would save it into the Sinhala column on the next edit. Only the `/student/*` payloads resolve the pair down to one title.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/course-programmes` | any admin role | Query: `search, course_category_id, status(draft\|published), sort(name\|sort_order\|created_at), direction, per_page, page`. Rows carry `topics_count` / `videos_count` and `position` ("Course N" within its own category, drafts counted; null on the single-course responses). |
| POST | `/admin/course-programmes` | Super Admin, Content Manager | `{ course_category_id, name, name_si?, description?, status?, topics: [{ title, title_si?, description?, videos: [{ title, title_si?, duration_seconds? }] }] }`. At least one topic is required (FR-MOB-017). Topic `description` is rich-text HTML, sanitized server-side against a tag/attribute allowlist before storage. |
| GET | `/admin/course-programmes/{programme}` | any admin role | Returns the full tree (`topics[].videos[]`). |
| PUT | `/admin/course-programmes/{programme}` | Super Admin, Content Manager | Same body, plus optional `topics[].id` / `topics[].videos[].id`. |
| DELETE | `/admin/course-programmes/{programme}` | Super Admin | Soft delete; topics, videos and uploaded files are kept. |
| POST | `/admin/course-programmes/{programme}/publish` | Super Admin, Content Manager | |
| POST | `/admin/course-programmes/{programme}/unpublish` | Super Admin, Content Manager | Back to `draft`. |

### Course thumbnail

Course art, uploaded against a saved programme rather than inside the course form's own submit (which stays JSON). Optional — a programme without one returns `thumbnail_url: null`.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| POST | `/admin/course-programmes/{programme}/thumbnail` | Super Admin, Content Manager | Multipart `thumbnail` (jpeg/png, max 2MB, validated by both `mimetypes` and extension). Re-encoded via Intervention Image (1280×720 cover crop) before storage; replaces any existing image (single-file collection). |
| DELETE | `/admin/course-programmes/{programme}/thumbnail` | Super Admin, Content Manager | Removes the image. |

`thumbnail_url` appears on `CourseProgrammeResource` (admin) and `StudentCourseSummaryResource` (student list + detail), so the mobile course cards can render it. Both list queries eager-load `media` to keep it one query rather than one per row.

### Lesson files

Uploaded one at a time against an already-saved video row — a course can hold hundreds of megabytes of video, which no single form post survives. The admin UI saves the course first, then uploads each staged file against the returned video ids.

Server cap: `config('courses.max_video_upload_mb')` (default 512, `COURSE_MAX_VIDEO_UPLOAD_MB`). **PHP's own `upload_max_filesize`, `post_max_size` and `max_execution_time` must be raised to match** — they reject the request before Laravel sees it. Media Library's blanket `max_file_size` guard has to clear it too; it follows `COURSE_MAX_VIDEO_UPLOAD_MB` by default (override with `MEDIA_MAX_FILE_SIZE_MB`), because it throws *after* validation has accepted the file — a mismatch fails the upload only once the whole file has been sent.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| POST | `/admin/course-videos/{video}/file` | Super Admin, Content Manager | Multipart `file` (MP4/MOV, validated by both `mimetypes` and extension) + optional `duration_seconds` (read from the file in the browser). Replaces any existing file. |
| DELETE | `/admin/course-videos/{video}/file` | Super Admin, Content Manager | Removes the file; the video row stays so a replacement can be uploaded. |
| POST | `/admin/course-videos/{video}/thumbnail` | Super Admin, Content Manager | Multipart `thumbnail` (jpeg/png, max 2MB). Re-encoded via Intervention Image (1280×720 cover crop) before storage. |
| DELETE | `/admin/course-videos/{video}/thumbnail` | Super Admin, Content Manager | |
| GET | `/admin/course-videos/{video}/stream` | any admin role | `{ url, expires_at }` — a **signed, ~90-minute** playback link. 404 when the video has no file. Never returns a storage URL. |
| GET | `/course-videos/{video}/playback` | **signed URL only** | Serves the bytes. Outside `/admin` and outside the session guard on purpose: a `<video>` element fetches its source without cookies, so the signature is the authorization. Supports HTTP `Range`, so the player seeks and buffers instead of downloading the whole lesson first. |

`CourseVideoResource` never exposes a file URL — only `has_file`, `file_name`, `file_size_bytes`, `duration_seconds` and `thumbnail_url`.

**Video hosting.** Files live on the private `course_videos` disk (`storage/app/course-videos`) for now. `provider` (`upload` | `external`) and `external_url` already exist on the row, so moving to Bunny Stream later means pointing the stream endpoint at Bunny's token-signed URL — no schema change, and no change to how any player consumes it.

### Q&A paper (FR-ADM-008c)

The **question paper** is a singleton under its programme: at most one, and often none. `show` therefore answers `{ "data": null }` rather than a 404 — "this programme has no paper" is the normal starting state, not an error, and it is what tells the student app to show nothing after the videos.

`update` is an upsert that takes the whole paper in one request — settings, questions and each question's answers — inside a transaction. Questions/answers carrying an `id` are updated in place, ones without are created, and anything missing from the payload is deleted. A question `id` belonging to a different paper is a 422.

Two rules the array validation can't express are enforced in `SaveCoursePaperRequest::after()`: **every question must have exactly one correct answer**, and a `yes_no` question must have exactly two. Without them a paper could be saved that is impossible to score.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/course-programmes/{programme}/paper` | any admin role | Full paper with `questions[].options[]`, or `data: null`. |
| PUT | `/admin/course-programmes/{programme}/paper` | Super Admin, Content Manager | `{ title, instructions?, pass_mark?, max_attempts?, requires_all_videos_watched?, questions: [{ id?, text, type, options: [{ id?, text, is_correct }] }] }`. At least one question; 2–6 answers each. `type` is `yes_no` or `multiple_choice`. `instructions` is rich-text HTML, sanitized server-side. `pass_mark` defaults to 70, `max_attempts` null = unlimited retries. |
| DELETE | `/admin/course-programmes/{programme}/paper` | Super Admin, Content Manager | Removes the paper, its questions and answers. 404 when there is no paper. |

`CourseProgrammeResource` carries a `paper` summary (`title`, `pass_mark`, `questions_count`, no questions) on both the list and detail responses, so the Courses table and Course form can show "N questions" without a second request. It is `null` when the programme has no paper.

**`is_correct` is admin-only.** `CourseQuestionOptionResource` includes it because only admins read this endpoint. The student-facing paper endpoint (not built yet) must use its own resource that omits it.

## Arrival Checklists

Three fixed checklists — `before_arrival`, `baggage` and `after_arrival` (`App\Enums\ChecklistPhase`). `{phase}` resolves by **implicit enum binding**, so any other value is a 404 before the controller runs.

Each phase is **one document, not a paginated resource**: the admin edits the whole list in a tab, reorders it and saves once, so `update` replaces the phase entirely. Items carrying an `id` are updated in place, ones without are created, and anything missing from the payload is deleted — all in one transaction. Position in `items` becomes the stored `sort_order`; there is no order field to send.

**An empty `items` array is valid** and clears the phase — "nothing to do at this stage yet" is a real state, unlike a Q&A paper with no questions.

An item `id` belonging to the *other* phase is a **422**, not a silent move across tabs.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/checklists/{phase}` | any admin role | Full list for the phase, already in `sort_order`. `{ data: [...] }`, empty array when nothing is set up. |
| PUT | `/admin/checklists/{phase}` | Super Admin, Content Manager | `{ items: [{ id?, title, description, points: [{ id?, title, description }] }] }`. Max 200 items; `title` required, max 255; `description` is rich-text HTML (max 20 000 chars), sanitized server-side and stored as `null` when empty. `points` is optional (max 50 per item, `title` required, max 255; `description` optional rich-text HTML, max 5 000 chars, sanitized like the item's) and follows the same keep/create/delete rules one level down; a point `id` that isn't that item's is a **422** on `items.N.points.M.id`. Responds with the saved list (each item with its `points`), so the client can re-seed its form with the new ids. |

Writes are gated by `ChecklistItemPolicy::manage` — a class-level ability rather than per-row `create`/`update`/`delete`, since one request does all three.

**Student-facing note.** These endpoints are admin-only. The student's own view of the same checklists — with their ticks — is *Student Checklists* below, on its own resources.

---

# Student API

Everything under `/api/v1/student/`. Consumed by `mobile/` now, and by the web student area later without change.

**Send `Accept-Language: en` or `si` on every request.** Admin-authored titles — a course's `name`, a topic's `title`, a lesson's `title` — are stored in both languages, and the server picks the column (`App\Http\Middleware\SetLocaleFromRequest`, student routes only; `si-LK` and q-values are understood, anything else is English). The response carries **one** title, already correct, never both — so no screen chooses, and an untranslated row falls back to English on its own. Responses echo `Vary: Accept-Language`. A client that lets the user switch language must refetch anything it cached under the old header. The admin API ignores this header entirely and always answers in English.

## Public catalogue (`/public/*`, anonymous, `throttle:public-site`)

| Method | Path | Notes |
|---|---|---|
| GET | `/public/courses` | Paginated course cards. `search` (≤80, name or topic title, both scripts), `category_id` (a parent includes its sub-categories; an unknown id returns nothing, never a 422), `price` = `free`\|`paid`, `sort` = `recommended` (default — the admin's course order) \| `newest` \| `price_asc` \| `price_desc`, `per_page` (≤48), `page`. `price`/`sort` are closed lists: anything else is 422, and `sort` maps to a fixed ORDER BY — a request value never names a column. Every sort ends on `id`, so paging never repeats or skips a course. |
| GET | `/public/courses/{id}` | One course's page: the card's fields (minus `topic_names`) plus `description` (**plain text**), `topics[] { id, title, lessons_count, duration_seconds, lessons[] { title, duration_seconds } }` — **no lesson id, file or URL** — `assessment` (`{ questions_count }` or null; never a question or answer) and `bundle` (`{ category_id, name, price_cents, currency }` — the bundle's **list** price — when sold only in a bundle, else null). Draft, deleted, hidden-category and unknown ids all answer one identical `404 "Course not found."`. **The parameter is `{id}`, never `{course}`** — `Route::bind('course')` in the student routes is global and would resolve it with the looser student rule. |
| GET | `/public/course-categories/{id}` | One category's page (a bundle's, on the website): `{ id, name, icon, parent, courses_count, lessons_count, total_duration_seconds, courses[] (card shape), children[] { id, name, courses_count, own_bundle }, bundle }`. For a category that is its own bundle, `courses` is exactly what the bundle sells; `bundle` = `{ category_id (the owner's page), name, price_cents (LIST), currency }` or null when sold one by one. Personal price comes from `GET /student/course-categories/{id}`. Hidden/unknown → `404 "Category not found."`. |
| GET | `/public/course-categories` | The catalogue's filter: visible top-level categories in admin order, each `{ id, name, icon, courses_count, children[] }`. **Only categories with at least one visible course**, counted with the same visibility rule as `/public/courses`. No selling mode, no bundle price. |

## Student Auth

Three intakes. An admin creates or CSV-imports the record and the student **claims** it by proving they control the email on it (first successful sign-in sets `registered_at`); or the student signs up with **Google**; or with the **sign-up form**, where the record is only created once the emailed code comes back.

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/student/auth/request-code` | guest, throttled | `{ email }` → **always** `200 { data: { expires_in_seconds, resend_after_seconds } }` |
| POST | `/student/auth/verify-code` | guest, throttled | `{ email, code, device_name? }` → `{ data: { token, expires_at, is_new_student, student } }`. Claims an existing record only — never registers, and `is_new_student` is always false here. |
| POST | `/student/auth/google` | guest, throttled | `{ id_token, device_name? }` → same shape, plus `is_new_student`. **Signs up as well as in**: a verified Google account with no student record creates one (auto `PB-####`, `registered_at` and `email_verified_at` set, everything else null). Matches on `google_sub` first, then email. Set `STUDENT_GOOGLE_SIGNUP_ENABLED=false` to make it sign-in only. |
| POST | `/student/auth/register/request-code` | guest, throttled (shares the `request-code` limiter) | `{ full_name, email, contact_number, date_of_birth, accept_terms }` → **always** the same `200` as `request-code`. A new address is emailed a code and the details wait in the cache for its lifetime — **no row yet**. A registered address gets a "you already have an account" email instead; a blocked/deleted one gets nothing. Field errors are a normal 422 (no `unique` rule — that would be an enumeration oracle). `contact_number` is stored stripped (`+94771234567`). 403 when `STUDENT_EMAIL_SIGNUP_ENABLED=false`. |
| POST | `/student/auth/register/verify` | guest, throttled | `{ email, code, device_name? }` → `{ data: { token, expires_at, is_new_student, student } }`. Creates the student (auto `PB-####`, `registered_at` and `email_verified_at` set). If an admin added the same address meanwhile, that record is claimed instead and only its blank name/phone/date of birth are filled. Same generic 422 as `verify-code` on a wrong code; 5 wrong guesses burn it. |
| POST | `/student/auth/refresh` | **bearer only** | → `{ data: { token, expires_at } }`. Refuses a website session (401): minting a token from a cookie would hand JavaScript a 30-day credential that outlives signing out. |
| POST | `/student/auth/logout` | **bearer only** | Revokes the **current** token only; other devices stay signed in. |
| POST | `/student/auth/session/verify-code` | guest, throttled, **website only** | The website's sign-in. `{ email, code }` → `{ data: { is_new_student, student } }` — **no token**; the credential is an httpOnly session cookie on the `student-web` guard. Same checks as `verify-code`. |
| POST | `/student/auth/session/google` | guest, throttled, **website only** | `{ id_token }` → same shape. Same checks, and same sign-up behaviour, as `auth/google`. |
| POST | `/student/auth/session/register/verify` | guest, throttled, **website only** | `{ email, code }` → `{ data: { is_new_student, student } }`, no token. Same checks as `register/verify`; step one is the shared `register/request-code`. |
| POST | `/student/auth/session/logout` | none, throttled | Ends the website session (guard logout, session invalidated, CSRF token rotated). Idempotent — succeeds with no session. |
| GET | `/student/me` | bearer **or** website session | `{ data: StudentProfile }` |

**Every other `/student/*` route below accepts either credential** — `auth:student-web,student`. The
website session is tried first; see the comment in `routes/api_student.php` for why that order
matters when one browser holds both an admin and a student login.

**"Website only"** means the request must come from an origin in `SANCTUM_STATEFUL_DOMAINS` (and be
in CORS `FRONTEND_URLS`): that is what starts a session and enforces CSRF. From anywhere else the
`session/*` sign-ins answer **400 before the code is checked**, so a script cannot burn a student's
code on a session that could never be stored. A missing `X-XSRF-TOKEN` answers 419 — call
`GET /sanctum/csrf-cookie` first. The session lasts `SESSION_LIFETIME` minutes, sliding; there is
no "remember me", because `students` has no `remember_token` column by design.

**`request-code` returns an identical body in every case** — email sent, no such student, student blocked, student deleted. This is deliberate and must not be "improved": student IDs are sequential and a distinguishable response turns the endpoint into an account-enumeration oracle. The UI copy carries the explanation ("If that email matches our records, we've sent you a code"). Resending is the same endpoint again; there is no separate resend route.

Failure modes:

- **Wrong / expired / consumed / superseded code** → 422 `{ errors: { code: [...] } }`, all with the same message. The number of attempts remaining is never revealed. After 5 wrong guesses the code is burned and even the correct value stops working.
- **Blocked student** → 403 with a real message on `verify-code` / `google`. This is the one explained failure, and it is safe: the caller has already proved the account is theirs. It also covers a block landing between requesting a code and using it.
- **Google account not matching any student** → 422 naming the problem, for the same reason.
- **Google `email_verified: false`** → 422. An unverified address proves nothing.

Notes:

- Codes are 6 digits, valid 10 minutes, stored hashed, one live code per student.
- Google ID tokens are verified locally against Google's JWKS (cached 1h), so sign-in does not depend on a live call to Google. Configure `GOOGLE_CLIENT_IDS` (comma-separated, one OAuth client per platform). **Blank disables Google sign-in** — an empty list rejects every token rather than accepting any.
- Rate limits: `request-code` 3 per 10 min per email + 8/hour per IP; `verify-code` and `google` 6/min per email+IP; plus a hard daily cap per student (`STUDENT_LOGIN_CODE_DAILY_CAP`, default 10).
- **The sign-in email is queued.** If no `queue:work` is running, nobody can sign in and nothing errors — the job just sits in the `jobs` table.
- **Google Play reviewer.** When `PLAY_REVIEW_EMAIL` and `PLAY_REVIEW_CODE` (6 digits) are both set, that one address signs in on `verify-code` with the fixed code, and `request-code` for it emails nothing (same 200 body). No record → one is created (`is_new_student: true`). The same code confirms `DELETE /student/account`, and `account/deletion-code` emails nothing for it. A wrong fixed code is the normal 422; 10 wrong in an hour locks reviewer sign-in for that hour. Blocking or deleting the reviewer student in the admin panel stops it (403, and no replacement account is made). Either value blank → off.
- Blocking or deleting a student revokes all their tokens and voids any live code immediately.

`StudentProfile` is `App\Http\Resources\Student\StudentProfileResource` — deliberately *not* the admin `StudentResource`, which carries `is_blocked` and `imported_by`.

## Student Profile

| Method | Path | Notes |
|---|---|---|
| GET | `/student/profile` | Same payload as `/student/me`. |
| PUT | `/student/profile` | Editable: `contact_number`, `address`, `date_of_birth`, `highest_qualification`, `industry_id`, `profession_id`, `languages_spoken`. |
| POST | `/student/profile/photo` | Multipart `photo` (jpeg/png, ≤2MB). Re-encoded 600×600 before storage, on the **private** document disk under a random name. `profile_photo_url` (here and on the admin `StudentResource`) is a **signed link** to `GET /students/{student}/photo`, identical for the whole clock hour so the app's image cache keeps working, and valid 1–2 hours. A new photo changes the URL (`v` = media id). Served `Cache-Control: private, max-age=3600`, `nosniff`. Expired/tampered → 403; photo not yet moved off the public disk → 404 (run `students:migrate-photos`). |
| DELETE | `/student/profile/photo` | |

### Account deletion (Google Play policy)

| Method | Path | Notes |
|---|---|---|
| POST | `/student/account/deletion-code` | No body. Emails a 6-digit **deletion** code to the address on the account → `200 { data: { expires_in_seconds, resend_after_seconds } }`. 422 on `email` if the account has no email (contact support), 422 on `code` if the daily code cap is reached. Throttled 3 per 10 min per student. |
| DELETE | `/student/account` | `{ code }` → **204**. Anonymises the account (see `schema.md`, `students`). 422 on `code` for a wrong, expired, used or sign-in-purpose code, with the same message as sign-in. Throttled 6/min per student. |

- **Two steps on purpose.** Holding a signed-in phone is not enough: the mailbox has to confirm. A deletion code only works here, and a sign-in code never works here.
- Unlike sign-in, these may explain their failures: the caller is already authenticated as the account holder, so there is nothing to enumerate.
- **Every token on every device is revoked**, so the app must treat 204 as signed out. A replayed request gets 401.
- Removed: profile details, photo, CV, CV Builder CV, profile video, lesson progress, paper attempts, checklist ticks, wishlist. **Kept for finance:** orders, payments (receipts and bank reference), enrolments, service purchases, and the `student_id`.
- The email address is freed: the same person can register again as a new, empty account with Google.

### CV Builder

Free to every student; one CV each, one shared layout. No id in any path — it is always the caller's own CV. Table and section shapes: `schema.md`, `student_cvs`.

| Method | Path | Notes |
|---|---|---|
| GET | `/student/cv` | `StudentCvResource`: `{ is_saved, full_name, headline, email, phone, address, nationality, date_of_birth, summary, sections[], photo_url, updated_at, active, upload }`. `active` (`built`, `uploaded` or null) is the student's one CV; `upload` describes their uploaded PDF (`has_file, file_name, file_size_bytes, uploaded_at`, no URL), kept even while the built CV is in use. Before the first save this is a **draft built from the profile** (`is_saved: false`) and nothing is written. `photo_url` is the profile photo's signed link — the CV uses that photo, changed through `/student/profile/photo`. |
| PUT | `/student/cv` | The whole CV in one request (same fields minus `is_saved`, `photo_url`, `updated_at`). 422 keys name the exact row, e.g. `sections.2.items.0.title`. Sinhala/Tamil text is refused (the PDF font cannot print it). Never changes the profile. Makes the built CV the one in use. Throttled 30/min. |
| POST | `/student/cv/upload` | Multipart `cv`: a ready-made PDF (extension and sniffed mime, max 5 MB). Replaces any earlier upload and becomes the CV in use; the built CV is kept. Returns the same `StudentCvResource`. Throttled 10/min. |
| DELETE | `/student/cv/upload` | Removes the uploaded PDF; the built CV, if saved, becomes the one in use. |
| GET | `/student/cv/upload/file` | The student's own uploaded PDF (`Cache-Control: private, no-store`). 404 when there is none. Throttled 20/min. |
| PUT | `/student/cv/active` | `{ source: uploaded\|built }` — which CV is in use. 422 on `source` when the student has no CV of that kind. Throttled 30/min. |
| GET | `/student/cv/pdf` | The saved CV as an A4 PDF, built on the server (dompdf), so every client gets the same file. `attachment; filename=<Name>_CV.pdf`, `Cache-Control: private, no-store`. 404 until the CV has been saved. Throttled 10/min. |
| GET | `/student/cv/pdf/link` | `{ url, expires_at }` — a 15-minute signed link to the saved CV's PDF, for the app, which opens it in a browser tab that carries no Bearer token. The link points at `GET /students/{student}/cv-pdf` (`signed`, throttled 10/min, no auth), which renders the CV **as last saved** with `inline` disposition. 404 until the CV has been saved, and on a blocked student's link. Throttled 10/min. |
| GET | `/student/cv/upload/link` | `{ url, expires_at }` — a 30-minute signed link to the student's uploaded PDF, through the existing `student-documents.show` route. 404 when there is none. Throttled 20/min. |
| POST | `/student/cv/layout` | Where the PDF's pages would break for the CV in the request body (same body and validation as `PUT /student/cv`), so the builder's preview shows the download's pages. Lays the CV out with the PDF renderer; **writes nothing**. Returns `{ pages, breaks }`: each break is the `data-block` key of the block a later page begins with — `header`, `summary-{line}` or `{section index}-{item index}`, counting from 0. 422 like a save. Throttled 40/min. |

`Content-Disposition` is in CORS `exposed_headers`, so a browser client fetching the PDF as a blob can read the file name.

**Not editable, and silently ignored if sent:** `email` (it is the credential — changing it needs a verify-old-then-verify-new flow, so it goes through support for now), `student_id` and `full_name` (admin-owned identity), `visa_status` (admin-verified), `is_blocked`, `registered_at`. `profession_id` must belong to `industry_id`. Minimum age 18, matching the admin form.

## Student Courses

| Method | Path | Notes |
|---|---|---|
| GET | `/student/course-categories` | The category tree behind Home's "Top Categories" row and the course filter: **every active top-level category**, in admin `sort_order` then name, **including categories with no published courses**, each with its active sub-categories in `children`. `{ data: [{ id, name, icon, icon_image_url, children: [...] }] }` via `StudentCourseCategoryResource`, none of the admin fields. `name` follows `Accept-Language` (Sinhala falls back to English). `icon` is null when no admin picked one — the app guesses from the name; `icon_image_url` (sub-categories only) wins over `icon` when set. |
| GET | `/student/course-categories/{id}` | The Category page. Visible categories only (404 otherwise), **unless the student owns a course in it**. `{ id, name, icon, icon_image_url, parent, children, courses: [course rows], courses_count, total_duration_seconds, owned_count, selling_mode, bundle }`. `children[].own_bundle` marks a sub-category sold as a bundle of its own. `bundle` (null when sold one by one) is the bundle this page sells — the category's own, or its main category's when it follows it — as this student would buy it: `{ category_id, name, courses_count, owned_count, remaining_count, remaining_price_cents, currency, is_available }`. |
| POST | `/student/course-categories/{id}/purchase` | Buy the rest of the course bundle this category's courses are sold in — its own, or its main category's when it follows it. 422 when they are sold one by one. `201 { status: 'payment_required', order }` with `order.items` (the frozen courses and prices; `amount_cents` is their sum), then the normal `/orders/{id}/card` or `/bank-transfer`; or `200 { status: 'enrolled', order: null }` when nothing is left to pay (all owned, or only free courses left — those are enrolled on the spot). Courses the student owns are never charged. 422 when the category does not sell as a bundle or is hidden. Order `item.type` is `category`. Throttled 20/min. |
| GET | `/student/courses` | Published programmes only, with a progress summary. Query: `search`, `category_id`, `per_page` (max 50), `page`. `category_id` of a top-level category returns its own courses **and every sub-category's**; a sub-category's returns just its own. A course whose category (or parent category) is inactive is left out — **unless this student is enrolled in it**. Each row carries `category_id`, `parent_category_id` and `category_name` (display only, in the student's language), and `position` — "Course N" within its own category, **published courses only** so there is no gap where a draft sits; numbering restarts in each sub-category. A suggested path, never a lock. With a top-level `category_id`, rows come grouped — the category's own courses first, then each sub-category's in sub-category order — each group in course order. Also `sold_individually` (false = a paid course in a bundle-mode category — `POST /courses/{id}/enrol` returns 422 for it) and `bundle` (`{ category_id, name, remaining_count, remaining_price_cents, currency }` — the bundle it is sold in; the `remaining_*` figures only on the detail response — or null). Paginated. `search` matches the course name and its topic titles **in both languages regardless of `Accept-Language`** — most phones here are set to English, so a student reading in Sinhala routinely types the English word, and the course they are looking at has to come back. |
| GET | `/student/courses/{course}` | Full tree: `topics[].videos[]`, each with the student's own `progress` and `is_locked`, plus `paper` (or null). |
| GET | `/student/wishlist` | The student's saved courses, **newest save first**, as the same rows `GET /student/courses` returns. Published only; not paginated. `{ data: [...] }`, empty array when nothing is saved. |
| POST | `/student/courses/{course}/wishlist` | Save a course. Idempotent. `{ data: { course_id, is_wishlisted: true } }`. 404 for an unpublished course (published-only binding). Throttled 60/min. |
| DELETE | `/student/courses/{course}/wishlist` | Unsave a course. Idempotent — removing one not saved is still 200. `{ data: { course_id, is_wishlisted: false } }`. Throttled 60/min. |

Every course row on the student API — list, detail and wishlist — carries **`is_wishlisted`**: whether *this* student saved it. It gates nothing; it only fills the heart. Save and unsave are two verbs rather than a toggle so a retried request lands on the state asked for instead of flipping it back.
| GET | `/student/lessons/{lesson}/stream` | `{ url, expires_at, progress }` — a signed link valid 30 minutes. |
| POST | `/student/lessons/{lesson}/progress` | `{ position_seconds, watched_delta_seconds }` → the **server's** view. Throttled 60/min. |

**Note the parameter names `{course}` and `{lesson}`, not `{programme}` and `{video}`.** `Route::bind()` registers a binder *globally* on the router, not per route file — reusing the admin names would apply this published-only filter to `/api/v1/admin/*` too and hide every draft course from the people writing them.

**Authorization is the route binding.** A draft or soft-deleted programme (and any lesson inside one) 404s before the controller runs. "Published" is not a per-student rule, so no policy is involved and the existing `User`-typed policies are untouched.

**Titles are already in the student's language.** `name` on a course row, `title` on a topic and on a lesson, and `matched_topic` on a search hit all come back in whichever language `Accept-Language` asked for, falling back to English where no Sinhala title was entered. There is no `name_si` / `title_si` on any student payload.

**`is_locked`** is true only when the student hasn't bought the course. Lessons have no order (client decision, November 2026): an enrolled student may open any lesson at any time. A locked row is greyed out rather than hidden, so the syllabus still shows.

### Course search (Home)

`GET /student/courses?search=` matches **the programme name OR any of its topic titles**. Topic titles are searched because that is where the words students actually type live — nobody searches "Course Module 3", they search "visa" or "medical".

- **The OR is wrapped in its own closure** so it cannot escape the `status = published` filter around it. A test asserts a draft course with a matching topic never appears.
- **`matched_topic`** comes back only when the course's own name did *not* match — it is the reason the row is in the results, so the UI can say "Topic: Visa renewal" instead of looking like it returned the wrong course. One extra query per page, not per row.
- **A course matching on both its name and several topics is returned once**, not once per hit.
- **`%` and `_` in the search term are escaped** (`addcslashes`). A student typing `100%` matches courses containing "100%", not every course in the catalogue.
- **`like %term%`, not a FULLTEXT index.** The catalogue is dozens of rows, and FULLTEXT would not match a partial word — "vis" finding "visa" is exactly what type-ahead needs.
- **`is_new`** is `published_at` within `CourseProgramme::NEW_FOR_DAYS` (30). A rolling window rather than a calendar month: on the 1st, a calendar month shows an empty tab even though something shipped yesterday.

The app's Home dropdown filters these results into three tabs client-side — **Available** (not enrolled, any age), **Enrolled**, **Unfinished** (enrolled, not completed). `unfinished` is a subset of `enrolled`, not a sibling; they are filters over one result set. Switching tabs never costs a round trip, and an empty search box reuses the `GET /student/courses` response Home has already fetched.

### Progress

Students may skip freely (client decision, November 2026 — this replaced the original no-skip rule).

- `max_position_seconds` is the **furthest point reached**: monotonic — rewinding never loses ground — free to jump forward, and capped at the lesson's duration.
- "Watched" is position ≥ 95% of duration, however the student got there. It ticks the lesson, moves course progress, and — once every lesson is watched — opens the course paper.
- `watched_seconds` is still accrued, clamped to `elapsed_wall_clock × 2 + 5s` (a first flush with no `last_seen_at` gets only the 5s grace), but it is a statistic and gates nothing.
- The response is the server's numbers. The player re-seeds from them, and seeds `maxReached` from `max_position_seconds` on load — never from 0 — so a returning student resumes where they stopped.
- A lesson with `duration_seconds = null` can never be completed, which is why `POST /admin/course-programmes/{programme}/publish` now **refuses to publish** a programme with no lessons, or any lesson missing a file or duration (422 on `status`). This is a behaviour change to a previously permissive endpoint.

Playback bytes are still served by the existing `GET /api/v1/course-videos/{video}/playback` (`signed` middleware only). A student link carries their id inside the signature, so the byte route re-checks the block flag at play time and a student blocked after their link was issued stops playing immediately. **Residual risk, stated plainly:** anyone holding that URL can play it for its 30-minute lifetime. That is inherent to handing a URL to a platform video player; the real fix is Bunny Stream token auth.

## Student Home

| Method | Path | Notes |
|---|---|---|
| GET | `/student/home-banners` | The carousel slides, in `sort_order`. **`{ "data": [] }`** is a normal answer, not an error. |
| GET | `/student/exchange-rate` | The LKR/AED rate behind Home's converter. **`{ "data": null }`** is a normal answer, not an error. |

- **A slide is omitted in three cases the app treats identically**: switched off, active with no image, or never set up. One blank page inside a swipeable carousel reads as a broken app, so the slide is dropped rather than sent.
- **An empty list is normal.** The app renders two built-in branded slides — Courses and Services — so the top of Home is never an empty box on a fresh install. They step aside entirely as soon as one real slide is published.
- **The link arrives resolved.** `StudentHomeBannerResource` returns one `link` object — `{ type }`, `{ type: 'course', course_id }` or `{ type: 'url', url }` — rather than the three columns the admin resource exposes. The client switches on a discriminated union instead of re-implementing "which column applies".
- **A course link whose course has been deleted degrades to `{ type: 'none' }`** rather than sending the student to a 404.
- **There is no `/student/home` aggregate endpoint, deliberately.** Home's checklist and course progress tiles are computed from the *same* cached `GET /student/checklists` and `GET /student/courses` responses their tabs use, so opening Home warms both. A combined endpoint would be one round trip instead of three, and would buy a screen whose numbers could disagree with the screens they link to.

### The exchange rate is display only

`{ base, quote, rate, fetched_at, is_stale }` — `1 base = rate quote`, i.e. one AED in LKR.

- **It never prices anything.** A course costs what `price_cents` says, read from the product on the server, and an amount in a request body is never trusted. A converted figure is a student working out what a number means to them; it must never reach an order, a payment, or any request body. `rate` is a float rather than integer smallest-units for the same reason — §4.11 governs *money*, and a rate is a ratio that rounding to whole cents would make wrong.
- **The endpoint never calls the provider.** It reads a cache written by `RefreshExchangeRate`, a queued job on a schedule (§4.7), so a slow or broken currency feed can neither delay the response nor fail it. A cold cache dispatches that job (`ShouldBeUnique`, so a crowd queues one between them) and answers `null` meanwhile.
- **`{ "data": null }` is normal**, covering a cold cache and a provider that has never answered. The app draws no rate rather than an error — a currency feed is not worth a toast on the most-opened screen. A 503 here would be.
- **The cached entry has no expiry.** Serving yesterday's rate through a provider outage is the whole point of caching it; an expiring entry would leave nothing at exactly the wrong moment. A failed refresh keeps the previous rate, and `is_stale` flags anything past `EXCHANGE_STALE_AFTER_HOURS` so the app can caveat it instead of hiding it.
- **`fetched_at` is not decoration.** This is a mid-market rate and an exchange house takes a few percent on top, so the app shows the date and an explicit "guide only" line. An undated figure reads as today's bank rate and is how a student budgets a visa fee wrongly.
- **Refreshing needs both a scheduler and a queue worker** — the same dependency student sign-in already has (`backend/CLAUDE.md` §6). Without them the rate simply ages: the app keeps showing the last one with its date, then flags it stale.

## Student Learners

| Method | Path | Notes |
|---|---|---|
| GET | `/student/learner-avatars` | Up to 4 `{ initials }` (e.g. `"NP"`), for the stack on Course Details. **`{ "data": [] }`** is a normal answer. |

- **`LearnerAvatarResource` carries `initials` and nothing else** — no photo, no id, no name. This is the one student endpoint that returns data about *other* students, so it stays at the minimum that renders a circle. Do not widen it. (It returned photo URLs until 2026-09-17; the client decided other learners appear as initials only.)
- **It is not scoped to a course, on purpose.** Listing the students enrolled in a particular course would tell the viewer who is taking it. The broader query is the less leaky one.
- **Only registered, unblocked students with a name** are returned; soft-deleted and self-deleted ones are excluded by the model's `SoftDeletes`.
- **The signed-in student's own photo is added by the client**, at the head of the stack — it is never in this payload.

## Student Assessments

| Method | Path | Notes |
|---|---|---|
| GET | `/student/courses/{course}/paper` | Paper + questions + options, plus attempt state. `{ data: null }` when the course has no paper. |
| POST | `/student/courses/{course}/paper/attempts` | Starts an attempt, or returns the one already in progress. |
| POST | `/student/paper-attempts/{attempt}/submit` | `{ answers: [{ question_id, option_id }] }` → the graded result. |
| GET | `/student/paper-attempts/{attempt}` | Result detail. |

**`is_correct` never appears on a question option in a student payload.** `StudentQuestionOptionResource` omits it, and a test asserts the string is absent from the response body entirely. A client that merely doesn't render the field still ships the answer key in the network tab.

**A result is score-only until the answers can no longer help** — the student passed, or has no attempts left (`CoursePaperAttemptService::mayRevealAnswers`). The result carries `answers_revealed`; while it is false, every answer's `is_correct`, `correct_option_id` and `correct_option_text` are **null**. Per-answer right/wrong is part of the key: with retries it rebuilds the whole paper. `score_percent` and `correct_answers` are always sent. (Until 2026-09-17 `is_correct` was sent on every attempt.)

**Grading is server-side.** `submit` checks that every question is answered and that each `option_id` belongs to its `question_id` *and* to this paper — that last check is the tamper guard, and it is why the Form Request has no `exists:` rule (which would accept any option id in the database).

Attempt state on the paper summary: `attempts_used`, `attempts_remaining` (null = unlimited), `has_passed`, `can_attempt`, `blocked_reason` — one of `videos_incomplete`, `attempts_exhausted`, `already_passed`, `no_questions`, so the app can explain a disabled button rather than just greying it out.

- `pass_mark_snapshot` and `total_questions` are frozen at attempt start; an admin raising the pass mark afterwards cannot retroactively fail a past cohort. Question and option text are snapshotted at submit, so a later paper edit cannot make an old attempt unreadable.
- Starting again while an attempt is in progress **resumes** it rather than burning a retry.
- Only submitted attempts count against `max_attempts`.
- **The correct answers are revealed only when they can no longer help** — the student passed, or has no attempts left. Revealing them after a failed attempt would make unlimited retries meaningless.

## Company Settings

Settings > Bank Details and Settings > App Intro in the admin panel. One singleton record (`company_settings`), saved in two halves so each page submits only its own fields and each half has its own permission.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/branding` | **public** | `{ logo_url }` for the admin sign-in page. Rate-limited 60/min. |
| GET | `/admin/company-settings` | any admin role | Every field, plus `logo_url` and `updated_at`. |
| PUT | `/admin/company-settings/bank-details` | **Super Admin** | `{ bank_transfer_enabled, bank_name, bank_account_name, bank_account_number, bank_branch, bank_notes }`. Switching bank transfer on needs name, account name and number (422 otherwise). |
| PUT | `/admin/company-settings/app-intro` | Super Admin, Content Manager | `{ intro_is_enabled, intro_greeting_en, intro_greeting_si, intro_animation }`. Both greetings are optional; with none, the intro shows the logo only. Animation is `fade`, `zoom`, `slide_up` or `pulse`. |
| POST | `/admin/company-settings/logo` | Super Admin, Content Manager | `multipart/form-data`, field `logo`. PNG/JPG/WebP up to 2 MB, re-encoded to PNG within 512×512. |
| DELETE | `/admin/company-settings/logo` | Super Admin, Content Manager | Clears the logo; clients fall back to the bundled one. |
| PUT | `/admin/company-settings/hero-figures` | Super Admin, Content Manager | The website hero's figures strip, shared by every slide. `{ figures: [{ value, label, label_si }] }`, up to 4 rows; `value` ≤ 12 chars, `label` required with a value. A row with a blank `value` is dropped, and saving four blanks stores `[]`, which hides the strip. Read back as `hero_figures` on `GET /admin/company-settings`. |
| GET | `/student/app-config` | **public** | `{ logo_url, intro: { enabled, greeting_en, greeting_si, animation }, legal: { privacy_url, terms_url, account_deletion_url, support_email }, payments_enabled, app_version: { android, ios }, updated_at }`. `payments_enabled` only decides whether the app shows Buy / Enrol or "Coming soon" on paid items. Each `app_version` platform is `{ min_version, latest_version, store_url }` from `config/mobile_app.php` (`MOBILE_*` env); below `min_version` the app shows a blocking "Update required" screen, below `latest_version` a dismissible banner. Any null means no prompt. Read on launch, before sign-in. Branding only, never bank details. Rate-limited 60/min. |

## Home Banner

The promo across the top of the student app's Home screen. A **singleton**, so there is no index and no id in any path — the same shape as the checklist phases, which are also edited as one document rather than browsed as a collection.

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/home-banners` | any admin role | Every slide, in `sort_order`. An empty list is normal. |
| GET | `/admin/home-banners/{id}` | any admin role | One slide. |
| POST | `/admin/home-banners` | Super Admin, Content Manager | `{ title, subtitle, link_type, link_course_programme_id, link_url, is_active }`. Appended to the end of the carousel. 201. |
| PUT | `/admin/home-banners/{id}` | Super Admin, Content Manager | Same body. |
| DELETE | `/admin/home-banners/{id}` | Super Admin, Content Manager | 204. Media Library removes the image with the row. |
| POST | `/admin/home-banners/reorder` | Super Admin, Content Manager | `{ ids: [...] }` — **position in the array is the order**. Must list every slide exactly once; a partial or duplicated list is a 422. Answers with the re-ordered collection. |
| POST | `/admin/home-banners/{id}/image` | Super Admin, Content Manager | `multipart/form-data`, field `image`. JPG/PNG, re-encoded to 1280×720 JPEG. |
| DELETE | `/admin/home-banners/{id}/image` | Super Admin, Content Manager | Clears the image; wording and settings survive. |

- **A slide must be created before it can be given artwork.** Media Library needs a saved model with an id, so the admin panel saves a new slide first and uploads the staged file against the id that comes back.
- **A slide with wording but no image is still live** — the app draws it as a branded card. Only a slide with neither is dropped.

- **The image is uploaded on its own request**, not with the wording — a multi-MB file riding along with every typo fix would make saving slow, and a failed upload would take the text with it.
- **A `course` link must name a published course.** A draft is a 422, because a student tapping through would land on a 404: the student route binds courses through a published-only scope.
- **A `url` link is validated `url:http,https`.** A `javascript:` or `intent:` address has no business in a promo banner.
- **Switching `link_type` clears the branch that no longer applies**, so a stale course id cannot come back to life the next time someone switches back.
- `is_live` on the response is `is_active && image_url !== null` — it is what lets the admin screen warn "switched on, but students see nothing".

Writes are gated by `HomeBannerPolicy::manage`, a class-level ability (there is no per-row anything on a singleton).

## Student Checklists (FR-MOB-030)

The student's side of the two arrival checklists. Its own resources, never the admin ones (root `CLAUDE.md` §16.5): `StudentChecklistItemResource` adds the student's own tick and drops the authoring timestamps.

**No entitlement check, deliberately.** The checklists are Plan B's migration guidance, not purchased content, so every signed-in student sees every phase. What *is* scoped per student is the ticks — every read and write goes through the authenticated `Student`, never an id from the request.

| Method | Path | Notes |
|---|---|---|
| GET | `/student/checklists` | **Every phase in one response**, in enum order (`before_arrival`, `baggage`, `after_arrival`), items already in `sort_order`. Clients must look a phase up by its `phase` value, never by position. Each phase carries `progress: { completed, total, percent_complete }`. |
| PUT | `/student/checklist-items/{checklistItem}` | `{ is_completed: bool }` → `{ item, progress }`, where `progress` also carries `phase`. On a step **with checking points**, ticks (or clears) every point. Throttled 120/min. |
| PUT | `/student/checklist-points/{checklistItemPoint}` | One checking point. `{ is_completed: bool }` → the same `{ item, progress }`, where `item` is the point's whole parent step (ticking the last point is what finishes it). Throttled 120/min. |

- **Checking points.** Every item carries `points: [{ id, title, description, sort_order, is_completed, completed_at }]` (`description` is sanitized HTML or null — render it with DOMPurify), empty when the step is ticked directly. A step with points is done when **all** of them are ticked — derived on read in `ChecklistItem::completedAt()`, never stored, so an admin adding a point to a finished step reopens it. Phase progress still counts **steps**, not points.

- **All phases come down together** because the app renders them as tabs over a few dozen short rows. A request per tab would buy a spinner on every switch and save nothing on a connection where the round trip is the expensive part.
- **The tick sends the state the student wants, not "flip it".** A retry after a dropped response then lands on the same answer instead of undoing the tick. The service upserts, and the unique index turns a genuine double tap into a caught duplicate rather than two rows.
- **Progress is recomputed server-side on every write** and returned with the item. The app's ring re-seeds from it rather than adjusting a local counter — the same reasoning as the player's progress flush.
- **An empty phase is `percent_complete: 0`, never 100 and never a 404.** "Plan B hasn't published this list yet" is a real state.
- `description` is the admin's sanitized rich-text HTML — the steps for that item. The mobile app parses the sanitizer's allowlist into native views (`mobile/src/lib/parseHtml.ts`); any web client rendering it still needs DOMPurify (root `CLAUDE.md` §7.6).

## Premium Services

Paid one-off help a student buys on its own — CV writing, visa consultation. The second thing implementing `App\Contracts\Purchasable`, so it reuses the order, payment, webhook and receipt layer **unchanged**; only fulfilment is new. A course grants an `Enrolment` (access that simply exists); a service creates a `ServicePurchase` (a job somebody has to work through).

A service always costs money — `price_cents` must be **above zero**. There is no free branch and no admin grant.

### Admin

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/services` | any admin role | Query: `search, status(draft\|published), sort(name\|sort_order\|price_cents\|created_at), direction, per_page, page`. Carries `purchases_count` and `open_purchases_count`. |
| POST | `/admin/services` | Super Admin, Content Manager | `{ name, icon?, description?, price_cents, currency?, delivery_time?, status? }`. `description` is rich-text HTML, sanitized server-side on write. Name must be unique among non-deleted services. |
| GET | `/admin/services/{service}` | any admin role | |
| PUT | `/admin/services/{service}` | Super Admin, Content Manager | |
| DELETE | `/admin/services/{service}` | **Super Admin** | Soft delete. Purchases already paid for stay in the queue and must still be delivered. |
| POST | `/admin/services/{service}/thumbnail` | Super Admin, Content Manager | Multipart `thumbnail` (jpeg/png, max 2MB). Re-encoded via Intervention Image (1280×720 cover crop) before storage, per CLAUDE.md §7.4. |
| DELETE | `/admin/services/{service}/thumbnail` | Super Admin, Content Manager | |
| POST | `/admin/services/{service}/publish` | Super Admin, Content Manager | Only a published service can be bought. |
| POST | `/admin/services/{service}/unpublish` | Super Admin, Content Manager | |

### Admin — the delivery queue

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/service-purchases` | any admin role | Query: `search, status, service_id, student_id, sort(purchased_at\|created_at\|status), direction, per_page, page`. |
| GET | `/admin/service-purchases/stats` | any admin role | `{ pending, in_progress, completed }`. |
| GET | `/admin/service-purchases/{purchase}` | any admin role | Carries `admin_note` and `handled_by` — internal, and the reason the student side has its own Resource. |
| POST | `/admin/service-purchases/{purchase}/status` | **Super Admin, Support Agent** | `{ status, note? }`. Legal moves: `pending → in_progress\|completed\|cancelled`, `in_progress → completed\|cancelled`. `completed` and `cancelled` are terminal — a closed request cannot be reopened, so its timestamps stay a truthful history. An illegal move is a 422. Each response carries `allowed_transitions` so the UI never offers one. |

Support Agent, not Content Manager, works the queue: authoring a service is content work, delivering one is operations.

### Student

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/student/services` | student | Published services only. Query: `search` (matches the name), `per_page` (max 50). Each row carries `has_open_purchase` / `open_purchase_status` — **presentation**, so the app can show "In progress" instead of a Buy button that would 422. |
| GET | `/student/services/{service}` | student | Adds the long `description` and `latest_purchase` — **this student's own** most recent purchase, or null, so the app's delivery tracker needs no second request. A draft or deleted service **404s**: the published scope is the authorization, not a UI filter. |
| POST | `/student/services/{service}/purchase` | student | Opens (or reuses) an order and returns `{ status: "payment_required", order }`. The order is then paid through the ordinary `/student/orders/{order}/card` or `/bank-transfer` endpoints. **Refused with 422 while an earlier purchase of the same service is still `pending` or `in_progress`** — a student may buy a service again, but only once the last one is finished. Rate-limited 20/min. |
| GET | `/student/service-purchases` | student | "My services". Scoped to the caller; never carries `admin_note` or `handled_by`. The service is loaded `withTrashed()` — one the admin has since withdrawn still appears, because it was paid for and the work is still owed — and `service.is_available` says whether the catalogue entry can still be opened, so a client never links into a 404. |

Paying settles through the same webhook as a course. `settleOrder` resolves the product `withTrashed()`, so a service withdrawn between checkout and callback is still fulfilled — the student paid for it.

`GET /student/orders/{order}` reports `item: { type: "service", id }` for a service order, alongside `"course"` for a course.

## Payments & enrolment (FR-MOB-031-037, FR-ADM-018-021)

**Two rules govern this whole area and neither may be relaxed:**

1. **The client never decides an order is paid.** A card order is settled only by a signature-verified server-to-server webhook. The browser redirect the student returns through is cosmetic — they can close it, lose signal, or forge it.
2. **The price is read from the product on the server**, never from the request body. A client-supplied amount is the oldest way to buy a course for one rupee.

Card details never reach this application: every gateway driver hands the student to the provider's own hosted checkout, which is what keeps the platform at PCI-DSS **SAQ-A** (FR-MOB-032). The mobile app opens that checkout in a Custom Tab / `SFSafariViewController`, never an in-app WebView — the card form must be the gateway's own page, on its own origin, with the address bar visible.

### Student

**Payments switch (`PAYMENTS_ENABLED`, off by default).** While off, every call that would start paying returns **403** `{ message: "Payments are not available yet. Paid courses and services are coming soon." }` and writes nothing: `enrol` on a **paid** course, `services/{service}/purchase`, `orders/{order}/card` and `orders/{order}/bank-transfer`. Free enrolment, "already enrolled", order history, webhooks and admin approval of a transfer submitted earlier all keep working, so a payment already under way still settles. `GET /student/app-config` carries `payments_enabled` for the app's "Coming soon" buttons — presentation only.

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/student/courses/{course}/enrol` | student | The single entry point. A **free** course (`price_cents = 0`) enrols immediately and returns `{ status: "enrolled", order: null }`. A **paid** one opens (or reuses) an order and returns `{ status: "payment_required", order }`. Already enrolled returns `status: "enrolled"` rather than charging again. Rate-limited 20/min. |
| GET | `/student/orders` | student | Transaction history (FR-MOB-036). Paginated, scoped to the caller. |
| GET | `/student/orders/{order}` | student | Another student's order 404s. Carries `item: { type, id }` — a public token for what was bought (`"course"` today), so the app can open it after payment without ever seeing the backing model's class name. Also carries `item.thumbnail_url` (the product's image, or null) for the checkout header — this endpoint only; the `/student/orders` list omits the key rather than loading one product per row. |
| POST | `/student/orders/{order}/card` | student | Returns `{ payment_id, order, checkout: { gateway, checkout_url, fields, completed_immediately, redirect_url } }`. **`redirect_url` is the only field a client should act on** — always a plain URL to open, including for gateways whose real checkout is a signed form POST (those are bridged, below). `checkout_url` + `fields` remain for a web client that can post a form itself. **The order stays `pending`** — only the webhook settles it. Refused while a bank transfer for the same order is awaiting verification, so a student cannot pay twice. |
| POST | `/student/orders/{order}/bank-transfer` | student | Multipart `reference_number` (**digits only, 4–30 long**, leading zeros kept — `digits_between:4,30`) + `receipt` (JPG/PNG/PDF, checked by real content and extension, max 5MB). Moves the order to `awaiting_verification`, **not** `paid`. Only one submission may sit in the queue at a time. **The slip is stored privately** under a random name; its type (and stored extension) comes from the bytes, not the file name, and images are re-encoded (EXIF/GPS removed, longest edge ≤ 2400px). On the student's order endpoints each payment's `receipt_url` is a **signed link valid 10 minutes** (`GET /payments/{payment}/receipt`), or null. |
| GET | `/student/payment-methods/bank-transfer` | student | `{ enabled, account: { bank_name, account_name, account_number, branch, notes }, max_receipt_mb }`. Set by an admin under Settings > Bank Details. Not secret. |

### Gateway callbacks

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/payments/webhook/{gateway}` | **signature only** | Unauthenticated by necessity — the caller is the gateway's server, holding no session or token. The signature inside the payload is the authentication (`PaymentGateway::verifyWebhookSignature`, CLAUDE.md §7.9). Always answers 200 once the signature checks out, **including for duplicates**: a non-2xx makes the gateway retry forever. **`{gateway}` must be the configured `PAYMENT_GATEWAY`** — any other name, unknown or not, is **404** before a driver runs. The `sandbox` driver (which checks no signature) is registered only when `APP_ENV` is `local`/`testing`. Rate-limited 60/min. |
| GET | `/payments/checkout/{payment}` | **signed URL** | The bridge to a form-POST gateway. Returns an HTML page that submits the gateway's signed field set for the student. Unauthenticated by necessity — an in-app browser tab carries no bearer token, so the signature on the URL is the authorization, exactly as for video playback. It **writes nothing and cannot settle a payment**; a settled or non-card payment gets 410 / 404 rather than a fresh checkout. `noindex` + `no-referrer`, so the signed URL is never handed on to the gateway's logs. Valid 30 minutes, rate-limited 30/min. |
| GET | `/payments/sandbox/{payment}/confirm` | signed URL | Local stand-in for a hosted checkout page; 404s anywhere but `local`/`testing` (staging included). Posts a success back through the very same webhook path, so idempotency and settlement are genuinely exercised in development. |

Outcomes reported by the webhook: `settled`, `duplicate`, `amount_mismatch`, `unknown_payment`, or the payment status for a non-success. An amount or currency that does not match the order is **refused and the payment failed** — that is either a tampered callback or a misconfigured merchant account, and silently enrolling the student would hide both.

### Admin

| Method | Path | Auth / role | Notes |
|---|---|---|---|
| GET | `/admin/orders` | Super Admin, Accountant, Support Agent | Query: `search, status, method, student_id, sort(created_at\|amount_cents\|order_number), direction, per_page, page`. |
| GET | `/admin/orders/stats` | as above | `{ pending_bank_transfers, paid_orders, revenue_cents_this_month, currency }` — drives the verification-queue badge (FR-ADM-025). |
| GET | `/admin/orders/{order}` | as above | Full order with every payment attempt. Each payment carries `has_receipt` — **no receipt URL**. |
| GET | `/admin/payments/{payment}/receipt-link` | as above (`OrderPolicy::view`) | `{ url, expires_at }` — a signed link to the slip, valid **10 minutes**. Called when "View receipt" is clicked, never cached. 404 if the payment has no slip. |
| GET | `/payments/{payment}/receipt` | **signed URL only** | Serves the slip with `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, `Content-Disposition: inline`. Expired or tampered signature → 403; slip not yet moved off the public disk → 404 (run `payments:migrate-receipts`). |
| POST | `/admin/payments/{payment}/approve` | **Super Admin, Accountant** | Optional `remark`. Marks the order paid and grants the enrolment. Idempotent against a card that already settled the same order. |
| POST | `/admin/payments/{payment}/reject` | **Super Admin, Accountant** | Optional `remark`, shown to the student. Returns the order to `pending` — *not* cancelled — so a new receipt can be submitted (FR-MOB-035). |

Support Agent can read the queue but not decide on it: approving releases access and books revenue, so it is held to the two roles accountable for money (`OrderPolicy::review`).

### Course access

Adding a price changes what the existing student course endpoints do:

- `GET /student/courses` and `/student/courses/{course}` stay **browsable to everyone** — students cannot buy what they cannot see — and now carry `price_cents`, `currency`, `is_free` and `is_enrolled`.
- Every lesson reports `is_locked: true` for a course the student has not enrolled in, whatever their watch order.
- `GET /student/lessons/{lesson}/stream`, `POST /student/lessons/{lesson}/progress`, `GET /student/courses/{course}/paper` and `POST .../paper/attempts` return **403** without an enrolment. This is the actual paywall; the lock flags above are presentation.

## Conventions

- Every response wraps the payload in `{ data: ... }` (list endpoints add `{ data, meta }` with pagination info).
- Validation errors: HTTP 422, `{ message, errors: { field: [messages] } }` (standard Laravel Form Request shape).
- Authorization failures: HTTP 403 (role doesn't permit the action) — checked via `App\Policies\StudentPolicy`.
- Unauthenticated: HTTP 401.

---

**Last updated:** 25 August 2026 — added the Student API (auth by emailed code or Google) and documented the two-actor / two-guard split.
