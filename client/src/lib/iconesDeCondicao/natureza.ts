import { polar, retangulo } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** A teia: seis fios do centro e o anel de arcos que cedem para dentro, como fio de aranha. */
const TEIA = (() => {
  const fios = Array.from({ length: 6 }, (_, indice) => {
    const [x, y] = polar(0, 0, 9.8, -90 + indice * 60)
    return `M0 0 L${x.toFixed(2)} ${y.toFixed(2)}`
  })
  // O anel longe do miolo: em raio 6 ele encostava nos fios e a teia virava um asterisco em 16 px.
  const anel = Array.from({ length: 6 }, (_, indice) => {
    const [x1, y1] = polar(0, 0, 7, -90 + indice * 60)
    const [cx, cy] = polar(0, 0, 5.6, -60 + indice * 60)
    const [x2, y2] = polar(0, 0, 7, -30 + indice * 60)
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} Q${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`
  })
  return [...fios, ...anel]
})()

/** As cinco pétalas em volta do miolo vazado. */
const PETALAS = Array.from({ length: 5 }, (_, indice) => {
  const [x, y] = polar(0, 0, 4.8, -90 + indice * 72)
  return [x, y, 3.4] as const
})

/** NATUREZA E CRIATURAS: tudo novo; a raiz (que é de Controle) já vinha dos 24 de antes. */
export const ICONES_DE_NATUREZA = [
  {
    id: 'cacto',
    nome: 'Cacto',
    palavras: ['espinho', 'espinhos', 'deserto', 'farpa', 'espinhento', 'planta'],
    reserva: 'estrela',
    c: [retangulo(-2.6, -9.2, 5.2, 18.6, 2.6)],
    t: ['M-2.6 2.2 H-4.8 Q-7.4 2.2 -7.4 -0.4 V-4.4', 'M2.6 -0.8 H4.8 Q7.4 -0.8 7.4 -3.4 V-6.8'],
  },
  { id: 'flor', nome: 'Flor', palavras: ['pólen', 'perfume', 'florescer', 'jardim', 'encanto', 'primavera'], reserva: 'coracao', p: PETALAS, f: [[0, 0, 2.2]] },
  {
    id: 'cogumelo',
    nome: 'Cogumelo',
    palavras: ['fungo', 'esporos', 'alucinógeno', 'veneno', 'mofo', 'fungos'],
    reserva: 'estrela',
    c: ['M-9.2 0.4 C-9.2 -5.6 -4.8 -9 0 -9 C4.8 -9 9.2 -5.6 9.2 0.4 Z', 'M-3.2 1.8 H3.2 L3.8 8.8 Q3.8 9.6 3 9.6 H-3 Q-3.8 9.6 -3.8 8.8 Z'],
    f: [
      [-4.2, -3.4, 1.6],
      [2.2, -5.6, 1.5],
      [4.8, -1.8, 1.3],
    ],
  },
  { id: 'teia', nome: 'Teia', palavras: ['aranha', 'presa na teia', 'armadilha', 'grudento', 'emaranhado', 'teia de aranha'], reserva: 'rede', t: TEIA },
  {
    id: 'pena',
    nome: 'Pena',
    palavras: ['leve', 'flutuar', 'queda lenta', 'ave', 'pluma', 'leveza'],
    reserva: 'estrela',
    c: ['M7.8 -9 C2 -9 -4.6 -3.4 -5.4 4.4 L-2.6 2.6 L-3.2 5.2 C2.6 4 8.6 -2 7.8 -9 Z'],
    t: ['M-8.6 8.6 L4.4 -4.4'],
  },
  { id: 'garra', nome: 'Garra', palavras: ['talão', 'unha', 'fera', 'ataque', 'rasgar', 'predador'], reserva: 'xis', c: ['M-7 -8.6 C1.8 -8.4 8.2 -2.6 7.2 8.8 C5 2.2 0.4 -2.4 -7.6 -3.4 Z'] },
  {
    id: 'presas',
    nome: 'Presas',
    palavras: ['dentes', 'mordida', 'vampiro', 'fera', 'morder', 'caninos'],
    reserva: 'xis',
    c: ['M-9 -6.8 Q0 -3.6 9 -6.8 V-4.2 Q0 -0.8 -9 -4.2 Z', 'M-6.2 -3.2 L-3.6 6.4 L-1 -2 Z', 'M1 -2 L3.6 6.4 L6.2 -3.2 Z'],
  },
  {
    id: 'osso',
    nome: 'Osso',
    palavras: ['esqueleto', 'morto-vivo', 'fratura', 'ossos', 'necromancia', 'fraturado'],
    reserva: 'xis',
    t: ['M-5.6 5.6 L5.6 -5.6'],
    p: [
      [-7.2, 4, 2.6],
      [-4, 7.2, 2.6],
      [7.2, -4, 2.6],
      [4, -7.2, 2.6],
    ],
  },
  {
    id: 'folha',
    nome: 'Folha',
    palavras: ['planta', 'erva', 'natureza', 'cura natural', 'druida', 'floresta'],
    reserva: 'cruz',
    t: ['M-7.6 7.6 C-8 -2.4 -2.4 -8.2 8.4 -8.4 C8.2 2.4 2.4 8 -7.6 7.6 Z', 'M-7.6 7.6 L2.6 -2.6'],
  },
  {
    id: 'pinheiro',
    nome: 'Árvore',
    palavras: ['pinheiro', 'floresta', 'mata', 'bosque', 'natureza', 'camuflado'],
    reserva: 'sobe',
    c: ['M0 -9.6 L6.4 -2 H3.4 L8.2 4.8 H1.6 V9.4 H-1.6 V4.8 H-8.2 L-3.4 -2 H-6.4 Z'],
  },
  {
    id: 'broto',
    nome: 'Broto',
    palavras: ['crescer', 'semente', 'vida nova', 'germinar', 'muda', 'brotar'],
    reserva: 'sobe',
    t: ['M0 9.2 V-0.6', 'M-5.6 9.2 H5.6'],
    c: ['M0 -0.6 C-0.6 -5.4 -5.4 -7.4 -9 -6.2 C-8.6 -2.2 -4.6 0.2 0 -0.6 Z', 'M0 -2.4 C0.8 -7.6 5.6 -9.6 9.2 -8.4 C8.8 -3.8 4.6 -1.4 0 -2.4 Z'],
  },
  {
    id: 'pegada',
    nome: 'Rastro',
    palavras: ['pegada', 'pata', 'trilha', 'caçar', 'farejar', 'animal'],
    reserva: 'estrela',
    p: [
      [0, 3.2, 4.4],
      [-7, -1.2, 2.2],
      [-3.2, -6.6, 2.2],
      [3.2, -6.6, 2.2],
      [7, -1.2, 2.2],
    ],
  },
  {
    id: 'chifres',
    nome: 'Chifres',
    palavras: ['chifre', 'fera', 'demônio', 'investida', 'touro', 'diabo'],
    reserva: 'xis',
    c: ['M-2 4.2 C-6.4 3.2 -9.4 -2.2 -8 -9.4 C-6.4 -5 -4.4 -2.4 -0.8 -1.4 Z', 'M2 4.2 C6.4 3.2 9.4 -2.2 8 -9.4 C6.4 -5 4.4 -2.4 0.8 -1.4 Z'],
  },
  {
    id: 'serpente',
    nome: 'Serpente',
    palavras: ['cobra', 'peçonha', 'astúcia', 'víbora', 'réptil', 'traição'],
    reserva: 'gota',
    t: ['M-7.6 8.4 C1.6 8.4 4.8 3.6 0.4 0 C-4 -3.6 -1.6 -8.2 6 -8.2'],
    p: [[6.6, -8.2, 2.4]],
  },
  {
    id: 'morcego',
    nome: 'Morcego',
    palavras: ['vampiro', 'noite', 'eco', 'caverna', 'sangue', 'voador'],
    reserva: 'estrela',
    c: ['M0 -2.2 L-1.2 -4.6 L-1.8 -2 C-4 -4.2 -7.6 -4.2 -9.8 -1.4 C-7.8 -1.2 -6.8 0.2 -6.6 2.2 C-5.2 1.2 -3.6 1.6 -3 3.4 C-2 2.6 -0.8 3 0 4.6 C0.8 3 2 2.6 3 3.4 C3.6 1.6 5.2 1.2 6.6 2.2 C6.8 0.2 7.8 -1.2 9.8 -1.4 C7.6 -4.2 4 -4.2 1.8 -2 L1.2 -4.6 Z'],
  },
  {
    id: 'aranha',
    nome: 'Aranha',
    palavras: ['aracnídeo', 'picada', 'veneno', 'teia', 'inseto', 'peçonhenta'],
    reserva: 'rede',
    // Um corpo só e pernas de joelho alto, longe do corpo: cabeça e abdômen grudados viravam um borrão em 16 px.
    p: [[0, 0.6, 4.2]],
    t: ['M-9.6 -2.4 L-6.4 -6.8 L0 0.6 L6.4 -6.8 L9.6 -2.4', 'M-8.6 9 L-7.6 2.4 L0 0.6 L7.6 2.4 L8.6 9'],
  },
  {
    id: 'peixe',
    nome: 'Peixe',
    palavras: ['nadar', 'pesca', 'aquático', 'mar', 'rio', 'escamas'],
    reserva: 'gota',
    c: ['M-3.4 0 C-1.4 -5.2 5.6 -5.8 9.4 0 C5.6 5.8 -1.4 5.2 -3.4 0 Z', 'M-2.8 0 L-9.4 -5.4 V5.4 Z'],
    f: [[5, -1, 1.4]],
  },
  {
    id: 'tentaculo',
    nome: 'Tentáculo',
    palavras: ['polvo', 'kraken', 'agarrar', 'lula', 'monstro marinho', 'enlaçado'],
    reserva: 'rede',
    c: ['M-7.4 9.4 C-8.2 1.4 -5.2 -7.6 2.4 -8.4 C7.2 -8.8 9.6 -4.6 7.8 -1.4 C6.4 1.2 2.8 1.2 2.4 -1.4 C2.2 -3 3.8 -3.8 4.8 -2.8 C4.6 -5.2 1.8 -5.6 0 -3.8 C-2.4 -1.4 -2.4 4.2 -1.6 9.4 Z'],
  },
  {
    id: 'ovo',
    nome: 'Ovo',
    palavras: ['nascer', 'eclodir', 'ninho', 'chocar', 'filhote', 'rachado'],
    reserva: 'estrela',
    c: ['M-6.8 -0.3 A6.8 9.4 0 0 1 6.8 -0.3 L3.4 -2.5 L0 -0.1 L-3.4 -2.5 Z', 'M-6.8 1.5 L-3.4 -0.7 L0 1.7 L3.4 -0.7 L6.8 1.5 A6.8 7.8 0 0 1 -6.8 1.5 Z'],
  },
  {
    id: 'olhoDeFera',
    nome: 'Olho de fera',
    palavras: ['olho de cobra', 'olho de gato', 'predador', 'visão no escuro', 'pupila', 'fera'],
    reserva: 'olho',
    t: ['M-9.2 0 Q0 -8.4 9.2 0 Q0 8.4 -9.2 0 Z'],
    c: ['M0 -5.2 Q2.4 0 0 5.2 Q-2.4 0 0 -5.2 Z'],
  },
  {
    id: 'escamas',
    nome: 'Escamas',
    palavras: ['réptil', 'dragão', 'couraça', 'pele dura', 'lagarto', 'peixe'],
    reserva: 'escudo',
    t: ['M-9.2 -3.4 A4.6 4.6 0 0 0 0 -3.4 A4.6 4.6 0 0 0 9.2 -3.4', 'M-4.6 3.6 A4.6 4.6 0 0 0 4.6 3.6'],
  },
] as const satisfies readonly IconeDoCatalogo[]
