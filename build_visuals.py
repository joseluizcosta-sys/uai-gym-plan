"""Gera visuals.json (aba Visuals). Rodar: ~/scheduled-agent/.venv/bin/python build_visuals.py
Privacidade: o site é público, então só o FORMATO de cada trajeto é salvo
(sem coordenadas, sem os primeiros/últimos 200 m)."""
import datetime, json, math, os, pathlib
from garminconnect import Garmin

HERE = pathlib.Path(__file__).parent
OUT = HERE / 'visuals.json'
CACHE = pathlib.Path.home() / '.cache' / 'uai-visuals'   # coordenadas ficam fora do repo
TRIM_M, POINTS = 200, 220
year = datetime.date.today().year

def dist(a, b):
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return 111_320 * math.hypot(a[0] - b[0], (a[1] - b[1]) * k)

def shape(pts):
    """Corta as pontas, reduz e normaliza para inteiros em [-100, 100]."""
    cum = [0]
    for a, b in zip(pts, pts[1:]):
        cum.append(cum[-1] + dist(a, b))
    pts = [p for p, d in zip(pts, cum) if TRIM_M <= d <= cum[-1] - TRIM_M]
    if len(pts) < 10:
        return None
    pts = pts[::max(1, len(pts) // POINTS)]
    k = math.cos(math.radians(pts[0][0]))
    xy = [(lon * k, -lat) for lat, lon in pts]
    xs, ys = zip(*xy)
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    r = max(max(xs) - min(xs), max(ys) - min(ys)) / 2
    if r == 0:
        return None
    return [v for x, y in xy for v in (round((x - cx) / r * 100), round((y - cy) / r * 100))]

c = Garmin()
c.login(os.path.expanduser('~/.garminconnect'))
CACHE.mkdir(parents=True, exist_ok=True)
acts = []
for a in c.get_activities_by_date(f'{year}-01-01', datetime.date.today().isoformat()):
    t = a['activityType']['typeKey']
    if not any(k in t for k in ('running', 'walking', 'hiking')) or not a.get('distance'):
        continue
    aid = a['activityId']
    f = CACHE / f'{aid}.json'
    if f.exists():
        pts = json.loads(f.read_text())
    elif a.get('hasPolyline'):
        det = c.get_activity_details(aid, maxchart=1, maxpoly=1500)
        pts = [(p['lat'], p['lon']) for p in (det.get('geoPolylineDTO') or {}).get('polyline', [])]
        f.write_text(json.dumps(pts))
    else:
        pts = []
    start = a['startTimeLocal']
    acts.append({'d': start[:10], 'h': int(start[11:13]), 'km': round(a['distance'] / 1000, 2),
                 's': round(a.get('duration') or 0), 'up': round(a.get('elevationGain') or 0),
                 'p': shape(pts) if len(pts) > 1 else None,
                 'loc': (a.get('locationName') or '').strip()})   # só o município
acts.sort(key=lambda x: (x['d'], x['h']))
assert acts, 'nenhuma atividade'
OUT.write_text(json.dumps({'year': year, 'updated': datetime.date.today().isoformat(),
                           'acts': acts}, separators=(',', ':')))
print(len(acts), 'atividades |', sum(bool(a['p']) for a in acts), 'com desenho |',
      round(sum(a['km'] for a in acts)), 'km |', sum(a['up'] for a in acts), 'm D+ |',
      OUT.stat().st_size // 1024, 'KB')
