# VØLUM deployment register
* Source of truth https://github.com/garaa-in/volum, branch main. User made the repository public. The source still embeds music. Do not change visibility without approval. No service-role key required.
* Local http://127.0.0.1:8000 via Start-VOLUM.cmd or README instructions. A foreground server may stop with the terminal session. Keep local mode bound to loopback.
* Dedicated Supabase project volum, Devharbour, ap-south-1, https://liwsbybguvugqgdryxjl.supabase.co. Supabase quoted $0 monthly. Migration supabase/migrations/202612170001_residential.sql already applied. Five RLS tables and private volum-plans bucket verified. Do not rerun this migration. No unrelated projects changed.
* Live https://volum-residential.onrender.com on Render Free Singapore. Manual deployment from main at 4e1d199. One web service, same-origin HTTPS. Do not create another service. Use render.yaml for settings. RENDER_EXTERNAL_URL supplies the origin.
* Verify email confirmation redirect configuration, signed-in processing, file storage, save and restore before general availability. See TEST_REPORT.md. No paid changes authorized.
## Sources
https://render.com/docs/free
https://render.com/docs/environment-variables
https://supabase.com/docs/guides/database/postgres/row-level-security
https://supabase.com/docs/guides/storage/security/access-control
VØRA live at https://volum-residential.onrender.com on revision ce96556. Local Whisper is omitted in cloud mode. Use HTTPS and browser mic permission.

ce79924 deployed to https://volum-residential.onrender.com on the existing free service. Manual deployments. No migrations or new keys. Rebuild with bash scripts/render_build.sh to generate both model files. Guest jobs and cookies use process memory. Reload after deploy or restart. Production speech uses browser recognition with permission. Whisper tests are local only.
950fa51 live at https://volum-residential.onrender.com, Edge guest review and generation verified. No migrations or service changes.

## GENESIS release 2d0b428
[Production](https://volum-residential.onrender.com) runs the free, manual Render web service from garaa-in/volum main. Last previous live build was 950fa51. Verified the configured source and plan before triggering the deployment. No migrations, new credentials, service changes or paid resources. Browser CSG requires WebAssembly, module workers and WebGL. The existing build installs defusedxml and svg.path through requirements.txt. Serve the whole app through FastAPI. Do not upload the offline HTML as a static public build.

For a release check /health for cloud mode, set VOLUM_TEST_URL to the HTTPS origin and run tests/genesis_browser.py, then tests/bungalow.py sequentially. Each opens a new browser session. Keep the existing access controls and do not run sample loops in production. On regression, select the previous successful Render revision and verify the guest workflow again.
Verified d20e242074da84cf613704bdcd00b8285b463f9f live on the same free service. Previous live revision 35bc7b3. Health returned ok in cloud mode. See docs/BUILDINGS.md for the guest flow. No migration or service settings change.
Envelope release a54dcfc900b87ca190d1620efd46d00cbd719012 verified live, replacing d20e242 on volum-residential main. Health returned cloud / ok. Manual free deployment only. No migration, new dependencies or billing changes. For an exterior smoke test run tests/envelope_browser.py against VOLUM_TEST_URL using synthetic inputs only.
8e8bead live on the existing free Render service. Verified automatic PDF preview and confirmation with a synthetic drawing.
Release c7e0c8a verified live on volum-residential. Free manual Render service. Health ok in cloud mode. Production browser check uses a synthetic courtyard only.
Manual Render deployment dep-dcjf9eifngtc73dk6ms0 live at 7e9990f on https://volum-residential.onrender.com/. Verified cloud health and new journey marker. Public HTML excludes audio. Local VOLUM.html preserves private playback. Do not publish that file.
60a1f94 restored pre-motion behavior on volum-residential (dep-dcjfqnifngtc73dm0p2g).
