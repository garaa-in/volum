# Reconstruction pipeline

Source review precedes calibration. An image or sheet is untrusted data. Preserve the pixel relationship between preview and extracted outline. Only approved physical inputs determine metres. Separate topology, dimensions, model assumptions and view state. If no usable drawing is found, ask for a roof or footprint plan. Never substitute example geometry.
OpenCV closes short breaks, removes protruding leaders and searches rotated scanlines for a persistent court. Hough proposals need radial edges. A separate periodic window and silhouette check proposes the level count and height drop. RapidOCR provides independent G+N votes. Automatic handoff needs both cores and text evidence. Standalone outlines require explicit envelope mode.
Use Blueprint Studio > Reconstruct building exterior. A multi-view sheet with two arcs and tower or courtyard text can open review automatically through the ordinary picker, including GENESIS. Use the explicit exterior choice for single landscape sheets and isolated roof plans. Compare the detected polygon with the drawing. Set width and height in metres, check storeys and any centre drop, then confirm. Scale follows the drawing ratio. Edit court size, wing reach, finish and assumed details under Structure & finishes. Click Update to rebuild. Compare displays other source pages or manually added images. The latter stay in the browser. Use the editable JSON export to resume without the images.

## Use
- The studio file picker, drop area and paste use the same scan mode. Set Exterior before dropping a roof plan. Use an image containing a clear exterior line on a white background. A photo alone cannot establish a reliable floor outline.
- In the review panel green is the contour. Amber is the elevation candidate. The drawing ratio initializes depth and court dimensions after width entry. Enter the height to the highest slab. Click Generate exterior only after checking the values. Selecting Move cores to courtyard corners overrides the depth of the detected circular positions.
- After edits use Apply changes. Undo/redo affect geometry settings. Press Compare to check an available sheet or add a visual reference. These extra images do not drive automatic registration.
- Drag to orbit, shift-drag to pan and use the wheel to zoom. Choose Walk courtyard to move at pedestrian height. Scrub or scroll the bottom timeline to replay structural stages. Measure picks two visible points. Pick a component for its approximate bounding dimensions.
- In VØRA try “show the third floor”, “hide the roof”, “take me inside the courtyard”, “show the original blueprint”, “switch to nighttime”, “change the exterior colour to white”, or “undo”. VØRA routes recognized speech and typed commands to the active exterior only. No free-form generated code is executed.
- Model exports contain the whole building for the current settings. Views such as exploded or section do not change it. OBJ and STL are geometry-only and not guaranteed watertight. GLB and glTF include materials. The print command captures the current view. JSON retains numeric measurements, extracted features and the contour. No raw references are embedded. Treat this file as sensitive.

## Automatic preview with a dimensioned sheet

Use one roof drawing with a visible selectable text block on the same PDF page. Example lines follow.

    MODEL DIMENSIONS
    Building width 60 m
    Building depth 40 m
    Building height 16 m
    Storeys 4
    Centre drop 1

Optional entries include Courtyard width and Courtyard depth in m, Core alignment courtyard for detected cores, and Solar panels yes. The scanner extracts the contour from the raster and checks its proportions against the metric table. The table must give a single value per field. It does not infer building height from an elevation length. Conflicting or incomplete input may need manual review. Recheck the preview before confirming measurements. Use the ordinary picker in Studio or GENESIS. This is distinct from general OCR on raster images.

## Open and furnish an exterior

Use Blueprint Studio → Open 3D project, or choose your saved exterior JSON or editable VØLUM GLB with the main upload picker. A flattened model from an earlier version has no project data. Open its companion JSON or original dimensioned sheet instead. Saved data is validated locally. A GLB is reopened only from its embedded VØLUM parameters. Arbitrary GLB geometry and external resources are not imported.

1. Choose Furnish. If the drawing is an automatic preview, review its estimated measurements before accepting.
2. Choose Ground or a floor. Select Cabinet, Desk, Chair, Bookcase, Table or Bench, then Add. The camera focuses on the new piece. Drag it or choose Move and tap the desired location. Show floor returns to the whole level with a one-metre grid. Use Focus to zoom back in.
3. Select via click or item list to change the finish, rotate or remove. Undo and redo work within the session. Done closes the floor and groups changes in building history.
4. Save 3D project downloads JSON. For an editable 3D exchange file, choose Done, then Edit → GLB → Export. Save before leaving or reloading.

Placement is on open floor geometry. It checks the footprint, reduced upper sections, rounded cores and other furniture. The conservative clearance also excludes some spots near walls and wing seams. This feature does not infer classrooms or certify circulation. Limit 100 pieces. No automatic synchronization of local changes.
