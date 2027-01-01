#!/usr/bin/env python3
"""Lê os relatórios do Run Partner no Obsidian e gera feedback.json (aba Visuals).

Uso: python3 tools/build_feedback.py   (depois, revisar o que mudou e commitar)

O site é público. Só saem: números do treino, resumo, resistência, anotações ditas de
propósito ("nota: ...") e percepções reconhecidas por tema. Nunca sai "O que eu ouvi",
nem fala solta que não casa com um tema.
"""
import json, re, unicodedata
from pathlib import Path

PASTA = Path.home() / 'Library/Mobile Documents/iCloud~md~obsidian/Documents/Relatórios de Treino'
SAIDA = Path(__file__).resolve().parent.parent / 'feedback.json'
KM_MIN = 1  # abaixo disso é teste do app

TEMAS = [  # (id, nome, padrão sobre texto sem acento)
    ('panturrilha', 'Dor na panturrilha', r'panturrilh'),
    ('joelho', 'Dor no joelho', r'joelh'),
    ('pe', 'Dor no pé', r'\bpes?\b|bolha|tornozel|calcanh|unha'),
    ('costas', 'Dor nas costas', r'lombar|costas|coluna'),
    ('coxa', 'Dor na coxa ou quadril', r'coxa|quadric|posterior|quadril|glute'),
    ('dor', 'Outras dores', r'\bdor(es)?\b|incomod|desconfort|doendo'),
    ('cansaco', 'Cansaço', r'cansa|cansad|pesad|exaust|fadiga|sem forca|sono'),
    ('gi', 'Estômago', r'enjoo|nausea|estomag|vomit|intestin|barriga'),
    ('agua', 'Sede ou fome', r'\bsede\b|\bfome\b'),
    ('clima', 'Calor ou frio', r'calor|quente|\bfrio'),
    ('humor', 'Ânimo', r'animad|desanim|motiva|frustra|feliz|focad'),
    ('registro', 'Relógio ou registro', r'relogio|garmin|\bgps\b'),
]
LOCAIS = {'panturrilha', 'joelho', 'pe', 'costas', 'coxa'}
TIPO = {'dor': 'dor', 'cansaco': 'cansaco', 'fome': 'agua', 'sede': 'agua', 'calor': 'clima',
        'frio': 'clima', 'humor / animo': 'humor', 'humor': 'humor'}


def plano(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if unicodedata.category(c) != 'Mn')


def num(md, rot):
    m = re.search(r'\*\*' + re.escape(rot) + r':\*\* \+?(-?[\d.]+)', md)
    return float(m[1]) if m else None


def secao(md, nome):
    m = re.search(r'^## ' + nome + r'\n(.*?)(?=^## |^---|\Z)', md, re.S | re.M)
    return m[1].strip() if m else ''


def minutos(h):
    return int(h[:2]) * 60 + int(h[3:5])


def notas(md):
    brutas = []
    dados = {}  # o que o app conferiu na hora e 10 min depois
    for l in secao(md, 'Anotações').splitlines():
        d = re.match(r'  - (Dados na hora|Depois): (.+)', l)
        if d and brutas:
            dados.setdefault(brutas[-1][0], []).append(d[2].strip())
        m = re.match(r'- \*\*(\d\d:\d\d)(.*?)\*\*: (.+)', l)
        if m:
            km = re.search(r'km ([\d,]+)', m[2])
            brutas.append((m[1], float(km[1].replace(',', '.')) if km else None, m[3].strip(), None, True))
    tipo = None
    for l in secao(md, 'Percepções').splitlines():
        if l.startswith('### '):
            p = plano(l[4:].strip()); tipo = TIPO.get(p) or ('gi' if 'gastro' in p or p == 'gi' else None)
        m = re.match(r'- (\d\d:\d\d)(?: \(\d+/10\))? — (.+)', l)
        if m:
            brutas.append((m[1], None, m[2].strip(), tipo, False))
    out, local = [], None
    for hora, km, texto, tipo, propria in sorted(brutas, key=lambda b: b[0]):
        t = plano(texto)
        tema = next((i for i, _, rx in TEMAS if re.search(rx, t)), None) or tipo
        if tema is None:
            if not propria:
                continue  # fala solta
            tema = 'outro'
        if tema in LOCAIS:
            local = tema
        elif tema == 'dor' and local:
            tema = local  # "incômodo aumentando" continua a dor já localizada no mesmo treino
        ant = next((n for n in out if n['tema'] == tema and minutos(hora) - minutos(n['hora']) <= 1), None)
        if ant:  # mesma coisa repetida em seguida: fica a mais curta com conteúdo próprio
            if len(t.split()) < len(ant['texto'].split()) and len(ant['texto'].split()) > 9 or len(ant['texto'].split()) <= 2:
                ant['texto'] = texto
            continue
        out.append({'hora': hora, 'km': km, 'tema': tema, 'texto': texto, **({'dados': dados[hora]} if propria and hora in dados else {})})
    return out


def main():
    treinos, vistos = [], set()
    for f in sorted(PASTA.glob('20*.md')):
        md = f.read_text(encoding='utf-8')
        km, ini = num(md, 'Distância') or 0, re.search(r'\*\*Início:\*\* (\d\d:\d\d)', md)
        chave = (f.name[:10], ini[1] if ini else '')
        if km < KM_MIN or chave in vistos:
            continue
        vistos.add(chave)
        fc = num(md, 'FC média')
        drift = num(md, 'Drift (só corrida)')
        treinos.append({
            'd': f.name[:10], 'km': round(km, 1), 'min': int(num(md, 'Duração') or 0),
            'fc': int(fc) if fc else None, 'temp': num(md, 'Temp'),
            'drift': num(md, 'Drift final') if drift is None else drift,
            'resumo': secao(md, 'Resumo'),
            'resistencia': [l[2:].strip() for l in secao(md, 'Resistência').splitlines() if l.startswith('- ')],
            'notas': notas(md),
        })
    treinos.sort(key=lambda t: t['d'])
    nomes = {i: n for i, n, _ in TEMAS}; nomes['outro'] = 'Outras notas'
    SAIDA.write_text(json.dumps({'temas': nomes, 'treinos': treinos}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    for t in treinos:
        print(t['d'], t['km'], 'km', t['drift'], [(n['hora'], n['tema'], n['texto']) for n in t['notas']])


if __name__ == '__main__':
    main()
