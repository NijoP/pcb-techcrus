#!/usr/bin/env python3
"""
Transcribe the client call recording with Google Gemini and write a Markdown
transcript into the project's `detials/` folder.

Usage:
    GEMINI_API_KEY=your_key  ./.venv/bin/python transcribe.py
    # optional: choose a model
    GEMINI_API_KEY=your_key GEMINI_MODEL=gemini-2.5-pro ./.venv/bin/python transcribe.py

Get a key at https://aistudio.google.com/apikey
"""
import os
import sys
import time
import mimetypes
from pathlib import Path

try:
    from google import genai
    from google.genai import types
except ImportError:
    sys.exit("google-genai not installed. Run: ./.venv/bin/pip install google-genai")

# --- config ---
HERE = Path(__file__).resolve().parent
DETAILS = HERE / "detials"                       # note: folder is spelled "detials"
AUDIO = next(iter(DETAILS.glob("*.m4a")), None)  # picks the call recording
OUT = DETAILS / "transcription.md"
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

API_KEY = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
if not API_KEY:
    sys.exit("No API key. Set GEMINI_API_KEY (get one at https://aistudio.google.com/apikey).")
if AUDIO is None:
    sys.exit(f"No .m4a file found in {DETAILS}")

PROMPT = """You are a professional transcriptionist. This is a recording of a client
call about a compact battery-powered PCB / hardware product (a small motorised,
sensor-stabilised illuminated sphere).

Produce a COMPLETE, faithful, verbatim transcript in English:
- If there are multiple speakers, label them (e.g. **Client:** / **Engineer:**, or by name if stated).
- Preserve ALL technical terms, component names, part numbers, dimensions and measurements EXACTLY as spoken.
- Use clear paragraphs and Markdown.
- Do not summarise or skip content in the transcript section.

After the full transcript, add:

## Key Points
A concise bullet list of the concrete project requirements, features, constraints,
dimensions, and any decisions or open questions mentioned in the call.

## Object / Form-Factor Description
Describe, from what is said in the call, what the physical object is and how it looks
and behaves (so an engineer could visualise it).
"""

def main():
    client = genai.Client(api_key=API_KEY)

    # mime type: .m4a is AAC-in-MP4; Gemini's Files API accepts audio/mp4.
    mime = mimetypes.guess_type(str(AUDIO))[0] or "audio/mp4"
    print(f"Uploading {AUDIO.name} ({AUDIO.stat().st_size/1e6:.1f} MB, mime={mime}) ...")
    f = client.files.upload(file=str(AUDIO), config=types.UploadFileConfig(mime_type=mime))

    # wait until the file is processed/ACTIVE
    while f.state and f.state.name == "PROCESSING":
        time.sleep(2)
        f = client.files.get(name=f.name)
    if f.state and f.state.name == "FAILED":
        sys.exit("File processing FAILED. Try converting to mp3/wav with ffmpeg "
                 "(ffmpeg -i input.m4a output.mp3) and re-run.")

    print(f"Transcribing with {MODEL} ...")
    resp = client.models.generate_content(model=MODEL, contents=[PROMPT, f])
    text = (resp.text or "").strip()
    if not text:
        sys.exit("Empty response from model.")

    header = (f"# Client Call Transcription\n\n"
              f"_Source: `detials/{AUDIO.name}` · transcribed with Google {MODEL}_\n\n---\n\n")
    OUT.write_text(header + text + "\n")
    print(f"✅ Wrote {OUT}  ({len(text)} chars)")

if __name__ == "__main__":
    main()
