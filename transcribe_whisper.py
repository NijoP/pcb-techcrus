#!/usr/bin/env python3
"""
Stage 1 — Audio -> verbatim bilingual text, fully local & free with Whisper.

Transcribes the client call (English + Malayalam, code-switched) and writes a
faithful, timestamped raw transcript to `detials/transcription_raw.md`.
This keeps Malayalam in Malayalam and English in English — NO translation here,
so there are no translation errors at this stage. Translation/clean-up is Stage 2
(done by an LLM on this text, e.g. opencode/DeepSeek with the master prompt).

Run:
    cd "/home/nijo/Music/Prototyping PCB techcrus"
    ./.venv/bin/python transcribe_whisper.py
    # faster/smaller model if needed:
    WHISPER_MODEL=medium ./.venv/bin/python transcribe_whisper.py
"""
import os
import sys
from pathlib import Path

try:
    from faster_whisper import WhisperModel
except ImportError:
    sys.exit("faster-whisper not installed. Run: ./.venv/bin/pip install faster-whisper")

HERE = Path(__file__).resolve().parent
DETAILS = HERE / "detials"
AUDIO = (Path(os.environ["AUDIO_FILE"]) if os.environ.get("AUDIO_FILE")
         else next(iter(sorted(DETAILS.glob("*.wav")) + sorted(DETAILS.glob("*.m4a"))), None))
OUT = DETAILS / "transcription_raw.md"
MODEL = os.environ.get("WHISPER_MODEL", "large-v3")   # best for Malayalam fidelity
# language: leave unset (auto-detect). For mixed audio, large-v3 still picks up
# English words spoken within Malayalam segments. Override with WHISPER_LANG if wanted.
LANG = os.environ.get("WHISPER_LANG") or None

if AUDIO is None:
    sys.exit(f"No .m4a found in {DETAILS}")

def ts(t):
    h, t = divmod(int(t), 3600)
    m, s = divmod(t, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"

def main():
    print(f"Loading Whisper '{MODEL}' (downloads ~once on first run) ...")
    model = WhisperModel(MODEL, device="cpu", compute_type="int8", cpu_threads=os.cpu_count())

    print(f"Transcribing {AUDIO.name} ... (a few minutes on CPU; progress below)")
    segments, info = model.transcribe(
        str(AUDIO),
        language=LANG,            # None = auto-detect dominant language
        task="transcribe",        # keep original languages (NOT 'translate')
        vad_filter=True,          # skip silence -> cleaner output
        beam_size=5,              # higher accuracy
        condition_on_previous_text=True,
    )
    print(f"Detected dominant language: {info.language} (p={info.language_probability:.2f}); "
          f"audio length: {ts(info.duration)}")

    lines, plain = [], []
    for seg in segments:
        stamp = f"[{ts(seg.start)} → {ts(seg.end)}]"
        text = seg.text.strip()
        lines.append(f"**{stamp}** {text}")
        plain.append(text)
        print(f"  {stamp} {text}")   # live progress

    header = (
        f"# Raw Call Transcript (verbatim, bilingual — Stage 1 / Whisper {MODEL})\n\n"
        f"_Source: `detials/{AUDIO.name}` · dominant language detected: **{info.language}** · "
        f"duration {ts(info.duration)}_\n\n"
        f"> This is the faithful machine transcript with NO translation. "
        f"English stays English, Malayalam stays Malayalam. "
        f"Feed this into Stage 2 (LLM + master prompt) to produce the clean, "
        f"translated `transcription.md`.\n\n---\n\n"
        f"## Timestamped segments\n\n"
    )
    body = "\n\n".join(lines)
    tail = "\n\n---\n\n## Plain text\n\n" + " ".join(plain) + "\n"
    OUT.write_text(header + body + tail)
    print(f"\n✅ Wrote {OUT}  ({len(plain)} segments)")
    print("Next: run Stage 2 (master prompt) on this file to get detials/transcription.md")

if __name__ == "__main__":
    main()
