# VØLUM deployment register
* Source of truth https://github.com/garaa-in/volum, private branch main. Never switch visibility. No service-role key required.
* Local http://127.0.0.1:8000 via Start-VOLUM.cmd or README instructions. A foreground server may stop with the terminal session. Keep local mode bound to loopback.
* Dedicated Supabase project volum, Devharbour, ap-south-1, https://liwsbybguvugqgdryxjl.supabase.co. Supabase quoted $0 monthly. Migration supabase/migrations/202612170001_residential.sql already applied. Five RLS tables and private volum-plans bucket verified. Do not rerun this migration. No unrelated projects changed.
* Render My Workspace, free web instance, Singapore. User confirmed no payment method or overages blocked. No paid resources authorized. **No public URL**. Render returned HTTP 400 that the private repository was unfetchable, including with the canonical URL. Confirmed remote main, render.yaml and scripts/render_build.sh exist. No VØLUM web service was created.
## Resume deployment
1. Account owner connects GitHub under https://dashboard.render.com/u/settings#account-security and enables access to garaa-in/volum for Render at https://github.com/settings/installations. The connector cannot edit these permissions. Do not request personal credentials.
2. List Render services for the confirmed workspace and reuse the designated service if created. Create at most one web service with free plan, source https://github.com/garaa-in/volum, main, settings in render.yaml. Use SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from the project's public configuration, never a secret or service key. Do not print key values. VOLUM_MODE=cloud, PYTHON_VERSION per manifest. PUBLIC_ORIGIN optional if RENDER_EXTERNAL_URL is set. No wildcard CORS. Frontend served on the same HTTPS origin. No separate static site.
3. Build with bash scripts/render_build.sh. Start one uvicorn worker per render.yaml. Verify deployment logs, /health mode cloud and segmentation true, signed-out access, no embedded audio in HTML. Set the Supabase Site URL and confirmation redirect allowlist for the actual HTTPS origin. Confirm live email signup, versioned saves, optional private file upload and restore using authorized test accounts and synthetic files. Never log plan contents or tokens.
4. Monitor memory and cold-start time under real free-tier CPU. Local process peak is not a Render measurement. If free resources are insufficient, stop and document it. Never upgrade automatically. Account grants, real scans and independent release review remain outstanding.
## Sources
https://render.com/docs/free
https://render.com/docs/environment-variables
https://supabase.com/docs/guides/database/postgres/row-level-security
https://supabase.com/docs/guides/storage/security/access-control
