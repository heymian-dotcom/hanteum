"""Refresh missing, authored study clips only, no learner data is ever collected.
Build dependencies: Node 18+, Python 3.10+, edge-tts 7.4.2 and mutagen 1.48.
"""
import asyncio
import json
import os
from pathlib import Path
import ssl
import subprocess
import edge_tts
from mutagen.mp3 import MP3

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / 'audio'
VOICES = {'f': 'ko-KR-SunHiNeural', 'm': 'ko-KR-InJoonNeural'}


def key(text):
    h1, h2 = 0x811C9DC5, 0x01000193
    for i, b in enumerate(" ".join(text.split()).encode('utf8')):
        h1 = ((h1 ^ b) * 0x01000193) & 0xffffffff
        h2 = ((h2 ^ (b + (i & 255))) * 0x85EBCA6B) & 0xffffffff
    return f'{h1:08x}{h2:08x}'[:12]


def folder(sex):
    return AUDIO / 'm' if sex == 'm' else AUDIO


def index():
    files = {s: sorted(p.stem for p in folder(s).glob('??/*.mp3')) for s in VOICES}
    female, male = [json.dumps(files[s], separators=(',', ':')) for s in VOICES]
    sizes = [int((folder(s) / name[:2] / f'{name}.mp3').stat().st_size) for s in VOICES for name in files[s]]
    (AUDIO / 'index.js').write_text(
        '// Auto-generated Korean audio manifest. See scripts/generate-audio.py\n'
        f'window.HANTEUM_AUDIO_VOICE = "{VOICES["f"]}";\n'
        f'window.HANTEUM_AUDIO_KEYS = new Set({female});\n'
        f'window.HANTEUM_MALE_VOICE = "{VOICES["m"]}";\n'
        f'window.HANTEUM_MALE_KEYS = new Set({male});\n'
        f'window.HANTEUM_AUDIO_BYTES = [{",".join(map(str, sizes))}];\n', encoding='utf-8')


async def generate(sem, sex, name, spoken):
    path = folder(sex) / name[:2] / f'{name}.mp3'
    if path.exists():
        return False
    temp = path.with_suffix('.partial')
    path.parent.mkdir(parents=True, exist_ok=True)
    async with sem:
        for attempt in range(4):
            try:
                voice = edge_tts.Communicate(
                    ' '.join(spoken.split()), VOICES[sex],
                    proxy=os.getenv('HTTPS_PROXY') or None,
                    rate='-5%' if len(spoken.strip()) <= 5 else '+0%')
                await voice.save(str(temp))
                info = MP3(temp).info
                if info.length < 0.25 or info.sample_rate < 22050:
                    raise ValueError('Short or low-rate MP3')
                temp.replace(path)
                return True
            except Exception as e:
                temp.unlink(missing_ok=True)
                if attempt == 3:
                    print('Failed', sex, name, type(e).__name__)
                    return None
                await asyncio.sleep(2 ** attempt)


async def main():
    # Use the system trust store for managed HTTPS proxies.
    edge_tts.communicate.SSL_CTX = ssl.create_default_context()
    clips = json.loads(subprocess.check_output(
        ['node', 'scripts/study-audio.cjs', '--json'], cwd=ROOT, text=True))
    jobs = {(s, key(t)): spoken for s,t,spoken in clips}
    sem = asyncio.Semaphore(4)
    result = await asyncio.gather(*(generate(sem, s, name, text)
                                  for (s, name), text in jobs.items()))
    index()
    print('Clips', len(jobs), 'new', result.count(True), 'failed', result.count(None))
    if None in result:
        raise SystemExit(1)


if __name__ == '__main__':
    asyncio.run(main())
