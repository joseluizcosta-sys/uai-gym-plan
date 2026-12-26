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
      globe(a, d.year); months(a); numbers(a); everyRoute(a); monthBars(a); type(a); heat(a, d.year);
    }).catch(function () {
      started = false;
      root.innerHTML = '<p style="color:var(--muted)">Não consegui carregar os visuais. Toque na aba de novo.</p>';
    });
  }
  document.getElementById('nav-visuals').addEventListener('click', start);
})();
