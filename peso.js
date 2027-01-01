/* Aba Nutrição: peso antes e depois do treino → perda de suor.
   Guarda no navegador (localStorage). Com a sincronização ativa, publica no repositório só o texto criptografado
   (PBKDF2 + AES-GCM, chave derivada da senha do José). O repositório é público: nunca gravar os pesos abertos. */
(function () {
  var K = 'peso_treinos', form = document.getElementById('ps-form'), out = document.getElementById('ps-out'), msg = document.getElementById('ps-msg');
  if (!form) return;
  var f = form.elements, apagar = null;
  function valido(x) {
    return x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.a > 30 && x.a < 250 && x.p > 30 && x.p < 250 &&
      x.b >= 0 && x.b < 60000 && Math.abs(x.a - x.p) < 15;
  }
  function ler() { try { var l = JSON.parse(localStorage.getItem(K)); return Array.isArray(l) ? l.filter(valido) : []; } catch (e) { return []; } }
  function apagados() { try { var l = JSON.parse(localStorage.getItem(K + '_apagados')); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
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
    var leitura = chave() && !token();   // celular: só consulta
    form.hidden = leitura; form.style.display = leitura ? 'none' : '';
    document.getElementById('ps-imp').parentNode.style.display = leitura ? 'none' : '';
    if (!l.length) { out.innerHTML = '<p class="nt-mut">Nenhum treino registrado ainda.</p>'; return; }
    var suor = 0;
    out.innerHTML = '<div class="nt-tab"><table><thead><tr><th>Treino</th><th>Antes</th><th>Depois</th><th>Variação</th><th>Bebeu</th><th>Suor</th><th></th></tr></thead><tbody>' + l.map(function (x) {
      var dif = x.p - x.a, pc = dif / x.a * 100, s = Math.max(0, x.a - x.p + x.b / 1000);
      suor += s;
      return '<tr><td>' + x.d.split('-').reverse().join('/') + (x.n ? '<small>' + esc(x.n) + '</small>' : '') + '</td><td>' + n(x.a, 1) + ' kg</td><td>' + n(x.p, 1) + ' kg</td><td class="' + (pc <= -2 || dif > 0.05 ? 'al' : '') + '">' +
        (dif > 0 ? '+' : '') + n(dif, 1) + ' kg<small>' + (pc > 0 ? '+' : '') + n(pc, 1) + '%</small></td><td>' + n(x.b, 0) + ' mL</td><td><b>' + n(s, 1) + ' L</b></td><td>' + (leitura ? '' : '<button type="button" data-id="' + x.id + '">' + (apagar === x.id ? 'Confirmar' : 'Apagar') + '</button>') + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="nt-mut">Média: <b>' + n(suor / l.length, 1) + ' L</b> de suor por treino, em ' + l.length + (l.length > 1 ? ' treinos' : ' treino') + '. Em vermelho: perda de 2% ou mais do peso, ou ganho de peso (bebeu mais do que perdeu). Urina e comida no treino não entram na conta; em treinos muito longos, o peso também cai pelo gasto de energia.</p>';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var x = { id: Date.now(), d: f.d.value, n: f.n.value.trim(), a: num(f.a.value), p: num(f.p.value), b: num(f.b.value) };
    if (!valido(x)) { msg.textContent = 'Confira os números: peso em kg e bebida em mL.'; return; }
    var l = ler(); l.push(x);
    if (!gravar(l)) return;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    form.reset(); f.d.value = hoje(); apagar = null; msg.textContent = 'Salvo.'; mostrar(); sincronizar(true);
  });
  out.addEventListener('click', function (e) {
    var id = +(e.target.dataset || {}).id; if (!id) return;
    if (apagar !== id) { apagar = id; mostrar(); return; }
    apagar = null;
    try { localStorage.setItem(K + '_apagados', JSON.stringify(apagados().concat(id))); } catch (e2) { /* sem espaço: só não sincroniza a exclusão */ }
    gravar(ler().filter(function (x) { return x.id !== id; })); msg.textContent = 'Registro apagado.'; mostrar(); sincronizar(true);
  });
  document.getElementById('ps-exp').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ler(), null, 1)], { type: 'application/json' }));
    a.download = 'peso-treinos-' + hoje() + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });
  document.getElementById('ps-imp').addEventListener('change', function () {
    var inp = this, arq = inp.files[0]; if (!arq) return;
    arq.text().then(function (t) {
      var l = ler(), ids = {}, k = 0; l.forEach(function (x) { ids[x.id] = 1; });
      JSON.parse(t).filter(valido).forEach(function (x) { if (+x.id && !ids[x.id]) { l.push({ id: +x.id, d: x.d, n: String(x.n || ''), a: +x.a, p: +x.p, b: +x.b }); ids[x.id] = 1; k++; } });
      if (gravar(l)) { msg.textContent = k + ' registro(s) restaurado(s).'; mostrar(); sincronizar(true); }
    }).catch(function () { msg.textContent = 'Esse arquivo não é um backup válido.'; }).then(function () { inp.value = ''; });
  });

  /* ---------- Sincronização criptografada ---------- */
  var URL_API = 'https://api.github.com/repos/joseluizcosta-sys/uai-gym-plan/contents/peso_treinos.enc.json';
  var TK = 'uai_gh_token', CH = 'peso_chave', VOLTAS = 600000, fila = Promise.resolve();
  var st = document.getElementById('ps-st'), cfg = document.getElementById('ps-cfg'), off = document.getElementById('ps-off');
  function token() { try { return localStorage.getItem(TK) || ''; } catch (e) { return ''; } }
  function chave() { try { return JSON.parse(localStorage.getItem(CH)); } catch (e) { return null; } }
  function b64(b) { var s = ''; new Uint8Array(b).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); }
  function un64(t) { return Uint8Array.from(atob(t.replace(/\s/g, '')), function (c) { return c.charCodeAt(0); }); }
  function erro(t) { var e = new Error(t); e.meu = true; return e; }
  function status(t) { st.textContent = t; off.hidden = !chave(); cfg.style.display = chave() && token() ? 'none' : ''; }
  async function derivar(senha, salt) {
    var k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: VOLTAS }, k, 256));
  }
  function aes(k, uso) { return crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, [uso]); }
  async function abrir(pac, k) {
    try {
      var b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(pac.iv) }, await aes(k, 'decrypt'), un64(pac.dados));
      return JSON.parse(new TextDecoder().decode(b));
    } catch (e) { throw erro('a senha não confere com a do outro aparelho'); }
  }
  async function fechar(obj, c) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var b = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await aes(c.k, 'encrypt'), new TextEncoder().encode(JSON.stringify(obj)));
    return { v: 1, salt: c.salt, iv: b64(iv), dados: b64(b) };
  }
  /* null = o arquivo ainda não existe */
  async function baixar(tk) {
    var h = { Accept: 'application/vnd.github+json' }; if (tk) h.Authorization = 'Bearer ' + tk;
    var r = await fetch(URL_API + '?ref=main&t=' + Date.now(), { headers: h, cache: 'no-store' });
    if (r.status === 404) return null;
    if (r.status === 401 && tk) throw erro('o token do GitHub venceu ou está errado');
    if (!r.ok) throw erro('o GitHub não respondeu (' + r.status + ')');
    var j = await r.json(); return { sha: j.sha, pac: JSON.parse(new TextDecoder().decode(un64(j.content))) };
  }
  function juntar(rem) {
    var mortos = {}, por = {};
    apagados().concat(rem && Array.isArray(rem.apagados) ? rem.apagados : []).forEach(function (i) { mortos[i] = 1; });
    (rem && Array.isArray(rem.treinos) ? rem.treinos : []).concat(ler()).filter(valido).forEach(function (x) { if (!mortos[x.id]) por[x.id] = x; });
    localStorage.setItem(K + '_apagados', JSON.stringify(Object.keys(mortos).map(Number)));
    gravar(Object.keys(por).map(function (i) { return por[i]; }));
    return { treinos: ler(), apagados: apagados().sort() };
  }
  function igual(a, b) {
    function c(o) { return JSON.stringify([(o.treinos || []).map(function (x) { return x.id; }).sort(), (o.apagados || []).slice().sort()]); }
    return !!a && c(a) === c(b);
  }
  async function rodada() {
    for (var t = 0; t < 4; t++) {
      var c = chave(), tk = token(); if (!c) return;
      var rem = await baixar(tk);
      if (rem && rem.pac.salt !== c.salt) throw erro('a senha foi trocada em outro aparelho; desative e ative de novo');
      var aberto = rem && await abrir(rem.pac, c.k), tudo = juntar(aberto);
      mostrar();
      if (!tk || igual(aberto, tudo)) return;
      var corpo = { message: 'Peso: atualização criptografada', branch: 'main', content: btoa(JSON.stringify(await fechar(tudo, c))) };
      if (rem) corpo.sha = rem.sha;
      var r = await fetch(URL_API, { method: 'PUT', headers: { Authorization: 'Bearer ' + tk, Accept: 'application/vnd.github+json' }, body: JSON.stringify(corpo) });
      if (r.ok) return;
      if (r.status === 401) throw erro('o token do GitHub venceu ou está errado');
      if (r.status === 403 || r.status === 404) throw erro('o token não tem permissão de escrita no uai-gym-plan');
      if (r.status !== 409 && r.status !== 422) throw erro('o GitHub não aceitou (' + r.status + ')');
      await new Promise(function (ok) { setTimeout(ok, 600 * (t + 1)); });   // outro envio chegou antes: junta e repete
    }
    throw erro('o GitHub está ocupado; tento de novo depois');
  }
  function sincronizar(salvou) {
    if (!chave()) { status('desativado'); return Promise.resolve(false); }
    status('sincronizando…');
    return fila = fila.then(rodada).then(function () {
      status(token() ? 'ativo ✓' : 'ativo ✓ (só consulta)'); if (salvou) msg.textContent = 'Salvo e disponível nos outros aparelhos.'; return true;
    }).catch(function (e) {
      var q = e.meu ? e.message : 'sem internet';
      status('⚠️ ' + q); if (/token/.test(q)) cfg.style.display = '';
      if (salvou) msg.textContent = 'Salvo neste aparelho, mas não sincronizei: ' + q + '.';
      return false;
    });
  }
  cfg.addEventListener('submit', async function (e) {
    e.preventDefault();
    var senha = cfg.elements.s.value, novo = cfg.elements.t.value.trim(), tk = novo || token(), antes = chave();
    try {
      status('conferindo…');
      if (!window.crypto || !crypto.subtle) throw erro('este navegador não permite criptografia');
      var rem = await baixar(tk);
      if (!rem && !tk) throw erro('ative primeiro no computador, com o token');
      var salt = rem ? rem.pac.salt : b64(crypto.getRandomValues(new Uint8Array(16))), k = await derivar(senha, salt);
      if (rem) await abrir(rem.pac, k);
      if (novo) localStorage.setItem(TK, novo);
      localStorage.setItem(CH, JSON.stringify({ salt: salt, k: k }));
      cfg.reset(); mostrar();
      await sincronizar();
    } catch (x) { if (antes) localStorage.setItem(CH, JSON.stringify(antes)); status('⚠️ ' + (x.meu ? x.message : 'sem internet')); }
  });
  off.addEventListener('click', function () {
    localStorage.removeItem(CH); localStorage.removeItem(TK); mostrar(); status('desativado');
  });
  var ultima = 0;
  function voltar() { if (document.visibilityState === 'visible' && chave() && Date.now() - ultima > 60000) { ultima = Date.now(); sincronizar(); } }
  document.addEventListener('visibilitychange', voltar);
  window.addEventListener('online', function () { ultima = 0; voltar(); });

  f.d.value = hoje(); mostrar(); status('desativado'); voltar();
})();
