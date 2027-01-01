/* Aba Visuals: medidor do Badwater 267 VR (lê garmin_metrics.json) */
(function () {
  var root = document.getElementById('visuals-root'), started = false;
  if (!root) return;
  var HOT = '#f5a623';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  /* Badwater 267 VR: só atividades a pé de 1 a 31/jan/2027 (natação, bike etc. não contam) */
  var VR = { ini: '2027-01-01', fim: '2027-01-31', mi: 267, marcos: [[51, 'Cape Fear'], [132, 'Salton Sea']] };
  function aPe(a) {
    if (a.type === 'run' || a.type === 'trail') return true;
    return a.type === 'other' && !/cicl|bike|bici|pedal|nata|swim|el[ií]pt|remo|row|for[cç]a|yoga|cardio|ski/i.test(a.name || '');
  }
  function gauge() {
    var c = card('🌵 Badwater 267 VR'); c.classList.add('vz-wide');
    var body = el('div', null, '<div class="vz-note">Carregando…</div>', c);
    function json(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    json('garmin_metrics.json').then(function (m) {
      var dias = {};
      m.entries.forEach(function (e) {
        dias[e.date] = e.activities.filter(aPe).reduce(function (t, a) { return t + (a.distance_km || 0); }, 0);
      });
      /* o sync guarda só 60 dias: depois disso, completa com o histórico do ano */
      if (VR.ini in dias) return [dias, m.last_updated];
      return json('athlete_data.json').then(function (h) {
        var antigos = {};
        h.activities.forEach(function (a) { if (!(a.d in dias) && /^(run|walk|race|trail)$/.test(a.s)) antigos[a.d] = (antigos[a.d] || 0) + a.km; });
        for (var k in antigos) dias[k] = antigos[k];
        return [dias, m.last_updated];
      });
    }).then(function (r) { drawGauge(body, r[0], r[1]); }).catch(function () {
      body.innerHTML = '<div class="vz-note">Não consegui carregar o progresso. Recarregue a página.</div>';
    });
  }
  function drawGauge(body, dias, upd) {
    var K = 1.609344, km = 0, d;
    for (d in dias) if (d >= VR.ini && d <= VR.fim) km += dias[d];
    var n = new Date(), hoje = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    var mi = km / K, falta = Math.max(0, VR.mi - mi), pc = Math.min(100, mi / VR.mi * 100);
    var dia = hoje < VR.ini ? 0 : hoje > VR.fim ? 31 : +hoje.slice(8);
    var rest = 31 - dia + (dia && hoje <= VR.fim && !dias[hoje] ? 1 : 0), ritmo = VR.mi * dia / 31;
    function f1(x) { return x.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
    function at(m, rr) { var a = Math.PI * (1 - m / VR.mi); return [230 + rr * Math.cos(a), 218 - rr * Math.sin(a)]; }
    function tick(m, a, b, cor, w) { var p = at(m, a), q = at(m, b); return '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="' + cor + '" stroke-width="' + w + '"/>'; }
    var arc = 'd="M70 218A160 160 0 0 1 390 218" fill="none" stroke-width="28" pathLength="267"', v = Math.min(mi, VR.mi);
    var svg = '<svg class="vz-gauge" viewBox="0 0 460 246" role="img" aria-label="' + f1(mi) + ' de 267 milhas, ' + f1(pc) + '% concluído">' +
      '<path ' + arc + ' stroke="rgba(255,255,255,.08)"/>' +
      '<path class="f" ' + arc + ' stroke="' + HOT + '" stroke-dasharray="267 534" stroke-dashoffset="' + (calm ? 267 - v : 267) + '"/>';
    VR.marcos.forEach(function (x) {
      var p = at(x[0], 184); svg += tick(x[0], 144, 178, '#8892a4', 2) + '<text x="' + (p[0] - (x[0] < 100 ? 34 : 0)) + '" y="' + p[1] + '">' + x[1] + ' · ' + x[0] + '</text>';
    });
    if (dia && hoje <= VR.fim && falta) svg += tick(ritmo, 138, 182, '#e8eaed', 3);
    svg += '<text class="n" x="230" y="172">' + f1(mi) + '</text><text x="230" y="193">de 267 milhas</text><text class="p" x="230" y="215">' + f1(pc) + '%</text>' +
      '<text x="70" y="240">0</text><text x="390" y="240">267</text></svg>';
    var k = [[f1(km) + ' km', 'feitos'], [f1(falta * K) + ' km', 'faltam · ' + f1(falta) + ' mi']];
    if (falta && hoje <= VR.fim) k.push([rest, rest === 1 ? 'dia restante' : 'dias restantes'], [f1(falta * K / Math.max(1, rest)) + ' km', 'por dia até 31/jan']);
    body.innerHTML = svg + '<div class="vz-kpis">' + k.map(function (x) { return '<div><b>' + x[0] + '</b>' + x[1] + '</div>'; }).join('') + '</div>' +
      '<div class="vz-note" style="text-align:center;margin-top:12px">' + (!falta ? '🏁 267 milhas concluídas!' : hoje <= VR.fim ? 'Traço branco: onde estaria hoje em ritmo constante (' + f1(ritmo) + ' mi).' : 'Desafio encerrado em 31/jan.') +
      ' Só corrida e caminhada · Garmin até ' + upd.split('-').reverse().join('/') + '</div>';
    var fill = body.querySelector('.f');
    if (!calm) requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.strokeDashoffset = 267 - v; }); });
  }

  function start() {
    if (started) return;
    started = true;
    gauge();
  }
  document.getElementById('nav-visuals').addEventListener('click', start);
})();
