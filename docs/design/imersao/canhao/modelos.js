/*
 * Os seis canhões e o forte onde eles ficam. Só números e lugares: nada de tela aqui.
 * Distância em casas, tempo em segundos, ângulo em graus.
 */
(function (raiz) {
  'use strict';

  /* O que o mestre vê e muda. `mao` é o peso da mira: o que se sente no mouse. `vezes` = na batalha, quantas rodadas a recarga espera. `cai` = na batalha, depois de quantas pessoas jogarem a bala desce. */
  const MODELOS = {
    muralha: {
      nome: 'Canhão de muralha', lema: 'Reto e longe. Para na primeira parede.', curto: 'Reto e longe',
      forma: 'reta', min: 2.5, max: 17, abertura: 60, area: 0.5,
      dano: 160, tiros: 1, municao: 8, recarga: 3.2, vezes: 1, gente: 1,
      porCima: false, fereAliado: true, parede: 'aguenta', porta: 'arromba',
      tremor: 2, clarao: true, marca: true, fogo: 0, pavio: 0, vel: 25, pegaVoando: false, acompanha: false,
      mao: { wAng: 6.5, vAng: 62, wDist: 6.5, vDist: 11, fecha: 0.9, abre: 1.75, firme: 1.05, entrada: 0.78 },
      corpo: 1.5, boca: 1.5, coice: 0.75,
    },
    morteiro: {
      nome: 'Morteiro', lema: 'Cai por cima do muro. Não atira perto.', curto: 'Por cima do muro',
      forma: 'arco', min: 6, max: 14, abertura: 360, area: 2.1,
      dano: 130, tiros: 1, municao: 6, recarga: 4.2, vezes: 1, gente: 1,
      porCima: true, fereAliado: true, parede: 'aguenta', porta: 'aguenta',
      tremor: 2, clarao: true, marca: true, fogo: 0, pavio: 0, voo: 0.95, vooPorCasa: 0.03, cai: 1, pegaVoando: false, acompanha: false,
      mao: { wAng: 4.4, vAng: 48, wDist: 3.8, vDist: 5.5, fecha: 1.2, abre: 3.4, firme: 0.75, entrada: 0.78 },
      corpo: 1.1, boca: 0.5, coice: 0.18,
    },
    orgao: {
      nome: 'Canhão órgão', lema: 'Nove canos em leque, bem de perto.', curto: 'Leque de perto',
      forma: 'leque', min: 0.8, max: 6, abertura: 120, area: 0,
      dano: 46, tiros: 9, municao: 6, recarga: 5, vezes: 1, gente: 1,
      porCima: false, fereAliado: true, parede: 'aguenta', porta: 'arromba',
      tremor: 1, clarao: true, marca: false, fogo: 0, pavio: 0, vel: 22, pegaVoando: false, acompanha: false,
      mao: { wAng: 8, vAng: 120, wDist: 12, vDist: 30, fecha: 0.6, abre: 27, firme: 17, entrada: 0.7 },
      corpo: 1.2, boca: 1.0, coice: 0.4,
    },
    antiaereo: {
      nome: 'Antiaéreo', lema: 'Gruda em quem corre ou voa.', curto: 'Gruda em quem corre',
      forma: 'rajada', min: 2, max: 13, abertura: 360, area: 0.4,
      dano: 28, tiros: 3, municao: 24, recarga: 1.1, vezes: 0, gente: 1,
      porCima: false, fereAliado: true, parede: 'aguenta', porta: 'aguenta',
      tremor: 1, clarao: true, marca: false, fogo: 0, pavio: 0, vel: 30, pegaVoando: true, acompanha: true,
      mao: { wAng: 17, vAng: 300, wDist: 17, vDist: 34, fecha: 0.45, abre: 2.6, firme: 1.85, entrada: 0.5 },
      corpo: 1.2, boca: 1.5, coice: 0.14,
    },
    jato: {
      nome: 'Canhão de jato', lema: 'Jorra fogo e deixa o chão queimando.', curto: 'Fogo no chão',
      forma: 'jato', min: 0.8, max: 5.5, abertura: 140, area: 0.55,
      dano: 70, tiros: 1, municao: 6, recarga: 3.6, vezes: 1, gente: 1,
      porCima: false, fereAliado: true, parede: 'aguenta', porta: 'aguenta',
      tremor: 0, clarao: true, marca: true, fogo: 6, pavio: 0, dura: 1.3, danoDoFogo: 30, pegaVoando: false, acompanha: false,
      mao: { wAng: 7.5, vAng: 95, wDist: 8, vDist: 9, fecha: 0.5, abre: 0.9, firme: 0.3, entrada: 0.7 },
      corpo: 1.3, boca: 1.6, coice: 0.1,
    },
    gigante: {
      nome: 'Gigante', lema: 'Um tiro só, e o andar inteiro treme.', curto: 'Área enorme',
      forma: 'arco', min: 9, max: 19, abertura: 48, area: 4.2,
      dano: 200, tiros: 1, municao: 3, recarga: 14, vezes: 5, gente: 2,
      porCima: true, fereAliado: true, parede: 'quebra', porta: 'arromba',
      tremor: 3, clarao: true, marca: true, fogo: 0, pavio: 0, voo: 1.3, vooPorCasa: 0.025, cai: 3, pegaVoando: false, acompanha: false,
      mao: { wAng: 2.7, vAng: 19, wDist: 2.6, vDist: 5.5, fecha: 1.9, abre: 4.2, firme: 1.0, entrada: 0.78 },
      corpo: 2.4, boca: 4.4, coice: 1.1,
    },
  };
  const ORDEM = ['muralha', 'morteiro', 'orgao', 'antiaereo', 'jato', 'gigante'];

  /** A configuração de um canhão novo: cópia do modelo, mais o que é sempre igual. */
  function configurar(id) {
    const m = MODELOS[id];
    return Object.assign({ danoDoFogo: 30 }, m, { mao: Object.assign({}, m.mao), quem: 'todos', escolhidos: ['lara', 'teo', 'bia'], aplicar: 'direto', confirmaAliado: true, fecha: m.mao.fecha });
  }

  /* ---------------------------------------------------------------- o forte (lugar inventado) */
  const MAPA = {
    w: 26, h: 20,
    bateria: { x: 2.6, y: 1.4, w: 6.6, h: 17.2 },
    paiol: { x: 19, y: 1, w: 6, h: 5.4 },
    canhaoDoGrupo: { x: 6.4, y: 12 },
    canhaoInimigo: { x: 20.4, y: 15.4 }, // dali o canhão de muralha alcança o grupo na bateria
  };

  /** Paredes inteiras: param tiro reto. `baixa` = dá para ver por cima. */
  function paredes() {
    const p = MAPA.paiol;
    return [
      { id: 'muro-norte', x1: 15, y1: 3, x2: 15, y2: 7, baixa: true, inteira: true, muro: true },
      { id: 'muro-sul', x1: 15, y1: 7, x2: 15, y2: 11, baixa: true, inteira: true, muro: true },
      { id: 'paiol-n', x1: p.x, y1: p.y, x2: p.x + p.w, y2: p.y, inteira: true },
      { id: 'paiol-l', x1: p.x + p.w, y1: p.y, x2: p.x + p.w, y2: p.y + p.h, inteira: true },
      { id: 'paiol-o', x1: p.x, y1: p.y, x2: p.x, y2: p.y + p.h, inteira: true },
      { id: 'paiol-s1', x1: p.x, y1: p.y + p.h, x2: p.x + 2.2, y2: p.y + p.h, inteira: true },
      { id: 'porta', x1: p.x + 2.2, y1: p.y + p.h, x2: p.x + 3.7, y2: p.y + p.h, inteira: true, porta: true },
      { id: 'paiol-s2', x1: p.x + 3.7, y1: p.y + p.h, x2: p.x + p.w, y2: p.y + p.h, inteira: true },
    ];
  }

  const GENTE = {
    lara: { nome: 'Lara', de: 'da Lara', letra: 'L', cor: '#5b93dd', lado: 'grupo', x: 4.1, y: 12.0, vida: 320, agi: 3 },
    teo: { nome: 'Téo', de: 'do Téo', letra: 'T', cor: '#d08a5a', lado: 'grupo', x: 4.7, y: 10.2, vida: 280, agi: 1 },
    bia: { nome: 'Bia', de: 'da Bia', letra: 'B', cor: '#7fb48a', lado: 'grupo', x: 4.7, y: 13.9, vida: 260, agi: 4 },
  };
  const guarda = (n, x, y, extra) => Object.assign({ id: 'g' + n, nome: 'Guarda ' + n, de: 'do Guarda ' + n, letra: 'G', cor: '#c9c3b6', lado: 'inimigo', x, y, vida: 300, agi: 2 }, extra);

  /** Fora da batalha ele guarda o posto; na batalha sai do círculo na vez dele, como todo mundo. */
  const POSTO = { firme: true };
  const VULTO = Object.assign({ nome: 'Vulto', de: 'do Vulto', letra: 'V' }, POSTO);

  /* Cada situação diz quem está onde, qual canhão já vem pronto e o que olhar. `arma` = o canhão escrito no botão, quando não é o do grupo; `luta` = o recado quando muda na batalha; `ordem` = a fila da vez. */
  const SITUACOES = {
    vista: {
      nome: 'Alvo à vista', modelo: 'muralha', recado: 'Lara está ao lado do canhão. Pegue e atire no guarda.',
      inimigos: () => [guarda(1, 15.8, 13.4, POSTO)],
    },
    muro: {
      nome: 'Atrás do muro', modelo: 'morteiro', recado: 'O tiro reto para no muro. O morteiro passa por cima, mas o Guarda 3 corre.', luta: 'Por cima do muro a bala demora: quem joga antes dela foge.',
      inimigos: () => [guarda(1, 17.2, 8.2, POSTO), guarda(2, 18.2, 9.6, POSTO), guarda(3, 16.6, 10.4)],
    },
    correndo: {
      nome: 'Correndo e voando', modelo: 'antiaereo', recado: 'Leve a mira para perto do alvo: ela gruda e vai junto.', luta: 'Quem corre ou voa rola dois dados para escapar. Contra a mira que gruda, rola um só.',
      inimigos: () => [guarda(1, 13, 14, { anda: 'corre', vel: 2.5, caixa: [10.5, 11.5, 17, 17.5] }), { id: 'ave', nome: 'Harpia', de: 'da Harpia', letra: 'H', cor: '#b79bd6', lado: 'inimigo', x: 12, y: 8, vida: 180, agi: 4, voa: true, anda: 'voa', vel: 2.9, caixa: [9.5, 5, 17.5, 16] }],
    },
    bando: {
      nome: 'Bando perto', modelo: 'orgao', recado: 'Quanto mais perto e mais junto, mais canos pegam.',
      inimigos: () => [guarda(1, 8.9, 11.1), guarda(2, 9.0, 12.1), guarda(3, 8.8, 13.0), guarda(4, 9.8, 11.6), guarda(5, 9.8, 12.6)].map((g) => Object.assign(g, POSTO)),
    },
    fila: {
      nome: 'Fila vindo', modelo: 'jato', recado: 'O jato deixa o chão queimando para quem vem atrás.',
      inimigos: () => [0, 1, 2, 3, 4].map((i) => guarda(i + 1, 9.8 + i * 1.45, 12 + (i % 2 ? 0.2 : -0.2), { anda: 'fila', vel: 1.8, dest: [8.4, 12] })),
    },
    longe: {
      nome: 'Bando longe', modelo: 'gigante', recado: 'O gigante precisa de duas pessoas. Téo já está do lado.', luta: 'A bala do gigante demora a cair: quem joga antes dela foge.',
      inimigos: () => [guarda(1, 23.7, 9.6, POSTO), guarda(2, 24.7, 10.9, POSTO), guarda(3, 23.4, 14.2), guarda(4, 23.8, 11.9, POSTO), guarda(5, 24.8, 12.8, POSTO)],
    },
    escuro: {
      nome: 'Tiro no escuro', modelo: 'muralha', noite: true, recado: 'Atire no escuro. Lara só ouve o baque; o mestre vê o que houve.',
      inimigos: () => [guarda(1, 15.6, 13.0, VULTO), guarda(2, 18.4, 10.8, VULTO)],
    },
    inimigo: {
      nome: 'Canhão inimigo', modelo: 'muralha', arma: 'Morteiro deles', recado: 'Chão vermelho: clique longe e corra. Sem os dois guardas, o canhão deles para.', luta: 'Saia do vermelho na sua vez. Sem os dois guardas, o canhão deles para.', sozinho: true, ordem: ['lara', 'teo', 'g2', 'bia', 'g1'], modeloInimigo: 'morteiro', canhaoInimigo: { x: 23, y: 15.4 },
      grupo: { lara: [12.2, 13.4], teo: [13.6, 15.4], bia: [10.8, 15.6] },
      inimigos: () => [guarda(1, 21.6, 14.0, POSTO), guarda(2, 21.8, 17.0, POSTO)],
    },
  };
  const ORDEM_DAS_SITUACOES = ['vista', 'muro', 'correndo', 'bando', 'fila', 'longe', 'escuro', 'inimigo'];
  const RAIO_DA_NOITE = 6.2;

  const api = { MODELOS, ORDEM, configurar, MAPA, paredes, GENTE, SITUACOES, ORDEM_DAS_SITUACOES, RAIO_DA_NOITE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Modelos = api;
})(typeof window !== 'undefined' ? window : globalThis);
