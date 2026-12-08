"""Optional local IndexTTS-2 adapter. Install in the upstream IndexTTS environment."""
import os
import tempfile
import threading
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException, Header
from fastapi.responses import Response
from pydantic import BaseModel, Field
from indextts.infer_v2 import IndexTTS2

root = Path(os.environ.get("INDEX_VOICE_DIR", "voices")).resolve()
token = os.environ.get("INDEX_API_KEY", "")
model_dir = os.environ.get("INDEX_MODEL_DIR", "checkpoints")
tts = IndexTTS2(cfg_path=str(Path(model_dir) / "config.yaml"), model_dir=model_dir, use_fp16=False)
lock = threading.Lock()
app = FastAPI(title="AI Truyen IndexTTS-2 local gateway")
class Job(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    voice: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,80}$")
    emotion: Literal["trung tính","vui","buồn","giận","sợ","ngạc nhiên","bình tĩnh","căng thẳng"] = "trung tính"
    strength: float = Field(default=0.6, ge=0, le=1)
emotion_text = {"trung tính":"平静自然", "vui":"开心", "buồn":"悲伤", "giận":"愤怒", "sợ":"害怕", "ngạc nhiên":"惊讶", "bình tĩnh":"平静", "căng thẳng":"紧张"}
@app.post("/synthesize")
def synth(job: Job, authorization: str = Header(default="")):
    if token and authorization != "Bearer " + token:
        raise HTTPException(401, "Unauthorized")
    ref = (root / (job.voice + ".wav")).resolve()
    if not ref.is_relative_to(root) or not ref.is_file():
        raise HTTPException(404, "Voice ID not found")
    with tempfile.TemporaryDirectory() as td:
        out = str(Path(td) / "audio.wav")
        with lock:
            tts.infer(spk_audio_prompt=str(ref), text=job.text, output_path=out,
                      emo_text=emotion_text[job.emotion], use_emo_text=True, emo_alpha=job.strength,
                      use_random=False, verbose=False)
        return Response(Path(out).read_bytes(), media_type="audio/wav")
