"""Reversibly pack/unpack the large dictionary in gzip chunks.

Examples (paths are directories):
    python scripts/dictionary_data.py unpack . /tmp/plain
    python scripts/dictionary_data.py pack /tmp/plain .
The plain files keep the two original JS assignments and attribution headers.
"""
from pathlib import Path
import base64
import gzip
import json
import re
import sys

FILES = {'course-reference.js': 'NIKL_REF', 'course-senses.js': 'KR_SENSES'}
CHUNK = 1024


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def split(text):
    return text[:text.index('window.')], text[text.index('window.'):].split(' = ', 1)[1].rstrip(';\n')


def parts(text, key):
    _, data = split(text)
    if 'window.' + key + '_GZ = ' in text:
        for line in json.loads(data):
            yield from json.loads(gzip.decompress(base64.b64decode(line, validate=True)))
    elif key == 'NIKL_REF':
        yield from json.loads(data)
    else:
        # The original script used unquoted numeric dictionary keys prefixed with r.
        yield from json.loads(re.sub(r'^(r\d+):', r'"\1":', data, flags=re.M)).items()


def plain(head, key, rows):
    if key == 'NIKL_REF':
        body = '[\n' + ',\n'.join(map(encode, rows)) + '\n]'
    else:
        body = '{\n' + ',\n'.join(k + ':' + encode(v) for k, v in rows) + '\n}'
    return head + 'window.' + key + ' = ' + body + ';\n'


def packed(head, key, rows):
    lines = []
    for at in range(0, len(rows), CHUNK):
        raw = encode(rows[at:at+CHUNK]).encode('utf-8')
        data = gzip.compress(raw, compresslevel=9, mtime=0)
        lines.append(encode(base64.b64encode(data).decode('ascii')))
    return head + 'window.' + key + '_GZ = [\n' + ',\n'.join(lines) + '\n];\n'


def run(mode, src, dest):
    if mode not in ('pack', 'unpack') or src.resolve() == dest.resolve():
        raise ValueError('Use pack or unpack and separate source and destination directories')
    dest.mkdir(parents=True, exist_ok=True)
    for name, key in FILES.items():
        text = (src / name).read_text(encoding='utf-8')
        head, _ = split(text)
        rows = list(parts(text, key))
        standard = plain(head, key, rows)
        if mode == 'pack' and text != standard:
            raise ValueError('Unexpected input format or data loss for ' + name)
        output = packed(head, key, rows) if mode == 'pack' else standard
        if plain(head, key, parts(output, key)) != standard:
            raise ValueError('Round trip failed for ' + name)
        (dest / name).write_text(output, encoding='utf-8')
        print(name, len(rows), 'records', len(output.encode()), 'bytes')


if __name__ == '__main__':
    run(sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]))
