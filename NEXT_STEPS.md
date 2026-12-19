Verify deployed guest upload and generation in Chrome.
Retest PDF and paste on Render, then Vora edits on numbered rooms.
Connect optional on-device planner, then generate and test synthetic sheets.
Check Render deployment then run tests/gallery.py and tests/guest_flow.py with VOLUM_TEST_URL set to HTTPS origin.
Next run python -X utf8 tests/guest_flow.py against local server on port 8916 with an installed Chrome LanguageModel and add unknown-phrase planner assertions in tests/vora-core.cjs. Separately test live mic with consent.
Verify deployment with $env:VOLUM_TEST_URL="https://volum-residential.onrender.com"; python -X utf8 tests/bungalow.py . The original user screenshot upload is unavailable, use the same bungalow-1 plan.
Guest bungalow regression complete. For future reports capture the visible validation message and rerun python -X utf8 tests/bungalow.py with VOLUM_TEST_URL set to the site.
Implement client kernel and review workspace in frontend/genesis, test multiview and exports.
Finish mobile placement, training baseline, security and production smoke. Recheck deployment and all profile operations.
Deploy the verified main release on the existing Render service and run the cloud browser tests. No database changes.

GENESIS release verified. First next task is to add off-centre and partially occluded view fixtures to tests/genesis_browser.py and test feature alignment in frontend/genesis/kernel.js. Use node tests/kernel.mjs and the local server workflow in TEST_REPORT.md. Current fusion requires centred profiles. Keep test-plans/ untracked and keep the music out of hosted builds.
Check sample previews on Render after manual deployment.
Sample preview verification complete. Resume geometry fixtures when requested.
Verify deployed theme on Render.
Theme verification complete.
Verify rendered stage after deploy.
Live homepage stage verification complete.
Verify Live in It and scan modes on existing Render service. Remaining: multi-floor assembly, linked routes, validated thermal simulation and broader benchmarks.
Live first pass verified. Profile Render CPU stages and implement whole-building import and floor review as specified in the reconstruction brief.
Verify 8K workspace export on the existing Render service.
8K and clean GLB verified live. Resume multi-floor and profiling work from the full reconstruction brief.
Connect page previews to sequential reviewed floors, align and export.
Add in-room label placement and route comparison to Live in It. Verify Render and responsive layouts.
Deploy to existing free service. Check hosted sample and independent PDF upload then record limitations.
Next add persistent room IDs and user-confirmed stair links to frontend/building.js, levels.js and journey.js. Extend tests/building.py with differently scaled duplex sheets and a blocked stair link. Keep weather simulation disabled until validated.
Connect manual envelope and auto detection to calibration and a dedicated Three.js view. Do not release the worker alone.
Release the tested revision to the existing Render service. Use only synthetic fixtures on the hosted site.
Before further geometric claims obtain registered per-floor plans and elevations. Add tests for partial arcs against borders in tests/test_envelope.py, improve backend/app/envelope.py and add a reviewed outline correction tool to frontend/envelope.js.
Verify cloud using a synthetic dimensioned PDF. Do not publish the college packet.
If extending automation, test scanned tables independently before allowing their dimensions to prefill. Retain manual scale fallback.
Check cloud guest furniture with synthetic drawing. Keep college model private.
If interior drawings become available, register them to each floor before adding classroom partitions and room-specific constraints.
If unavailable again, check https://status.render.com/incidents/lylmjyylqr15 and curl.exe -i https://volum-residential.onrender.com/health before further deploys. Start-VOLUM.cmd for local fallback.
Next implement reversible nine-stage timeline in index.html and verify with tests/motion_bench.py.
Review framing on mobile and cutaway, then finish interaction, studio, temperature and connection recovery checks before deployment.
Deploy tested main to the designated free service and verify hosted tests/motion.py, health and a synthetic upload. On Windows run Start-VOLUM.cmd without --reload.
Release verified. For further work profile real trackpads and mobile GPUs, camera clipping at extreme angles, memory during high-resolution export and free-host cold starts. Test sequentially with VOLUM_TEST_URL and python tests/motion.py, tests/motion_controls.py, tests/comfort.py and tests/envelope_furniture.py. Prior Git history contains an earlier audio embed. History rewrite would require separate coordination.
Verify production after rollback. Check the cloud HTML against the pre-motion bundle and open the studio. Do not reapply motion changes.
Rollback complete. Preserve current design. Run python -m pytest -q tests/test_cloud.py tests/test_geometry.py before future changes.
Pearl release pending. Deploy the verified main revision to volum-residential manually. Compare its revision to origin/main, then run tests/pearl_browser.py with VOLUM_TEST_URL set to the HTTPS service URL and verify /health. Keep test-plans/ local.
Deploy the WebGL fallback fix and run tests/pearl_browser.py against production, then verify a generated synthetic blueprint.
Pearl deployment verified. For future UI changes run python -X utf8 tests/pearl_browser.py with VOLUM_TEST_URL set to the local development service. Next optional check is physical phone testing of touch controls.
