/* A mina: salas, portas e móveis, medidos em casas. Lugar inventado só para este protótipo. */
(function () {
  'use strict';
  const L = 18, A = 18;

  const SALAS = [
    { id: 'ferraria', nome: 'Ferraria', naNome: 'na Ferraria', r: [0, 0, 7, 6], piso: 'pedra2' },
    { id: 'deposito', nome: 'Depósito', naNome: 'no Depósito', r: [0, 6, 7, 10], piso: 'tabua2' },
    { id: 'cisterna', nome: 'Cisterna', naNome: 'na Cisterna', r: [0, 10, 7, 18], piso: 'funda' },
    { id: 'galeria', nome: 'Galeria', naNome: 'na Galeria', r: [7, 0, 11, 13], piso: 'terra' },
    { id: 'entrada', nome: 'Entrada', naNome: 'na Entrada', r: [7, 13, 18, 18], piso: 'terra' },
    { id: 'refeitorio', nome: 'Refeitório', naNome: 'no Refeitório', r: [11, 0, 18, 9], piso: 'tabua' },
    { id: 'secreta', nome: 'Câmara selada', naNome: 'na Câmara selada', r: [11, 9, 18, 13], piso: 'pedra', secreta: true },
  ];

  /** `dir` v = porta numa parede em pé (x fixo); h = numa parede deitada (y fixo). `a` e `b` são os dois lados. */
  const PORTAS = [
    { id: 'p-ferraria', x: 7, y: 3, dir: 'v', a: 'ferraria', b: 'galeria', nome: 'da Ferraria' },
    { id: 'p-refeitorio', x: 11, y: 4, dir: 'v', a: 'refeitorio', b: 'galeria', nome: 'do Refeitório' },
    { id: 'p-cisterna', x: 7, y: 11, dir: 'v', a: 'cisterna', b: 'galeria', nome: 'da Cisterna' },
    { id: 'p-deposito', x: 2, y: 10, dir: 'h', a: 'deposito', b: 'cisterna', nome: 'do Depósito' },
    { id: 'p-secreta', x: 11, y: 10, dir: 'v', a: 'secreta', b: 'galeria', nome: 'da Câmara selada', secreta: true },
  ];
  /** Sem porta: a Galeria se abre inteira para a Entrada. */
  const VAO = { id: 'vao', x: 7, y: 13, ate: 11, dir: 'h', a: 'galeria', b: 'entrada', vao: true };

  const MOVEIS = [
    { tipo: 'fornalha', x: 0.4, y: 0.3, w: 2.6, h: 1 },
    { tipo: 'bigorna', x: 3.2, y: 2.4, w: 1, h: 1 },
    { tipo: 'bancada', x: 4.6, y: 0.2, w: 2, h: 1 },
    { tipo: 'barril', x: 0.3, y: 4.7, w: 1, h: 1 },
    { tipo: 'barril', x: 1.3, y: 4.8, w: 1, h: 1 },
    { tipo: 'caixote', x: 0.3, y: 6.4, w: 1, h: 1 },
    { tipo: 'caixote', x: 0.4, y: 7.5, w: 1, h: 1 },
    { tipo: 'estante', x: 4.2, y: 6.2, w: 2.5, h: 1 },
    { tipo: 'caixote', x: 5.7, y: 8.7, w: 1, h: 1 },
    { tipo: 'tanque', x: 1, y: 13.2, w: 4.6, h: 3.6 },
    { tipo: 'barril', x: 5.7, y: 16.7, w: 1, h: 1 },
    { tipo: 'trilho', x: 8.4, y: 0.3, w: 1.2, h: 17.7, chao: true },
    { tipo: 'vagonete', x: 8.35, y: 0.7, w: 1.3, h: 1.7 },
    { tipo: 'lampiao', x: 7.1, y: 6.5, w: 1, h: 1 },
    { tipo: 'lampiao', x: 9.95, y: 7.6, w: 1, h: 1 },
    { tipo: 'mesa', x: 12.8, y: 5.4, w: 3.4, h: 1.5 },
    { tipo: 'banco', x: 12.9, y: 4.4, w: 3.2, h: 1 },
    { tipo: 'banco', x: 12.9, y: 6.9, w: 3.2, h: 1 },
    { tipo: 'balcao', x: 13.6, y: 0.2, w: 4.1, h: 1, cor: '#8e5a3f' },
    { tipo: 'viola', x: 16.6, y: 2.3, w: 1, h: 1 },
    { tipo: 'barril', x: 17, y: 7.8, w: 1, h: 1 },
    { tipo: 'pedestal', x: 14, y: 10.3, w: 1.6, h: 1.6 },
    { tipo: 'caixote', x: 16.8, y: 13.4, w: 1, h: 1 },
    { tipo: 'caixote', x: 15.7, y: 13.3, w: 1, h: 1 },
    { tipo: 'barril', x: 16.9, y: 14.6, w: 1, h: 1 },
    { tipo: 'lampiao', x: 12.4, y: 13.2, w: 1, h: 1 },
  ];

  const sala = (id) => SALAS.find((s) => s.id === id);
  /** Em cima da parede vale a sala de quem está mais para dentro; fora do mapa, nenhuma. */
  function salaEm(x, y) {
    for (const s of SALAS) if (x >= s.r[0] && x < s.r[2] && y >= s.r[1] && y < s.r[3]) return s;
    return null;
  }
  const centroDaPorta = (p) => (p.vao ? [(p.x + p.ate) / 2, p.y] : p.dir === 'v' ? [p.x, p.y + 0.5] : [p.x + 0.5, p.y]);

  /** As paredes como trechos retos, já com o vão das portas e o da Galeria descontados. */
  function paredes() {
    const linhas = new Map();
    const por = (eixo, fixo, de, ate) => { const k = eixo + fixo; if (!linhas.has(k)) linhas.set(k, []); linhas.get(k).push([de, ate]); };
    for (const s of SALAS) { const [x0, y0, x1, y1] = s.r; por('h', y0, x0, x1); por('h', y1, x0, x1); por('v', x0, y0, y1); por('v', x1, y0, y1); }
    const buracos = [...PORTAS.map((p) => [p.dir, p.dir === 'v' ? p.x : p.y, p.dir === 'v' ? p.y : p.x, 1]), ['h', VAO.y, VAO.x, VAO.ate - VAO.x], ['h', A, 8, 2]];
    const saida = [];
    for (const [k, lista] of linhas) {
      const eixo = k[0], fixo = Number(k.slice(1));
      lista.sort((a, b) => a[0] - b[0]);
      let unidos = [];
      for (const [de, ate] of lista) { const u = unidos[unidos.length - 1]; if (u && de <= u[1]) u[1] = Math.max(u[1], ate); else unidos.push([de, ate]); }
      for (const [e, f, de, quanto] of buracos) if (e === eixo && f === fixo) unidos = unidos.flatMap(([a, b]) => (de >= b || de + quanto <= a ? [[a, b]] : [[a, de], [de + quanto, b]].filter(([p, q]) => q > p)));
      for (const [a, b] of unidos) saida.push(eixo === 'h' ? [a, fixo, b, fixo] : [fixo, a, fixo, b]);
    }
    return saida;
  }

  window.Mina = { L, A, SALAS, PORTAS, VAO, MOVEIS, PAREDES: paredes(), sala, salaEm, centroDaPorta };
})();
