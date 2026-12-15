"""Reproduce the educational VitalDB benchmark. Python 3.10+, no dependencies.
curl -fsSL https://api.vitaldb.net/cases -o /tmp/vitaldb.gz
python3 scripts/validate-blood-loss.py /tmp/vitaldb.gz > app/blood-evidence.json
Source https://doi.org/10.1038/s41597-022-01411-5, CC BY 4.0.
No patient records, fields or identifiers in the output.
"""
import csv
import gzip
import hashlib
import io
import json
import math
from pathlib import Path
import statistics as stats
import sys

source = Path(sys.argv[1]).read_bytes()
raw = gzip.decompress(source) if source.startswith(b'\x1f\x8b') else source
rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
# Explicit source categories, avoid classifying ambiguous free-text diagnoses.
groups = [
    ('gallstone', 'Cholecystectomy', ['Gallbladder stone', 'Gallbladder stone without obstruction',
        'Symptomatic gallbladder stone without obstruction']),
    ('cholecystitis', 'Cholecystectomy', ['Acute cholecystitis']),
    ('polyp', 'Cholecystectomy', ['Gallbladder polyp']),
    ('lung-cancer', 'Lung lobectomy', ['Lung cancer right', 'Lung cancer left', 'Lung cancer unspecified side']),
    ('lung-nodule', 'Lung wedge resection', ['Solitary pulmonary nodule']),
]
def usable(r):
    try:
        return (r['subjectid'] and 18 <= float(r['age']) <= 100 and
                r['sex'] in ('M','F') and 30 <= float(r['weight']) <= 180 and
                120 <= float(r['height']) <= 220 and
                0 <= float(r['intraop_ebl']) < math.inf)
    except ValueError:
        return False

def loss(r):
    return float(r['intraop_ebl'])

def distance(x, y):
    return ((float(x['age'])-float(y['age']))/10)**2 + (
        (float(x['weight'])-float(y['weight']))/10)**2 + int(x['sex']!=y['sex'])

def evaluate(key, procedure, diagnoses):
    pool = [r for r in rows if r['opname']==procedure and r['approach']=='Videoscopic']
    cohort = [r for r in pool if r['dx'].strip() in diagnoses and float(r['age'])>=18]
    complete = [r for r in cohort if usable(r)]
    controls = [r for r in pool if usable(r)]
    assert len({r['subjectid'] for r in complete})>=20
    errors = [[],[],[]]
    for target in complete:
        # Leave one subject out, including repeat procedures. No outcome in distance.
        same = [r for r in complete if r['subjectid']!=target['subjectid']]
        other = [r for r in controls if r['subjectid']!=target['subjectid']]
        nearest = sorted(same, key=lambda r: distance(r,target))[:15]
        assert len(nearest)==15
        for idx, train in enumerate([other, same, nearest]):
            errors[idx].append(abs(loss(target)-stats.median(map(loss,train))))
    values = list(map(loss, complete))
    return dict(id=key, procedure=procedure, n=len(values), eligible=len(cohort),
                missing=sum(not r['intraop_ebl'] for r in cohort),
                patients=len({r['subjectid'] for r in complete}),
                quartiles=stats.quantiles(values, n=4, method='inclusive'),
                mae=[round(stats.mean(e),1) for e in errors])
print(json.dumps(dict(sha256=hashlib.sha256(raw).hexdigest(),
      groups=[evaluate(*g) for g in groups]),indent=2))
