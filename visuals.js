/* Aba Visuals: retrospectiva do ano desenhada a partir de visuals.json (build_visuals.py) */
(function () {
  var root = document.getElementById('visuals-root'), started = false;
  if (!root) return;
  var HOT = '#f5a623', DIM = 'rgba(232,234,240,.28)';
  var MES = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
  var DIA = ['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function num(n) { return Math.round(n).toLocaleString('pt-BR'); }
  function sum(a, k) { return a.reduce(function (t, x) { return t + x[k]; }, 0); }
  function el(tag, cls, html, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function card(title) {
    var c = el('section', 'vz-card', null, root);
    el('div', 'vz-title', title, c);
    return c;
  }
  function canvas(parent, h) {
    var c = el('canvas', null, null, parent), d = Math.min(devicePixelRatio || 1, 2);
    var w = c.clientWidth; h = h || w;
    c.style.height = h + 'px'; c.width = w * d; c.height = h * d;
    var g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round';
    return { g: g, w: w, h: h, el: c };
  }
  function line(g, p, x, y, r, color, width) {
    g.beginPath(); g.moveTo(x + p[0] * r / 100, y + p[1] * r / 100);
    for (var i = 2; i < p.length; i += 2) g.lineTo(x + p[i] * r / 100, y + p[i + 1] * r / 100);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }
  /* posição fixa por índice (mesmo desenho a cada visita) */
  function rnd(i, s) { var v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }
  function scatter(i, cx, cy, R) {
    var a = rnd(i, 1) * 6.2832, d = Math.sqrt(rnd(i, 2)) * R * .66, r = R * (.2 + rnd(i, 3) * .14);
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, r];
  }

  function globe(acts, year) {
    var c = card('🌐 ' + year + ' em um círculo');
    c.classList.add('vz-wide');
    var box = el('div', 'vz-globe', null, c);
    var back = canvas(box), front = canvas(box);
    front.el.className = 'vz-over';
    var W = back.w, shaped = acts.filter(function (a) { return a.p; });
    var label = el('div', 'vz-month', '', c), big = el('div', 'vz-big', '', c), sub = el('div', 'vz-sub', '', c);
    var btn = el('button', 'vz-btn', '↻ Repetir', c), raf;
    var longest = shaped.reduce(function (m, a) { return a.km > m.km ? a : m; }, shaped[0]);
    function stats(list) {
      big.innerHTML = num(sum(list, 'km')) + '<small> km</small>';
      sub.textContent = list.length + ' atividades · ' + num(sum(list, 's') / 3600) + ' horas · +' + num(sum(list, 'up')) + ' m';
    }
    function play() {
      cancelAnimationFrame(raf);
      back.g.clearRect(0, 0, W, W);
      var t0 = null, done = 0, dur = calm ? 1 : 9000;
      function step(t) {
        t0 = t0 || t;
        var n = Math.max(1, Math.min(acts.length, Math.ceil((t - t0) / dur * acts.length)));
        front.g.clearRect(0, 0, W, W);
        for (; done < n; done++) if (acts[done].p) {
          var s = scatter(done, W / 2, W / 2, W / 2);
          line(back.g, acts[done].p, s[0], s[1], s[2], DIM, .7);
        }
        if (n < acts.length) {
          for (var i = Math.max(0, n - 6); i < n; i++) if (acts[i].p) {
            var q = scatter(i, W / 2, W / 2, W / 2);
            line(front.g, acts[i].p, q[0], q[1], q[2], HOT, 2);
          }
          label.textContent = MES[+acts[n - 1].d.slice(5, 7) - 1];
          stats(acts.slice(0, n));
          raf = requestAnimationFrame(step);
        } else {
          front.g.fillStyle = 'rgba(27,32,48,.55)';
          front.g.beginPath(); front.g.arc(W / 2, W / 2, W / 2, 0, 6.2832); front.g.fill();
          line(front.g, longest.p, W / 2, W / 2, W * .38, HOT, 3);
          label.textContent = 'MAIS LONGA · ' + longest.d.slice(8) + '/' + longest.d.slice(5, 7) + ' · ' + String(longest.km).replace('.', ',') + ' KM';
          stats(acts);
        }
      }
      raf = requestAnimationFrame(step);
    }
    btn.onclick = play;
    play();
  }

  /* voo por dentro dos desenhos: um caminho único percorre cada treino, um após o outro */
  function chase(acts, year) {
    var c = card('🛰️ Voando por dentro de cada treino'); c.classList.add('vz-wide');
    var box = el('div', 'vz-chase', null, c), v = canvas(box, Math.round(Math.min(c.clientWidth - 32, 520) * 1.33));
    var g = v.g, W = v.w, H = v.h;
    var top = el('div', 'vz-top', '<span>' + year + '</span><span></span>', box), month = top.lastChild;
    var hud = el('div', 'vz-hud', '<b></b><span></span>', box), big = hud.firstChild, sub = hud.lastChild;
    var bar = el('div', 'vz-ctrl', null, c);
    var btn = el('button', 'vz-btn', '', bar), spd = el('button', 'vz-btn', '', bar), again = el('button', 'vz-btn', '↻ Do início', bar);

    /* monta o caminho: desenho, ligação curta, próximo desenho... (a posição no mapa não importa) */
    var P = [], S = [], routes = [], legs = [], len = 0, time = 0, ex = 0, ey = 0, ez = 0, km = 0, up = 0, secs = 0;
    function push(x, y, z) {
      var q = P[P.length - 1];
      if (q) len += Math.hypot(x - q[0], y - q[1], z - q[2]);
      P.push([x, y, z]); S.push(len);
    }
    acts.forEach(function (a, n) {
      var before = { km: km, up: up, s: secs };
      km += a.km; up += a.up; secs += a.s;
      if (!a.p) { if (legs.length) { var l = legs[legs.length - 1]; l.km = km; l.up = up; l.s = secs; l.n = n + 1; } return; }
      var R = .8 + Math.sqrt(a.km) * .3, dir = 1.5708 + Math.sin(routes.length * .45) * .9;
      var z = Math.sin(routes.length * .8) * .9, pts = [];
      for (var i = 0; i < a.p.length; i += 2) pts.push([(a.p[i] - a.p[0]) / 100 * R, (a.p[1] - a.p[i + 1]) / 100 * R, z]);
      var sx = ex + Math.cos(dir) * (R + .8), sy = ey + Math.sin(dir) * (R + .8);
      var s0 = len;
      if (routes.length) for (var k = 1; k < 8; k++) push(ex + (sx - ex) * k / 8, ey + (sy - ey) * k / 8, ez + (z - ez) * k / 8);
      pts.forEach(function (q) { q[0] += sx; q[1] += sy; push(q[0], q[1], q[2]); });
      var end = pts[pts.length - 1]; ex = end[0]; ey = end[1]; ez = z;
      routes.push({ pts: pts });
      var dur = 500 + Math.sqrt(a.km) * 240;          /* ~1,3 s para 10 km */
      legs.push({ t0: time, dur: dur, s0: s0, s1: len, from: before, km: km, up: up, s: secs, n: n + 1, a: a });
      time += dur;
    });

    function legAt(t) {
      var lo = 0, hi = legs.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (legs[m].t0 + legs[m].dur < t) lo = m + 1; else hi = m; }
      return lo;
    }
    function indexAt(d) {
      var lo = 1, hi = S.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (S[m] < d) lo = m + 1; else hi = m; }
      return lo;
    }
    function pointAt(d) {
      d = Math.max(0, Math.min(len, d));
      var i = indexAt(d), a = P[i - 1], b = P[i], f = Math.max(0, Math.min(1, (d - S[i - 1]) / ((S[i] - S[i - 1]) || 1)));
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }

    var clock = 0, rate = 1, last = null, raf = 0, seen = false, paused = calm;
    var cam, CX = W / 2, CY = H * .54, D = 4, F = W * .98, SIN = Math.sin(.66), COS = Math.cos(.66);
    function where(t) {
      var i = legAt(t), l = legs[i], f = Math.max(0, Math.min(1, (t - l.t0) / l.dur));
      return { i: i, f: f, d: l.s0 + (l.s1 - l.s0) * f };
    }
    /* a câmera olha para a média do trecho (sem tremer) e gira para onde o trajeto vai */
    function aim(d) {
      var here = pointAt(d), x = 0, y = 0, z = 0;
      for (var k = -3; k <= 3; k++) { var p = pointAt(d + k * .16); x += p[0] / 7; y += p[1] / 7; z += p[2] / 7; }
      var ahead = pointAt(d + 1.8), back = pointAt(d - .5);
      return { x: x, y: y, z: z, yaw: Math.atan2(ahead[1] - back[1], ahead[0] - back[0]), here: here };
    }
    function reset() { var a = aim(0); cam = { x: a.x, y: a.y, z: a.z, yaw: a.yaw, w: where(0), here: a.here }; }
    function update(dt) {
      var w = where(clock), a = aim(w.d), f = 1 - Math.exp(-dt * rate / 160);
      cam.x += (a.x - cam.x) * f; cam.y += (a.y - cam.y) * f; cam.z += (a.z - cam.z) * f;
      cam.yaw += Math.atan2(Math.sin(a.yaw - cam.yaw), Math.cos(a.yaw - cam.yaw)) * (1 - Math.exp(-dt * rate / 420));
      cam.w = w; cam.here = a.here;
    }
    function view(p) {
      var dx = p[0] - cam.x, dy = p[1] - cam.y, dz = p[2] - cam.z;
      var sn = Math.sin(cam.yaw), cs = Math.cos(cam.yaw);
      var side = dx * sn - dy * cs, fwd = dx * cs + dy * sn;
      return [side, fwd * SIN + dz * COS, D + fwd * COS - dz * SIN];
    }
    /* trecho de reta em tela, cortando o que ficou atrás da câmera */
    function seg(a, b) {
      var NEAR = .5;
      if (a[2] < NEAR && b[2] < NEAR) return null;
      if (a[2] < NEAR || b[2] < NEAR) {
        var t = (NEAR - a[2]) / (b[2] - a[2]), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR];
        if (a[2] < NEAR) a = m; else b = m;
      }
      return [CX + F * a[0] / a[2], CY - F * a[1] / a[2], CX + F * b[0] / b[2], CY - F * b[1] / b[2], D * 2 / (a[2] + b[2])];
    }
    function strokes(list, color, width, glow) {
      var buckets = [[], [], [], [], []];
      list.forEach(function (r) {
        var prev = view(r.pts[0]);
        for (var i = 1; i < r.pts.length; i++) {
          var cur = view(r.pts[i]), q = seg(prev, cur);
          prev = cur;
          if (q) buckets[q[4] < .45 ? 0 : q[4] < .75 ? 1 : q[4] < 1.2 ? 2 : q[4] < 2 ? 3 : 4].push(q);
        }
      });
      [.35, .6, 1, 1.7, 2.8].forEach(function (s, k) {
        if (!buckets[k].length) return;
        g.beginPath();
        var px, py;
        buckets[k].forEach(function (q) {
          if (q[0] !== px || q[1] !== py) g.moveTo(q[0], q[1]);
          g.lineTo(px = q[2], py = q[3]);
        });
        if (glow) { g.strokeStyle = 'rgba(248,72,16,.15)'; g.lineWidth = width * s * 3.4; g.stroke(); }
        g.strokeStyle = color; g.lineWidth = width * s; g.stroke();
      });
    }
    /* cauda: o próprio caminho recém-percorrido, grosso perto da câmera e esmaecendo */
    function tail(d) {
      var N = 90, L = Math.max(1.5, Math.min(6, d - legs[cam.w.i].s0)), prev = view(pointAt(d));
      g.lineCap = 'butt';
      for (var i = 1; i <= N && d - L * (i - 1) / N > 0; i++) {
        var cur = view(pointAt(d - L * i / N)), q = seg(prev, cur), age = i / N;
        prev = cur;
        if (!q) continue;
        g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]);
        g.strokeStyle = 'rgba(242,62,12,' + (age < .55 ? 1 : (1 - age) / .45) + ')';
        g.lineWidth = Math.min(W * .045, (2.2 + age * 7) * Math.min(2.2, q[4])); g.stroke();
      }
      g.lineCap = 'round';
    }
    function draw() {
      var w = cam.w, i = w.i, l = legs[i], done = clock >= time;
      g.fillStyle = '#e6e0d9'; g.fillRect(0, 0, W, H);
      function span(a, b) { return routes.slice(Math.max(0, i + a), Math.max(0, i + b)); }
      strokes(span(8, 16).concat(span(-12, -6)), 'rgba(40,36,32,.13)', 1);
      strokes(span(4, 8).concat(span(-6, -2)), 'rgba(40,36,32,.3)', 1.1);
      strokes(span(1, 4).concat(span(-2, 0)), 'rgba(20,18,16,.55)', 1.2);
      strokes(span(0, 1), 'rgba(20,18,16,.92)', 1.7);          /* desenho que está sendo percorrido */
      tail(w.d);
      var p = view(cam.here);
      g.fillStyle = '#111'; g.beginPath(); g.arc(CX + F * p[0] / p[2], CY - F * p[1] / p[2], Math.max(5, W * .016), 0, 6.2832); g.fill();
      var fade = g.createLinearGradient(0, H * .74, 0, H * .87);
      fade.addColorStop(0, 'rgba(230,224,217,0)'); fade.addColorStop(1, '#e6e0d9');
      g.fillStyle = fade; g.fillRect(0, H * .74, W, H * .26);

      function mix(a, b) { return done ? b : a + (b - a) * w.f; }
      var n = done ? acts.length : l.n;
      month.textContent = l.a.d.slice(8) + ' ' + MES[+l.a.d.slice(5, 7) - 1] + ' · ' + String(l.a.km.toFixed(1)).replace('.', ',') + ' km';
      big.innerHTML = num(mix(l.from.km, done ? km : l.km)) + (done ? '<small> km</small>' : '');
      sub.innerHTML = '<i>' + n + (n === 1 ? ' atividade' : ' atividades') + '</i><i>' + num(mix(l.from.s, done ? secs : l.s) / 3600) +
        ' horas</i><i>+' + num(mix(l.from.up, done ? up : l.up)) + ' m</i>';
    }
    function label() {
      btn.textContent = clock >= time ? '↻ Repetir' : paused ? '▶ Tocar' : '⏸ Pausar';
      spd.textContent = 'Velocidade ' + String(rate).replace('.', ',') + '×';
    }
    function frame(t) {
      var dt = last == null ? 16 : Math.min(100, t - last);
      last = t; clock = Math.min(time, clock + dt * rate);
      update(dt); draw();
      if (clock < time && seen && !paused) raf = requestAnimationFrame(frame);
      else { raf = 0; label(); }
    }
    function run() {
      cancelAnimationFrame(raf); raf = 0; last = null; label();
      if (seen && !paused && clock < time) raf = requestAnimationFrame(frame);
    }
    function restart() { clock = 0; reset(); draw(); paused = false; run(); }
    /* vai direto para um instante (ms) */
    box.seek = function (ms) {
      paused = true; run(); clock = Math.max(0, ms - 2000); reset();
      var a = aim(where(clock).d); cam.x = a.x; cam.y = a.y; cam.z = a.z; cam.yaw = a.yaw;
      while (clock < ms) { clock = Math.min(ms, clock + 16); update(16); }
      draw(); label();
    };
    btn.onclick = v.el.onclick = function () {
      if (clock >= time) return restart();
      paused = !paused; run();
    };
    spd.onclick = function () { rate = { 1: 2, 2: 4, 4: .5, 0.5: 1 }[rate]; label(); };
    again.onclick = restart;
    reset(); clock = 700; update(16); draw(); clock = 0; reset(); label();
    /* só anima enquanto o quadro está na tela */
    new IntersectionObserver(function (e) { seen = e[0].intersectionRatio >= .4; run(); }, { threshold: [0, .4] }).observe(box);
  }

  function months(acts) {
    var grid = el('div', 'vz-months', null, card('🗓️ Mês a mês'));
    MES.forEach(function (m, i) {
      var list = acts.filter(function (a) { return +a.d.slice(5, 7) === i + 1; });
      var cell = el('div', null, '<b>' + m + '</b><span>' + num(sum(list, 'km')) + ' km</span>', grid);
      var v = canvas(cell);
      list.forEach(function (a, j) {
        if (!a.p) return;
        var s = scatter(j + i * 40, v.w / 2, v.w / 2, v.w / 2);
        line(v.g, a.p, s[0], s[1], s[2], 'rgba(245,166,35,.6)', .7);
      });
    });
  }

  function everyRoute(acts) {
    var shaped = acts.filter(function (a) { return a.p; });
    var c = card('🧩 Cada saída, um desenho'); c.classList.add('vz-wide');
    el('div', 'vz-note', shaped.length + ' trajetos em ordem de data · em laranja, 21 km ou mais', c);
    var w = c.clientWidth - 32, cols = Math.max(8, Math.floor(w / 46)), s = w / cols;
    var v = canvas(c, Math.ceil(shaped.length / cols) * s);
    shaped.forEach(function (a, i) {
      var hot = a.km >= 21;
      line(v.g, a.p, (i % cols + .5) * s, (Math.floor(i / cols) + .5) * s, s * .38, hot ? HOT : '#c5c9d6', hot ? 1.8 : 1);
    });
  }

  function numbers(acts) {
    var c = card('🔢 O ano em números'), km = sum(acts, 'km'), up = sum(acts, 'up'), h = sum(acts, 's') / 3600;
    [[(km / 217).toFixed(1).replace('.', ','), 'vezes a Brazil 135 (217 km)', num(km) + ' km'],
     [(up / 8849).toFixed(1).replace('.', ','), 'vezes a altura do Everest', '+' + num(up) + ' m'],
     [num(h / 2), 'filmes de 2 horas', num(h) + ' h em movimento']].forEach(function (r) {
      el('div', 'vz-fact', '<strong>' + r[0] + '</strong> ' + r[1] + '<span>' + r[2] + '</span>', c);
    });
  }

  function bars(parent, labels, values, fmt, hi) {
    var max = Math.max.apply(null, values) || 1, box = el('div', 'vz-bars', null, parent);
    values.forEach(function (x, i) {
      el('div', 'vz-bar' + (x === max ? ' on' : ''),
        '<em>' + (x === max || hi ? fmt(x) : '') + '</em><i style="height:' + (x / max * 100) + 'px"></i><span>' + labels[i] + '</span>', box);
    });
  }

  function monthBars(acts) {
    var v = MES.map(function (_, i) { return sum(acts.filter(function (a) { return +a.d.slice(5, 7) === i + 1; }), 'km'); });
    var best = v.indexOf(Math.max.apply(null, v));
    var c = card('📈 Volume por mês');
    el('div', 'vz-note', 'Mês mais forte: ' + MES[best] + ' · ' + num(v[best]) + ' km', c);
    bars(c, MES.map(function (m) { return m[0]; }), v, num);
  }

  function heat(acts, year) {
    var day = {};
    acts.forEach(function (a) { day[a.d] = (day[a.d] || 0) + a.km; });
    var c = card('🔥 365 dias'); c.classList.add('vz-wide');
    var box = el('div', 'vz-heat', null, c), active = 0, run = 0, best = 0;
    MES.forEach(function (m, i) {
      el('b', null, m, box);
      for (var d = 1; d <= 31; d++) {
        var date = new Date(Date.UTC(year, i, d)), cell = el('i', null, null, box);
        if (date.getUTCMonth() !== i) { cell.style.visibility = 'hidden'; continue; }
        var key = date.toISOString().slice(0, 10), km = day[key];
        if (km) {
          active++; best = Math.max(best, ++run);
          cell.style.background = 'rgba(245,166,35,' + Math.min(1, .3 + km / 30) + ')';
          cell.title = d + '/' + (i + 1) + ': ' + num(km) + ' km';
        } else run = 0;
      }
    });
    el('div', 'vz-note', '<b>' + active + '</b> dias ativos · maior sequência: <b>' + best + '</b> dias', c);
  }

  function type(acts) {
    var week = [0, 0, 0, 0, 0, 0, 0], hours = [];
    for (var i = 0; i < 24; i++) hours.push(0);
    acts.forEach(function (a) { week[(new Date(a.d + 'T12:00:00Z').getUTCDay() + 6) % 7]++; hours[a.h]++; });
    var peak = hours.indexOf(Math.max.apply(null, hours)), fav = week.indexOf(Math.max.apply(null, week));
    var when = peak < 12 ? 'Madrugador' : peak < 18 ? 'Vespertino' : 'Noturno';
    var c = card('🏃 Seu perfil');
    el('div', 'vz-type', when, c);
    el('div', 'vz-note', 'Hora de largada mais comum: ' + peak + 'h · dia preferido: ' + DIA[fav], c);
    bars(c, DIA, week, num, true);
    var v = canvas(el('div', 'vz-clock', null, c)), g = v.g, m = v.w / 2, max = Math.max.apply(null, hours);
    hours.forEach(function (n, h) {
      var a = h / 24 * 6.2832 - 1.5708, r0 = m * .34, r1 = r0 + (n / max) * m * .46;
      g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
      g.lineTo(m + Math.cos(a) * Math.max(r1, r0 + 2), m + Math.sin(a) * Math.max(r1, r0 + 2));
      g.strokeStyle = h === peak ? HOT : '#c5c9d6'; g.lineWidth = 5; g.stroke();
    });
    g.fillStyle = '#8892a4'; g.font = '700 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [0, 6, 12, 18].forEach(function (h) {
      var a = h / 24 * 6.2832 - 1.5708;
      g.fillText(h + 'h', m + Math.cos(a) * m * .9, m + Math.sin(a) * m * .9);
    });
  }

  function start() {
    if (started) return;
    started = true;
    root.innerHTML = '<p style="color:var(--muted)">Carregando…</p>';
    fetch('visuals.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) {
      var a = d.acts;
      root.innerHTML = '';
      el('p', 'vz-note vz-wide', 'Corridas e caminhadas de ' + d.year + ' · dados do Garmin até ' + d.updated.split('-').reverse().join('/'), root);
      globe(a, d.year); chase(a, d.year); months(a); numbers(a); everyRoute(a); monthBars(a); type(a); heat(a, d.year);
    }).catch(function () {
      started = false;
      root.innerHTML = '<p style="color:var(--muted)">Não consegui carregar os visuais. Toque na aba de novo.</p>';
    });
  }
  document.getElementById('nav-visuals').addEventListener('click', start);
})();
