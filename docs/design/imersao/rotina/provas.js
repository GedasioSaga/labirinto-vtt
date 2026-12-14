/*
 * As provas, sem tela: rodam a mesma cabeça da página. A página não carrega este arquivo.
 * Uso: node provas.js [partidas] [só esta prova]
 */
import('node:fs').then((fs) => {
  'use strict';
  const aqui = process.argv[1].replace(/provas\.js$/, ''), n = Number(process.argv[2] || 200), so = process.argv[3];
  for (const f of ['mapa', 'contas', 'vida', 'gente', 'cenario', 'robo']) (0, eval)(fs.readFileSync(aqui + f + '.js', 'utf8'));
  const { Vida: V, Gente: G, Cenario: Z, Contas: C, Robo } = globalThis;
  const DT = 0.05, LIMITE = 240;
  const CACA = new Set(['flagrou', 'corre', 'porta', 'boca', 'alcancou', 'pergunta', 'sino', 'puxando']);
  const guardasDe = (m) => m.npcs.filter((a) => a.vivo && a.jeito === 'guarda');

  /** Confere cada passo de cada NPC: atravessou parede? ficou mais de 5 segundos querendo andar sem sair do lugar? (Parar para olhar de onde veio um barulho não conta.) */
  function fiscal() {
    const f = { passos: 0, paredes: 0, presos: 0, quem: {} }, quieto = new Map();
    f.ver = (m) => {
      for (const a of m.npcs) {
        if (a.fora || !a.vivo || a.jeito === 'bicho') continue; // o bicho para ao lado de quem ele segue
        f.passos++;
        if (Math.hypot(a.x - a.px, a.y - a.py) < 2 && C.raio(m.mapa, a.px, a.py, a.x, a.y, false) < 1) f.paredes++;
        const andando = a.cam && a.cam.pts.length > a.cam.i && !a.reacao, q = quieto.get(a.id);
        if (!andando || !q || Math.hypot(a.x - q.x, a.y - q.y) > 0.3) quieto.set(a.id, { x: a.x, y: a.y, t: m.t });
        else if (m.t - q.t > 5 && !q.contou) { q.contou = true; f.presos++; f.quem[a.nome] = (f.quem[a.nome] || 0) + 1; }
      }
    };
    return f;
  }
  /** Clica no botão do cartão pelo que está escrito nele. `rot` pode ser o texto ou um começo ("Prender ..."). */
  const clicar = (m, chave, rot) => { const a = m.avisos.get(chave), b = a && a.botoes.find((q) => (rot instanceof RegExp ? rot.test(q.rot) : q.rot === rot)); if (b) b.faz(); return !!b; };

  /**
   * O mestre-robô: lê o cartão de quem alcançou e decide como gente, entre 5 e 15 segundos depois (o jogador-robô já tem os 250 ms dele).
   * `rot`: o botão que ele aperta. Devolve quantas vezes apertou.
   */
  function mestreRobo(rng, rot) {
    const prazo = new Map(), f = (m) => {
      for (const a of guardasDe(m)) {
        if (a.estado !== 'alcancou') { prazo.delete(a.id); continue; }
        const k = a.id + '@' + a.desde; let p = prazo.get(a.id);
        if (!p || p.k !== k) prazo.set(a.id, (p = { k, ate: a.desde + 5 + rng() * 10 }));
        if (m.t >= p.ate && clicar(m, a.id, rot)) { prazo.delete(a.id); f.vezes++; f.esperou.push(m.t - a.desde); }
      }
    };
    f.vezes = 0; f.esperou = [];
    return f;
  }
  const PRENDER = /^Prender /;

  // ------------------------------------------------------------------ uma ficha atravessa o pátio: a mesma partida que o dono joga em "A travessia"
  /**
   * O juiz é o da página (Robo.juiz): alcançar não decide; "pega" só quando o mestre prende ou abre batalha.
   * `decide`: o botão do mestre-robô. `olhar(m, ana, q)`, se vier, roda depois de cada passo.
   */
  function partida(perfil, semente, mexe, decide, olhar) {
    const m = Z.montar(semente);
    if (mexe) mexe(m);
    const rng = Z.prepararTravessia(m, semente), ana = V.acharJog(m, 'ana');
    const r = Robo.jogador(m, ana, perfil, rng), corridas = new Set(), q = Robo.juiz('ana'), mestre = mestreRobo(V.sorteio(semente * 31 + 5), decide || PRENDER);
    q.comecou = 0;
    let caca = 0, alcances = 0, flagrasTodos = 0;
    for (let t = 0; t < LIMITE && !q.fim; t += DT) {
      V.passo(m, DT); Robo.conferirChegada(m);
      for (const a of guardasDe(m)) { if (CACA.has(a.estado)) { if (!corridas.has(a.id)) { corridas.add(a.id); caca++; } } else corridas.delete(a.id); }
      for (const e of m.eventos) { if (e.jogador === 'ana' && e.tipo === 'alcancou') alcances++; if (e.jogador === 'ana' && e.tipo === 'flagrou') flagrasTodos++; q.evento(m, e); }
      m.eventos = [];
      r.tique(); mestre(m); q.tique(m);
      if (olhar) olhar(m, ana, q);
    }
    return { fim: q.fim === 'pega' ? 'pego' : q.fim || 'tempo', como: q.como, t: m.t, flagras: r.flagras, jogou: r.jogou, caca, alcances, escapou: q.escapou, vistas: q.vistas, flagrasTodos, decidiu: mestre.vezes, esperou: mestre.esperou, ana };
  }
  function bateria(perfil, qtd, mexe) {
    let ok = 0, flag = 0, pedras = 0, t = 0, caca = 0, pegas = 0, semTempo = 0, esperou = [];
    for (let i = 1; i <= qtd; i++) { const r = partida(perfil, 100 + i, mexe); if (r.fim === 'chegou') { ok++; t += r.t; } else if (r.fim === 'pego') pegas++; else semTempo++; flag += r.flagras; pedras += r.jogou; caca += r.caca; esperou.push(...r.esperou); }
    return { perfil, partidas: qtd, passou: Math.round((ok / qtd) * 100) + '%', chegaram: ok, pegas, semTempo, flagras: +(flag / qtd).toFixed(2), pedras: +(pedras / qtd).toFixed(2), segundos: ok ? Math.round(t / ok) : null, guardaCorreuAtras: caca, mestreDecidiuEm: esperou.length ? Math.min(...esperou).toFixed(1) + ' a ' + Math.max(...esperou).toFixed(1) + ' s' : null };
  }

  // ------------------------------------------------------------------ alcançar não decide a partida
  /**
   * `qtd` partidas em que um guarda alcança a Ana. Em cada alcance o mestre-robô clica "Deixar escapar", 5 a 15 s depois.
   * Conta quantas vezes o juiz da página diria "foi pega" (tem de ser 0) e se a partida segue: depois do clique, a Ana volta a andar ou chega.
   */
  function escapar(qtd) {
    const s = { alcances: 0, deixouEscapar: 0, telasFoiPega: 0, partidas: 0, partidasQueSeguem: 0, partidasQueParam: 0, depois: { chegou: 0, tempo: 0 }, comARegraAntiga: 0 };
    const perfis = ['reto', 'distraido', 'cuidadoso'];
    for (let i = 1; s.partidas < qtd && i < qtd * 20; i++) {
      let soltaEm = null, andou = true, x0 = 0, y0 = 0;
      const r = partida(perfis[i % 3], 300 + i, null, 'Deixar escapar', (m, ana, q) => {
        if (q.escapou && soltaEm === null && !q.alcance) { soltaEm = m.t; andou = false; x0 = ana.x; y0 = ana.y; }
        if (soltaEm !== null && !andou && Math.hypot(ana.x - x0, ana.y - y0) > 1) andou = true;
        if (soltaEm !== null && andou && q.alcance) soltaEm = null; // outro alcance: confere de novo
      });
      if (!r.decidiu) continue;
      s.partidas++; s.alcances += r.alcances; s.deixouEscapar += r.decidiu; s.comARegraAntiga++;
      if (r.fim === 'pego') s.telasFoiPega++;
      if (r.fim === 'chegou' || andou) s.partidasQueSeguem++; else s.partidasQueParam++;
      s.depois[r.fim === 'chegou' ? 'chegou' : 'tempo']++;
    }
    return s;
  }

  // ------------------------------------------------------------------ "Viram a Ana N vezes" conta o que a tela dela mostrou
  /** Em cada passo, a tela da Ana mostra um "Te viram" novo? O painel do fim tem de dizer o mesmo número. A regra antiga contava todo flagra. */
  function vistas(qtd) {
    const s = { partidas: qtd, noPainel: 0, naTela: 0, diferenca: 0, partidasDiferentes: 0, regraAntiga: 0, partidasDiferentesNaRegraAntiga: 0, menorIntervalo: null };
    const perfis = ['reto', 'distraido', 'cuidadoso'];
    let menor = Infinity;
    for (let i = 1; i <= qtd; i++) {
      let ultimo = null, apareceu = 0, antes = -99;
      const r = partida(perfis[i % 3], 100 + i, null, PRENDER, (m, ana) => {
        if (!ana.porque || ana.porque.n === ultimo) return;
        const v = G.vistaDoJogador(m, ana);
        if (v.porque && v.porqueN === ana.porque.n) { apareceu++; ultimo = ana.porque.n; menor = Math.min(menor, m.t - antes); antes = m.t; }
      });
      s.noPainel += r.vistas; s.naTela += apareceu; s.regraAntiga += r.flagrasTodos;
      if (r.vistas !== apareceu) { s.diferenca += Math.abs(r.vistas - apareceu); s.partidasDiferentes++; }
      if (r.flagrasTodos !== apareceu) s.partidasDiferentesNaRegraAntiga++;
    }
    s.menorIntervalo = menor === Infinity ? null : menor.toFixed(2) + ' s';
    return s;
  }

  // ------------------------------------------------------------------ perseguição de verdade: porta, esquina e esconderijo
  /** A Ana nunca some de graça. Alcançada, o mestre deixa escapar e a cena segue até os três guardas voltarem ao que faziam. */
  /** Quão longe o guarda está da ronda da hora: a linha entre os pontos, fechada como ele anda. */
  function longeDaRonda(m, a) {
    const o = V.linhaAgora(m, a).onde; if (o.t !== 'ronda') return 0;
    const p = o.pts; let d = Infinity;
    for (let i = 0; i < p.length; i++) { const s = p[i], f = p[(i + 1) % p.length], L2 = (f.x - s.x) ** 2 + (f.y - s.y) ** 2, k = L2 ? Math.max(0, Math.min(1, ((a.x - s.x) * (f.x - s.x) + (a.y - s.y) * (f.y - s.y)) / L2)) : 0; d = Math.min(d, Math.hypot(s.x + (f.x - s.x) * k - a.x, s.y + (f.y - s.y) * k - a.y)); }
    return d;
  }
  function perseguicoes(qtd, mexe) {
    const f = fiscal(), s = { perseguicoes: qtd, perdeuDeVista: 0, achouDeNovo: 0, voltou: 0, alcancou: 0, semAlcancar: 0, naoVoltou: 0, escondida: 0, portasBatidas: 0, guardasQueSairam: 0, voltaramAoPosto: 0, naoVoltaramAoPosto: 0, longeDaRondaNoFim: 0 };
    const seg = [];
    for (let i = 1; i <= qtd; i++) {
      const m = Z.montar(500 + i), rng = V.sorteio(900 + i), ana = V.acharJog(m, 'ana');
      if (mexe) mexe(m);
      m.jogadores = [ana]; ana.escondido = null;
      const g = V.acharNpc(m, i % 2 ? 'tome' : 'bento');
      let p = null;
      for (let k = 0; k < 200 && !p; k++) { const c = V.casaLivrePerto(m, g.x + (rng() - 0.5) * 8, g.y + (rng() - 0.5) * 8, 1); if (c && C.veReto(m.mapa, g.x, g.y, c.x, c.y)) p = c; }
      ana.x = ana.px = p.x; ana.y = ana.py = p.y;
      const r = Robo.jogador(m, ana, 'fuga', rng), procurando = new Map(), est = new Map(), sairam = new Set(), mestre = mestreRobo(V.sorteio(1900 + i), 'Deixar escapar');
      V.flagrar(m, g, ana);
      let pego = false, entrou = false, t = 0;
      for (; t < LIMITE; t += DT) {
        V.passo(m, DT); m.eventos = []; r.tique(); mestre(m); f.ver(m);
        if (ana.escondido) entrou = true;
        for (const a of guardasDe(m)) {
          const antes = est.get(a.id); est.set(a.id, a.estado);
          if (a.estado !== 'rotina') sairam.add(a.id);
          if (a.estado === 'procura' && antes !== 'procura') { s.perdeuDeVista++; procurando.set(a.id, m.t); }
          if (procurando.has(a.id) && a.estado === 'flagrou') { s.achouDeNovo++; procurando.delete(a.id); }
          if (procurando.has(a.id) && a.estado === 'rotina') { s.voltou++; seg.push(m.t - procurando.get(a.id)); procurando.delete(a.id); }
          if (a.estado === 'alcancou') pego = true;
          if (a.estado === 'boca' && m.t - a.desde > 3) clicar(m, 'boca' + a.id, i % 2 ? 'Mandar atrás' : 'Não mandar');
        }
        if (t > 3 && guardasDe(m).every((a) => a.estado === 'rotina' && !a.fora)) break;
      }
      // quem saiu do que fazia: voltou à ronda da hora, e está nela?
      for (const id of sairam) { const a = V.acharNpc(m, id); s.guardasQueSairam++; if (a.estado === 'rotina' && !a.fora && longeDaRonda(m, a) < 1.5) s.voltaramAoPosto++; else s.naoVoltaramAoPosto++; s.longeDaRondaNoFim = Math.max(s.longeDaRondaNoFim, +longeDaRonda(m, a).toFixed(2)); }
      if (t >= LIMITE) s.naoVoltou++;
      if (pego) s.alcancou++; else s.semAlcancar++;
      if (entrou) s.escondida++;
      s.portasBatidas += r.portas;
    }
    s.segundosAteVoltar = seg.length ? Math.round(seg.reduce((a, b) => a + b, 0) / seg.length) + ' na média, ' + Math.round(Math.max(...seg)) + ' no pior' : null;
    return { ...s, passosConferidos: f.passos, paredes: f.paredes, presos: f.presos, quem: f.quem };
  }

  // ------------------------------------------------------------------ o núcleo da ideia 11: barulho, o guarda vai, procura e volta à ronda
  /**
   * Um barulho sorteado a 3 a 6 casas de caminho de um guarda em ronda, sem ninguém por perto. Ele tem de ouvir claro, ir até o ponto,
   * olhar em volta e voltar para a ronda da hora. Paredes e guarda preso conferidos a cada passo.
   */
  function barulhoVolta(qtd) {
    const f = fiscal(), s = { barulhos: 0, ouviuClaro: 0, foiAoPonto: 0, olhouEmVolta: 0, voltouARonda: 0, naoVoltou: 0, semPonto: 0 }, seg = [], ate = [];
    for (let i = 1; s.barulhos < qtd && i < qtd * 5; i++) {
      const m = Z.montar(800 + i), rng = V.sorteio(8800 + i);
      m.jogadores = []; m.gente = []; m.fig = [];
      for (let k = 0; k < 100; k++) V.passo(m, DT);
      const g = V.acharNpc(m, i % 2 ? 'tome' : 'bento'); if (g.estado !== 'rotina') continue;
      let p = null;
      // claro para ele: o som chega com custo de até 5,5 (porta fechada e parede somam), e ele tem caminho até lá
      for (let k = 0; k < 300 && !p; k++) { const c = V.casaLivrePerto(m, g.x + (rng() - 0.5) * 14, g.y + (rng() - 0.5) * 14, 1); if (!c || V.cenaDe(c.y) !== g.cena || Math.hypot(c.x - g.x, c.y - g.y) < 3) continue; const o = C.onda(m.mapa, c.x, c.y, 12, m.cfg.som); if (o.d[C.casa(g.x, g.y)] <= 5.5 && C.caminho(m.mapa, g.x, g.y, c.x, c.y, { abre: true, chave: true })) p = c; }
      if (!p) { s.semPonto++; continue; }
      s.barulhos++;
      V.barulho(m, { tipo: 'ruido', x: p.x, y: p.y, alc: 12 });
      // vai quem ouviu mais claro e mais perto: pode ser outro guarda que não o sorteado
      const a = guardasDe(m).find((q) => q.vaiPor === m.t);
      if (!a) { s.ninguemFoi = (s.ninguemFoi || 0) + 1; continue; }
      s.ouviuClaro++;
      const t0 = m.t; let chegou = false, olhou = false, voltou = false, perto = 99;
      for (let t = 0; t < 120; t += DT) {
        V.passo(m, DT); m.eventos = []; f.ver(m);
        if (a.estado === 'vaiver') { perto = Math.min(perto, Math.hypot(a.x - p.x, a.y - p.y)); if (perto < 1.6) chegou = true; if (a.olhou) olhou = true; }
        if (a.estado === 'rotina' && m.t - t0 > 1) { voltou = true; seg.push(m.t - t0); break; }
      }
      if (chegou) s.foiAoPonto++;
      if (olhou) s.olhouEmVolta++;
      if (voltou) { for (let k = 0; k < 60; k++) { V.passo(m, DT); m.eventos = []; f.ver(m); } const d = longeDaRonda(m, a); ate.push(d); if (d < 1.5) s.voltouARonda++; else s.naoVoltou++; } else s.naoVoltou++;
    }
    return { ...s, segundosAteVoltar: seg.length ? Math.round(seg.reduce((a, b) => a + b, 0) / seg.length) + ' na média, ' + Math.round(Math.max(...seg)) + ' no pior' : null, longeDaRondaTresSegundosDepois: ate.length ? Math.max(...ate).toFixed(2) + ' casas no pior' : null, passosConferidos: f.passos, paredes: f.paredes, presos: f.presos, quem: f.quem };
  }

  // ------------------------------------------------------------------ a mesa inteira: cinco fichas, três guardas, um mestre
  /** `presasFicam`: o mestre prende e nunca solta. A ficha sai do jogo e o guarda dela também, porque fica ali com ela. */
  function grupo(qtd, perfil, presasFicam, mexe, entre) {
    const f = fiscal(), chegaram = [], porMinuto = [], juntos = [], media = [], decisoes = [], piorDecisao = [], piorTudo = [];
    const pior = (v) => Math.max(0, ...v.map((a) => v.filter((b) => b >= a && b < a + 60).length));
    let presas = 0, tempo = 0, dur = 0;
    for (let i = 1; i <= qtd; i++) {
      const { m } = Z.situacao('grupo', 2000 + i, perfil); m.roteiro = [];
      if (mexe) mexe(m);
      const robos = Robo.porGrupo(m, 2000 + i, perfil, entre), nascidos = [], pedidos = [], prisao = new Map(), mestre = mestreRobo(V.sorteio(2900 + i), PRENDER), presasJa = new Set();
      let tela = new Set(), max = 0, t = 0;
      for (; t < 300; t += DT) {
        V.passo(m, DT); m.eventos = []; Robo.tique(m); f.ver(m);
        // cartão que surge no canto, e linha que passa a pedir uma decisão, são contados separados
        const cartoes = V.avisosNaTela(m), agora = new Set(cartoes.flatMap((a) => [a.chave, ...(a.linhas || []).filter(V.decide).map((l) => 'decide ' + l.chave)]));
        for (const k of agora) if (!tela.has(k)) (k.startsWith('decide') ? pedidos : nascidos).push(m.t);
        tela = agora; max = Math.max(max, cartoes.length);
        // o mestre leva de 5 a 15 s para decidir: prende a ficha, e 10 s depois ela sai de cena e o guarda volta
        mestre(m);
        for (const j of m.jogadores) if (j.segurado && !presasJa.has(j.id)) { presasJa.add(j.id); if (presasFicam) { robos.get(j.id).fim = 'preso'; presas++; } else prisao.set(j.id, m.t); }
        for (const a of guardasDe(m)) if (a.estado === 'boca' && m.t - a.desde > 3) clicar(m, 'boca' + a.id, 'Não mandar');
        for (const [id, em] of prisao) if (m.t - em > 10) { const j = V.acharJog(m, id); prisao.delete(id); V.soltarFicha(m, j); j.invisivel = true; j.mov = null; robos.get(id).fim = 'preso'; presas++; }
        if ([...robos.values()].every((r) => r.fim)) break;
      }
      dur += m.t;
      const ok = [...robos.values()].filter((r) => r.fim === 'chegou').length;
      tempo += [...robos.values()].filter((r) => !r.fim).length;
      chegaram.push(ok); juntos.push(max); media.push(nascidos.length / (m.t / 60)); decisoes.push(pedidos.length / (m.t / 60));
      porMinuto.push(pior(nascidos)); piorDecisao.push(pior(pedidos)); piorTudo.push(pior([...new Set([...nascidos, ...pedidos])])); // cartão que já nasce pedindo decisão conta uma vez
    }
    const soma = (v) => v.reduce((a, b) => a + b, 0), conta = (v) => { const c = {}; for (const k of v) c[k] = (c[k] || 0) + 1; return c; };
    return { partidas: qtd, perfil: perfil || 'cuidadoso', presas: presasFicam ? 'ficam presas' : 'soltas em 10 s', chegamEmMedia: +(soma(chegaram) / qtd).toFixed(2), quantasChegam: conta(chegaram), presasPorPartida: +(presas / qtd).toFixed(2), semTempo: tempo + ' de ' + qtd * 5, segundos: Math.round(dur / qtd), cartoesPorMinuto: +(soma(media) / qtd).toFixed(2), piorMinutoDeCartoes: conta(porMinuto), decisoesPorMinuto: +(soma(decisoes) / qtd).toFixed(2), piorMinutoDeDecisoes: conta(piorDecisao), piorMinutoSomado: conta(piorTudo), juntosNaTela: conta(juntos), paredes: f.paredes, presos: f.presos, quem: f.quem };
  }

  // ------------------------------------------------------------------ a tela do jogador não conta o que o guarda faz fora da vista
  /**
   * Em partidas de verdade, a cada quarto de segundo, cada guarda que a ficha NÃO vê passa a correr, a procurar, a voltar e a rondar.
   * O que a tela dela recebe tem de ficar igual, letra por letra. E, quando a borda vermelha some, conta há quanto tempo ela viu o guarda pela última vez.
   */
  function sinal(qtd) {
    const s = { partidas: qtd, trocas: 0, mudaram: 0, exemplo: null, vezesQueABordaSumiu: 0, quandoElaSumiu: {} }, seg = [];
    for (let i = 1; i <= qtd; i++) {
      const m = Z.montar(4000 + i), rng = Z.prepararTravessia(m, 4000 + i), ana = V.acharJog(m, 'ana'), r = Robo.jogador(m, ana, ['distraido', 'cuidadoso', 'fuga'][i % 3], rng);
      let ultima = null, antes = false;
      for (let k = 0; k < 120 / DT && !r.fim; k++) {
        V.passo(m, DT); Robo.conferirChegada(m); r.tique();
        // alcançada: o mestre deixa escapar, e a perseguição pode recomeçar
        for (const a of guardasDe(m)) if (a.estado === 'alcancou' && m.t - a.desde > 1) { clicar(m, a.id, 'Deixar escapar'); for (const b of guardasDe(m)) b.ignora = {}; }
        m.eventos = [];
        const v = G.vistaDoJogador(m, ana), naTela = new Set(v.fichas.map((f) => f.nome)), atras = guardasDe(m).filter((a) => a.alvo === 'ana' && ['flagrou', 'corre', 'porta'].includes(a.estado));
        if (atras.some((a) => naTela.has(a.nome))) ultima = m.tj;
        if (antes && !v.perseguido) { s.vezesQueABordaSumiu++; seg.push(m.tj - ultima); const q = guardasDe(m).find((a) => a.alvo === 'ana'), nome = q ? V.ESTADOS[q.estado] : 'Desistiu'; s.quandoElaSumiu[nome] = (s.quandoElaSumiu[nome] || 0) + 1; }
        antes = v.perseguido;
        if (k % 5) continue;
        const base = JSON.stringify(v);
        for (const a of guardasDe(m)) {
          if (naTela.has(a.nome)) continue;
          const era = [a.estado, a.alvo, a.marca, a.parado, ana.perigoAte];
          for (const est of ['flagrou', 'corre', 'procura', 'volta', 'rotina']) {
            a.estado = est; a.alvo = est === 'rotina' ? null : 'ana'; a.marca = est === 'rotina' || est === 'volta' ? null : { s: est === 'procura' ? '?' : '!', causa: { jogador: 'ana' }, desde: m.t }; a.parado = false;
            V.sentirPerigo(m); s.trocas++;
            const agora = JSON.stringify(G.vistaDoJogador(m, ana));
            if (agora !== base) { s.mudaram++; s.exemplo = s.exemplo || a.nome + ' em "' + est + '"'; }
            ana.perigoAte = era[4];
          }
          [a.estado, a.alvo, a.marca, a.parado] = era;
        }
      }
    }
    return { ...s, segundosDaBordaDepoisDeVer: seg.length ? Math.min(...seg).toFixed(2) + ' a ' + Math.max(...seg).toFixed(2) : null };
  }

  // ------------------------------------------------------------------ o cartão do barulho diz a verdade
  /** Barulhos sorteados, nos três modos da Cena: os nomes que o mestre lê têm de ser os mesmos que receberam o som na tela. */
  function barulhos(qtd) {
    const s = { barulhos: 0, porModo: { desligado: 0, meAvisa: 0, ouvem: 0 }, naSalaSecreta: 0, comAlguemOuvindo: 0, textoDiferenteDaTela: 0, manchaForaDaSala: 0, exemplo: null }, NOMES = ['Ana', 'Bia', 'Cris'];
    const lidos = (txt) => { const q = txt.match(/((?:Ana|Bia|Cris)(?:(?:, | e )(?:Ana|Bia|Cris))*) ouvi(?:u|ram)\./); return q ? q[1].split(/, | e /).sort().join() : ''; };
    const naTela = (m) => m.jogadores.filter((j) => G.vistaDoJogador(m, j).sons.length).map((j) => j.nome).sort().join();
    for (let i = 1; i <= qtd; i++) for (const modo of [0, 1, 2]) {
      const m = Z.montar(6000 + i), rng = V.sorteio(6000 + i * 31 + modo), adega = m.mapa.salas.find((q) => q.secreta);
      V.novoJogador(m, { id: 'cris', nome: 'Cris', artigo: 'a', cor: '#fff', x: 10.5, y: 12.5 });
      const poe = (o, x0, y0, x1, y1) => { const c = V.casaLivrePerto(m, x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), 2) || { x: 12.5, y: 14.5 }; o.x = o.px = c.x; o.y = o.py = c.y; o.cena = V.cenaDe(c.y); };
      for (const j of m.jogadores) { j.escondido = null; poe(j, 2, 2, 28, 30); }
      const secreto = i % 3 === 0, dentro = secreto && i % 2 === 0, p = {}; poe(p, ...(secreto ? [2, 17, 5, 18.9] : [2, 2, 28, 30]));
      if (dentro) poe(m.jogadores[1], 2, 17, 5, 18.9);
      const tipo = ['ruido', 'tiro', 'isca', 'objeto', 'portaArrombada'][i % 5], quem = i % 4 === 1 ? 'ana' : null;
      m.cfg.barulhos[tipo].modo = modo; m.eventos = []; if (modo === 2 && i % 7 === 0) m.pausado = true;
      V.barulho(m, { tipo, x: p.x, y: p.y, jogador: quem });
      const cartao = m.avisos.get(modo === 1 ? 'som' + tipo : 'secreta'), dito = m.eventos.filter((e) => e.tipo === 'conta').map((e) => e.txt);
      const textos = [...(cartao ? [cartao.texto] : []), ...dito.slice(-1)], certo = naTela(m);
      s.barulhos++; s.porModo[['desligado', 'meAvisa', 'ouvem'][modo]]++; if (secreto) s.naSalaSecreta++; if (certo) s.comAlguemOuvindo++;
      if (!textos.length || textos.some((t) => lidos(t) !== certo || t.includes('Só você soube'))) { s.textoDiferenteDaTela++; s.exemplo = s.exemplo || { textos, certo }; }
      const o = m.ondas[m.ondas.length - 1], n = m.mapa.salas.indexOf(adega) + 1; if (secreto && V.salaEm(m, p.x, p.y) === adega && o && o.d.some((d, c) => d < o.alc && m.mapa.sala[c] !== n)) s.manchaForaDaSala++;
    }
    for (const nome of NOMES) if (lidos(nome + ' ouviu.') !== nome) s.textoDiferenteDaTela += 1000; // a própria leitura funciona?
    return s;
  }

  // ------------------------------------------------------------------ o forte sozinho, com barulhos sorteados e a hora girando
  function vidaLonga(sementes, minutos) {
    const f = fiscal(); let figParedes = 0, semCaminho = 0;
    for (let s = 1; s <= sementes; s++) {
      const m = Z.montar(700 + s), rng = V.sorteio(40 + s);
      for (let t = 0; t < minutos * 60; t += DT) {
        const k = Math.round(t / DT);
        if (k % 1800 === 1799) V.mudarHora(m, V.PERIODOS[(V.PERIODOS.indexOf(m.periodo) + 1) % 3], false);
        if (k % 700 === 350) { const c = V.casaLivrePerto(m, 2 + rng() * 26, 2 + rng() * 30, 2); if (c) V.barulho(m, { tipo: rng() < 0.3 ? 'tiro' : 'ruido', x: c.x, y: c.y }); }
        V.passo(m, DT); m.eventos = []; f.ver(m);
        for (const a of m.npcs) if (a.problema && k % 20 === 0) semCaminho++;
        for (const q of m.fig) if (C.raio(m.mapa, q.px, q.py, q.x, q.y, false) < 1) figParedes++;
      }
    }
    return { minutos: sementes * minutos, passosConferidos: f.passos, paredes: f.paredes, paredesDeFigurante: figParedes, presos: f.presos, quem: f.quem, segundosSemCaminho: semCaminho };
  }

  // ------------------------------------------------------------------ a abertura
  /** Ninguém toca em nada por 100 segundos: o ferreiro larga a bigorna, conversa e vai dormir? */
  function umDia() {
    const { m } = Z.situacao('vida', 11), passos = []; let antes = '';
    for (let t = 0; t < 100; t += DT) {
      V.passo(m, DT); Z.tique(m);
      const o = V.acharNpc(m, 'otto'), q = V.NOME_HORA[m.periodo] + ': ' + V.agoraTxt(m, o) + (o.fala ? ' "' + o.fala.txt + '"' : '');
      if (q !== antes) { passos.push(m.t.toFixed(0) + 's ' + q); antes = q; }
      m.eventos = [];
    }
    return passos;
  }
  /** De dia, a Ana cruza o pátio de ponta a ponta. Algum guarda corre atrás? */
  function cruzarDeDia(qtd) {
    let caca = 0, chegou = 0;
    for (let i = 1; i <= qtd; i++) {
      const { m } = Z.situacao('vida', 3000 + i), rng = V.sorteio(i), ana = V.acharJog(m, 'ana'); m.roteiro = []; m.cfg.horaSozinha.liga = false;
      const pontos = [[10, 13], [19, 29], [10, 25], [27, 11]]; let k = 0;
      for (let t = 0; t < 120 && k < pontos.length; t += DT) {
        V.passo(m, DT); m.eventos = [];
        if (guardasDe(m).some((a) => CACA.has(a.estado) || a.estado === 'estranhou')) { caca++; break; }
        if (!ana.mov && rng() < 0.2) { if (Math.hypot(ana.x - pontos[k][0] - 0.5, ana.y - pontos[k][1] - 0.5) < 0.6) k++; else V.moverJogador(m, ana, pontos[k][0] + 0.5, pontos[k][1] + 0.5); }
      }
      if (k >= pontos.length) chegou++;
    }
    return { travessias: qtd, chegou, guardaEstranhou: caca };
  }

  // ------------------------------------------------------------------ pausa de 60 segundos no meio de cada estado
  function pausa() {
    const tudo = (m) => JSON.stringify([m.t, m.nivel, m.nivelAte, m.alarme, m.desdeHora, m.susto && m.susto.ate, m.npcs.map((a) => [a.id, a.x, a.y, a.ang, a.estado, m.t - a.desde, a.semVerDesde, a.ariscoAte, a.susp, a.ignora, a.olhou, a.iL]), m.fig.map((f) => [f.x, f.y, f.est, f.espera])]);
    const linhas = [];
    for (const alvo of ['flagrou', 'corre', 'procura', 'vaiver', 'alcancou', 'puxando', 'porta']) {
      const sit = alvo === 'puxando' ? 'sino' : alvo === 'porta' ? 'tranca' : alvo === 'vaiver' ? 'isca' : 'cacada';
      const { m } = Z.situacao(sit, 11); if (alvo === 'alcancou' || alvo === 'puxando') m.roteiro = m.roteiro.filter((r) => r.em < 1.9);
      if (alvo === 'alcancou') m.roteiro.push({ em: 2, faz: (q) => V.flagrar(q, V.acharNpc(q, 'tome'), V.acharJog(q, 'ana')) });
      let t = 0; while (t < 60 && V.acharNpc(m, 'tome').estado !== alvo) { V.passo(m, DT); Z.tique(m); t += DT; }
      const tome = V.acharNpc(m, 'tome'); for (let i = 0; i < 8; i++) { V.passo(m, DT); Z.tique(m); }
      const ja = tome.estado === alvo, foi = m.t - tome.desde;
      if (alvo === 'corre') { V.mudarNivel(m, 'cacada'); m.alarme = { ate: m.t + 5, x: 1, y: 1, cena: 'forte', id: 'sino' }; }
      const ana = V.acharJog(m, 'ana'); ana.mov = null;
      const antes = tudo(m); m.pausado = true;
      for (let i = 0; i < 1200; i++) { V.passo(m, DT); Z.tique(m); }
      m.pausado = false;
      linhas.push(alvo + ': ' + (ja && tudo(m) === antes && tome.estado === alvo ? 'igual' : 'MUDOU') + ', há ' + foi.toFixed(1) + ' s nesse estado antes e ' + (m.t - tome.desde).toFixed(1) + ' s depois');
    }
    return linhas;
  }

  // ------------------------------------------------------------------ a sala secreta não se entrega pelos corpos
  function segredo() {
    const roda = (bate, deixa) => {
      // o Mudo fica parado nas três rodadas: assim o sorteio é o mesmo e qualquer diferença lá fora vem do barulho
      const { m } = Z.situacao('secreta', 11); m.roteiro = []; V.acharNpc(m, 'mudo').parado = true; const fotos = []; let figs = 0, npcs = 0;
      for (let k = 0; k < 400; k++) {
        if (k === 60 && bate) V.barulho(m, { tipo: 'ruido', x: 4.5, y: 17.5, alc: 24 });
        if (k === 160 && deixa) clicar(m, 'secreta', 'Deixar ouvirem');
        V.passo(m, DT); m.eventos = []; figs = m.fig.length; npcs = m.npcs.filter((a) => a.vivo).length;
        const ana = V.acharJog(m, 'ana'), v = G.vistaDoJogador(m, ana);
        fotos.push({ gente: m.npcs.filter((a) => a.id !== 'mudo').map((a) => [a.nome, a.x, a.y, a.ang, a.estado, !!a.reacao]), fig: m.fig.map((f) => [f.x, f.y, f.ang, f.est]), sons: v.sons.length, marcas: v.fichas.filter((q) => q.marca).length, fala: JSON.stringify(v).includes('Mudo') || JSON.stringify(v).includes('dega') });
      }
      return { fotos, figs, npcs };
    };
    const calma = roda(false), batida = roda(true), deixada = roda(true, true);
    const diferentes = (a, b, de, ate) => { const quem = new Set(); for (let k = de; k < ate; k++) { a.fotos[k].gente.forEach((g, i) => { if (JSON.stringify(g) !== JSON.stringify(b.fotos[k].gente[i])) quem.add(g[0]); }); a.fotos[k].fig.forEach((g, i) => { if (JSON.stringify(g) !== JSON.stringify(b.fotos[k].fig[i])) quem.add('figurante ' + i); }); } return quem.size; };
    return { npcs: calma.npcs, figurantes: calma.figs, mudaramSemDeixar: diferentes(calma, batida, 0, 400), sonsParaAna: Math.max(...batida.fotos.map((f) => f.sons)), marcasParaAna: Math.max(...batida.fotos.map((f) => f.marcas)), mudaramDepoisDeDeixar: diferentes(calma, deixada, 160, 400), anaLeNomeDaSala: [...batida.fotos, ...deixada.fotos].some((f) => f.fala) };
  }

  const semResto = (b) => b.passou + ' (' + b.chegaram + ' chegaram, ' + b.pegas + ' pegas, ' + b.semTempo + ' sem tempo)';
  const PROVAS = {
    abertura: () => umDia(),
    cruzar: () => cruzarDeDia(n),
    pausa: () => pausa(),
    segredo: () => segredo(),
    furtividade: () => ['cuidadoso', 'distraido', 'reto'].map((p, i) => bateria(p, i === 1 ? n - 2 * Math.floor(n / 3) : Math.floor(n / 3), (m) => V.definirFurtividade(m, false))),
    escapar: () => escapar(n),
    vistas: () => vistas(n),
    barulhoVolta: () => barulhoVolta(n),
    perseguicoes: () => perseguicoes(n),
    sinal: () => sinal(Math.round(n / 4)),
    barulhos: () => barulhos(n),
    grupo: () => grupo(n, 'cuidadoso'),
    grupoAndando: () => grupo(n, 'distraido'),
    grupoSemSoltar: () => ['cuidadoso', 'distraido'].map((p) => grupo(n, p, true)),
    vida: () => vidaLonga(6, 10),
    uma: () => ['sempre', 'perseguido', 'nunca'].map((f) => ({ folego: f, ...Object.fromEntries(['cuidadoso', 'distraido', 'reto'].map((p) => [p, semResto(bateria(p, n, (m) => { m.cfg.folego.quando = f; }))])) })),
    atencao: () => ['distraido', 'esperto'].map((at) => ({ atencao: at, ...Object.fromEntries(['cuidadoso', 'distraido', 'reto'].map((p) => [p, bateria(p, Math.round(n / 2), (m) => { for (const a of guardasDe(m)) a.conf.atencao = at; }).passou])) })),
  };
  for (const [nome, roda] of Object.entries(PROVAS)) if (!so || so.split(',').includes(nome)) { const t0 = Date.now(), r = roda(); console.log(nome + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); for (const l of Array.isArray(r) ? r : [r]) console.log('  ' + (typeof l === 'string' ? l : JSON.stringify(l))); }
});
