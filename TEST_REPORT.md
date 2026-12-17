# Verification log
2026-12-17 • Phase 0. Both backups hash E183A5881D88EB1BEBF055001500F02E598ED2AD19BB5E76C69EFF08C2C81845. GitHub CLI verified account and PRIVATE visibility. No backend, AI or deployment test yet.
Phase 1 • python -m pytest -q passed 2 tests covering health, PNG polling, separate local sessions, origin, limits, invalid format and JPEG/PDF decode. Starlette warns about future TestClient migration. Timeout and cloud path untested.
Phase 2 • pytest -s 3 passed. CPU Windows Python 3.11.9, 800x600, 1.64–1.98 s per nonblank page after dependencies loaded, peak process 322 MiB. Rectangle 4 walls, L 6, apartment 5 with model window and heuristic door. OCR read KITCHEN and 6.00 m. Blank no walls. Fixed OpenCV 5 Hough output shape and empty arrays. See docs/MODELS.md.
Geometry test passed after correcting constrained placement search. Checked rectangle area 24 m², L area 18.8 m², doubled dimensions 75.2 m², T intersections, opening width, invalid opening, duplicate lines and disconnected bounds.
Chrome Playwright tests/browser.py passed. PNG produced 6 wall L footprint, 18.7787 m² at 6 m calibration. PDF apartment gave 5 walls, 2 rooms, 1 window and 1 door. L cutout excluded from collision floor. Mobile viewport 390, document 390. No page errors. tests/test_projects.py passed create/validate/get/patch/export and local session separation. Drag and paste untested.
Browser initial replay test failed due to view switch cancelling playback, fixed order and reran successfully. Verified visible replay, wall vs doorway passability, walk mode at 1.68 m, WASD input, exit and walnut floor command. No GPU timing or user-scanned tests.
Supabase migration applied after empty-schema inspection. RLS confirmed on 5 tables. SQL transaction created and rolled back two synthetic identities, verified 2 snapshots after update and second identity saw only own project. Bucket private, 10 MiB. pytest tests/test_cloud.py tests/test_projects.py passed. No real email sign-in tested.
Chrome exported JSON v1, GLB v2 (683664 bytes, length/JSON chunks, mesh and accessor metadata), PNG preview and comparison decoded by Pillow, text report, OBJ vertices and faces. No third-party DCC import test. pip check passed. Three r128 exporter sourced upstream with MIT notice.
Full local suite 6 passed, 1 Starlette deprecation warning. Private GitHub verified, tracked paths exclude .env, uploads, credentials, weights, storage and backups. See docs/RELEASE.md for review scope. No claim of full security audit.
Chrome apartment test succeeded on near-window sofa, size change to 80%, replacement with chair, JSON, GLB (762548 bytes), PNG, OBJ and report. Launcher server started, opened target captured in test, /health local with segmentation true, HTML includes studio.js. Linux package metadata found target wheels. Remote deployment failed with Render 400 unfetchable private repo, verified main, render.yaml and scripts/render_build.sh via gh. No remote upload tested.
python tests/review_browser.py passed JPEG ClipboardEvent paste, recognized KITCHEN, two-point 6 m calibration, room rename, blank JPEG DataTransfer drop rejection, no page errors. After output validation added, pytest 6 passed with one deprecation warning. Running loopback smoke /health local segmentation true, real PNG analysis → confirmed v1 apartment (5 walls, 2 rooms, 1 window, 1 door, 1 furnishing) → exact JSON export equality. No hosted URL tested. Automatic approval blocked a hidden background server launch. Standard foreground loopback launch succeeded.
After connector installation: verified clean main at 55e1443, private repo and remote render.yaml. Render service list had no VØLUM service. Free web-service creation returned HTTP 400 for unfetchable https://github.com/garaa-in/volum. No deployment ID or public URL issued.

Render live commit 4e1d199. HTTPS health, home, studio script, settings, auth settings all 200. Cloud segmentation file present. Guest upload 401. Chrome sign-in and drop controls visible without page errors. Five synthetic PNGs validated locally, three-room fixture corrected to avoid junction overlap. No signed-in cloud inference test.
node tests/vora-core.cjs passed after supplying missing scene mock. Tested scrolling, ambiguity, failed planner and disallowed action. No hosted language model enabled.
Chrome: typed Scroll down executed. Permission denied handled. Unsupported browser fell back to local/typed. Panel fit 375px. Local Whisper Tiny transcribed synthetic Show the living room correctly via loopback API in 12.71 s including interpreter and model startup. No real microphone or audible reply test.
python tests/vora_browser.py scene passed on Chrome after fixing texture initialization, walk entry clearance and floor parser. All 12 requested commands exercised. Verified 1 m forward, five actions in one transaction and single undo, rollback on ambiguous chair, reload walnut, X-ray and two Hinglish inputs. 24 warm zoom commands p95 0.1 ms (timer resolution, CPU only), five actions 32.3 ms, cold project open 138.7 ms, forward with camera animation 1262.5 ms. pytest tests/test_projects.py tests/test_cloud.py passed with version fields, local ownership and signed-out cloud access.
6 pytest tests passed. Browser suite passed L PNG and PDF apartment conversion, VØRA lights on generated rooms and undo, GLB, JSON, OBJ, report, comparison, viewport PNG. Repeat VØRA suite passed including all 12 actions and grouping, 26.3 ms for compound, 57.2 ms opening, 14–18 ms furniture edits, walk 1294 ms. Node registry passed.
Render deploy dep-dchegmuq1p3s73ah8r10 reached live. HTTPS 200, cloud health OK, same-origin mic permitted. Chrome live typed commands opened sample, focused living room, placed table, changed to walnut, lit ceiling, undid it and reported sign-in required on save. No page errors. tests/voice_loopback.py synthetic Chrome microphone to Whisper to room focus passed. 11716 ms recording and local transcription, 0.9 ms plan, 30.2 ms execution, 31.3 ms total after transcript. No physical microphone test, hosted audio recognition, audible playback, or signed-in cloud version round trip.
Chrome with updated studio.js verified clear uploader, collapsed account access and explicit open.
Unmodified live HTTPS site in Chrome passed Studio and Projects visibility checks.
4 tests passed for upload, projects and guest cloud routes. Guest generation does not persist projects on server.
0fc16e4 guest Chrome PNG and dropped JPEG produced 2 rooms. PDF 502. New code passed pytest (6) and tests/browser.py including L PNG, PDF, exports and mobile.
Live 73ba68d PDF and pasted PNG passed in fresh Chrome after deployment. During deploy a previous session expired. Local tests/guest_flow.py passed PNG, JPEG drop, PDF, paste and scene checks after correcting light green parser. vora_browser.py scene and node tests/vora-core.cjs passed. Chrome LanguageModel unavailable.

## Synthetic residential sheets
Local tests/check_sheets.py via the isolated decoder, U-Net, OCR and Plan generation. PNG and PDF returned matching counts. Counts are proposals, not verified opening or label accuracy. Earlier aligned partitions across the central corridor created extra rooms. Revised those drawings with staggered partitions. Review parallel breaks manually on similar real drawings.

Sheet | Rooms | Expected | Walls | Doors | Windows | OCR strings
---|---|---|---|---|---|---
apartment-0.pdf | 8 | 8 | 11 | 8 | 7 | 20
duplex-0.pdf | 8 | 8 | 11 | 11 | 3 | 16
duplex-1.pdf | 9 | 9 | 12 | 11 | 3 | 22
villa-0.pdf | 12 | 12 | 20 | 12 | 8 | 6
ell-0.pdf | 8 | 8 | 12 | 8 | 6 | 7
bungalow-0.pdf | 8 | 8 | 11 | 13 | 2 | 18
bungalow-1.pdf | 7 | 7 | 10 | 11 | 1 | 16
urban-0.pdf | 8 | 8 | 11 | 11 | 1 | 21
townhouse-0.pdf | 6 | 6 | 10 | 7 | 3 | 12
townhouse-1.pdf | 6 | 6 | 9 | 6 | 3 | 18
townhouse-2.pdf | 6 | 6 | 9 | 7 | 1 | 14
penthouse-0.pdf | 10 | 10 | 17 | 10 | 7 | 11
7 pytest tests, registry and local Chrome assistant passed. Gallery converted all sheets. Stack test initially targeted penthouse then read hidden text. Corrected test passed townhouse stack, switch and bed upstairs. Synthetic audio originally transcribed at table. Narrow parser fix passed local Whisper on generated PNG (8s). No real mic or installed language model tested.
Render ce79924 Chrome tests/gallery.py first apartment 14 m eight rooms, tests/guest_flow.py PNG, JPEG drop, PDF and paste all generated reviewed models with neural segmentation. Vora furniture, chair set, roof, paint, ordinal, undo and walk passed on generated PNG. tests/voice_events.py local and live passed stub transcript deduplication, invalid signature recovery and width checks at 390/768. Physical microphone, on-device LLM and cloud account round-trip not tested.
