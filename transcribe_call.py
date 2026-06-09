#!/usr/bin/env python3
"""
High-fidelity transcription of the client call `detials/joyal_call.wav`.

The call is code-switched English + Malayalam. We run faster-whisper large-v3
TWICE on the same audio so nothing is lost in interpretation:

  Pass 1  task="transcribe"  -> verbatim, language-preserving (Malayalam stays
                               Malayalam, English stays English) with timestamps.
  Pass 2  task="translate"   -> Whisper's built-in English translation, aligned
                               by timestamp, so the Malayalam parts are readable
                               and can be cross-checked.

Outputs (in detials/):
  transcription_raw.md   -> verbatim bilingual, timestamped  (Stage-1 artifact)
  transcription_en.md    -> Whisper English translation, timestamped (cross-check)

The clean, speaker-labelled `transcription.md` and the `transcription_roadout.md`
project readout are written by Claude afterwards from these two artifacts.

Run:
    cd "/home/nijo/Music/Prototyping PCB techcrus"
    ./.venv/bin/python transcribe_call.py
    # smaller/faster model if needed:
    WHISPER_MODEL=medium ./.venv/bin/python transcribe_call.py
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
AUDIO = Path(os.environ.get("AUDIO_FILE", DETAILS / "joyal_call.wav"))
MODEL = os.environ.get("WHISPER_MODEL", "large-v3")   # best Malayalam fidelity

if not AUDIO.exists():
    sys.exit(f"Audio not found: {AUDIO}")


def ts(t):
    h, t = divmod(int(t), 3600)
    m, s = divmod(t, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


BEAM = int(os.environ.get("WHISPER_BEAM", "1"))   # 1 = greedy (fast, robust). 5 = slow/accurate.
# condition_on_previous_text=False avoids large-v3 repetition loops on CPU and is far faster.
COND = os.environ.get("WHISPER_COND", "0") == "1"
# Single temperature 0.0 disables the fallback ladder, which on CPU re-decodes
# ambiguous bilingual windows up to 6x (the main slowdown). Set WHISPER_TEMP for a ladder.
TEMP = ([float(x) for x in os.environ["WHISPER_TEMP"].split(",")]
        if os.environ.get("WHISPER_TEMP") else 0.0)


def run(model, task):
    """Return (info, [(start,end,text), ...]) for a given task."""
    segments, info = model.transcribe(
        str(AUDIO),
        task=task,                       # 'transcribe' (keep langs) or 'translate' (->EN)
        language=os.environ.get("WHISPER_LANG") or None,  # auto-detect if unset
        vad_filter=(os.environ.get("WHISPER_VAD", "1") == "1"),
        vad_parameters=dict(min_silence_duration_ms=500),
        beam_size=BEAM,
        condition_on_previous_text=COND,
        temperature=TEMP,
        compression_ratio_threshold=2.4,  # triggers temp-fallback on repetition
    )
    rows = []
    for seg in segments:
        text = seg.text.strip()
        rows.append((seg.start, seg.end, text))
        print(f"  [{task}] [{ts(seg.start)}→{ts(seg.end)}] {text}")
    return info, rows


def write_md(path, title, source_note, info, rows, note):
    head = (
        f"# {title}\n\n"
        f"_Source: `detials/{AUDIO.name}` · dominant language detected: "
        f"**{info.language}** (p={info.language_probability:.2f}) · "
        f"duration {ts(info.duration)}_\n\n"
        f"> {note}\n\n---\n\n## Timestamped segments\n\n"
    )
    body = "\n\n".join(f"**[{ts(s)} → {ts(e)}]** {t}" for s, e, t in rows)
    tail = "\n\n---\n\n## Plain text\n\n" + " ".join(t for _, _, t in rows) + "\n"
    path.write_text(head + body + tail)
    print(f"✅ Wrote {path}  ({len(rows)} segments)")


def main():
    print(f"Loading Whisper '{MODEL}' (downloads once on first run) ...")
    model = WhisperModel(MODEL, device="cpu", compute_type="int8",
                         cpu_threads=os.cpu_count())

    print(f"\n=== PASS 1: verbatim (transcribe) — {AUDIO.name} ===")
    info1, rows1 = run(model, "transcribe")
    print(f"Detected: {info1.language} (p={info1.language_probability:.2f}), "
          f"len {ts(info1.duration)}")
    write_md(
        DETAILS / "transcription_raw.md",
        "Raw Call Transcript (verbatim, bilingual — Stage 1 / Whisper large-v3)",
        AUDIO.name, info1, rows1,
        "Faithful machine transcript, NO translation. English stays English, "
        "Malayalam stays Malayalam.",
    )

    if os.environ.get("DO_TRANSLATE", "1") == "1":
        print(f"\n=== PASS 2: English translation (translate) ===")
        info2, rows2 = run(model, "translate")
        write_md(
            DETAILS / "transcription_en.md",
            "Call Transcript — Whisper English Translation (cross-check)",
            AUDIO.name, info2, rows2,
            "Whisper's built-in English translation of the same audio, for "
            "cross-checking the Malayalam segments. May paraphrase.",
        )

    print("\nDone. Next: Claude synthesises transcription.md + "
          "transcription_roadout.md from these two files.")


if __name__ == "__main__":
    main()
