#!/usr/bin/env python3
"""Gera athlete_data.json (histórico da aba Painel) a partir do Garmin Connect.

    cd ~/scheduled-agent && .venv/bin/python ~/uai-gym-plan/tools/build_athlete_data.py

Só escreve athlete_data.json: não toca em index.html nem em garmin_metrics.json, não faz commit.
Execuções seguintes são incrementais (rebuscam os últimos 10 dias; --full rebusca o ano).
Entre execuções, a aba Painel completa os dias novos com garmin_metrics.json.
"""
import json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from garminconnect import Garmin

OUT = Path(__file__).resolve().parent.parent / "athlete_data.json"
SPORT = {"running": "run", "treadmill_running": "run", "track_running": "run", "trail_running": "run",
         "lap_swimming": "swim", "open_water_swimming": "swim", "walking": "walk", "hiking": "walk",
         "cycling": "bike", "road_biking": "bike", "indoor_cycling": "bike", "mountain_biking": "bike",
         "strength_training": "gym"}
WSPORT = {"running": "run", "swimming": "swim", "walking": "walk", "cycling": "bike", "strength_training": "gym"}


def r(x, n=0):
    return None if x is None else (round(x, n) if n else int(round(x)))


def activity(a):
    name = a.get("activityName") or "Atividade"
    z = [r(a.get(f"hrTimeInZone_{i}")) or 0 for i in range(1, 6)]
    return {"id": a["activityId"], "d": a["startTimeLocal"][:10],
            "s": SPORT.get((a.get("activityType") or {}).get("typeKey"), "other"),
            "n": name.split(" - ", 1)[-1],  # sem o prefixo da cidade, como no sync
            "km": r((a.get("distance") or 0) / 1000, 2) or None, "min": r((a.get("duration") or 0) / 60, 1),
            "hr": r(a.get("averageHR")), "up": r(a.get("elevationGain")),
            "load": r(a.get("activityTrainingLoad"), 1), "z": z if any(z) else None}


def steps(w):
    out = []

    def walk(items, rep):
        for s in items:
            if s.get("workoutSteps"):
                n = int(s.get("numberOfIterations") or 1)
                for _ in range(min(n, 30)):
                    walk(s["workoutSteps"], n)
            else:
                k = (s.get("endCondition") or {}).get("conditionTypeKey")
                v = s.get("endConditionValue")
                out.append({"n": s.get("description") or (s.get("stepType") or {}).get("stepTypeKey") or "etapa",
                            "km": r(v / 1000, 2) if v and k == "distance" else None,
                            "min": r(v / 60, 1) if v and k == "time" else None})
    for seg in w.get("workoutSegments") or []:
        walk(seg.get("workoutSteps") or [], 1)
    return out


def main():
    full = "--full" in sys.argv
    old = json.loads(OUT.read_text()) if OUT.exists() and not full else {}
    g = Garmin(); g.login(os.path.expanduser("~/.garminconnect"))
    today = date.today()
    start = date(today.year, 1, 1) if not old else today - timedelta(days=10)
    acts = {a["id"]: a for a in old.get("activities", []) if a["d"] < start.isoformat()}
    raw = g.get_activities_by_date(start.isoformat(), today.isoformat())
    acts.update({a["activityId"]: activity(a) for a in raw})

    ready = dict(old.get("readiness", {}))
    days = [(today - timedelta(days=i)).isoformat() for i in range(10 if old else 90)]

    def rd(d):
        try:
            v = g.get_training_readiness(d) or []
        except Exception as e:
            print("prontidão", d, e, file=sys.stderr); return d, None
        # leitura ao acordar, se houver; senão a primeira com sono válido, senão a mais recente
        best = next((x for x in v if x.get("inputContext") == "AFTER_WAKEUP_RESET"), None) \
            or next((x for x in reversed(v) if x.get("validSleep")), None) or (v[0] if v else None)
        return d, best and best.get("score")
    with ThreadPoolExecutor(4) as p:
        ready.update({d: s for d, s in p.map(rd, days) if s is not None})

    lows = old.get("zone_low")
    for a in raw:
        if a.get("hrTimeInZone_1"):
            lows = [z["zoneLowBoundary"] for z in g.get_activity_hr_in_timezones(a["activityId"])]
            break

    monday = (today - timedelta(days=today.weekday())).isoformat()
    cal = {}
    for n in range(3):
        y, m = divmod(today.year * 12 + today.month - 1 + n, 12)
        for i in g.connectapi(f"/calendar-service/year/{y}/month/{m}").get("calendarItems", []):
            if i.get("itemType") == "workout" and i["date"] >= monday and "Run Partner" not in i["title"]:
                cal[(i["date"], i["workoutId"])] = i["title"]
    plan = [p for p in old.get("planned", []) if p["d"] < monday]
    for (d, wid), title in sorted(cal.items()):
        w = g.get_workout_by_id(wid)
        plan.append({"d": d, "n": title,
                     # o coach publica caminhadas com esporte "running": o título manda
                     "s": "walk" if re.match(r"caminhada(?! com corrida)", title, re.I)
                          else WSPORT.get((w.get("sportType") or {}).get("sportTypeKey"), "other"),
                     "desc": (w.get("description") or "").replace("|||", "'").strip(), "steps": steps(w)})

    data = {"generated": today.isoformat(), "zone_low": lows,
            "activities": sorted(acts.values(), key=lambda a: a["d"], reverse=True),
            "readiness": dict(sorted(ready.items())), "planned": plan}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{OUT.name}: {len(acts)} atividades · {len(ready)} dias de prontidão · {len(plan)} treinos planejados · zonas {lows}")


if __name__ == "__main__":
    main()
