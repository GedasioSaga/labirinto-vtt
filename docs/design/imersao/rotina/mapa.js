/*
 * O Forte da Ponta (lugar inventado). Só dados e contas de mapa: nada de tela.
 * As paredes moram nas BORDAS das casas, como no programa: andar, olhar e som perguntam à mesma borda.
 */
(function (raiz) {
  'use strict';

  const L = 30; // largura em casas
  const A = 46; // altura: 0..33 é o forte; 36..44 é a cisterna (outra cena, só se chega pela escada)
  const PAREDE = 1;
  const PORTA = 10; // PORTA + índice

  const CENAS = {
    forte: { id: 'forte', nome: 'Forte da Ponta', x0: 0, y0: 0, x1: 30, y1: 34 },
    cisterna: { id: 'cisterna', nome: 'Cisterna', x0: 7, y0: 35, x1: 23, y1: 46 },
  };

  // x1 e y1 ficam de fora. O pátio é o que sobra dentro do muro.
  const SALAS = [
    { id: 'alojamento', nome: 'Alojamento', r: [1, 1, 10, 8], piso: 'tabua', luz: true },
    { id: 'comando', nome: 'Comando', r: [10, 1, 20, 7], piso: 'tabua2', luz: true },
    { id: 'oficina', nome: 'Oficina', r: [21, 1, 29, 10], piso: 'pedra2', luz: true },
    { id: 'cozinha', nome: 'Cozinha', r: [1, 10, 8, 16], piso: 'pedra2', luz: true },
    { id: 'adega', nome: 'Adega secreta', r: [1, 16, 6, 20], piso: 'terra', luz: true, secreta: true },
    { id: 'moradia', nome: 'Moradia', r: [1, 22, 9, 31], piso: 'tabua', luz: true },
    { id: 'loja', nome: 'Armazém', r: [23, 12, 29, 18], piso: 'tabua2', luz: true },
    { id: 'escada', nome: 'Casa da escada', r: [24, 19, 29, 23], piso: 'pedra2', luz: true },
    { id: 'guarda', nome: 'Casa da guarda', r: [21, 24, 29, 31], piso: 'tabua2', luz: true },
    { id: 'estrada', nome: 'Estrada', r: [0, 31, 30, 34], piso: 'grama', fora: true },
    { id: 'cisterna', nome: 'Cisterna', r: [8, 36, 22, 45], piso: 'funda', luz: true },
    { id: 'patio', nome: 'Pátio', r: [1, 1, 29, 31], piso: 'pedra', fora: true },
  ];

  // dir 'v': borda de pé, entre (x-1,y) e (x,y). dir 'h': borda deitada, entre (x,y-1) e (x,y).
  const PORTAS = [
    { id: 'p-aloj', x: 8, y: 8, dir: 'h', nome: 'porta do alojamento' },
    { id: 'p-meio', x: 10, y: 4, dir: 'v', nome: 'porta entre o alojamento e o comando', trancada: true },
    { id: 'p-comando', x: 15, y: 7, dir: 'h', nome: 'porta do comando' },
    { id: 'p-oficina', x: 21, y: 5, dir: 'v', nome: 'porta da oficina' },
    { id: 'p-oficina2', x: 25, y: 10, dir: 'h', nome: 'porta dos fundos da oficina' },
    { id: 'p-cozinha', x: 8, y: 13, dir: 'v', nome: 'porta da cozinha' },
    { id: 'p-secreta', x: 3, y: 16, dir: 'h', nome: 'porta secreta', secreta: true },
    { id: 'p-moradia', x: 9, y: 26, dir: 'v', nome: 'porta da moradia' },
    { id: 'p-moradia2', x: 4, y: 22, dir: 'h', nome: 'porta dos fundos da moradia' },
    { id: 'p-loja', x: 23, y: 15, dir: 'v', nome: 'porta do armazém' },
    { id: 'p-escada', x: 24, y: 21, dir: 'v', nome: 'porta da escada' },
    { id: 'p-guarda', x: 21, y: 27, dir: 'v', nome: 'porta da casa da guarda' },
  ];

  const N = -Math.PI / 2, S = Math.PI / 2, O = Math.PI, E = 0;

  // pos: onde a pessoa fica, e para onde olha. deita: a pessoa deita em cima.
  const MOVEIS = [
    // alojamento: seis catres
    ...[[2, 1], [4, 1], [6, 1], [2, 5], [4, 5], [6, 5]].map(([x, y], i) => ({ id: 'catre' + (i + 1), tipo: 'catre', nome: 'catre ' + (i + 1), x, y, w: 1, h: 2, pos: [[x + 0.5, y + 0.95, S]], deita: true })),
    { id: 'armario', tipo: 'armario', nome: 'armário', x: 9, y: 1, w: 1, h: 1, esconde: true, pos: [[9.5, 2.5, N]] },
    // comando
    { id: 'estante1', tipo: 'estante', nome: 'estante', x: 11, y: 1, w: 2, h: 1, pos: [[12, 2.5, N]] },
    { id: 'mesa-mapa', tipo: 'mesa', nome: 'mesa do mapa', x: 13, y: 3, w: 3, h: 2, pos: [[14.5, 2.5, S], [14.5, 5.5, N]] },
    { id: 'cofre', tipo: 'bau', nome: 'baú do comando', x: 18, y: 2, w: 1, h: 1, pos: [[18.5, 3.5, N]] },
    // oficina
    { id: 'fornalha', tipo: 'fornalha', nome: 'fornalha', x: 23, y: 1, w: 2, h: 1, pos: [[24, 2.5, N]], trabalho: true },
    { id: 'bigorna', tipo: 'bigorna', nome: 'bigorna', x: 24, y: 4, w: 1, h: 1, pos: [[24.5, 5.5, N], [25.5, 4.5, O]], trabalho: true },
    { id: 'bancada', tipo: 'bancada', nome: 'bancada', x: 28, y: 3, w: 1, h: 2, pos: [[27.5, 4, E]], trabalho: true },
    { id: 'serra', tipo: 'bancada', nome: 'mesa de serrar', x: 26, y: 7, w: 2, h: 1, pos: [[27, 6.5, S]], trabalho: true },
    { id: 'caixa-of', tipo: 'caixote', nome: 'caixote', x: 28, y: 9, w: 1, h: 1 },
    // cozinha
    { id: 'fogao', tipo: 'fornalha', nome: 'fogão', x: 2, y: 10, w: 2, h: 1, pos: [[3, 11.5, N]], trabalho: true },
    { id: 'mesa-coz', tipo: 'mesa', nome: 'mesa da cozinha', x: 4, y: 13, w: 2, h: 1, pos: [[5, 12.5, S], [5, 14.5, N]], trabalho: true, senta: true },
    { id: 'barril-coz', tipo: 'barril', nome: 'barril', x: 1, y: 15, w: 1, h: 1 },
    // adega secreta
    { id: 'barril-a1', tipo: 'barril', nome: 'barril', x: 1, y: 18, w: 1, h: 1 },
    { id: 'barril-a2', tipo: 'barril', nome: 'barril', x: 1, y: 19, w: 1, h: 1 },
    { id: 'caixa-a1', tipo: 'caixote', nome: 'caixote', x: 5, y: 19, w: 1, h: 1, pos: [[4.5, 18.5, S]], trabalho: true },
    // moradia
    { id: 'cama1', tipo: 'cama', nome: 'cama 1', x: 1, y: 22, w: 1, h: 2, pos: [[1.5, 22.95, S]], deita: true },
    { id: 'cama2', tipo: 'cama', nome: 'cama 2', x: 6, y: 22, w: 1, h: 2, pos: [[6.5, 22.95, S]], deita: true },
    { id: 'cama3', tipo: 'cama', nome: 'cama 3', x: 8, y: 22, w: 1, h: 2, pos: [[8.5, 22.95, S]], deita: true },
    { id: 'cama4', tipo: 'cama', nome: 'cama 4', x: 1, y: 28, w: 1, h: 2, pos: [[1.5, 28.95, S]], deita: true },
    { id: 'mesa-mor', tipo: 'mesa', nome: 'mesa da moradia', x: 4, y: 28, w: 2, h: 1, pos: [[5, 27.5, S], [5, 29.5, N]], senta: true },
    { id: 'guardaroupa', tipo: 'armario', nome: 'guarda-roupa', x: 8, y: 30, w: 1, h: 1, esconde: true, pos: [[7.5, 30.5, E]] },
    // armazém
    { id: 'cama-loja', tipo: 'cama', nome: 'cama do armazém', x: 28, y: 12, w: 1, h: 2, pos: [[28.5, 12.95, S]], deita: true },
    { id: 'caixa-l1', tipo: 'caixote', nome: 'caixote', x: 24, y: 12, w: 1, h: 1, pos: [[24.5, 13.5, N]], trabalho: true },
    { id: 'caixa-l2', tipo: 'caixote', nome: 'caixote', x: 25, y: 12, w: 1, h: 1 },
    { id: 'barril-l', tipo: 'barril', nome: 'barril', x: 28, y: 17, w: 1, h: 1 },
    // casa da escada
    { id: 'escada-a', tipo: 'escada', nome: 'escada para a cisterna', x: 27, y: 20, w: 1, h: 2, leva: 'cisterna' },
    // casa da guarda
    { id: 'catre-g1', tipo: 'catre', nome: 'catre da guarda 1', x: 28, y: 25, w: 1, h: 2, pos: [[28.5, 25.95, S]], deita: true },
    { id: 'catre-g2', tipo: 'catre', nome: 'catre da guarda 2', x: 26, y: 25, w: 1, h: 2, pos: [[26.5, 25.95, S]], deita: true },
    { id: 'mesa-g', tipo: 'mesa', nome: 'mesa da guarda', x: 23, y: 29, w: 2, h: 1, pos: [[24, 28.5, S]], senta: true },
    // pátio
    { id: 'palco', tipo: 'palco', nome: 'palco', x: 11, y: 10, w: 4, h: 2, foco: true },
    { id: 'balcao1', tipo: 'balcao', nome: 'barraca de frutas', x: 18, y: 13, w: 3, h: 1, pos: [[19.5, 12.4, S]], atende: true, cor: '#9c3f3a' },
    { id: 'balcao2', tipo: 'balcao', nome: 'barraca de panos', x: 18, y: 22, w: 3, h: 1, pos: [[19.5, 21.4, S]], atende: true, cor: '#4f7a5b' },
    { id: 'poco', tipo: 'poco', nome: 'poço', x: 14, y: 17, w: 2, h: 2, foco: true, pos: [[13.4, 18, E], [16.6, 18, O]], senta: true },
    { id: 'banco1', tipo: 'banco', nome: 'banco do poço', x: 11, y: 17, w: 1, h: 2, pos: [[11.5, 17.5, E], [11.5, 18.5, E]], senta: true, sobre: true },
    { id: 'banco2', tipo: 'banco', nome: 'banco do muro', x: 14, y: 21, w: 2, h: 1, pos: [[14.5, 21.5, N], [15.5, 21.5, N]], senta: true, sobre: true },
    { id: 'carroca', tipo: 'carroca', nome: 'carroça coberta', x: 10, y: 28, w: 2, h: 1, esconde: true },
    { id: 'feno', tipo: 'feno', nome: 'monte de feno', x: 7, y: 18, w: 1, h: 1, esconde: true },
    { id: 'feno2', tipo: 'feno', nome: 'monte de feno', x: 20, y: 1, w: 1, h: 1, esconde: true },
    { id: 'barrilao', tipo: 'barril', nome: 'barril grande', x: 22, y: 10, w: 1, h: 1, esconde: true },
    { id: 'caixas-p', tipo: 'caixote', nome: 'caixotes', x: 17, y: 8, w: 1, h: 1 },
    { id: 'caixas-p2', tipo: 'caixote', nome: 'caixotes', x: 18, y: 8, w: 1, h: 1 },
    { id: 'caixas-p3', tipo: 'caixote', nome: 'caixotes', x: 9, y: 22, w: 1, h: 1 },
    { id: 'sino', tipo: 'sino', nome: 'sino do pátio', x: 20, y: 25, w: 1, h: 1, alarme: true, pos: [[19.4, 25.5, E]] },
    { id: 'guarita', tipo: 'guarita', nome: 'guarita', x: 12, y: 30, w: 1, h: 1, pos: [[13.5, 29.5, S]], posto: true },
    { id: 'lamp1', tipo: 'lampiao', nome: 'lampião', x: 9, y: 9, w: 1, h: 1 },
    { id: 'lamp2', tipo: 'lampiao', nome: 'lampião', x: 20, y: 10, w: 1, h: 1 },
    { id: 'lamp3', tipo: 'lampiao', nome: 'lampião', x: 12, y: 20, w: 1, h: 1 },
    { id: 'lamp4', tipo: 'lampiao', nome: 'lampião', x: 21, y: 20, w: 1, h: 1 },
    { id: 'lamp5', tipo: 'lampiao', nome: 'lampião', x: 17, y: 30, w: 1, h: 1 },
    // estrada
    { id: 'arv1', tipo: 'arvore', nome: 'árvore', x: 2, y: 32, w: 1, h: 1 },
    { id: 'arv2', tipo: 'arvore', nome: 'árvore', x: 8, y: 33, w: 1, h: 1 },
    { id: 'arv3', tipo: 'arvore', nome: 'árvore', x: 22, y: 32, w: 1, h: 1 },
    { id: 'arv4', tipo: 'arvore', nome: 'árvore', x: 27, y: 33, w: 1, h: 1 },
    // cisterna
    { id: 'escada-b', tipo: 'escada', nome: 'escada para o forte', x: 9, y: 37, w: 1, h: 2, leva: 'forte' },
    { id: 'bomba', tipo: 'bomba', nome: 'bomba de água', x: 20, y: 40, w: 1, h: 1, pos: [[19.5, 40.5, E]], trabalho: true },
    { id: 'barril-c', tipo: 'barril', nome: 'barris', x: 20, y: 43, w: 1, h: 1, pos: [[19.5, 43.5, E]], trabalho: true, esconde: true },
    { id: 'lampc', tipo: 'lampiao', nome: 'lampião', x: 14, y: 36, w: 1, h: 1 },
  ];
  const AGUA = [11, 38, 18, 43];
  const PASSAGENS = [{ de: 'forte', para: 'cisterna', x: 27.5, y: 21.5, cx: 9.5, cy: 39.5, nome: 'escada' }, { de: 'cisterna', para: 'forte', x: 9.5, y: 39.5, cx: 27.5, cy: 21.5, nome: 'escada' }];
  // Por onde figurante entra e sai: a borda da estrada e as portas de casa.
  const SAIDAS = [
    { x: 13, y: 33, borda: true }, { x: 14, y: 33, borda: true }, { x: 15, y: 33, borda: true },
    { x: 0, y: 32, borda: true }, { x: 29, y: 32, borda: true },
    { x: 9, y: 26, porta: 'p-moradia' }, { x: 22, y: 15, porta: 'p-loja' },
  ];

  function criarMapa() {
    const pv = new Uint8Array((L + 1) * (A + 1));
    const ph = new Uint8Array((L + 1) * (A + 1));
    const chao = new Uint8Array(L * A);
    const solido = new Uint8Array(L * A); // 1 barra; 2 só como destino (cama, banco)
    const sala = new Uint8Array(L * A); // índice da sala + 1
    const portas = PORTAS.map((p, i) => ({ ...p, i, aberta: false, trancada: p.trancada === true, abriuNpc: 0 }));
    const moveis = MOVEIS.map((m) => ({ pos: [], ...m }));

    const marca = (r, n) => { for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) if (!sala[y * L + x]) { sala[y * L + x] = n; chao[y * L + x] = 1; } };
    SALAS.forEach((s, i) => marca(s.r, i + 1));
    const cerca = (r) => {
      for (let x = r[0]; x < r[2]; x++) { ph[r[1] * (L + 1) + x] = PAREDE; ph[r[3] * (L + 1) + x] = PAREDE; }
      for (let y = r[1]; y < r[3]; y++) { pv[y * (L + 1) + r[0]] = PAREDE; pv[y * (L + 1) + r[2]] = PAREDE; }
    };
    SALAS.forEach((s) => { if (!s.fora) cerca(s.r); });
    cerca([1, 1, 29, 31]);
    for (const x of [13, 14, 15]) ph[31 * (L + 1) + x] = 0; // o portão do forte, sempre aberto
    // a borda do mundo
    for (let y = 31; y < 34; y++) { pv[y * (L + 1)] = PAREDE; pv[y * (L + 1) + 30] = PAREDE; }
    for (let x = 0; x < 30; x++) { ph[34 * (L + 1) + x] = PAREDE; if (x < 1 || x > 28) ph[31 * (L + 1) + x] = PAREDE; }
    portas.forEach((p, i) => { (p.dir === 'v' ? pv : ph)[p.y * (L + 1) + p.x] = PORTA + i; });
    moveis.forEach((m) => {
      if (m.tipo === 'escada') return;
      const v = m.deita || m.sobre ? 2 : 1;
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) solido[y * L + x] = v;
    });
    for (let y = AGUA[1]; y < AGUA[3]; y++) for (let x = AGUA[0]; x < AGUA[2]; x++) solido[y * L + x] = 1;
    return { L, A, pv, ph, chao, solido, sala, portas, moveis, salas: SALAS.map((s) => ({ ...s })), cenas: CENAS, agua: AGUA, passagens: PASSAGENS, saidas: SAIDAS, versao: 1, movelPorId: new Map(moveis.map((m) => [m.id, m])) };
  }

  const Forte = { L, A, PAREDE, PORTA, CENAS, criarMapa };
  raiz.Forte = Forte;
  if (typeof module !== 'undefined' && module.exports) module.exports = Forte;
})(typeof window !== 'undefined' ? window : globalThis);
