"""Media stream inspection from vlog-pipeline (MIT), see UPSTREAM.md."""
import json
import subprocess
from pathlib import Path


# Ao entrar em get_raw_metadata, acompanhe o parâmetro video_path. Onde ele é usado pela primeira vez?
def get_raw_metadata(video_path: Path) -> dict:
    """Run ffprobe and return parsed JSON."""
    cmd = [
        "ffprobe", "-v", "quiet",
        "-print_format", "json",
        "-show_format", "-show_streams",
        str(video_path),
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    except subprocess.CalledProcessError as e:
        raise RuntimeError(f"ffprobe failed on {video_path}: {e.stderr}") from e
    return json.loads(result.stdout)
