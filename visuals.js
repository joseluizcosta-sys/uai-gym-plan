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

  /* voo 3D pelo ano: cada saída parte do mesmo ponto, em tamanho real (km) */
  function chase(acts, year) {
    var c = card('🛰️ Seguindo o ano, saída por saída'); c.classList.add('vz-wide');
    var box = el('div', 'vz-chase', null, c), v = canvas(box, Math.round(Math.min(c.clientWidth - 32, 520) * 1.33));
    var g = v.g, W = v.w, H = v.h;
    var top = el('div', 'vz-top', '<span>' + year + '</span><span></span>', box), month = top.lastChild;
    var hud = el('div', 'vz-hud', '<b></b><span></span>', box), big = hud.firstChild, sub = hud.lastChild;
    var btn = el('button', 'vz-btn', '', c);

    var total = 0, up = 0, secs = 0, len = 0, routes = [], marks = [];
    acts.forEach(function (a, n) {
      if (a.p) {
        var p = a.p, L = 0, i;
        for (i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        var k = Math.max(a.km - .4, .5) / (L || 1), pts = [], at = [], d = 0;
        /* espalha as saídas (quase todas partem de casa) para a cena respirar */
        var ox = (rnd(n, 8) - .5) * 7, oy = (rnd(n, 9) - .5) * 7;
        for (i = 0; i < p.length; i += 2) {
          var x = (p[i] - p[0]) * k + ox, y = (p[1] - p[i + 1]) * k + oy;
          if (i) d += Math.hypot(x - pts[pts.length - 1][0], y - pts[pts.length - 1][1]);
          pts.push([x, y]); at.push(d);
        }
        /* cada rota fica numa "altura" própria: é isso que dá profundidade */
        routes.push({ pts: pts, at: at, start: len, len: d, z: (rnd(n, 7) - .5) * 4 });
        len += d;
      }
      marks.push({ end: len, km: total += a.km, up: up += a.up, s: secs += a.s, n: n + 1, d: a.d });
    });

    var DUR = 13000, clock = 0, last = null, raf = 0, seen = false, paused = calm;
    var cam, CX = W / 2, CY = H * .5, D = 5, F = W * D / 4.6, SIN = Math.sin(.66), COS = Math.cos(.66);
    function headAt(dist) {
      var i = 0;
      while (i < routes.length - 1 && routes[i].start + routes[i].len < dist) i++;
      var r = routes[i], t = dist - r.start, j = 1;
      while (j < r.at.length - 1 && r.at[j] < t) j++;
      var f = Math.max(0, Math.min(1, (t - r.at[j - 1]) / ((r.at[j] - r.at[j - 1]) || 1)));
      var a = r.pts[j - 1], b = r.pts[j];
      return { i: i, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, z: r.z, h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    function reset() { var h = headAt(0); cam = { x: h.x, y: h.y, z: h.z, yaw: h.h, bend: 0 }; }
    function update(dt) {
      var h = headAt(Math.min(1, clock / DUR) * len);
      var f = 1 - Math.exp(-dt / 260);
      cam.x += (h.x - cam.x) * f; cam.y += (h.y - cam.y) * f; cam.z += (h.z - cam.z) * f;
      var turn = Math.atan2(Math.sin(h.h - cam.yaw), Math.cos(h.h - cam.yaw));
      cam.yaw += turn * (1 - Math.exp(-dt / 1400));          /* giro suave, sem sacudir */
      cam.bend += (Math.sin(turn) - cam.bend) * (1 - Math.exp(-dt / 420));
      cam.i = h.i;
    }
    /* coordenadas da câmera: [lado, altura, profundidade] */
    function view(p, z) {
      var dx = p[0] - cam.x, dy = p[1] - cam.y, dz = z - cam.z;
      var sn = Math.sin(cam.yaw), cs = Math.cos(cam.yaw);
      var side = dx * sn - dy * cs, fwd = dx * cs + dy * sn;
      return [side, fwd * SIN + dz * COS, D + fwd * COS - dz * SIN];
    }
    function strokes(list, color, width, glow) {
      var buckets = [[], [], [], [], []];
      list.forEach(function (r) {
        var prev = view(r.pts[0], r.z);
        for (var i = 1; i < r.pts.length; i++) {
          var cur = view(r.pts[i], r.z), a = prev, b = cur, NEAR = 1.1;
          prev = cur;
          if (a[2] < NEAR && b[2] < NEAR) continue;
          if (a[2] < NEAR || b[2] < NEAR) {                 /* corta o trecho atrás da câmera */
            var t = (NEAR - a[2]) / (b[2] - a[2]), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR];
            if (a[2] < NEAR) a = m; else b = m;
          }
          var near = D * 2 / (a[2] + b[2]);
          buckets[near < .6 ? 0 : near < .9 ? 1 : near < 1.3 ? 2 : near < 2 ? 3 : 4].push(
            CX + F * a[0] / a[2], CY - F * a[1] / a[2], CX + F * b[0] / b[2], CY - F * b[1] / b[2]);
        }
      });
      [.5, .75, 1.05, 1.5, 2.2].forEach(function (s, k) {
        var q = buckets[k];
        if (!q.length) return;
        g.beginPath();
        for (var i = 0; i < q.length; i += 4) {
          if (!i || q[i] !== q[i - 2] || q[i + 1] !== q[i - 1]) g.moveTo(q[i], q[i + 1]);
          g.lineTo(q[i + 2], q[i + 3]);
        }
        if (glow) { g.strokeStyle = 'rgba(248,72,16,.16)'; g.lineWidth = width * s * 3.2; g.stroke(); }
        g.strokeStyle = color; g.lineWidth = width * s; g.stroke();
      });
    }
    /* cauda: curva lisa que sai de baixo e afina até o ponto */
    function tail() {
      var bx = CX - cam.bend * W * .42, by = H * .9, qx = CX, qy = CY + H * .17, L = [], R = [], N = 24;
      for (var i = 0; i <= N; i++) {
        var t = i / N, u = 1 - t;
        var x = u * u * CX + 2 * u * t * qx + t * t * bx, y = u * u * CY + 2 * u * t * qy + t * t * by;
        var tx = u * (qx - CX) + t * (bx - qx), ty = u * (qy - CY) + t * (by - qy), n = Math.hypot(tx, ty) || 1;
        var w = (1.2 + t * W * .036) / 2;
        L.push([x - ty / n * w, y + tx / n * w]); R.push([x + ty / n * w, y - tx / n * w]);
      }
      var fill = g.createLinearGradient(0, CY, 0, by);
      fill.addColorStop(0, '#f23c0c'); fill.addColorStop(.65, '#f4470f'); fill.addColorStop(1, 'rgba(244,90,30,0)');
      g.beginPath();
      L.concat(R.reverse()).forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.fillStyle = fill; g.fill();
    }
    function draw() {
      var done = Math.min(1, clock / DUR), dist = done * len, i = cam.i;
      g.fillStyle = '#e6e0d9'; g.fillRect(0, 0, W, H);
      function span(a, b) { return routes.slice(Math.max(0, i + a), Math.max(0, i + b)); }
      strokes(span(-45, -22), 'rgba(40,36,32,.09)', .7);
      strokes(span(-22, -9), 'rgba(40,36,32,.28)', .8);
      strokes(span(-9, -3).concat(span(2, 5)), 'rgba(20,18,16,.85)', 1.1);
      strokes(span(-3, 0).filter(function (r, k) { return k % 2 === 0; }).concat(span(0, 2)), 'rgba(242,62,12,.94)', 1.45, true);
      tail();
      g.fillStyle = '#111'; g.beginPath(); g.arc(CX, CY, Math.max(4, W * .012), 0, 6.2832); g.fill();
      var fade = g.createLinearGradient(0, H * .74, 0, H * .86);
      fade.addColorStop(0, 'rgba(230,224,217,0)'); fade.addColorStop(1, '#e6e0d9');
      g.fillStyle = fade; g.fillRect(0, H * .74, W, H * .26);

      var n = 0;
      while (n < marks.length - 1 && marks[n].end <= dist) n++;
      var now = done >= 1 ? marks[marks.length - 1] : marks[n];
      month.textContent = MES[+now.d.slice(5, 7) - 1];
      big.innerHTML = num(now.km) + (done >= 1 ? '<small> km</small>' : '');
      sub.innerHTML = '<i>' + now.n + (now.n === 1 ? ' atividade' : ' atividades') + '</i><i>' + num(now.s / 3600) + ' horas</i><i>+' + num(now.up) + ' m</i>';
    }
    function label() { btn.textContent = clock >= DUR ? '↻ Repetir' : paused ? '▶ Tocar' : '⏸ Pausar'; }
    function frame(t) {
      var dt = last == null ? 16 : Math.min(100, t - last);
      last = t; clock = Math.min(DUR, clock + dt);
      update(dt); draw();
      if (clock < DUR && seen && !paused) raf = requestAnimationFrame(frame);
      else { raf = 0; label(); }
    }
    function run() {
      cancelAnimationFrame(raf); raf = 0; last = null; label();
      if (seen && !paused && clock < DUR) raf = requestAnimationFrame(frame);
    }
    /* vai direto para um instante (ms) */
    function seek(ms) {
      clock = 0; reset();
      while (clock < ms) { clock = Math.min(ms, clock + 16); update(16); }
      draw(); label();
    }
    box.seek = function (ms) { paused = true; run(); seek(ms); };
    btn.onclick = v.el.onclick = function () {
      if (clock >= DUR) { clock = 0; reset(); paused = false; } else paused = !paused;
      run();
    };
    seek(1200);
    clock = 0; reset(); label();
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
