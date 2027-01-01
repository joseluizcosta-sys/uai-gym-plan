/* Aba Nutrição: peso antes e depois do treino → perda de suor. Só neste aparelho (localStorage). */
(function () {
  var K = 'peso_treinos', form = document.getElementById('ps-form'), out = document.getElementById('ps-out'), msg = document.getElementById('ps-msg');
  if (!form) return;
  var f = form.elements, apagar = null;
  function valido(x) {
    return x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.m > 0 && x.m < 6000 && x.a > 30 && x.a < 250 && x.p > 30 && x.p < 250 &&
      x.b >= 0 && x.b < 60000 && Math.abs(x.a - x.p) < 15;
  }
  function ler() { try { var l = JSON.parse(localStorage.getItem(K)); return Array.isArray(l) ? l.filter(valido) : []; } catch (e) { return []; } }
  function gravar(l) {
    l.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : y.id - x.id; });
    try { localStorage.setItem(K, JSON.stringify(l)); return true; } catch (e) { msg.textContent = 'Não consegui salvar neste navegador.'; return false; }
  }
  function num(v) { v = String(v).trim().replace(',', '.'); return v === '' ? 0 : /^\d+(\.\d+)?$/.test(v) ? +v : NaN; }
  function n(x, c) { return x.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function esc(t) { return String(t || '').slice(0, 40).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function hoje() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function mostrar() {
    var l = ler();
    if (!l.length) { out.innerHTML = '<p class="nt-mut">Nenhum treino registrado ainda.</p>'; return; }
    var suor = 0, min = 0;
    out.innerHTML = '<div class="nt-tab"><table><thead><tr><th>Treino</th><th>Antes</th><th>Depois</th><th>Variação</th><th>Bebeu</th><th>Suor</th><th>Suor/h</th><th></th></tr></thead><tbody>' + l.map(function (x) {
      var dif = x.p - x.a, pc = dif / x.a * 100, s = Math.max(0, x.a - x.p + x.b / 1000);
      suor += s; min += x.m;
      return '<tr><td>' + x.d.split('-').reverse().join('/') + '<small>' + (x.n ? esc(x.n) + ' · ' : '') + x.m + ' min</small></td><td>' + n(x.a, 1) + ' kg</td><td>' + n(x.p, 1) + ' kg</td><td class="' + (pc <= -2 || dif > 0.05 ? 'al' : '') + '">' +
        (dif > 0 ? '+' : '') + n(dif, 1) + ' kg<small>' + (pc > 0 ? '+' : '') + n(pc, 1) + '%</small></td><td>' + n(x.b, 0) + ' mL</td><td>' + n(s, 1) + ' L</td><td><b>' + n(s / x.m * 60, 2) + ' L</b></td><td><button type="button" data-id="' + x.id + '">' + (apagar === x.id ? 'Confirmar' : 'Apagar') + '</button></td></tr>';
    }).join('') + '</tbody></table></div><p class="nt-mut">Média: <b>' + n(suor / min * 60, 2) + ' L/h</b> em ' + l.length + (l.length > 1 ? ' treinos' : ' treino') + ' · teste de 2022: 1,73 L/h. Em vermelho: perda de 2% ou mais do peso, ou ganho de peso (bebeu mais do que perdeu). Urina e comida no treino não entram na conta; em treinos muito longos, o peso também cai pelo gasto de energia.</p>';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var x = { id: Date.now(), d: f.d.value, n: f.n.value.trim(), m: num(f.m.value), a: num(f.a.value), p: num(f.p.value), b: num(f.b.value) };
    if (!valido(x)) { msg.textContent = 'Confira os números: peso em kg, duração em minutos e bebida em mL.'; return; }
    var l = ler(); l.push(x);
    if (!gravar(l)) return;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    form.reset(); f.d.value = hoje(); apagar = null; msg.textContent = 'Salvo.'; mostrar();
  });
  out.addEventListener('click', function (e) {
    var id = +(e.target.dataset || {}).id; if (!id) return;
    if (apagar !== id) { apagar = id; mostrar(); return; }
    apagar = null; gravar(ler().filter(function (x) { return x.id !== id; })); msg.textContent = 'Registro apagado.'; mostrar();
  });
  document.getElementById('ps-exp').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ler(), null, 1)], { type: 'application/json' }));
    a.download = 'peso-treinos-' + hoje() + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });
  document.getElementById('ps-imp').addEventListener('change', function () {
    var inp = this, arq = inp.files[0]; if (!arq) return;
    arq.text().then(function (t) {
      var l = ler(), ids = {}, k = 0; l.forEach(function (x) { ids[x.id] = 1; });
      JSON.parse(t).filter(valido).forEach(function (x) { if (+x.id && !ids[x.id]) { l.push({ id: +x.id, d: x.d, n: String(x.n || ''), m: +x.m, a: +x.a, p: +x.p, b: +x.b }); ids[x.id] = 1; k++; } });
      if (gravar(l)) { msg.textContent = k + ' registro(s) restaurado(s).'; mostrar(); }
    }).catch(function () { msg.textContent = 'Esse arquivo não é um backup válido.'; }).then(function () { inp.value = ''; });
  });
  f.d.value = hoje(); mostrar();
})();
