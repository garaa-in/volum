"""Opt-in loopback-only offline transcription. Bounded mono PCM on stdin."""
import sys, hashlib
from pathlib import Path
import numpy as np

weights=Path.home()/'.cache/whisper/tiny.pt'
if hashlib.sha256(weights.read_bytes()).hexdigest()!='65147644a518d12f04e32d6f3b26facc3f8dd46e5390956a9424a650c0ce22b9':
    raise ValueError('Unsupported local checkpoint')
import torch,whisper
torch.set_num_threads(3)
model=whisper.load_model(str(weights),device='cpu')
signal=np.frombuffer(sys.stdin.buffer.read(320000),dtype='<i2').astype(np.float32)/32768
result=model.transcribe(signal,language=sys.argv[1],fp16=False,temperature=0,condition_on_previous_text=False)
sys.stdout.buffer.write(result['text'].strip().encode('utf8'))
