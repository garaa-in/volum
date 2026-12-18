# VØLUM building demo

1. Open [VØLUM](https://volum-residential.onrender.com) and select **Try two floors**. In Blueprint Studio the same example is **Try a two-floor home**.
2. For each drawing check the highlighted width against the sheet. Use its printed width or enter **Building width**, choose the unit, set the width and review rooms. Correct room names and openings. Tick the confirmation and select **Confirm this floor**.
3. In **Align floors**, compare the two outlines. Set offsets in metres, rotate, or mark two matching points. Confirm to see both floors. Try **Explode**, then choose **L1 · First** and **Walk**. Change floors with the picker. There is no stair connection.
4. Exit Walk. Select **Live in It**. Read the labels or expand **All room readings**. Example values and shading are fictional. In Measured, enter a room reading in °C. A blank field means no reading.
5. Pick a room and occupant. Expand **Compare daily routes**, select a start and alternative destination, compare and replay. On the duplex PDF try Room 1 to STAIR and Room 3. Switch to the step-free profile and compare again. Only the route to Room 3 should remain available.
6. Use **Save plans** to keep reviewed geometry inputs, page assignments, alignment and manual readings. Reopen from **Multiple floors or saved plans**. The file omits source images and later workspace geometry edits. Use **Building GLB** for combined architectural geometry. PNG 8K is an on-demand render on compatible GPUs.

## Other drawings

Choose drawings under **Multiple floors or saved plans**. Use one PDF (up to 20 pages) or two to three images together. Assign Ground and First, optionally Second. Leave other sheets excluded. The service handles one level at a time. A retry keeps previously confirmed levels until cancellation or reload. Use Quick for clean sheets or Fastest to skip OCR when you know the width. Use Detailed and manual corrections for difficult scans. Every mode requires review.

## Scope and reproduction

- Floors are independently validated projects in an aligned assembly. Elevations accumulate wall heights and a 0.12 m illustrative slab. Floor ordering and topology changes require rechecking readings and alignment.
- Route lengths follow sampled clear paths through detected doors on one floor. A step-free profile excludes stair-labelled rooms. This does not verify accessibility, slopes, turning space or door states. Bends around obstacles may be missed. The comparison uses two destinations and illustrative shading at the same hour. It does not compare different building revisions.
- Manual readings use entered values and time of entry. Example profiles use assumed comfort bands. They do not measure body temperature or run weather simulation.
- Start the local service with `.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --port 8916`. In another PowerShell run `python -X utf8 tests/building.py`, `python -X utf8 tests/building_recovery.py`, `python -X utf8 tests/bungalow.py` and `python -X utf8 tests/comfort.py` with Playwright and Chrome/Edge installed. Use `.\.venv\Scripts\python.exe -m pytest -q` for backend checks.
- For a PDF upload check, combine the synthetic sheets duplex-0, apartment-0 and duplex-1 from frontend/sheets into one PDF in that order. Assign the first and last pages to Ground and First respectively. Verify eight and nine rooms in Quick, offset the upper drawing by 1.5 m and reopen saved plans. Only use original synthetic fixtures for hosted tests.