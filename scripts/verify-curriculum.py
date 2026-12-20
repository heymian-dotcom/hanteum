"""Independently compare published study data to the original Korean sources.

Usage: python scripts/verify-curriculum.py course932.xlsx [krdict.zip]
Requires openpyxl 3.1. The source files can be obtained from SOURCES.md.
"""
from collections import Counter
from hashlib import sha256
from pathlib import Path
from sys import argv
from zipfile import ZipFile
import json

from openpyxl import load_workbook
from dictionary_data import parts

ROOT = Path(__file__).resolve().parents[1]


def read_array(filename, symbol):
    script = (ROOT / filename).read_text('utf-8')
    if symbol == 'NIKL_REF':
        return list(parts(script, symbol))
    return json.JSONDecoder().raw_decode(script.split('window.' + symbol + ' = ', 1)[1])[0]


def norm(value):
    """Match the display fixes for source spacing, hyphens and relationship labels."""
    word = ''.join(str(value or '').split()).replace('\u00ad', '-').rstrip(',')
    return word.replace('<유의>', '近义').replace('<반의관계>', '反义').replace('<반의>', '反义')


def check(condition, message):
    if not condition:
        raise ValueError(message)


def syllabus(path):
    print('Workbook SHA-256', sha256(path.read_bytes()).hexdigest())
    book = load_workbook(path, read_only=True, data_only=True)
    words = [r for r in read_array('course-lexicon.js', 'NIKL_ROWS') if r[0].startswith('n')]
    units = read_array('course-grammar.js', 'NIKL_GRAMMAR')
    try:
        for name, rows in [('어휘', words), ('문법', units)]:
            records = book[name].values
            next(records)
            grades = Counter()
            for i, (raw, row) in enumerate(zip(records, rows, strict=True), 1):
                check(i == raw[0], f'{name} row {i}: missing or non-sequential source ID')
                grade = int(raw[2][0])
                if name == '어휘':
                    check(row[0] == 'n' + str(i), f'Expected stable vocabulary key n{i}')
                    expected, actual = (grade, raw[3], raw[4]), (row[1], row[3] or row[2], row[4])
                else:
                    expected, actual = (grade, *raw[3:7]), row[:5]
                    check(len(row[7:]) == 2, f'Grammar {i}: missing practice')
                check(list(map(norm, expected)) == list(map(norm, actual)),
                      f'{name} item {i}: {expected!r} vs {actual!r}')
                grades[grade] += 1
            print(name, len(rows), 'matched by source order, grade and labels', dict(sorted(grades.items())))
    finally:
        book.close()


def many(value):
    return value if isinstance(value, list) else [value] if value else []


def dictionary(path):
    # Idioms and proverbs can share their host headword's external number.
    # Both the number and the label are required to identify a record.
    ref = read_array('course-reference.js', 'NIKL_REF')
    remaining = {(r[0], norm(r[1])) for r in ref}
    check(len(remaining) == len(ref), 'Duplicate reference keys')
    count = 0
    with ZipFile(path) as archive:
        for name in archive.namelist():
            if not name.endswith('.json'):
                continue
            lexicon = json.loads(archive.read(name))['LexicalResource']['Lexicon']
            for entry in lexicon['LexicalEntry']:
                lemma = many(entry['Lemma'])[0]
                label = next(f['val'] for f in many(lemma['feat']) if f['att'] == 'writtenForm')
                key = (int(entry['val']), norm(label))
                check(key in remaining, f'Unexpected reference or duplicate {key}')
                remaining.remove(key)
                count += 1
    check(not remaining, f'Missing original records, e.g. {list(remaining)[:2]}')
    print('한국어기초사전', count, 'matched by original headword and source ID')


if __name__ == '__main__':
    if len(argv) not in (2, 3):
        raise SystemExit(__doc__)
    syllabus(Path(argv[1]))
    if len(argv) == 3:
        dictionary(Path(argv[2]))
