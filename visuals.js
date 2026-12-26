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
  function canvas(parent, h, dpr) {
    var c = el('canvas', null, null, parent), d = Math.min(devicePixelRatio || 1, dpr || 2);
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

  /* túnel: cada treino é um desenho em pé, um atrás do outro; a câmera passa pelo meio deles */
  function chase(acts, year) {
    var c = card('🛰️ Passando por dentro de cada treino'); c.classList.add('vz-wide');
    var box = el('div', 'vz-chase', null, c), v = canvas(box, Math.round(Math.min(c.clientWidth - 32, 520) * 1.33), 1.6);
    var g = v.g, W = v.w, H = v.h;
    var top = el('div', 'vz-top', '<span>' + year + '</span><span></span>', box), month = top.lastChild;
    var hud = el('div', 'vz-hud', '<b></b><span></span>', box), big = hud.firstChild, sub = hud.lastChild;
    var bar = el('div', 'vz-ctrl', null, c);
    var btn = el('button', 'vz-btn', '', bar), spd = el('button', 'vz-btn', '', bar), again = el('button', 'vz-btn', '↻ Do início', bar);

    /* sums[i] = totais antes da atividade i; a profundidade i é a posição dela no túnel */
    var sums = [{ km: 0, up: 0, s: 0 }];
    acts.forEach(function (a, n) { var p = sums[n]; sums.push({ km: p.km + a.km, up: p.up + a.up, s: p.s + a.s }); });
    /* todas as saídas partem do mesmo ponto, na escala real (km) e no mesmo plano:
       assim elas se sobrepõem em volta de casa, como num mapa */
    var routes = acts.map(function (a) {
      if (!a.p) return null;
      var p = a.p, L = 0, i, pts = [], at = [0];
      for (i = 2; i < p.length; i += 2) { L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); at.push(L); }
      var k = Math.max(a.km - .4, .5) / (L || 1) / .95;                /* 1 unidade = 0,95 km */
      for (i = 0; i < p.length; i += 2) pts.push([(p[i] - p[0] * .45) * k, (p[1] * .45 - p[i + 1]) * k]);   /* entre a largada e o centro */
      return { pts: pts, at: at.map(function (d) { return d / (L || 1); }) };
    });
    /* onde o corredor está: a posição avança pela linha do treino atual */
    function runner(t) {
      var i = Math.max(0, Math.min(acts.length - 1, Math.floor(t)));
      while (i > 0 && !routes[i]) i--;
      var r = routes[i];
      if (!r) return [0, 0];
      var f = Math.max(0, Math.min(1, t - i)), j = 1;
      while (j < r.at.length - 1 && r.at[j] < f) j++;
      var q = Math.max(0, Math.min(1, (f - r.at[j - 1]) / ((r.at[j] - r.at[j - 1]) || 1))), a = r.pts[j - 1], b = r.pts[j];
      return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
    }
    /* caminho da câmera calculado uma vez e bem alisado: é o que tira o tremor */
    var STEP = .05, path = (function () {
      var n = Math.ceil(acts.length / STEP) + 1, x = new Float32Array(n), y = new Float32Array(n), i;
      for (i = 0; i < n; i++) { var p = runner(i * STEP); x[i] = p[0]; y[i] = p[1]; }
      [x, y].forEach(function (a) {                  /* três médias móveis ≈ filtro gaussiano */
        for (var pass = 0; pass < 3; pass++) {
          var src = Float32Array.from(a), R = 16, sum = 0, j;
          for (j = -R; j <= R; j++) sum += src[Math.max(0, Math.min(n - 1, j))];
          for (j = 0; j < n; j++) {
            a[j] = sum / (2 * R + 1);
            sum += src[Math.min(n - 1, j + R + 1)] - src[Math.max(0, j - R)];
          }
        }
      });
      return { x: x, y: y, n: n };
    })();
    function camera(t) {
      var u = Math.max(0, Math.min(path.n - 1.001, t / STEP)), i = Math.floor(u), f = u - i;
      return [path.x[i] + (path.x[i + 1] - path.x[i]) * f, path.y[i] + (path.y[i + 1] - path.y[i]) * f];
    }
    /* menos pontos só para desenhar (o celular agradece) */
    routes.forEach(function (r) {
      if (!r) return;
      var k = Math.max(1, Math.ceil(r.pts.length / 80)), q = [];
      r.pts.forEach(function (p, i) { if (i % k === 0 || i === r.pts.length - 1) q.push(p[0], p[1]); });
      r.line = Float32Array.from(q);
    });

    var RATE = 3.5, hudAt = 0, shownPlace = null, shownAt = -1, N = acts.length, pos = 0, rate = 1, last = null, raf = 0, seen = false, paused = calm;
    var F = W * .7, CY = H * .47, EYE = .55, NEAR = .14, COS = Math.cos(.82), SIN = Math.sin(.82), cam = [0, 0], yaw = 0;
    function center() {
      return [W / 2 + Math.sin(pos * .21) * W * .03, CY + Math.sin(pos * .13) * H * .012];
    }
    function drawRoute(r, depth, o, color, width, glow) {
      var cs = Math.cos(yaw), sn = Math.sin(yaw);
      g.beginPath();
      var pen = false;
      var q = r.line;
      for (var i = 0; i < q.length; i += 2) {
        var dx = q[i] - cam[0], dy = q[i + 1] - cam[1], x = dx * cs - dy * sn, y = dx * sn + dy * cs;
        var z = depth + EYE + y * SIN * .45;            /* plano inclinado: longe para cima, perto para baixo */
        if (z < NEAR) { pen = false; continue; }
        var sx = o[0] + F * x / z, sy = o[1] - F * y * COS / z;
        if (pen) g.lineTo(sx, sy); else g.moveTo(sx, sy);
        pen = true;
      }
      var w = Math.max(.45, Math.min(width * 2.8, width * 2.2 / (depth + EYE + 1)));
      g.globalAlpha = Math.max(0, Math.min(1, (depth + EYE - NEAR) / .45));   /* some ao passar pela câmera */
      if (glow) { g.strokeStyle = 'rgba(248,72,16,.16)'; g.lineWidth = w * 3.4; g.stroke(); }
      g.strokeStyle = color; g.lineWidth = w; g.stroke();
      g.globalAlpha = 1;
    }
    /* cauda: curva lisa que sai de baixo e afina até o ponto */
    function tail(o) {
      var u0 = camera(pos - .5), u1 = camera(pos + .5), cs = Math.cos(yaw), sn = Math.sin(yaw);
      var vx = (u1[0] - u0[0]) * cs - (u1[1] - u0[1]) * sn;                 /* a cauda inclina para onde o percurso vira */
      var bend = Math.max(-1, Math.min(1, vx * .8));
      var bx = o[0] - bend * W * .3, by = H * .9, qx = o[0] + bend * W * .03, qy = o[1] + H * .17, L = [], R = [], M = 24;
      for (var i = 0; i <= M; i++) {
        var t = i / M, u = 1 - t;
        var x = u * u * o[0] + 2 * u * t * qx + t * t * bx, y = u * u * o[1] + 2 * u * t * qy + t * t * by;
        var tx = u * (qx - o[0]) + t * (bx - qx), ty = u * (qy - o[1]) + t * (by - qy), n = Math.hypot(tx, ty) || 1;
        var w = (1.2 + t * W * .036) / 2;
        L.push([x - ty / n * w, y + tx / n * w]); R.push([x + ty / n * w, y - tx / n * w]);
      }
      var fill = g.createLinearGradient(0, o[1], 0, by);
      fill.addColorStop(0, '#f23c0c'); fill.addColorStop(.65, '#f4470f'); fill.addColorStop(1, 'rgba(244,90,30,0)');
      g.beginPath();
      L.concat(R.reverse()).forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      g.fillStyle = fill; g.fill();
    }
    function draw() {
      cam = camera(pos); yaw = Math.sin(pos * .09) * .5 + Math.sin(pos * .031) * .4;
      var o = center(), done = pos >= N, at = Math.min(N - 1, Math.floor(pos)), f = done ? 1 : pos - at;
      g.lineCap = g.lineJoin = 'round';
      g.fillStyle = '#e6e0d9'; g.fillRect(0, 0, W, H);
      /* do fundo para a frente */
      function ramp(a, b, t) { t = Math.max(0, Math.min(1, t)); return a + (b - a) * t; }
      for (var i = Math.min(N - 1, at + 36); i >= Math.max(0, at - 1); i--) {
        var r = routes[i];
        if (!r) continue;
        var k = i - pos, hot = Math.max(0, Math.min(1, 3.4 - k)), mid = (k - 9) / 4;   /* laranja → preto → cinza, sem saltos */
        var color = 'rgba(' + Math.round(ramp(22, 242, hot)) + ',' + Math.round(ramp(20, 62, hot)) + ',' + Math.round(ramp(18, 12, hot)) + ',' +
          (ramp(.88, .34, mid) * ramp(1, 0, (k - 24) / 12)).toFixed(3) + ')';
        drawRoute(r, k * .27, o, color, ramp(1.8, 1.45, mid), hot > .6 && k < 1.6);
      }
      tail(o);
      g.fillStyle = '#111'; g.beginPath(); g.arc(o[0], o[1], Math.max(4.5, W * .014), 0, 6.2832); g.fill();
      var fade = g.createLinearGradient(0, H * .74, 0, H * .87);
      fade.addColorStop(0, 'rgba(230,224,217,0)'); fade.addColorStop(1, '#e6e0d9');
      g.fillStyle = fade; g.fillRect(0, H * .74, W, H * .26);

      var a = acts[at], s0 = sums[at], s1 = sums[at + 1];
      function mix(key) { return s0[key] + (s1[key] - s0[key]) * f; }
      var now = performance.now();
      if (!done && !paused && now - hudAt < 120) return;       /* mexer no texto a cada quadro trava */
      hudAt = now;
      if (at !== shownAt) {
        shownAt = at; shownPlace = a.loc || shownPlace;
        month.innerHTML = '';
        el('b', null, null, month).textContent = shownPlace || '';
        el('span', null, a.d.slice(8) + ' ' + MES[+a.d.slice(5, 7) - 1] + ' · ' + String(a.km.toFixed(1)).replace('.', ',') + ' km', month);
      }
      big.innerHTML = num(mix('km')) + (done ? '<small> km</small>' : '');
      sub.innerHTML = '<i>' + (at + 1) + (at ? ' atividades' : ' atividade') + '</i><i>' + num(mix('s') / 3600) + ' horas</i><i>+' + num(mix('up')) + ' m</i>';
    }
    function label() {
      btn.textContent = pos >= N ? '↻ Repetir' : paused ? '▶ Tocar' : '⏸ Pausar';
      spd.textContent = 'Velocidade ' + String(rate).replace('.', ',') + '×';
    }
    function frame(t) {
      var dt = last == null ? 16 : Math.min(100, t - last);
      last = t; pos = Math.min(N, pos + dt / 1000 * RATE * rate);
      draw();
      if (pos < N && seen && !paused) raf = requestAnimationFrame(frame);
      else { raf = 0; label(); }
    }
    function run() {
      cancelAnimationFrame(raf); raf = 0; last = null; label();
      if (seen && !paused && pos < N) raf = requestAnimationFrame(frame);
    }
    function restart() { pos = 0; draw(); paused = false; run(); }
    box.seek = function (ms) { paused = true; run(); pos = Math.min(N, ms / 1000 * RATE); draw(); label(); };
    btn.onclick = v.el.onclick = function () {
      if (pos >= N) return restart();
      paused = !paused; run();
    };
    spd.onclick = function () { rate = { 0.5: 1, 1: 2, 2: 4, 4: .5 }[rate]; label(); };
    again.onclick = restart;
    draw(); label();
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
