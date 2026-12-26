"""Build a review bundle from approved inputs. All paths are local during render."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

from .probe import get_raw_metadata

ROOT = Path(__file__).resolve().parents[2]
MOTION = ROOT / "editorial/motion"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def load(path):
    return json.loads(path.read_text())


def captions(path, duration):
    # cues começa como uma lista vazia. Procure onde entra o primeiro item.
    cues = []
    for i, block in enumerate(path.read_text().strip().split("\n\n"), 1):
        number, times, body = block.split("\n", 2)
        def seconds(stamp):
            if not re.fullmatch(r"\d{2}:[0-5]\d:[0-5]\d,\d{3}", stamp):
                raise ValueError("Invalid SRT timestamp")
            h, m, s, ms = map(int, re.split("[:,]", stamp))
            return 3600*h + 60*m + s + ms/1000
        start, end = map(seconds, times.split(" --> "))
        if (int(number) != i or not body.strip() or end <= start or end > duration
                or start < (cues[-1]["end"] if cues else 0)):
            raise ValueError(f"Invalid caption {i}")
        cues.append(dict(start=start, end=end, text=" ".join(body.splitlines())))
    return cues


def source_rights(job, out):
    record = load(ROOT / job["record"])
    if (digest(ROOT / job["record"]) != job["record_sha256"] or record["content_status"] != "approved"
            or not all(record["review"][k] for k in ("rights", "claim", "privacy"))):
        raise ValueError("Approved editorial record changed")
    source = record["sources"][0]
    if source["anchor"] not in job["verified_excerpt"] or not job["visual_rights"]:
        raise ValueError("Missing source or asset clearance")
    save(out / "rights.json", dict(source=source, verified=job["verified_at"],
         excerpt=job["verified_excerpt"], record_sha256=job["record_sha256"],
         visuals=job["visual_rights"], narration=job.get("narration"), language=job["language"]))


def verify(out):
    plan = load(out / "motion.json")
    video = out / "reel.mp4"
    streams = get_raw_metadata(video)["streams"]
    stream = next(s for s in streams if s["codec_type"] == "video")
    if stream["pix_fmt"] not in ("yuv420p", "yuvj420p") or [stream[k] for k in ("codec_name","width","height","avg_frame_rate","nb_frames")] != [
            "h264",1080,1920,"30/1",str(plan["duration_frames"])]:
        raise ValueError(f"Unexpected video stream {stream}")
    has_audio = any(s["codec_type"] == "audio" for s in streams)
    # Que entrada faria has_audio != bool(plan['audio']) ser verdadeiro? Nesse caso, raise interrompe o fluxo normal.
    if has_audio != bool(plan["audio"]):
        raise ValueError("Audio track mismatch")
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(video),"-map","0","-f","null","-"],check=True)
    cues = captions(out / "captions.srt", plan["duration_frames"]/30)
    if cues != plan["cues"]:
        raise ValueError("Rendered captions differ from SRT")
    for i, scene in enumerate(plan["scenes"]):
        name = "cover.jpg" if i == 0 else f"phone-{i}.jpg"
        subprocess.run(["ffmpeg","-v","error","-y","-ss",str(scene["start_frame"]/30),
                        "-i",str(video),"-frames:v","1","-vf",f"scale={1080 if i == 0 else 360}:-2",
                        str(out/name)],check=True)
        if not (out/name).stat().st_size:
            raise ValueError("Missing key frame")
    save(out/"qa.json",dict(full_decode=True, video=stream["codec_name"], width=1080,height=1920,
         fps=30,frames=plan["duration_frames"],audio=has_audio,cues=len(cues),sha256=digest(video)))


def build(manifest, destination, audio, browser):
    started = time.monotonic()
    job = load(manifest)
    if job["version"] != 1 or job["language"] != "en-US":
        raise ValueError("Unsupported job version or language")
    destination = destination.resolve()
    destination.parent.mkdir(parents=True,exist_ok=True)
    if destination.exists():
        raise ValueError("Choose a new output directory")
    # O with cuida da limpeza de temp ao sair do bloco, mesmo se ocorrer um erro.
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        work = Path(temp)
        out = work/"bundle"
        out.mkdir()
        public = work/"media"
        public.mkdir()
        source_rights(job,out)
        rights = load(out/"rights.json")
        narration = rights["narration"]
        if bool(narration) != bool(audio):
            raise ValueError("Supply the approved narration for a spoken job")
        frames = job["duration_frames"]
        if audio:
            if digest(audio) != narration["sha256"]:
                raise ValueError("Audio differs from the transcribed master")
            duration = float(get_raw_metadata(audio)["format"]["duration"])
            if abs(duration - frames/30) > .1:
                raise ValueError("Audio duration differs from the plan")
            shutil.copyfile(audio, public/"voice.mp3")
        srt = manifest.parent/job["srt"]
        if digest(srt) != job["srt_sha256"]:
            raise ValueError("Captions differ from the verified SRT")
        shutil.copyfile(srt,out/"captions.srt")
        cues = captions(srt,frames/30)
        scenes = job["scenes"]
        previous = 0
        # A cada volta, scene recebe o próximo item de scenes. O bloco recuado usa esse valor.
        for scene in scenes:
            if scene["start_frame"] != previous or scene["end_frame"] <= previous or scene["beat_frames"] < 1 or not scene["labels"]:
                raise ValueError("Invalid scene sequence")
            previous = scene["end_frame"]
        if previous != frames:
            raise ValueError("Scene sequence does not cover duration")
        plan = dict(language=job["language"],duration_frames=frames,cues=cues,scenes=scenes,
                    credit=rights["source"]["publisher"]+" · "+rights["source"]["date"],
                    label=job["label"],audio="voice.mp3" if audio else None)
        save(out/"motion.json",plan)
        save(work/"props.json",{"plan":plan})
        (out/"social.txt").write_text(job["social"]+"\n\n"+rights["source"]["url"]+"\n")
        subprocess.run([str(MOTION/"node_modules/.bin/remotion"),"render","src.jsx","ObservatorioMotion",
            str(out/"reel.mp4"),"--props",str(work/"props.json"),"--public-dir",str(public),
            "--browser-executable",browser,"--codec","h264","--concurrency","1","--log","warn"],
            cwd=MOTION,check=True)
        subprocess.run([sys.executable,"-m","scripts.reel.review",str(out)],cwd=ROOT,check=True)
        save(out/"timing.json",dict(elapsed_seconds=round(time.monotonic()-started,2),operator_commands=1))
        out.rename(destination)


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
