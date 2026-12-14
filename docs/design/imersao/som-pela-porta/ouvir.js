/*
 * A conta do som. Só números: nada de tela nem de áudio aqui.
 * O som enche a sala dele e sai pelas portas. Fora dela, o volume cai com a distância do CAMINHO,
 * e cada porta fechada no meio abafa. Parede não deixa passar.
 */
(function () {
  'use strict';
  const { SALAS, PORTAS, VAO, salaEm, sala, centroDaPorta } = window.Mina;
  const Sons = window.Sons;

  /** Abaixo disto ninguém percebe: não sai do computador do mestre. */
  const MINIMO = 0.02;
  /** Quanto sobra de um som de sala quando outros mais fortes já estão na frente. */
  const NO_FUNDO = 0.25;
  /** O barulho da porta dura isto: é o tempo em que ele viaja no pacote. */
  const DUR_DA_PORTA = 0.8;
  const aberto = 18000, fechado = 250, ABAFADO = 1600;

  const pontosDe = (p) => {
    if (p.vao) return [0.4, 1.2, 2, 2.8, 3.6].map((d) => [p.x + d, p.y]);
    return [0.2, 0.5, 0.8].map((d) => (p.dir === 'v' ? [p.x, p.y + d] : [p.x + d, p.y]));
  };
  const PASSAGENS = [...PORTAS, VAO].map((p) => ({ p, pontos: pontosDe(p) }));
  const doLado = (p, id) => (p.a === id ? p.b : p.b === id ? p.a : null);

  /**
   * Todos os jeitos de um som se espalhar: distância até cada passagem e quantas portas fechadas atravessou.
   * `de` é a sala de onde ele sai, ou a porta que fez barulho. `sabe` = quem ouve já achou a passagem secreta.
   */
  function espalha(de, portas, sabe) {
    const melhor = new Map(), fila = [], daSala = de.sala || null;
    const guardar = (no) => { const velho = melhor.get(no.chave); if (velho && velho.d <= no.d) return; melhor.set(no.chave, no); fila.push(no); };
    const por = (naSala, pass, i, n0, d, antes) => {
      const p = pass.p, n = n0 + (p.vao || portas[p.id].aberta ? 0 : 1);
      if (n > 3) return;
      // Quem não achou a passagem não ouve nada que venha por ela: nem sabe que existe.
      if (p.secreta && !sabe && naSala === 'secreta') return;
      const lado = doLado(p, naSala);
      guardar({ d, n, sala: lado, pt: pass.pontos[i], antes, chave: p.id + i + lado + n, porta: p });
    };
    if (daSala) { for (const pass of PASSAGENS) if (doLado(pass.p, daSala)) pass.pontos.forEach((_, i) => por(daSala, pass, i, 0, 0, null)); }
    // A porta que range é ouvida dos dois lados dela, sem abafar em si mesma.
    else for (const lado of [de.porta.a, de.porta.b]) guardar({ d: 0, n: 0, sala: lado, pt: centroDaPorta(de.porta), antes: null, chave: 'aqui' + lado, porta: de.porta });
    while (fila.length) {
      fila.sort((a, b) => b.d - a.d);
      const no = fila.pop();
      if (melhor.get(no.chave) !== no || no.sala === daSala) continue;
      for (const pass of PASSAGENS) {
        if (pass.p === no.porta || !doLado(pass.p, no.sala)) continue;
        pass.pontos.forEach((q, i) => por(no.sala, pass, i, no.n, no.d + Math.hypot(q[0] - no.pt[0], q[1] - no.pt[1]), no));
      }
    }
    const porSala = new Map();
    for (const no of melhor.values()) { if (!porSala.has(no.sala)) porSala.set(no.sala, []); porSala.get(no.sala).push(no); }
    return { origem: daSala, porSala };
  }
  const onda = (idDaSala, portas, sabe) => espalha({ sala: idDaSala }, portas, sabe);
  const ondaDaPorta = (porta, portas, sabe) => espalha({ porta }, portas, sabe);

  /** Quanto sobra depois de `n` portas fechadas, com o "abafa" da sala (0 a 1). */
  const pelaPorta = (abafa, n) => Math.pow(1 - abafa, 1.3 * n);
  const pelaDistancia = (d, alcance) => Math.pow(Math.max(0, 1 - d / alcance), 1.6);
  /** O corte do agudo, em Hz: porta fechada tira o agudo, e o ar tira um pouco. */
  function corte(abafa, n, d) {
    const k = 1 - Math.pow(1 - abafa, n);
    const ar = aberto * Math.pow(0.35, Math.min(1, d / 14));
    return Math.max(fechado, ar * Math.pow(fechado / aberto, Math.pow(k, 0.7)));
  }

  /** O que chega num ponto, vindo de uma sala com som ou de uma porta. `null` = nada. */
  function chega(cfg, o, x, y) {
    const aqui = salaEm(x, y);
    if (!aqui) return null;
    if (aqui.id === o.origem) return { volume: cfg.volume, d: 0, n: 0, corte: aberto, no: null, dentro: true };
    let m = null;
    for (const no of o.porSala.get(aqui.id) || []) {
      const d = no.d + Math.hypot(x - no.pt[0], y - no.pt[1]);
      const v = cfg.volume * pelaDistancia(d, cfg.alcance) * pelaPorta(cfg.abafa, no.n);
      if (!m || v > m.volume || (v === m.volume && d < m.d)) m = { volume: v, d, n: no.n, no };
    }
    if (m) m.corte = corte(cfg.abafa, m.n, m.d);
    return m;
  }

  /** A distância em linha reta até a parede de uma sala: só serve para o som que o mestre deixa vazar. */
  function ateAParede(id, x, y) { const r = sala(id).r; return Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3])); }

  const ROSA = ['vem de cima', 'vem de cima, à direita', 'vem da direita', 'vem de baixo, à direita', 'vem de baixo', 'vem de baixo, à esquerda', 'vem da esquerda', 'vem de cima, à esquerda'];
  /** De que lado vem: a porta por onde ele entra, arredondada aos 8 lados. Nunca o lugar de verdade. */
  function lado(x, y, pt) {
    if (!pt) return null;
    const dx = pt[0] - x, dy = pt[1] - y;
    if (Math.hypot(dx, dy) < 0.6) return null;
    return ((Math.round((Math.atan2(dx, -dy) * 180) / Math.PI / 45) % 8) + 8) % 8;
  }

  /** Os pontos do caminho, da porta da sala até quem ouve, um passo para dentro do corredor: a linha não corre em cima da parede. */
  function caminho(res, x, y) {
    const nos = []; for (let no = res && res.no; no; no = no.antes) nos.unshift(no);
    const dentro = (no, id) => { const r = sala(id).r, v = no.porta.dir === 'v'; return v ? [no.pt[0] + ((r[0] + r[2]) / 2 > no.pt[0] ? 0.5 : -0.5), no.pt[1]] : [no.pt[0], no.pt[1] + ((r[1] + r[3]) / 2 > no.pt[1] ? 0.5 : -0.5)]; };
    return [...nos.flatMap((no, i) => [...(i ? [dentro(no, nos[i - 1].sala)] : []), no.pt, dentro(no, no.sala)]), [x, y]];
  }

  // Apelidos sem sentido: o que viaja não diz de que sala é.
  const APELIDO = Object.fromEntries(SALAS.map((s, i) => [s.id, 'k' + ((i * 37 + 11) % 97)]));

  /** O barulho da porta para UM jogador. A conta é feita uma vez, na hora em que ela se mexe: andar depois não muda o que já soou. */
  function daPorta(e, j) {
    const b = e.barulho; if (!b) return null;
    const r = b.para[j.id] || (b.para[j.id] = contaDaPorta(e, j, b));
    return e.t - b.inicio < DUR_DA_PORTA ? r : { ...r, item: null };
  }
  /** A mesma conta de caminho e de porta fechada do som das salas. */
  function contaDaPorta(e, j, b) {
    const p = b.porta, k = e.cena.portas, nome = 'Porta ' + p.nome, sabe = !!e.conhece[j.id];
    if (p.secreta && !sabe) return { nome, porque: 'passagem secreta' };
    if (!k.ligado) return { nome, porque: 'desligado' };
    // Porta que a ficha nunca viu não se anuncia: nem barulho, nem texto, nem lado. Só se o mestre mandar.
    if (!p.secreta && !k.naoVistas && !e.viu[j.id].has(p.id)) return { nome, nuncaViu: true, porque: 'a ' + j.nome + ' nunca viu' };
    const r = chega(k, sabe ? b.onda.sabe : b.onda.naoSabe, j.x, j.y);
    if (!r || r.volume < MINIMO) return { nome, porque: !r ? 'não há caminho' : r.d >= k.alcance ? 'longe' : 'as portas seguram' };
    const abafado = r.corte < ABAFADO;
    const item = { chave: 'porta', abre: b.abre, vez: b.vez, volume: r.volume, corte: r.corte, abafado, lado: lado(j.x, j.y, r.no.pt), texto: b.abre ? 'Uma porta se abriu' : 'Uma porta bateu' };
    return { nome, volume: r.volume, abafado, n: r.n, item };
  }

  /** O que é da cena, igual para todos. `quanto` é o que sobra da música (0 = ela sai de vez). */
  function daCena(e, quanto) {
    const c = e.cena, p = { salas: [], musica: null, efeitos: [], mao: null, porta: null }, mao = e.tocando.mao, t = e.tocando.musica;
    const sobMao = mao ? (mao.musica ? 0 : 0.35) : 1, forca = c.volume * quanto * sobMao;
    if (mao) p.mao = { chave: 'mao', som: Sons.codigo(mao.som), loop: mao.loop, vez: mao.vez, desde: mao.desde, volume: mao.volume, corte: aberto, lado: null, texto: mao.texto };
    if (t && forca >= MINIMO) p.musica = { chave: 'musica', som: Sons.codigo(t.som), loop: true, vez: t.vez, desde: t.desde, volume: forca, corte: aberto, lado: null, texto: 'Música da cena' };
    for (const q of c.efeitos) { const v = e.tocando['efeito:' + q.id]; if (v && q.volume * sobMao >= MINIMO) p.efeitos.push({ chave: 'e' + q.id, som: Sons.codigo(q.som), loop: false, vez: v.vez, desde: v.desde, volume: q.volume * sobMao, corte: aberto, lado: null, texto: q.texto }); }
    return p;
  }

  /**
   * O que sai do computador do mestre para UM jogador. A tela e o áudio dele só leem isto.
   * `e` é o estado do mestre inteiro; nada dele vai junto. `ficam`, `conta`, `nomes` e `porta` são só para a tela do mestre.
   */
  function pacote(e, j) {
    const ficam = [], conta = {}, nomes = {}, chegam = [];
    const la = salaEm(j.x, j.y), sabe = !!e.conhece[j.id], ondas = sabe ? e.ondas.sabe : e.ondas.naoSabe;
    for (const s of SALAS) {
      const cfg = e.salas[s.id];
      if (!cfg.som) continue;
      const fica = (porque) => { ficam.push({ sala: s.id, nome: Sons.um(cfg.som).nome, porque }); conta[s.id] = { ...conta[s.id], porque }; };
      if (!cfg.ligado) { fica('desligado'); continue; }
      const toque = e.tocando['sala:' + s.id];
      // Salas pausadas: só passa o que o mestre mandou tocar com a mão.
      if (e.calar && !(toque && toque.pedido)) { fica('você pausou'); continue; }
      const oculta = s.secreta && !sabe, dentro = la && la.id === s.id;
      let r = chega(cfg, ondas[s.id], j.x, j.y), texto = cfg.texto, dir = r && !r.dentro && r.no ? lado(j.x, j.y, r.no.pt) : null;
      if (oculta && !dentro) {
        r = null; dir = null;
        if (!cfg.vaza) { fica('sala secreta'); continue; }
        const d = ateAParede(s.id, j.x, j.y);
        if (d < cfg.vazaAte) r = { volume: cfg.volume * cfg.vazaVolume * Math.pow(1 - d / cfg.vazaAte, 0.8), d, n: 1, corte: 420 };
        texto = cfg.vazaTexto;
      } else if (cfg.longe && !dentro && (!r || r.volume < cfg.volume * cfg.longeVolume)) {
        r = { volume: cfg.volume * cfg.longeVolume, d: r ? r.d : 99, n: 1, corte: 900, longe: true }; dir = null;
      }
      const vaza = oculta && !dentro;
      conta[s.id] = r ? { volume: r.volume, d: r.d, n: r.n, abafado: r.corte < ABAFADO, longe: !!r.longe, dentro: !!r.dentro, vaza } : { volume: 0, vaza };
      if (!r || r.volume < MINIMO) { fica(oculta ? 'sala secreta' : r && r.n > 0 && r.d < cfg.alcance ? 'a porta segura' : 'longe'); continue; }
      chegam.push({ s, cfg, r, texto, dir, vaza, fica });
    }

    // Só os mais fortes tocam no volume deles. O "de vez em quando" guarda o lugar mesmo calado: a goteira não empurra ninguém a cada pingo.
    const salas = []; let forte = 0;
    chegam.sort((a, b) => b.r.volume - a.r.volume).forEach(({ s, cfg, r, texto, dir, vaza, fica }, i) => {
      const fundo = i >= e.cena.destaque, volume = fundo ? r.volume * NO_FUNDO : r.volume;
      Object.assign(conta[s.id], { volume, fundo });
      if (volume < MINIMO) { fica('outros mais fortes cobrem'); return; }
      const toque = e.tocando['sala:' + s.id], chave = APELIDO[s.id];
      // Quieto agora: não há nada para mandar, mas já se ouviria.
      if (!toque) { fica('entre toques'); return; }
      if (cfg.modo === 'semParar') forte = Math.max(forte, volume);
      nomes[chave] = vaza ? null : Sons.um(cfg.som).nome;
      salas.push({ chave, som: Sons.codigo(cfg.som), loop: cfg.modo === 'semParar', vez: toque.vez, desde: toque.desde, volume, corte: r.corte, abafado: r.corte < ABAFADO, fundo, lado: dir, texto });
    });

    // A música só abaixa pelo que ESTE jogador ouve sem parar: se abaixasse perto da sala secreta, ela se entregaria.
    const c = e.cena, minha = la && e.salas[la.id], propria = c.cede && minha && minha.som && minha.ligado && !e.calar && Sons.um(minha.som).parte === 'musicas';
    const p = daCena(e, propria ? 0 : 1 - c.abaixa * Math.min(1, forte / 0.45)), mao = e.tocando.mao;
    if (e.tocando.musica && !p.musica) ficam.push({ nome: Sons.um(e.tocando.musica.som).nome, porque: propria ? 'a sala tem música própria' : mao && mao.musica ? 'espera a sua mão' : c.volume < MINIMO ? 'volume no zero' : 'a sala cobre' });
    if (e.cenaParada) for (const som of [...(c.musica && c.musicaLigada ? [c.musica] : []), ...c.efeitos.filter((q) => q.ligado && !e.tocando['efeito:' + q.id]).map((q) => q.som)]) ficam.push({ nome: Sons.um(som).nome, porque: 'você pausou' });
    if (mao) for (const s of salas) s.volume *= mao.musica ? 0.6 : 0.45;
    p.salas = salas;
    const porta = daPorta(e, j); if (porta && porta.item) p.porta = porta.item;
    ficam.sort((a, b) => (b.porque === 'sala secreta') - (a.porque === 'sala secreta')); // o segredo é o primeiro da lista
    return { vai: p, ficam, conta, nomes, porta };
  }

  /** O que toca na caixa de som do mestre. É só dele: nunca muda o que sai para os jogadores. */
  function doMestre(e, escolha, daFicha) { return escolha === 'ficha' ? daFicha : escolha === 'cena' ? daCena(e, 1) : { salas: [], musica: null, efeitos: [], mao: null, porta: null }; }

  const palavra = (v) => (v >= 0.5 ? 'alto' : v >= 0.2 ? 'médio' : v >= 0.07 ? 'baixinho' : 'quase nada');

  window.Ouvir = { apelido: (id) => APELIDO[id], ateAParede, onda, ondaDaPorta, chega, pacote, doMestre, caminho, lado, palavra, pelaPorta, ROSA, MINIMO };
})();
