# VØLUM — Any drawing. Any dimension.

[Open VØLUM](https://volum-residential.onrender.com) · [GENESIS guide and limitations](docs/GENESIS.md) · [Verification](TEST_REPORT.md)

**GENESIS** turns reviewed profiles and aligned views into editable solids. **Blueprint Studio** reconstructs residential floor plans. Both workflows accept guest uploads. Use the running website for these engines. Opening the offline HTML launches the original browser editor.

## Try an object
1. Open Genesis. Upload a drawing or choose Flange from Example drawings. Select multiple files together for front, top and side views.
2. Check the extracted contours. Correct the view labels and widths. Use millimetres. Choose a construction and supply missing depth. Unlabelled circles require clarification.
3. Choose Generate 3D. Drag to orbit, Shift-drag to pan, scroll or pinch to zoom. Select components, adjust dimensions or placement and apply. Try VØRA with “Show the top view” or “Make the object transparent”.
4. Inspect Validation before downloading. Save parameters as JSON and the mesh in your preferred format before refreshing. GENESIS does not persist the workspace or import its parameter JSON yet.

## Start locally on this PC
Double-click **Start-VOLUM.cmd**. Leave its window open while working and press Ctrl+C to stop. Alternatively run the server command below, then visit http://127.0.0.1:8000. Opening index.html directly runs the original browser-only tools without the Python conversion engine. VOLUM.html is a local convenience copy. The original local edition includes music. The hosted page strips the track.

## New checkout
Python 3.11, Git and internet for package and model setup. Windows PowerShell from the repository root

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt -r model-requirements.txt
.\.venv\Scripts\python scripts/convert.py
.\.venv\Scripts\python -m pytest -q
.\.venv\Scripts\python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

On Linux use .venv/bin/python and the headless build strategy in scripts/render_build.sh. ONNX setup downloads approximately 98 MB into ignored weights and checks SHA-256. If omitted, CPU line extraction can still propose walls. See docs/MODELS.md for model source, rights and limits. The exporter is Three.js r128, MIT, see frontend/THREE-LICENSE.txt.

## Convert a floor plan
1. Open Blueprint Studio. Upload, drop or paste a clean PNG/JPEG, or upload a one-page PDF. One floor, 10 MiB, at most 16 megapixels for images. Allow room around the perimeter. Keep uploads private.
2. Read the proposals. Olive lines mark walls. Amber and blue indicate possible doors and windows. Select a line, move a joint, remove or draw walls and set widths and centres. Gaps can be wrong. OCR labels are suggestions.
3. Enter a known distance in m or ft. Choose Calibrate and click two points, or match the full width or depth between outer wall centre lines. The grid scale refers to the normalized 900 × 560 preview. Check all other dimensions in metres.
4. Review rooms. Correct names, choose finishes, set ceiling and opening heights and optionally request furniture. Project notes are stored as text. Confirm and generate. Construction is illustrative, never certified. Inspect, walk, save or export from the workspace. Local edits use browser storage. Download JSON for a portable record. Local API job results and project cache are temporary.
5. No sign-up is required to convert. Guest projects are temporary. Export before refreshing. Private storage and cloud saves require authenticated access.

## Verification and scope
python tests/browser.py uses system Python with Pillow, Playwright and installed Chrome, plus the server virtual environment. It launches a local test process. python -m tests.bench in the virtual environment prints synthetic results. See TEST_REPORT.md for actual evidence. Real plans may require substantial correction. Angled automatic extraction, floor holes, automatic stair connections, arbitrary language interpretation and certified engineering/CAD/BIM output are outside this implementation.

## Handoff
Read AGENTS.md, PROJECT_CONTEXT.md, PROGRESS.md and NEXT_STEPS.md, then DEPLOYMENT.md. Never deploy VOLUM_MODE=local. No paid services. The hosted edition removes the music track. Check licensing before commercial use.
VØRA is available in the HTTP studio and homepage. See [voice and text commands](docs/VORA.md).

## Guest demo and synthetic drawings

Open Blueprint Studio. Choose a sheet under Sample plans or set a PDF page (1–20) before dropping a file. Published examples come from scripts/draw_samples.py (ReportLab and pypdfium2) and run through the same upload, analysis and validation routes. Sample widths are printed centre-line distances. For your own plan, calibrate with a known dimension. Check every wall and opening before Review rooms. Rename rooms, check the confirmation box and generate. A guest session is temporary. Export before reload.

Try “Name room 1 living room”, “Add a table in the living room”, “Move it slightly left”, “Change it to dark wood”, “Add four chairs around it”. Placement needs clear space. Say “Undo” to reverse a change. The Add button exposes the furniture list for “Select the fourth item”. Chrome browser speech may use a browser service. An installed LanguageModel is optional for unsupported phrasing. No paid API or automatic model download. Local Whisper requires the existing verified local setup.

For a townhouse generate L0, open Floors in Properties and confirm alignment for Ground. Repeat with distinct L1 and L2 sheets, assigning First and Second. X/Z offsets locate the minimum plan coordinates relative to a common origin. Confirm offsets from actual references. Select any assigned level, then Stack or Explode. Assemblies last only this session. Each floor has independent saving, export, editing and walking. No stair traversal. Outdoor and stair labels remain annotations, not structural or pool designs.
