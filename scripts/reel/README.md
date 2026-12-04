# Editorial Reel

Install Python 3.11+, Node.js, curl, Chromium, FFmpeg and FFprobe on Linux, macOS or WSL.

```sh
npm install --prefix scripts/reel
python scripts/run_reel.py --url https://www.canva.com/newsroom/news/canva-mcp-update/
python scripts/run_reel.py --url https://www.canva.com/newsroom/news/canva-mcp-update/ --audio /path/to/phonk.mp3
```

English is the default. Use `--lang pt` for Portuguese. When the source language is different or unknown, provide `--translation FILE.json` with reviewed text and the exact `source_url`, `source_title`, `source_summary`, target `lang`, translated `title` and `summary`. Source evidence is retained; a translation is not independently verified by the renderer.

The command writes article.md, social.md, reel.mp4 and execution.log to a new directory under build/reel/. Media is taken from the official source or a real page capture. For offline replay, pass `--snapshot DIR` with source.html, media.json (the url field), and media. Use `--browser` to select Chromium.

Pass `--audio FILE` (alias `--phonk`) to loop/trim a local soundtrack to 12 seconds with a 50 ms fade-out. Without an audio file, the original generated 120 BPM bed is used. Supplied audio is not automatically tempo-matched.

The guard history defaults to build/reel/assets/used_memes.json. Use `--assets` to share existing history. The editorial composition uses source material and records an empty reaction list.

The original phonk bank is under `assets/audio/phonk/`. The catalog lists each
12-second MP3 by filename relative to that directory. Rebuild it with FFmpeg
and choose a clip for the English render:

```sh
python scripts/build_phonk_bank.py
python scripts/run_reel.py --lang en \
  --url https://www.canva.com/newsroom/news/canva-mcp-update/ \
  --audio assets/audio/phonk/night-shift.mp3
```

## Manifest review export

Install the production motion lock once with `npm ci --prefix editorial/motion --ignore-scripts`.
Run the same fixture as Actions with
`python scripts/run_reel.py --job scripts/reel/jobs/fixture.json --out build/fixture`.
For the spoken shipping job use `jobs/shipping.json` under this directory and pass
`--audio /path/to/approved-master.mp3`. The audio fingerprint binds these captions
to the reviewed take. Each output directory must be new. The renderer runs without
provider credentials or models. Source checks, motion planning and independent QA
are described in ROLES.md. Reuse and licenses are recorded in the root UPSTREAM.md.
