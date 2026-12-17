# VØLUM GENESIS

The hosted app has two independent workspaces. Use **Genesis** for objects and **Blueprint Studio** for residential plans. No account is needed for basic conversion. The home models are interactive demonstrations and never supply upload geometry.

## From a drawing to a solid

1. Open Genesis and choose an example or supply your own drawing. Drop, paste, browse or use the mobile camera file picker. Crop out borders and title blocks. Choose one PDF page from a document of at most 20 pages. Keep scale and front direction consistent.
2. For multiple views select up to four separate files together. Assign one front or section and complementary top, left or right views. Ignore extra sheets. Check each profile width. Enter a known width in millimetres to override a view's scale and derive its height from the aspect ratio. Changes to source roles, widths and engine restart interpretation and clear edit history.
3. Inspect extracted outlines, including internal loops. Remove stray components or cutouts. Select a construction. For a circular section choose sphere, cylinder, disc, cone or torus explicitly. For a bore, include a containing boundary. Choose extrusion for profiles with holes. Supply missing dimensions. Unscaled assemblies also need review of component offsets. Sketch mode is approximate.
4. Generate and review **Validation**. Dimensions in the workspace are mm. JSON, Three.js and glTF use metres. X points right, Y up, Z towards the front observer. An input raster uses downward-positive image Y until conversion. The kernel works in mm. Through drills run along Z. Revolution uses the profile's left edge as axis.
5. Shift-click components to edit finish together. Set XYZ offsets, optional snap spacing, Z rotation and sizes, then apply. Union, subtraction from the first part and intersection use list order. Explode and isolate affect the assembly preview only. Measure picks two surface points. The section plane clips the display without splitting the solid.
6. Try “Show me the top view”, “Set diameter to 50 mm”, “Show a cross-section”, “Select the fourth component”, “Make the object transparent”, “Separate the components”, “Compare the model” and “Export this model as STL”. For a pattern, enter drill diameter and pitch circle diameter under Placement & machining, then ask “Create four equally spaced holes”. Use Undo after an applied edit. Browser speech depends on permissions and the browser's recognition service. Text works independently.
7. Export before refreshing. Mesh exports use the assembled geometry. STL and OBJ are in mm. GLB and glTF are in m. JSON stores parameters and contours, not browser history. SVG, PNG and PDF contain four projected silhouettes with overall dimensions. DXF contains only the front profile. Validate tolerances, wall thickness, clearance and printability independently.

## Components and data flow

- FastAPI assembles the hosted shell from the preserved offline page, studio and GENESIS assets. POST /api/blueprints/analyze?engine=genesis&page=1 accepts raw bytes. GET /api/jobs/{id} reports worker stages and returns the result to the owner. Default engine remains architecture.
- backend/app/worker.py decodes images and rasterizes PDF with PDFium. backend/app/genesis.py extracts contours with OpenCV and Shapely, reads dimension labels using RapidOCR or vector text and matches unit-bearing annotations. DefusedXML and svg.path read a restricted path vocabulary. Curves are sampled. ASCII DXF accepts LINE, ARC, CIRCLE, unbulged LWPOLYLINE, TEXT and MTEXT. Flatten transforms, blocks, external references, styles and other unsupported entities first.
- Version 1 observations include category, scale, features, text hints, dimensions, ambiguity, view and nested XY loops. Classification uses geometry and keywords. It can miss labels or confuse annotations and features. Recognized raster floor plans are handed to the wall review engine. Choose Blueprint Studio directly for architectural sheets when auto mode misses. The residential segmentation network is separate.
- frontend/genesis/app.js builds a reviewed part list, stores editable operations and delegates to kernel.js in a disposable worker. The kernel uses Manifold WebAssembly to intersect centred orthographic extrusions. Shared dimensions have a 1% consistency tolerance with 0.001 mm minimum. The result is a visual hull. Different real objects can share it.
- Checks cover positive volume, mesh status, finite coordinates, bounds, triangle counts, component intersections and per-part overlap of projected area with the processed front profile before assembly transforms. Overlap is intersection over union, not probability. Edited or missing features still need review. No fitted confidence scores.
- frontend/vora.js and the GENESIS action registry use allowlisted intents, typed values, context checks, sequential operations and actual rebuilds. No hosted language model is needed for these actions. The separate training experiment is never consulted by production.
- scripts/genesis_samples.py produces the 12 object source sheets in samples.json. The other five entries cover three residential projects including three townhouse levels. Object sheets use the upload pipeline. Home demos are constructed independently in hero.js.

## Coverage

| Status | Scope |
| --- | --- |
| Implemented | Guest analysis, profile cleanup, width calibration, missing-value prompts, dimensioned sphere, cone, cylinder, hollow and irregular extrusions, torus, pyramid, revolve, drilling, patterns, Boolean operations, component placement, scene editing, assisted commands, validation and nine export formats |
| Partial | Single-outline multiview fusion, scaled-profile lofts, straight twisted sweeps, rounded or bevelled profile corners, silhouette comparison, stepped and mechanical outlines, layered product assemblies, approximate sketch extrusion, sectional profile as a front view, floor-by-floor architectural stacks |
| Pending | Automatic feature correspondence in complex sheets, rear-view constraints, hidden internal features, arbitrary sweeps and edge fillets, manufacturing constraints and tolerances, semantic joints, arbitrary freeform recovery, full commercial building interpretation, cross-floor navigation, model parameter import and persistence, STEP/B-rep and dimensioned sectional sheets |

## Technology choices

The original FastAPI, Three.js, OpenCV, NumPy, RapidOCR, ONNX, PDFium and Shapely stack handles input and display. This avoids a second OCR engine or PDF runtime. Local Windows application control blocked native CAD dependencies. The release uses a limited DXF reader and the browser build of [Manifold](https://github.com/elalish/manifold) from manifold-3d 4.0.0 with its [license](../frontend/genesis/LICENSE). This keeps CSG off the free server.

[CadQuery](https://github.com/CadQuery/cadquery) uses an OpenCascade stack and is a candidate for exact solids in a separate environment. [Ortho2CAD](https://github.com/AdityaJoglekar/Ortho2CAD) targets orthographic reasoning, but a usable repository license was not verified. [TripoSR](https://github.com/VAST-AI-Research/TripoSR) targets single-image reconstruction. Its approximate output alone does not establish dimensions. None of those three projects, their weights or a PyTorch runtime are bundled. Recheck licensing, hardware and model quality before adoption.

## Security review

- Hosted sessions use origin checks and a same-site HTTP-only cookie for guest analysis. Job IDs are owner scoped. Cloud writes stay behind authentication. No new environment credentials, external AI calls or database objects.
- Limits include 10 MiB requests, 512,000-byte vectors, type/signature checks, bounded image decoding, 20 PDF pages, restricted SVG nodes and no DTD or resource resolution. The server parses drawing data without displaying uploaded SVG markup. Worker logs record stages. Temporary analysis stays in memory and expires on subsequent access after 15 minutes or earlier on eviction or restart.
- One analysis runs at a time. Cloud guests get four files per minute per session. Each view counts. CPU and processing time are bounded. A separate geometry worker times out after 14 seconds, with 32 parts and 120,000 aggregate triangles maximum. The WebAssembly permission applies to that worker.
- Residual risks include OCR mistakes, maliciously complex inputs, per-session limits that cannot stop distributed abuse, legacy inline script permissions and shared free-service capacity. This was a focused code and regression review. No independent penetration test, dependency audit or deployment-scale load test. The hosted bundle excludes music. The original offline source in the public repository still embeds the pre-existing track. Review distribution rights separately.

## Reproduce

See [setup](../README.md) and [test record](../TEST_REPORT.md). Run scripts/train_profiles.py --n 12 --seed 42 with the project Python to generate paired front/top PNGs and feature specifications in .cache/profile-lab. The five classes are sphere, cylinder, box, flange and gear. Clean, rotated/noisy and distorted variants of each unique parameter set remain together. Split assignment rejects duplicate specification hashes. The NumPy nearest-neighbour classifier chooses k using validation data. Reported performance measures only synthetic classification. Use a fresh output directory for other seeds and never commit generated data or weights.
