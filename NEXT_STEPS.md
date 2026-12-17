Verify deployed guest upload and generation in Chrome.
Retest PDF and paste on Render, then Vora edits on numbered rooms.
Connect optional on-device planner, then generate and test synthetic sheets.
Check Render deployment then run tests/gallery.py and tests/guest_flow.py with VOLUM_TEST_URL set to HTTPS origin.
Next run python -X utf8 tests/guest_flow.py against local server on port 8916 with an installed Chrome LanguageModel and add unknown-phrase planner assertions in tests/vora-core.cjs. Separately test live mic with consent.
