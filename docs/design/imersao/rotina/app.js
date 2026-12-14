/* O que liga tudo: a situação aberta, o desfazer, os modos do mapa, o arrastar do Acervo e o relógio da página. */
(function () {
  'use strict';
  const { el, ic, escolha, recado, Desfazer, Movimento } = window.UI;
  const V = window.Vida, G = window.Gente, C = window.Contas, Z = window.Cenario, Som = window.Som;
  const PASSO = 0.05;

  const App = { m: null, sel: null, jog: 'ana', pagina: 'ficha', modo: null, vel: 1, tempo: 0, vezes: 0, jogando: null, pedra: null, pegou: false, avisosAbertos: false, historia: [], meusJeitos: [], jogo: null, perfil: 'cuidadoso', ICONE_JEITO: { guarda: 'escudo', trabalhador: 'martelo', vendedor: 'balcao', morador: 'pessoa', bicho: 'bicho' } };
  window.App = App;
  const por = (id) => document.getElementById(id);
  App.jogador = () => V.acharJog(App.m, App.jog);
  App.recado = (txt, tom) => { recado(txt, tom); App.historia.push({ t: App.m ? App.m.t : 0, txt, tom }); if (App.historia.length > 40) App.historia.shift(); };
  /** O dono pegou a ficha de um jogador: o roteiro para, o robô dela para e, no dia de amostra, o relógio também. */
  App.soltarRoteiro = (j) => {
    const m = App.m, q = j || App.jogador(); App.pegou = true; if (App.jogo && App.jogo.comecou === null) App.jogo.comecou = m.t;
    Z.soltarRoteiro(m, q.id);
    if (m.diaDeAmostra) { m.diaDeAmostra = false; m.cfg.horaSozinha.liga = false; V.contar(m, 'O dia parou em ' + V.NOME_HORA[m.periodo] + ', porque você pegou ' + q.nome + '. O relógio agora é seu.'); }
  };
  App.pausar = () => { App.m.pausado = !App.m.pausado; V.contar(App.m, App.m.pausado ? 'NPCs pausados, com todos os prazos deles. Os jogadores continuam andando.' : 'Os NPCs voltaram a andar: cada um segue de onde parou.'); };

  // ------------------------------------------------------------------ situações
  /** A partida de cada situação que se repete. A travessia começa na primeira das 200 que o robô jogou. */
  const PARTIDA = { travessia: 101, grupo: 11 };
  App.situacao = (id) => {
    const { m, s } = Z.situacao(id, PARTIDA[id] || 11, App.perfil);
    m.meusJeitos = App.meusJeitos; // os jeitos que o mestre guardou vão com ele de uma situação para a outra
    App.jogo = s.joga ? Object.assign(window.Robo.juiz('ana'), { coberta: true, agora: '' }) : null;
    App.vezes++; App.modo = null; App.jogando = null; App.pedra = null; App.historia = []; App.pegou = false; App.avisosAbertos = false; App.situacaoAberta = id; Desfazer.limpar(); window.Arte.esquecerRotulos();
    App.m = m; App.jog = s.ver || 'ana'; App.vel = s.vel || 1; App.sel = s.foco || null; App.pagina = s.foco || id !== 'vida' ? 'ficha' : 'acervo';
    acumulado = 0;
    window.Mestre.limparCache(); window.TelaDoJogador.limpar(); window.Mestre.mostrarModo(); mostrarTampa(true);
    for (const j of m.jogadores) j.vista = G.vistaDoJogador(m, j);
    window.TelaDoJogador.centrar();
    App.livro.refazer(); App.livro.topo(); mostrarVelocidade();
    document.querySelectorAll('[data-sit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sit === id)));
    const caso = Z.SITUACOES.find((q) => q.id === id), bt = por('casos-bt');
    bt.setAttribute('aria-pressed', String(!!caso.caso && !PRINCIPAIS.includes(id))); bt.querySelector('span').textContent = caso.caso && !PRINCIPAIS.includes(id) ? caso.nome : 'Casos difíceis';
    recado(caso.curto); mostrarConvites();
    if (s.foco) window.Mestre.olhar([V.acharNpc(m, s.foco), App.jogador()]); else { if (window.Mestre.cena() !== 'forte') window.Mestre.mostrarCena('forte', true); window.Mestre.tudo(); }
  };
  const PRINCIPAIS = ['vida', 'travessia', 'cacada', 'tiro', 'grupo'];

  // ------------------------------------------------------------------ a travessia: o dono joga, e a tela do mestre fica coberta
  const placar = { chegou: 0, pega: 0 };
  App.coberta = () => !!App.jogo && App.jogo.coberta;
  /** Com um guarda esperando a sua decisão, a tela do mestre não cobre: o cartão dele mora lá. */
  App.cobrir = (sim) => { if (sim && App.jogo.alcance) return; App.jogo.coberta = sim; mostrarTampa(); if (sim) window.TelaDoJogador.canvas.focus({ preventScroll: true, focusVisible: false }); };
  /** A mesma situação, outra partida: guardas em outros pontos da ronda. */
  App.deNovo = () => { const id = App.situacaoAberta; PARTIDA[id]++; App.situacao(id); window.TelaDoJogador.canvas.focus({ preventScroll: true, focusVisible: false }); };
  function mostrarTampa(nova) {
    const sim = App.coberta(), t = por('tampa'), jogando = !!App.jogo && !App.jogo.fim;
    if (nova) t.hidden = !sim; else if (sim) t.hidden = false;
    t.classList.toggle('tampa--sai', !sim); t.inert = !sim;
    for (const id of ['livro', 'mestre']) por(id).inert = sim;
    document.querySelector('.palco').classList.toggle('palco--jogo', !!App.jogo);
    por('cobrir').hidden = sim || !jogando || !!App.jogo.alcance; por('dica-mestre').hidden = !!App.jogo && sim;
    const agora = por('tampa-agora'); if (agora) { agora.textContent = App.jogo ? App.jogo.agora : ''; agora.hidden = !agora.textContent; }
  }
  /** O juiz é o mesmo das provas (robo.js). Aqui só se mostra o que ele decidiu. */
  function jogada(m, e) {
    const q = App.jogo; if (!q || q.fim) return;
    const antes = q.alcance; q.evento(m, e);
    if (q.fim) acabou(); else if (!antes && q.alcance) alcancada(m);
  }
  function conferirJogo(m) {
    const q = App.jogo; if (!q || q.fim) return;
    const antes = q.alcance; q.tique(m);
    if (q.fim) acabou(); else if (antes && !q.alcance) seguiu(m, antes);
  }
  /** Um guarda alcançou a Ana: a partida não acaba. A tela do mestre se abre para ele decidir no cartão. */
  function alcancada(m) {
    const q = App.jogo, a = V.acharNpc(m, q.alcance.npc);
    q.agora = ''; App.cobrir(false);
    if (a) window.Mestre.olhar([a, App.jogador()]);
  }
  /** O mestre deixou escapar, parou para conversar, ou a Ana fugiu antes: a partida segue e a tela dele cobre de novo. */
  function seguiu(m, alcance) {
    const q = App.jogo, a = V.acharNpc(m, alcance.npc), nome = a ? a.nome : 'O guarda';
    q.agora = !a ? 'A partida segue.' : a.estado === 'conversa' ? nome + ' parou para conversar. A partida segue.' : a.estado === 'corre' || a.estado === 'procura' ? 'A Ana saiu antes de você decidir. A partida segue.' : 'Você deixou a Ana escapar. A partida segue.';
    App.cobrir(true);
  }
  function acabou() {
    const q = App.jogo; q.coberta = false; q.agora = '';
    placar[q.fim]++; mostrarTampa(); window.TelaDoJogador.mostrarFim(q, placar);
  }

  // ------------------------------------------------------------------ desfazer
  const DO_DIA = ['vivo', 'jeito', 'meuJeito', 'conf', 'dia', 'cor', 'parado', 'hx', 'hy'];
  /** Guarda como a ficha está agora. Devolve a função que a traz de volta, com ronda, horários e ajustes. */
  App.retrato = (a) => {
    const m = App.m, dados = {}, i = m.npcs.indexOf(a); for (const k of DO_DIA) dados[k] = a[k] && typeof a[k] === 'object' ? V.clonar(a[k]) : a[k];
    return () => {
      if (!m.npcs.includes(a)) m.npcs.splice(Math.min(i, m.npcs.length), 0, a);
      const mao = a.mao; V.limpar(m, a); Object.assign(a, V.clonar(dados)); a.mao = mao && a.vivo; if (a.vivo) { a.estado = 'volta'; a.desde = m.t; }
      App.sel = a.id; App.livro.refazer(); return a.nome + ' voltou a ser como era.';
    };
  };
  App.desfazer = () => { if (App.modo) App.sairDoModo(); return Desfazer.fazer(); };

  // ------------------------------------------------------------------ escolher e montar
  App.abrirPagina = (p) => { App.pagina = p; App.livro.recolher(false); App.livro.refazer(); App.livro.topo(); };
  App.selecionar = (id, abrir) => { const mudou = App.sel !== id; App.sel = id; if (App.modo && mudou) App.sairDoModo(); if (abrir && App.pagina !== 'ficha') { App.pagina = 'ficha'; App.livro.refazer(); App.livro.topo(); } else if (mudou && App.pagina === 'ficha') { App.livro.refazer(); App.livro.topo(); } };
  App.verJogador = (id) => { App.jog = id; App.jogando = null; const j = App.jogador(); j.vista = G.vistaDoJogador(App.m, j); j.novoExplorado = true; window.TelaDoJogador.centrar(); };
  const contaNomes = {};
  App.darVida = (a, jeito) => {
    const m = App.m, trocou = a.vivo, volta = App.retrato(a), frase = V.darVida(m, a, jeito);
    for (const p of V.PERIODOS) if (a.dia[p].onde.t === 'ronda') a.dia[p].onde.palpite = true;
    if (trocou) { const txt = a.nome + ' agora é ' + (a.meuJeito || V.JEITOS[a.jeito].nome).toLowerCase() + '. ' + frase; App.contarJunto(txt); Desfazer.guardar('o jeito', txt, volta); } else V.contar(m, a.nome + ' ganhou vida. ' + frase, 'bom');
    App.sel = a.id; App.pagina = 'ficha'; App.livro.refazer();
  };
  App.fichaNova = (jeito, x, y) => {
    const m = App.m, meu = m.meusJeitos.find((j) => j.id === jeito), nome = meu ? meu.nome : V.JEITOS[jeito].nome;
    const n = (contaNomes[nome] = (contaNomes[nome] || 0) + 1), a = V.novaFicha(m, { nome: nome + ' ' + n, x, y, cor: V.JEITOS[meu ? meu.base : jeito].cor, animal: (meu ? meu.base : jeito) === 'bicho' });
    App.darVida(a, jeito); return a;
  };
  App.contarJunto = (txt) => { App.historia.push({ t: App.m.t, txt, tom: '' }); };
  App.tirarFicha = (a) => { const m = App.m, volta = App.retrato(a), txt = a.nome + ' saiu do mapa.'; V.limpar(m, a); m.npcs = m.npcs.filter((b) => b !== a); App.sel = null; App.contarJunto(txt); Desfazer.guardar('apagar', txt, volta); App.livro.refazer(); };
  App.tirarVida = (a) => { const m = App.m, volta = App.retrato(a), txt = a.nome + ' não faz mais nada sozinho.'; V.limpar(m, a); a.parado = false; a.vivo = false; a.jeito = null; a.mao = false; App.contarJunto(txt); Desfazer.guardar('tirar a rotina', txt, volta); App.livro.refazer(); };
  App.tirarGente = (q) => { const m = App.m, figs = m.fig.filter((f) => f.g === q.id), txt = 'A gente saiu: ' + m.mapa.salas.find((s) => s.id === q.sala).nome.toLowerCase() + '.'; G.tirarArea(m, q); App.contarJunto(txt); Desfazer.guardar('tirar a gente', txt, () => { m.gente.push(q); m.fig.push(...figs); App.livro.refazer(); return 'A gente voltou.'; }); App.livro.refazer(); };
  App.guardarJeito = (a) => {
    const m = App.m, base = V.JEITOS[a.jeito].nome, n = m.meusJeitos.filter((j) => j.base === a.jeito).length + 1;
    m.meusJeitos.push({ id: 'meu' + (App.meusJeitos.length + 1), nome: base + ' do ' + a.nome.split(' ')[0] + (n > 1 ? ' ' + n : ''), base: a.jeito, conf: V.clonar(a.conf), dia: V.PERIODOS.map((p) => a.dia[p].faz) });
    V.contar(m, 'Guardado em "Meus jeitos", no Acervo. Vale em todas as situações.', 'bom'); App.abrirPagina('acervo');
  };
  App.porGente = (sala, nivel) => {
    const m = App.m, s = m.mapa.salas.find((q) => q.id === sala), ja = m.gente.find((g) => g.sala === sala);
    if (ja) { ja.nivel = nivel; G.ajustar(m, false); V.contar(m, s.nome + ': agora ' + G.NOME_QUANTOS[nivel].toLowerCase() + '. A gente chega pelas portas e pela estrada.'); } else { const antes = m.fig.length; G.novaArea(m, sala, { nivel }); V.contar(m, s.nome + ': ' + (m.fig.length - antes) + ' figurantes.' + (m.fig.length >= 80 ? ' A cena chegou ao teto de 80.' : ''), 'bom'); }
  };
  App.pedirEsconder = (j) => {
    const m = App.m, k = 'pede' + j.id;
    V.avisar(m, k, j.nome + ' quer se esconder onde está.', [{ rot: 'Pode se esconder', forte: true, faz: () => { V.tirarAviso(m, k); j.mov = null; j.deixado = true; V.contar(m, j.nome + ' está escondida até se mexer.', 'bom'); } }, { rot: 'Não pode', faz: () => { V.tirarAviso(m, k); if (j.id === App.jog) window.TelaDoJogador.dizer('Não dá para se esconder aqui.'); } }]);
    return { ok: true };
  };
  App.ruido = (x, y, alc) => { const m = App.m, ate = alc || m.cfg.barulhos.ruido.alc; V.som(m, 'batida', x, y, ate); V.barulho(m, { tipo: 'ruido', x, y, alc: ate }); };
  App.tocar = (id) => { const m = App.m; if (m.alarme) { m.alarme = null; V.tirarAviso(m, 'alarme'); V.contar(m, 'Você calou o alarme.'); if (m.nivel !== 'calmo' || m.susto) V.avisar(m, 'calou', 'Alarme calado. A cena continua em ' + (m.nivel === 'cacada' ? 'caçada' : 'alerta') + '.', [{ rot: 'Acalmar também', forte: true, pergunta: () => (m.jogadores.some((j) => j.segurado) ? V.efeitoDeEsquecer(m) : null), faz: () => { V.tirarAviso(m, 'calou'); V.todosEsquecem(m); m.susto = null; } }], { dura: 15 }); return; } if ((!id || id === 'sino') && m.sinoCortado) { const o = m.mapa.moveis.find((q) => q.alarme && q.id !== 'sino'); if (!o) { V.contar(m, 'O sino está com a corda cortada. Conserte no menu do sino.', 'ruim'); return; } id = o.id; } V.contar(m, 'Você tocou o alarme.', 'ruim'); V.tocarAlarme(m, 'mestre', id); };

  // ------------------------------------------------------------------ modos do mapa: clicar um lugar, desenhar a ronda, fazer barulho
  const entrar = (q) => { App.modo = q; window.Mestre.mostrarModo(); App.livro.atualizar(); };
  App.sairDoModo = () => { const q = App.modo; App.modo = null; if (q && q.ao) q.ao(); window.Mestre.mostrarModo(); App.livro.atualizar(); };
  App.modoOnde = (a, p) => {
    const m = App.m, l = a.dia[p], hora = a.dia.umaSo ? 'o dia todo' : V.NOME_HORA[p].toLowerCase();
    if (l.faz === 'ronda') {
      const pts = l.onde.t === 'ronda' ? l.onde.pts : [{ x: a.x, y: a.y, esp: 1.2 }];
      // a ronda que você desenha vale também nas horas em que ele ainda seguia só o palpite
      const juntas = a.dia.umaSo ? [] : V.PERIODOS.filter((h) => h !== p && a.dia[h].faz === 'ronda' && a.dia[h].onde.palpite === true);
      const volta = App.retrato(a); let mexeu = false;
      const q = { tipo: 'ronda', pts: V.clonar(pts), palpite: l.onde.palpite === true || l.onde.t !== 'ronda', sel: null, txt: 'Ronda de ' + a.nome + ', ' + hora + '. Clique os pontos no chão. Arraste um para mover, Delete apaga.', ao: () => { if (mexeu) { const txt = 'Ronda de ' + a.nome + ': ' + (q.pts.length === 1 ? '1 ponto.' : q.pts.length + ' pontos.') + (juntas.length && !q.palpite ? ' Vale o dia todo, até você mudar outra hora.' : ''); App.contarJunto(txt); Desfazer.guardar('a ronda', txt, volta); } App.livro.refazer(); } };
      q.gravar = () => { mexeu = true; for (const h of [p, ...juntas]) a.dia[h].onde = { t: 'ronda', pts: V.clonar(q.pts), palpite: q.palpite }; a.linhaKey = ''; a.iR = 0; };
      q.clicar = (x, y) => {
        const c = V.casaLivrePerto(m, x, y, 1); if (!c) { App.recado('Aí não dá para andar.', 'ruim'); return; }
        const de = q.palpite || !q.pts.length ? a : q.pts[q.pts.length - 1];
        if (V.cenaDe(c.y) === V.cenaDe(de.y) && !C.caminho(m.mapa, de.x, de.y, c.x, c.y, { abre: true, chave: a.conf.chave })) { App.recado('Ele não tem caminho até aí.', 'ruim'); return; }
        if (q.palpite) { q.pts = []; q.palpite = false; }
        // clicar em cima da linha põe um ponto no meio dela
        let onde = q.pts.length;
        for (let i = 0; i < q.pts.length - 1; i++) { const s = q.pts[i], f = q.pts[i + 1], d = V.dist(s, f), k = Math.max(0, Math.min(1, ((c.x - s.x) * (f.x - s.x) + (c.y - s.y) * (f.y - s.y)) / (d * d || 1))); if (d > 1.5 && Math.hypot(s.x + (f.x - s.x) * k - x, s.y + (f.y - s.y) * k - y) < 0.45) { onde = i + 1; break; } }
        q.pts.splice(onde, 0, { x: c.x, y: c.y, esp: 1.2 }); q.sel = onde; q.gravar();
      };
      q.apagar = (i) => { if (q.pts.length < 2) { App.recado('A ronda precisa de um ponto.'); return; } q.pts.splice(i, 1); q.sel = null; q.palpite = false; q.gravar(); };
      entrar(q); return;
    }
    const serve = { trabalha: (o) => o.trabalho, atende: (o) => o.atende, conversa: (o) => o.senta, dorme: (o) => o.deita }[l.faz];
    const q = { tipo: 'onde', serve, sala: l.faz === 'vaga', fim: 'Cancelar', txt: 'Onde ' + a.nome + ' ' + V.FAZ[l.faz].toLowerCase() + ', ' + hora + '? Clique ' + (l.faz === 'vaga' ? 'na sala.' : serve ? 'num móvel aceso ou no chão.' : 'no chão.') };
    q.clicar = (x, y) => {
      const s = C.dentro(x, y) && V.salaEm(m, x, y); if (!s) return;
      let onde;
      if (l.faz === 'vaga') onde = { t: 'sala', id: s.id };
      else {
        const o = serve && m.mapa.moveis.find((k) => serve(k) && x >= k.x - 0.1 && x < k.x + k.w + 0.1 && y >= k.y - 0.1 && y < k.y + k.h + 0.1);
        if (o) onde = { t: 'movel', id: o.id }; else { const c = V.casaLivrePerto(m, x, y, 1); if (!c) { App.recado('Aí não cabe ninguém.', 'ruim'); return; } onde = { t: 'ponto', x: c.x, y: c.y, olha: Math.PI / 2 }; }
      }
      const volta = App.retrato(a); a.dia[p].onde = onde; a.linhaKey = ''; a.agindo = false;
      const uso = onde.t === 'movel' ? V.usoDoMovel(m, onde.id, p, a) : 0, cabe = onde.t === 'movel' ? m.mapa.movelPorId.get(onde.id).pos.length : 9;
      App.sairDoModo(); App.livro.refazer();
      const txt = a.nome + ', ' + hora + ': ' + V.FAZ[l.faz].toLowerCase() + ', ' + V.ondeTxt(m, onde) + '.' + (uso >= cabe ? ' Já tem gente nesse lugar: quem chegar depois fica ao lado.' : ''); App.contarJunto(txt); Desfazer.guardar('o lugar', txt, volta);
    };
    entrar(q);
  };
  App.modoMandar = (a) => entrar({ tipo: 'mandar', fim: 'Cancelar', txt: 'Para onde ' + a.nome + ' vai olhar? Clique no mapa.', clicar: (x, y) => { App.sairDoModo(); V.mandarVer(App.m, a, x, y); } });
  App.modoRuido = (alc) => entrar({ tipo: 'ruido', raio: alc, txt: 'Clique onde o barulho acontece.', clicar: (x, y) => App.ruido(x, y, alc()) });
  App.modoLuta = () => entrar({ tipo: 'luta', fim: 'Cancelar', txt: 'Clique onde a luta começa.', clicar: (x, y) => { App.sairDoModo(); V.comecarLuta(App.m, x, y); } });

  // ------------------------------------------------------------------ o Acervo: arrastar para o mapa
  function alvoDe(item, x, y) {
    const m = App.m; if (!C.dentro(x, y)) return null;
    const s = V.salaEm(m, x, y); if (!s) return null;
    if (item.gente) return { sala: s };
    const a = item.jeito && m.npcs.filter((q) => !q.fora && Math.hypot(q.x - x, q.y - y) < 0.8)[0]; if (a) return { ficha: a, x: a.x, y: a.y };
    const c = V.casaLivrePerto(m, x, y, 2); return c ? { x: c.x, y: c.y } : null;
  }
  App.porItem = (item, x, y) => {
    const m = App.m, q = alvoDe(item, x, y); if (!q) { App.recado('Solte dentro do mapa, num lugar livre.', 'ruim'); return false; }
    if (item.gente) { App.porGente(q.sala.id, item.gente); return true; }
    if (item.alarme) { const id = 'alarme' + m.prox++, s = V.salaEm(m, q.x, q.y), o = { id, tipo: 'sirene', nome: 'alarme: ' + s.nome.toLowerCase(), x: Math.floor(q.x), y: Math.floor(q.y), w: 1, h: 1, alarme: true, pos: [[q.x, q.y, 0]] }; m.mapa.moveis.push(o); m.mapa.movelPorId.set(id, o); V.contar(m, 'Alarme posto: ' + s.nome.toLowerCase() + '. Clique nele para tocar.', 'bom'); return true; }
    if (q.ficha) App.darVida(q.ficha, item.jeito); else App.fichaNova(item.jeito, q.x, q.y);
    return true;
  };
  App.armar = (item) => { if (App.modo && App.modo.tipo === 'soltar' && App.modo.item.chave === item.chave) { App.sairDoModo(); return; } entrar({ tipo: 'soltar', item, sala: !!item.gente, fim: 'Cancelar', txt: item.gente ? 'Clique na sala que enche de gente.' : item.alarme ? 'Clique onde fica o alarme.' : 'Clique numa ficha ou no chão.', clicar: (x, y) => { if (App.porItem(item, x, y)) App.sairDoModo(); } }); };
  App.arrastavel = (no, item, cor, icone) => {
    no.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const x0 = e.clientX, y0 = e.clientY; let fant = null;
      const mexe = (k) => {
        if (!fant) { if (Math.hypot(k.clientX - x0, k.clientY - y0) < 6) return; fant = el('div.fantasma', { 'aria-hidden': 'true' }, el('span.jeito__bola', { estilo: { background: cor } }, ic(icone)), el('b', null, item.nome)); document.body.append(fant); document.body.classList.add('arrastando'); if (App.modo) App.sairDoModo(); }
        fant.style.transform = 'translate(' + (k.clientX + 10) + 'px,' + (k.clientY + 8) + 'px)';
        const p = window.Mestre.mundoDe(k); App.alvoDeSolta = p ? alvoDe(item, p[0], p[1]) : null; fant.classList.toggle('fantasma--bom', !!App.alvoDeSolta);
      };
      const fim = (k) => {
        removeEventListener('pointermove', mexe); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim);
        App.alvoDeSolta = null; if (!fant) return;
        fant.remove(); document.body.classList.remove('arrastando');
        no.addEventListener('click', (c) => { c.stopImmediatePropagation(); }, { capture: true, once: true }); setTimeout(() => no.dispatchEvent(new MouseEvent('click')), 0);
        if (k.type !== 'pointerup') return; const p = window.Mestre.mundoDe(k); if (p) App.porItem(item, p[0], p[1]); else App.recado('Solte em cima do mapa do mestre.');
      };
      addEventListener('pointermove', mexe); addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
    });
  };

  // ------------------------------------------------------------------ o relógio da página
  let acumulado = 0, antes = 0, lento = 0;
  App.quadros = [];
  function eventos(m) {
    if (!m.eventos.length) return;
    const evs = m.eventos; m.eventos = []; let fala = null;
    for (const e of evs) {
      jogada(m, e);
      if (e.tipo === 'conta') { App.historia.push({ t: m.t, txt: e.txt, tom: e.tom }); fala = e; } else if (e.tipo === 'som') Som.tocar(m, e, App.jogador());
      else if (e.tipo === 'pedra') App.pedra = { ...e, em: App.tempo, jog: e.jogador };
      else if (e.tipo === 'cena' && e.jogador === App.jog) { window.TelaDoJogador.centrar(); const j = App.jogador(); window.Mestre.olhar([j, j]); } else if (e.tipo === 'hora') App.livro.refazer();
    }
    if (App.historia.length > 40) App.historia.splice(0, App.historia.length - 40);
    if (fala && !App.coberta()) recado(fala.txt, fala.tom); // coberta, a frase do alto contaria o que os guardas fazem
    if (m.pedirHora) { window.Mestre.pedirHora(m.pedirHora); m.pedirHora = null; }
    if (m.focar) { App.selecionar(m.focar, true); const a = V.acharNpc(m, m.focar); if (a) window.Mestre.olhar([a, App.jogador()]); m.focar = null; }
  }
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.1, (agora - (antes || agora)) / 1000); antes = agora;
    const t0 = performance.now(), m = App.m;
    App.tempo += dt; acumulado = Math.min(0.25 * App.vel, acumulado + dt * App.vel);
    // o dia de amostra espera enquanto você escolhe alguma coisa: a hora não muda embaixo da sua mão
    const esperando = m.diaDeAmostra && (App.modo || window.Mestre.ocupado());
    while (acumulado >= PASSO) { acumulado -= PASSO; if (esperando) m.desdeHora += PASSO; V.passo(m, PASSO); Z.tique(m); App.jogador().vista = G.vistaDoJogador(m, App.jogador()); }
    eventos(m); conferirJogo(m);
    if (agora - lento > 110) { lento = agora; window.Mestre.lento(); window.TelaDoJogador.lento(); App.livro.atualizar(); mostrarConvites(); }
    const alfa = acumulado / PASSO;
    window.Mestre.desenhar(alfa, dt); window.TelaDoJogador.desenhar(alfa, dt);
    if (App.medir) App.quadros.push([agora, performance.now() - t0]);
  }

  // ------------------------------------------------------------------ o alto da página
  function mostrarVelocidade() { document.querySelectorAll('[data-vel]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.vel) === App.vel))); }
  /** Os dois convites da abertura, e o terceiro depois deles. Fora dela, a faixa conta o que a situação mostra. */
  const CONVITES = [
    { id: 'novato', txt: 'Arraste Guarda até o Novato', feito: (m) => { const a = V.acharNpc(m, 'novato'); return !a || a.vivo; }, faz: () => { App.abrirPagina('acervo'); const b = document.querySelector('[data-jeito="guarda"]'); if (b) b.focus({ focusVisible: true }); const a = V.acharNpc(App.m, 'novato'); if (a && window.Mestre.cena() !== 'forte') window.Mestre.mostrarCena('forte'); } },
    { id: 'ana', txt: 'Pegue a Ana na tela da direita', feito: () => App.pegou, faz: () => { App.verJogador('ana'); window.TelaDoJogador.canvas.focus({ focusVisible: true }); } },
    { id: 'comando', txt: 'Clique na porta do Comando e entre com a Ana: lá é proibido', so: true, feito: (m) => m.npcs.some((a) => a.alvo === 'ana'), faz: () => { App.verJogador('ana'); window.TelaDoJogador.canvas.focus({ focusVisible: true }); } },
  ];
  App.convite = (id) => { if (App.situacaoAberta !== 'vida') return false; const c = CONVITES.find((q) => q.id === id); return !c.feito(App.m); };
  let faixaAntes = '', faixa = null;
  const btDeNovo = () => el('button.gr-bt.gr-bt--p', { title: 'A mesma cena, com os guardas em outros pontos da ronda', aoClicar: App.deNovo }, ic('inicio'), 'De novo');
  /** O que a faixa do alto mostra nas situações que se repetem: o placar e o "De novo". */
  const FAIXAS = {
    travessia: () => { const conta = el('p.convites__conta'); return { nos: [conta, btDeNovo()], atualizar: () => { const t = 'Chegou ' + placar.chegou + ', pega ' + placar.pega; if (conta.textContent !== t) conta.textContent = t; } }; },
    grupo: () => {
      const conta = el('p.convites__conta'), como = escolha('Como as fichas do robô andam', [{ valor: 'cuidadoso', rotulo: 'Com cuidado' }, { valor: 'distraido', rotulo: 'Andando direto' }], { ler: () => App.perfil, gravar: (v) => { if (v !== App.perfil) { App.perfil = v; App.situacao('grupo'); } }, mostrarRotulo: false });
      return { nos: [conta, como.no, btDeNovo()], atualizar: () => { const n = App.m.jogadores.filter((j) => j.chegou).length, t = n === 0 ? 'Ninguém chegou ainda' : n === 1 ? 'Chegou 1 de 5' : 'Chegaram ' + n + ' de 5'; if (conta.textContent !== t) conta.textContent = t; como.atualizar(); } };
    },
  };
  function mostrarConvites() {
    const m = App.m, cx = por('convites'), naVida = App.situacaoAberta === 'vida', [a, b, c] = naVida ? CONVITES.map((q) => q.feito(m)) : [], depois = a && b;
    if (faixa && FAIXAS[App.situacaoAberta]) faixa.atualizar();
    const chave = naVida ? [a, b, c].join() : App.situacaoAberta; if (chave === faixaAntes) return; faixaAntes = chave;
    faixa = FAIXAS[App.situacaoAberta] ? FAIXAS[App.situacaoAberta]() : null; if (faixa) { faixa.atualizar(); cx.replaceChildren(...faixa.nos); return; }
    if (!naVida) { cx.replaceChildren(el('p.convites__conta', null, Z.SITUACOES.find((s) => s.id === App.situacaoAberta).curto)); return; }
    const um = (q, i, feito) => el('button.convite' + (feito ? '.convite--feito' : ''), { aoClicar: q.faz, 'aria-label': q.txt + (feito ? ' (feito)' : '') }, el('span.convite__n', null, feito ? ic('certo') : String(i)), q.txt);
    cx.replaceChildren(...(depois ? [um(CONVITES[2], 3, c)] : [um(CONVITES[0], 1, a), um(CONVITES[1], 2, b)]));
  }
  App.iniciar = () => {
    App.livro.montar(por('livro')); window.Mestre.montar(por('mestre')); window.TelaDoJogador.montar(por('jogador'));
    por('situacoes').append(...PRINCIPAIS.map((id) => { const s = Z.SITUACOES.find((q) => q.id === id); return el('button.gr-chip', { 'data-sit': id, title: s.curto, 'aria-pressed': 'false', aoClicar: () => App.situacao(id) }, s.nome); }));
    const casos = por('casos'), bt = por('casos-bt'), abrir = (sim) => { casos.hidden = !sim; bt.setAttribute('aria-expanded', String(sim)); if (sim) casos.querySelector('button').focus({ preventScroll: true, focusVisible: false }); };
    casos.append(...Z.SITUACOES.filter((s) => !PRINCIPAIS.includes(s.id) && !s.prova).map((s) => el('button.caso', { 'data-sit': s.id, 'aria-pressed': 'false', aoClicar: () => { abrir(false); App.situacao(s.id); bt.focus({ preventScroll: true, focusVisible: false }); } }, el('b', null, s.nome), el('small', null, s.curto))));
    bt.addEventListener('click', () => abrir(casos.hidden));
    document.addEventListener('pointerdown', (e) => { if (!casos.hidden && !casos.contains(e.target) && !bt.contains(e.target)) abrir(false); if (!hist.hidden && !hist.contains(e.target) && !por('recado').contains(e.target)) mostrarHist(false); }, true);
    por('desfazer').prepend(ic('voltar')); por('desfazer').addEventListener('click', () => App.desfazer());
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('input, textarea') && Desfazer.vivo()) { e.preventDefault(); App.desfazer(); } if (e.key === 'Escape') { if (!casos.hidden) { abrir(false); bt.focus(); } if (!hist.hidden) mostrarHist(false); } });
    const hist = por('historia'), mostrarHist = (sim) => { hist.hidden = !sim; por('recado').setAttribute('aria-expanded', String(sim)); if (sim) hist.replaceChildren(...(App.coberta() ? [el('p', null, 'A história fica coberta enquanto você joga.')] : App.historia.length ? [...App.historia].reverse().slice(0, 14).map((h) => el('p', { 'data-tom': h.tom || '' }, h.txt)) : [el('p', null, 'Nada ainda.')])); };
    por('recado').addEventListener('click', () => mostrarHist(hist.hidden));
    const vels = [...document.querySelectorAll('[data-vel]')]; vels.forEach((b) => b.addEventListener('click', () => { App.vel = Number(b.dataset.vel); mostrarVelocidade(); })); window.UI.setasNoGrupo(por('velocidade'), vels);
    const som = por('som'), mostrarSom = () => { som.setAttribute('aria-pressed', String(Som.ligado)); som.replaceChildren(ic(Som.ligado ? 'som' : 'mudo')); som.title = Som.ligado ? 'Som ligado: só o que a ficha ouviria' : 'Som desligado'; som.setAttribute('aria-label', som.title); };
    som.addEventListener('click', () => { Som.definir(!Som.ligado); mostrarSom(); }); mostrarSom();
    const mov = por('menos-movimento'), mostrarMov = () => mov.setAttribute('aria-pressed', String(Movimento.reduzido));
    mov.addEventListener('click', () => Movimento.definir(!Movimento.reduzido)); document.addEventListener('movimento', mostrarMov); mostrarMov();
    por('tampa').append(ic('esconder'), el('h3', null, 'Você é a Ana'), el('p', null, 'A tela do mestre fica coberta enquanto você joga.'), el('p.tampa__agora', { id: 'tampa-agora', role: 'status', hidden: true }), el('ul', null, ...['Arraste a Ana até o Comando, do outro lado do pátio.', 'Lá dentro, fique ' + window.Robo.SEG_DENTRO + ' segundos sem ver ninguém atrás dela.', 'Arrasto curto faz menos barulho. A pedra chama o guarda. Carroça, feno e barril escondem.'].map((t) => el('li', null, t))), el('button.gr-bt', { aoClicar: () => App.cobrir(false) }, ic('olho'), 'Descobrir a tela do mestre'));
    por('cobrir').append(ic('esconder'), 'Cobrir de novo'); por('cobrir').addEventListener('click', () => App.cobrir(true));
    por('tampa').addEventListener('transitionend', () => { if (!App.coberta()) por('tampa').hidden = true; });
    // tudo de uma vez se perde num clique errado: o primeiro clique só pergunta
    const comeco = window.UI.botaoQuePergunta('button.gr-bt', 'Voltar ao começo', () => 'Voltar tudo ao começo?', () => { App.livro.recolher(false); App.situacao('vida'); }, 'inicio');
    comeco.id = 'de-novo'; comeco.title = 'Volta a página inteira ao começo. Pergunta antes.'; por('de-novo').replaceWith(comeco);
    const pedida = location.hash.slice(1);
    // em três passos, para a janela abrir sem engasgar
    setTimeout(() => { App.situacao(Z.SITUACOES.some((s) => s.id === pedida) ? pedida : 'vida'); requestAnimationFrame(quadro); }, 0);
  };
})();
