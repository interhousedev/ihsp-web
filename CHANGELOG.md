# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/). Release tags are `vX.Y.Z`; images are published as `X.Y.Z`, `X.Y` and `sha-<commit>`.

## [Unreleased]

## [1.20.1] - 2026-12-12

### Fixed
- LMS: the Edit, View and other action buttons on course cards in "My courses" were covered by the card's link and could not be clicked.

## [1.20.0] - 2026-12-12

### Added
- Admin: the role editor lists every role except the superuser, including the new "LMS partner" (external course author, own courses only); LMS admin and course creator no longer require teacher or Administration.
- LMS: partners can open the authoring area and create courses.

## [1.19.0] - 2026-12-11

### Added
- LMS: course cards in the catalog show "Sign up for the course" when enrolment is open; signing up opens the first lesson. Enrolled cards show progress and Open; closed courses say so.
- my.iht: achievements (courses with progress, badges, certificates) on the own profile and as a dashboard widget; new dashboard widgets for flash card sets, admission opportunities and admission deadlines.
- Admission: the student's LMS achievements on the own profile and in the counselor's student view.

## [1.18.3] - 2026-12-03

- Rebuilt alongside backend 1.18.3; no web behavior changes.

## [1.18.2] - 2026-11-30

### Changed

- API contract synced with backend 1.18.2 (`admission_get_org_media`).

## [1.18.1] - 2026-11-30

### Fixed

- Exam header on phones: the title and the section name wrap instead of being cut off.
- The exam frame gets KaTeX from `/katex/` (copied at build time) for math in questions.
- A guest opening a missing or private course sees "Course not found or not public" with sign-in and all-courses actions instead of a generic error.
- Welcome tour: a two-column layout on desktop, the mockup text in uz/ru/en, and the language picked on the welcome pages is saved to the account.

## [1.18.0] - 2026-11-30

### Added

- IHT ID: library and librarian MCP connectors, with server names and scope descriptions on the consent and connectors screens.
- Admin: a server filter on the MCP activity page.
- LMS player: HTML embed by URL for approved providers (Scratch player) with a per-lesson `frame-src` (`deploy/snippets/security-headers-lms-lesson.conf`).
- LMS player: code runtimes (JavaScript, SQL, Python, C/C++, R, Haskell, web preview, YAML/JSON/TOML/INI validation) with saved drafts, stdin, Run and Stop, limits, and server-graded tests.
- Admin: a runtime downloads page for the code runtimes.
- LMS player: interactive video timeline with required and optional checkpoints, feedback, resume, captions and transcripts; the editor gets a timeline and a transcripts editor.
- LMS: course content in en, uz and ru with a language switch, AI drafts, a review panel, a stale marker and fallback.
- LMS editor: text blocks use a WYSIWYG editor and sanitized HTML; an opt-in switch lets the AI reviewer read GitHub and Drive files.
- Guest mode: a public course opens without signing in, with practice only and no saved progress; a course about page with cover, outline and join button; course covers.
- Duolingo-style player skin: higher contrast, 44px pill buttons and an edge fade.
- LMS editor: block variants (a translated copy of a block), the TEST picker with exam templates and Desmos, a language flag dropdown.
- Exam player in the SAT style: top and bottom bars, a navigator, a review page, highlights and notes, and an ABC answer eliminator.
- Multi-language code blocks with syntax highlighting, LeetCode-style test cases and bulk test add; a shared runner, warm-up and gzip for wasm start code faster; Haskell is a labelled pilot.
- Embeds with an admin list of origins and a matching CSP; runtime limits.
- Student profile page and search, privacy settings with a mandatory first-entry dialog (the identification photo is never shown), interests imported from admission and student suggestions for project ideas.
- Groups directory with the homeroom teacher and a hide-list toggle.
- IHT ID: a welcome tour.

### Fixed

- "Explain my mistake" continues in the tutor chat with the question and the correct answer; the tutor sees the page context.
- Text and video blocks are no longer marked done just by opening the lesson.
- The R runtime starts again; video captions follow the course language and the watch gate counts only watched time.

## [1.17.0] - 2026-11-28

### Added

- Admission: an MCP connection panel for students and staff, "Your own finds" on the plan page, and `.ics` export of chosen deadlines; the consent screen names admission scopes.
- my.iht clubs: event covers, event albums with photos and videos, a viewer, reports, organizer uploads and up to 10 photos per announcement.
- my.iht homework: EMIS homework, topic and files, text answers, review status, grade and teacher comment.
- Staff: a homework board with per-lesson switches for accepting work and notifications, teacher defaults, and a review dialog; the homework form accepts EMIS-only homework.
- Admin: club media moderation, upload blocks and per-club media limits.

## [1.16.0] - 2026-11-28

### Added

- my.iht: a student card in the lyceum ID style with photo, full name, group, ID, speciality and a permanent QR; "Add to Apple Wallet" or "Add to Google Wallet" by device, once configured.
- my.iht: the lyceum rating page ("Рейтинг лицея").
- "Hide my photo from others" on the selfie step, the face page and the id account; others see a gray placeholder.
- Admin: hide and show groups, a "show hidden groups" switch, draft clubs with a filter.
- Club managers can decline a request or remove a member without banning; ban is separate.

### Changed

- my.iht: "AI chat" is back in the sidebar; the dashboard header has space above it; the group page explains the group's standing first.
- Admission: clearer opportunity cards with "More details", undo after removing from the plan, unified item cards with delete feedback and a mobile add button.
- The EMIS sync switch is removed from admin settings: attendance always syncs.
- Error messages exist for every backend error code in uz, ru and en.

### Removed

- The share admission guest page.

### Known issues

- Wallet buttons stay hidden until the backend has signing credentials; the badges are drawn, not the official artwork.

## [1.15.2] - 2026-11-28

### Added

- Activities on my.iht: a search field that filters clubs, events and opportunities.
- Students can suggest a club ("Предложить клуб"); it goes to review, and "Мои заявки" shows its status.
- Admin: "Создать клуб" creates an active club with a chosen owner.

### Fixed

- Activities on my.iht: the tab row and the horizontal card rail no longer scroll vertically.
- The club management page showed a raw message key instead of its title.
- Activities texts in English and Uzbek (student app and admin) were still in Russian.

## [1.15.1] - 2026-11-28

### Security

- The image picks up the Alpine `libxml2` fixes (CVE-2026-11979 and five more; the 1.15.0 image build stopped at the Trivy gate and was not published).

## [1.15.0] - 2026-11-28

### Added

- LMS Duo: one path line through every stage and lesson, real lesson content for all block kinds, coach, levels and badges.
- Tests: a "show correct answers to the student" switch for the test creator; students always see their score and missed questions, and, when allowed, the correct answers with an AI explanation of the mistake.
- Staff Studio: tests from or into the question bank by EMIS subject and topic, one media tool for video with voice-over (mp4 download), a roomier AI text check that is also in the homework checker, and materials saved to the subject notebook.
- my.iht activities: clubs (IHT Volunteers included), events, ratings, opportunities, club to course links, and an accept or decline dialog for club ownership transfers.
- Admin: activities and opportunities management, clubs with capabilities, club analytics, LMS levels and badges.
- Landing: the public clubs page uses the ihsu.uz design and is linked from the main landing.

### Known issues

- The clubs contact form needs the Turnstile keys set in production.

## [1.14.0] - 2026-11-23

### Added

- LMS: course info page; Bluebook SAT/AP exam block; code execution block; custom HTML widget block with pass mark; AI Review block.
- LMS: caption tracks (VTT); tutor and interactive-video micro-checks.
- Daily FSRS review, streaks, mastery map, class quests and Telegram nudges.
- Playful (Duolingo-style) skin, chosen on the first visit and changeable in settings; XP and levels are shared by all skins.
- Course certificates designer with verify pages, pass mark and honors tiers; course partners.
- Course badges with a block rule builder.
- Admission: LMS courses and library books are listed automatically, books can be attached per student, educational trajectories editor, countries panel with deeper data; pinned sub-page navigation.

### Changed

- Admission settings have no JSON inputs; staff settings open in the staff section.

### Known issues

- With the tutor off the console logs a 403.
- The last submitted code is not restored.
- Legacy `/course/step/?course=<slug>` links show an error (422).
- Some country facts are English in the Russian interface; median salary is empty.

## [1.13.0] - 2026-11-23

Includes the unreleased 1.12 work.

### Added

- Admission: Today roadmap, creative practice and new programs; "What project can I make?" with voice fill and a future-interest field.
- Admission: one career questionnaire (20 questions) that fills the ikigai, with voice answers; add own profession at the top with a specificity hint.
- Admission: one Opportunities catalog with Scholarships and Project ideas tabs; old scholarship and plan routes redirect.
- Admission: QS and subject rankings on the swipe card and institution page; country flags and facts on the country question.
- Admission: compact swipe card; helpers and side panels open as centered pop-ups (bottom sheet on phones).
- Admission: global search, application review section cards, asked-by essay theme rows, peek another essay, dismissed section, budget fit chip, curator card editor and Scorecard attach.
- Admin: essay keys page; Langfuse tracing configured only on the admin page.
- iht.id: switch to block unnecessary AI tracking.

### Fixed

- University search ranks by relevance and finds short names (MIT); fact selects show labels; maps URL hint placeholder.

## [1.11.0] - 2026-11-21

### Added

- Admission: soft length warnings for activities and honors, numbers as a writing helper with a proofs hint, A–E grade badges with hover descriptors, "not in the list" opportunity lookup, approximate fit ring and fit analysis text, university descriptions.
- Admission staff: opportunity and university management pages.
- Admin: Langfuse tracing card and per-pipeline tracing toggles.

### Fixed

- Activities can move from draft to ready while partly filled; review works without a word limit.

## [1.9.0] - 2026-11-20

### Added

- Admin: AI harness pages (connectors, pipelines, requests, analytics) and a diff view in prompt history.
- One header for every app: AI entry, notifications, and the avatar menu with an app switcher (app icons and names). admission.ihsu.uz is an installable PWA.
- my.iht: Student Card button on the dashboard header.

### Changed

- my.iht dashboard widgets grow with their content instead of scrolling inside.
- Linked Telegram accounts are read from `/v1/id/me/telegram`.

## [1.8.0] - 2026-11-19

### Changed

- admission.ihsu.uz: the roles in the access token decide the layout; student sections only for students, staff sections for staff, both for a counselor who is also a student. Student-only pages show a no-access state for other staff.
- Universities, scholarships and opportunities sort by nearest deadline; deadlines within 30 days are red with a days-left chip. My list never shows a past deadline. Logos load from Wikimedia again.

## [1.7.0] - 2026-11-19

### Highlights

- admission.ihsu.uz in five sections (Career & study, Activities & honors, Universities & budget, Essays, Documents & applying) with a linked student pathway.
- Essays: Docs-style editor, base review plus one review per chosen university, review invites for classmates, parents and counselors, admitted-essay examples, a prompt studio for counselors.
- Universities: multi-select preferences, early-plan conflict warnings (ED/REA/SCEA/EA), an application budget, research opportunities sorted by field of study, supplement prompts with character or word limits and "answer one of" groups.
- Visual and Markdown rich text editor for the FAQ, library, LMS, legal pages and notes; safe OpenUI buttons and callouts.
- my.iht: brand header with name and photo, one profile photo rule (the entrance photo is the profile photo until an upload), consistent no-record states, offline bar and menu fixes; a liquid-glass landing page.

### Known issues

- After log out, my.iht lands on the ID welcome page.
- The web image still uses nginx-unprivileged 1.31.7 (internal only) until 1.31.9 is published.
- Next.js 16.4.3 has two moderate advisories (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8); upgrade pending.

### Added

- admission.ihsu.uz: a new app for university applications: profile setup with background questions, activities and honors with AI review and interview, future plans, the university chooser, documents and deadlines, and staff views for counselors, transcript officers and mentors.
- admission.ihsu.uz workflow: the journey path, preferences questionnaire, Discover swipe deck, chances tab, university logos and covers, career quiz saved per user, documents checklist priorities, mentoring switches, voice input disclosure, the admission icon, and separate mobile, tablet and desktop layouts.
- admission.ihsu.uz refinement: step-by-step algorithm quiz, a setup wizard with a movable guide, a Kollegio-style profile, activity and honor cards that drag between statuses, one university list with cycle, test-optional and field-of-study filters, Discover with a swipe explainer and per-university AI chat, the AI popup with tools across pages, opportunities and scholarships with detail views and comments, outcomes, a prep Gantt, LMS and free university courses, essays with supplemental prompts and reviews, consultations, the FAQ and knowledge chat with MCP connect, and staff editors for the catalog, logos, deadlines and the knowledge base.
- Admin: a users page that creates staff accounts, admin-editable AI prompts with versions and analytics, and legal documents per app with forced re-acceptance.
- Share: a guest page for admission help requests.
- admission.ihsu.uz access and polish: a no-access page for accounts without admission roles, the `admission:documents` MCP token scope, consultations limited to assigned staff, grouped document checklist, prep calendar and Gantt that open on current content, translated SCEA rounds and audit types, and the AI popup that focuses its composer and stays out of the FAQ and the tour.
- admission.ihsu.uz international students: a college picker with search, acceptance rates and test policies; the next deadline and an inline "Add a university" row in my list; a school details page with sections, sourced facts, admission factors and deadline tables; an essay check with six scored dimensions, a band and a "How we score" explainer; counselor proposals with international facts, each with its own source and year; and an agent token card for the `admission:catalog` scope that reads the catalog and proposes changes but never approves them.
- admission.ihsu.uz student navigation in five sections (Career & study, Activities & honors, Universities & budget, Essays, Documents & applying) with a Home overview; old routes redirect. Activities open in a popup; search has a discover view and a preferences panel (campus setting, country or region); an application budget page with fee status; ED/REA/SCEA conflict warnings; opportunities with a research kind, study fields and relevance sort; university logos in documents, deadlines and outcomes.
- admission.ihsu.uz essays: base and per-university reviews, sharing for review with a link, an admitted-essay Examples tab, and for staff the Exemplars and Prompt studio pages.
- Share: the essay reviewer page for guests with anchored comments.
- Admin: the "Essay reviewer" group in "Limits & usage".
- A WYSIWYG editor for descriptions (LMS, library) with a Markdown mode, and rich-text FAQ articles with blocks and safe links.
- A profile photo for every role, and the user's name and photo in the header.
- Landing page redesign.

### Upgrade notes

- Needs backend 1.7.0; the committed `packages/api/openapi.json` is already synced (`bun run sync:openapi`).

## [1.6.3] - 2026-11-16

### Added

- my.iht: the AI assistant is a floating circle that expands into a chat panel, with "New chat"; collapsing keeps the current chat. It replaces the assistant nav item and the help widget there.

### Changed

- my.iht home: the header shows only the student's face and opens the profile; the QR student card moved to the profile page; duplicate lessons, stat tiles and tile grid are gone.
- Mobile: the top controls pill is centred; search opens full-screen with the keyboard, and the input no longer zooms on iOS.
- Dependencies: the javascript minor group (React 19.3.1, oxlint 1.91, oxfmt 0.76 and others), bun 1.4.4 in the image and CI, nginx 1.31.7, `docker/login-action` 4.7.0.

### Fixed

- Profile menus and the profile page show the user's photo, refreshed right after a face upload.
- A stale cached bundle that meets newer messages reloads once per deploy instead of showing raw keys; a test checks every literal translation key in uz, ru and en.
- The committed API contract check includes the lyceum logo routes, so the CI Test workflow passes again.

## [1.6.2] - 2026-11-15

### Changed

- No web changes; this version only follows backend 1.6.2, since both images share one deploy tag.

## [1.6.1] - 2026-11-15

### Changed

- No web changes; this version only follows backend 1.6.1, since both images share one deploy tag.

## [1.6.0] - 2026-11-15

### Added

- Admin: a Bots page to add Telegram bots (token checked by Telegram, shown masked), enable them, switch features (assistant, guest assistant, commands, notifications, announcements, mini app), rotate tokens and send a draft broadcast as an announcement through chosen bots. Every change needs a step-up code; edits on a bot card are kept as a draft until "Save changes".
- lms: course "Who can see" tab and a per-lesson access dialog (public, signed in, students, chosen groups and users; hidden or locked), lock badges on cards, the outline and the syllabus, an "Access saved" toast, and a locked-lesson notice with the course lead as contact.
- Legal: documents to accept in a consent gate on every app, a data export (with step-up code) and an account erasure request; admin pages to edit and publish documents and review erasures.
- Admin: server migration page, a maintenance banner in every app, group delete, a library metadata backfill button, and a lyceum logo upload in the platform settings (png, jpeg or webp up to 1 MiB).
- sp: my group page with photos (students can opt out), settings groups, onboarding (selfie, certificates) and a product tour, ПК/ИК control periods in the timetable, EMIS-like student screens, a student card error state and the lyceum logo uploaded by administrators (the `LYCEUM_LOGO` runtime setting is removed).
- Assistant: "Connect my AI" dialog, quick AI questions, and a notice when a chat continues in Telegram.
- Library: reading lists (pinned and ordered by librarians), catalogue search and reader markup.
- lms: public courses for guests and course outlines grouped by section.
- SEO: sitemaps, robots and indexing metadata for the public apps.
- Forms show server field errors; sign-in refreshes only on session 401s and avoids redirect loops.

### Changed

- sp: the student group can be unset (`profile.group` is `null`); the account card says so and the rating book falls back to "-".
- The phone More sheet is non-modal: a tap outside closes it and reaches the page.

### Fixed

- lms: a course the student cannot open shows an error state instead of an endless skeleton and repeated requests.
- Admin: a wrong step-up code on the Bots page shows its own message instead of a generic error.

## [1.5.1] - 2026-11-14

- id: connectors and the consent screen name the teacher MCP server and the universal `app` server; scopes of `app` (`teacher:marks:write`) reuse the hints of their source server.

## [1.5.0] - 2026-11-14

- sp: honours page (red diploma, gold and silver medals with the blocking marks), mark planner shows the ways to reach a grade, and a Rating book (PDF) button on the grades page.
- id: First login to EMIS asks for the date of birth with a calendar picker (month and year dropdowns) instead of a typed date.
- id: a step-up code that could not be delivered shows a translated error instead of a silent success.
- Faster first load: the KaTeX stylesheet and the QR code renderer load only on the pages that use them.
- Share app: public student card page `/ai/card/?t=<token>` with photo, details and a validity countdown; an expired code shows a clear message.
- Admin: login cues can be selected in bulk (mobile cards and table) to delete, copy or export as CSV; the page and its menu item disappear when the backend switches cues off.
- id: the "pick your name" cue path shows only when the backend enables login cues (`/v1/public/client-config`).
- Personal tokens and entrance devices link to their documentation; the links come from the backend configuration.
- Admin: honours rules in the platform settings (red diploma, gold and silver medals, medal certificate serials), each rule with a switch and the limits of 4s from 0 to 20.
- sp: identity header on the dashboard (photo, name, group, course) that compacts on scroll and opens a student card sheet with a self-renewing QR; Homework by date with a Monday–Friday strip; the homework widget shows the week; Today lessons shows the next study day when today is over.
- UX review fixes: date of birth can also be typed (DD.MM.YYYY) and the calendar follows the UI language; login cues bulk delete in chunks of 500, copies name and group, hides actions when switched off; checkbox shows an indeterminate state; honours rules validate only enabled rules and flag duplicate serials; the dashboard header, today's lessons, homework day filter, student card and rating book button handle loading, errors and the Telegram mini app; the share card counts down by server time; docs links say they open in a new tab.
- The web image refreshes Alpine packages for the libxslt CVE-2026-125350 fix.

### Known issues

- The student card QR shows an empty box until its renderer loads.
- If `/v1/public/client-config` fails, the register page keeps a blank space where the cue action would be.

## [1.4.0] - 2026-11-11

### Added

- Homework: students hand in files (with an optional comment) on a homework card, see whether it was handed in on time, replace or withdraw it; teachers see who handed in, who was late and who is missing on the lesson page, with links to the files.
- Registration: every ending (done screen, welcome, Telegram mini app) shows the new login highlighted with a copy button and a hint that it or the EMIS ID signs in.
- Landing: language switcher with flags in the header, a note for prospective students and parents (unofficial bot, official support @ihtsupport), a section on connecting ChatGPT, Claude and other MCP assistants, a chapter rail and animated backgrounds; the Uzbek copy uses the new Latin alphabet.

### Changed

- Landing: switching devices morphs one device shell on a spring (as on cloudlet.dev) instead of remounting it; mobile layouts tightened; the copy no longer mentions parents of students.

## [1.3.0] - 2026-11-11

1.2.1 was not released for the web; its changes ship in 1.3.0.

### Added

- Notebooks: the slide deck viewer draws the new layouts (stats, timeline, comparison, image left or right, full image) with the picture credit linking to its source, and a generating deck shows its stage (planning, researching, images, designing).
- Landing: a device switcher (phone, tablet, laptop, foldable) under the hero; the default is detected from the visitor's device after load, and the hero preview shows the matching screen.
- Admin: the role editor treats teachers as LMS administrators by default.

### Changed

- Landing: full rework with a compacting pill header, a scroll-driven hero, device mockups of the real product UI (dashboard, timetable, marks, AI notebooks, journal, library, LMS, Telegram bot, excuses), reveal-on-scroll and a sign-in call to action in uz, ru and en. The old screenshots were removed.
- Admin: the Vault unseal page sends the key share only, without a confirmation code.
- admin.iht and iht.id: new favicon, app icons and sidebar logo.
- iht.id: sign-in and registration use a split layout with a campus photo and the lyceum motto on the right (hidden below `lg`); the "I don't remember my EMIS ID" and "never logged into EMIS" actions are now secondary and link style.

## [1.2.0] - 2026-11-10

### Added

- Admin: upload login cues from a CSV, TSV or TXT file; a Vault unseal page; entrance devices (keys shown once, revocation, 7-day call log).
- Share: visualizations of guest bot answers (`g-` slugs); opened as a Telegram Mini App, the view calls `ready()` and expands.
- iht.id: personal API tokens with expiry, revocation and last use; the account pages also appear in my.iht under the profile.
- Face photos: students upload their own in the profile unless a curator or administrator set one; curators manage their students' photos.
- Excuses: students request excuses with documents and a message thread; curators approve, reject, revoke and create exclusions; excused lessons are locked in the journal.
- Onboarding tour, a floating assistant and an app-map search in my.iht and the staff app.
- my.iht dashboard: an even grid with drag to reorder in edit mode, new library and recent notebook widgets, a full-width size, and the same loading, empty and error states on every card; one column on phones.
- Admin: a banner when Vault is sealed, linking to the unseal page; administrators see students' face photos.

### Changed

- Timetable, journal and attendance use the backend's single `excused` flag.
- READMEs: unified banners and current screenshots.

### Fixed

- Landing: brand placeholders (`{orgAlias}`, `{appMy}`) were shown as message keys.
- iht.id registration: the long "never logged into EMIS" button no longer clips its text.

### Known issues

- Dashboard: homework and flash card widgets show empty-state text instead of 0; the library widget shows the reading shelf without due dates.

## [1.1.1] - 2026-11-06

### Added

- First-time EMIS registration, a required Telegram step and a form to change the EMIS password.

### Changed

- The name picker is now a prominent button above the EMIS form, with clearer wording; the welcome screen has icons.

## [1.1.0] - 2026-11-06

- Sharing: share a notebook or file by sign-in link or with named people, chat read-only in a private thread on your own limits, copy a shared notebook, attach one as live base materials.

### Added

- Certificate files open in the system browser from the Telegram mini app.
- The Test workflow also runs on pushes to `main`.
- One share menu for files that says which link is public and which requires sign-in.
- Connectors page: accept or decline new MCP permissions without Telegram, and see or stop your media links.
- Flash cards: merge sets, per-card statistics, restart a study session and set settings.
- Staff certificate statistics by a type's starred field, with an average when that field is a number.
- Lesson time blocks per weekday, Saturday and Sunday included, in the timetable editor.
- MCP: Gemini setup with OAuth in the connector wizard, the connector activity page, and a page that opens media links.
- Refreshed student pages: today, timetable, grades, homework, subjects, lessons, files, notebooks and my group.
- `release` project skill: local CI, changelog, tagging, and image builds.
- Bottom bar in the ID app, and a platforms section in the "More" sheet.
- Telegram theme and safe areas in the LMS and library mini apps.
- A way back to the home page on the open source packages page.

### Changed

- Staff timetable: when a period has different times on different days, each lesson shows its own time.
- Files look and behave the same across apps: one row, type icons, size format, preview and download. In the Telegram mini app, downloads open in the system browser.
- Navigation uses one icon and one name per destination across apps, and "More" lights up on pages without a tab.
- Telegram's Back button replaces the shell's history buttons in the mini app, and links to other apps leave through Telegram.

### Known issues

- Telegram behaviour has not been checked on a real device, and Gemini sign-in has not been tried against the real service.
- MCP media links work as bearer links for 5 hours.

## [1.0.18] - 2026-11-05

### Added

- Tests that the stored answer replaces streamed text after a normal finish, an approval wait and an error.

## [1.0.17] - 2026-11-04

### Added

- Shell: logo toggle, floating controls and platform menu.
- Assistant: reworked panel, projects and "Connect my AI".
- Flash cards: add questions with AI inside a set.
- Student: grade tabs, homework autosave, calendar and files.
- Staff: lesson pop-ups.
- Admin: student photos with camera and group export.
- LMS: path URLs and a unified course page.
- Licence section and packages page, and one brand config with generated assets.

### Security

- Patched and pinned the base images, updated fast-uri and happy-dom, and fixed a ReDoS in the OpenUI text check.

### Fixed

- nginx moved to 1.30.1, and the vendored corpus is kept out of oxfmt.
