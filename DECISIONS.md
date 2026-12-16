# Decisions
Keep the original portable frontend at repository root for browser compatibility. Ignore backups and the duplicate. Serve only explicitly named frontend assets. Keep public release separate from private source as the user-supplied song has no confirmed public distribution permission. Single-floor first. Free services only.
Use Yytsi safetensors via ONNX and OpenCV, with RapidOCR. Legacy checkpoints and unsupported license terms are excluded. See docs/MODELS.md.
No browser persistence of cloud tokens. User-scoped PostgREST via verified Supabase sessions and owner checks. Review model reconstructed from typed inputs on read. Original cloud storage is opt-in.
