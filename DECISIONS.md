# Decisions
Keep the original portable frontend at repository root for browser compatibility. Ignore backups and the duplicate. Serve only explicitly named frontend assets. Keep public release separate from private source as the user-supplied song has no confirmed public distribution permission. Single-floor first. Free services only.
Use Yytsi safetensors via ONNX and OpenCV, with RapidOCR. Legacy checkpoints and unsupported license terms are excluded. See docs/MODELS.md.
No browser persistence of cloud tokens. User-scoped PostgREST via verified Supabase sessions and owner checks. Review model reconstructed from typed inputs on read. Original cloud storage is opt-in.
Use local allowlisted command plans first. No configured language model provider found. No browsing or microphone activation is initiated by planner output. Whisper Tiny on loopback avoids sending audio off the device but includes cold startup.

## GENESIS
Keep the CPU inference worker dedicated to drawing interpretation. Generate solids with pinned Manifold 4.0.0 WebAssembly on the client to fit free hosting. Use checked dimensions and centred visual hulls with explicit ambiguity resolution. Avoid inferring invisible topology. Keep the experimental synthetic classifier outside production. See docs/GENESIS.md.
