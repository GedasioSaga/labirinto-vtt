import { TOKEN_CONDITION_SYMBOLS } from '../tokenConditions'
import { arcoDe, capsula, circulo, desenhoDaFabrica, poligono, retangulo } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** O anel tracejado da Zona: seis pedaços de 25°, com vão que ainda se vê em 16 px. */
const ANEL_TRACEJADO = Array.from({ length: 6 }, (_, indice) => arcoDe(0, 0, 8.2, -102 + indice * 60, -77 + indice * 60))

/** CONTROLE: o preso na rede e o enraizado já vêm dos 24 de antes (`rede`, `raiz`). */
export const ICONES_DE_CONTROLE = [
  { id: 'queda', nome: 'Caído', palavras: ['derrubado', 'no chão', 'queda', 'deitado', 'tombado', 'prone'], reserva: 'desce', pronto: desenhoDaFabrica(TOKEN_CONDITION_SYMBOLS.caido) },
  {
    id: 'preso',
    nome: 'Preso',
    palavras: ['prisão', 'cela', 'grade', 'aprisionado', 'cativo', 'detido'],
    reserva: 'rede',
    t: ['M-8.6 -8.6 H8.6', 'M-8.6 8.6 H8.6', 'M-5.6 -8.6 V8.6', 'M0 -8.6 V8.6', 'M5.6 -8.6 V8.6'],
  },
  {
    id: 'lento',
    nome: 'Lento',
    palavras: ['devagar', 'caracol', 'lerdo', 'lentidão', 'arrastado', 'vagaroso'],
    reserva: 'desce',
    // A concha é um anel com miolo: a espiral de volta e meia fechava num borrão em 16 px.
    t: [circulo(-1.4, -1.6, 5.6), 'M-9 7.6 H5.2 C7.6 7.6 8.8 5.8 8.8 3.2 V0.6'],
    p: [
      [8.6, -2.2, 1.7],
      [-1.4, -1.6, 1.8],
    ],
  },
  {
    id: 'congelado',
    nome: 'Congelado',
    palavras: ['bloco de gelo', 'imóvel', 'cubo de gelo', 'frio', 'gelado', 'parado'],
    reserva: 'floco',
    // O cubo de gelo em perspectiva: o quadrado dentro do quadrado não dizia nada em 16 px.
    t: [poligono(6, 9), 'M0 0 L-7.79 -4.5 M0 0 L7.79 -4.5 M0 0 V9'],
  },
  {
    id: 'petrificado',
    nome: 'Petrificado',
    palavras: ['pedra', 'estátua', 'rocha', 'endurecido', 'imóvel', 'rachado'],
    reserva: 'rede',
    t: ['M-8.6 5.8 L-9 -0.6 L-5 -6.6 L1.8 -8.2 L8.2 -3.4 L8.8 4.2 L4.6 8.2 L-4.6 8.4 Z', 'M0.6 -8 L-1 -2.6 L1.6 0.6 L-0.6 4.6'],
  },
  {
    id: 'amarrado',
    nome: 'Amarrado',
    palavras: ['corda', 'atado', 'laço', 'nó', 'imobilizado', 'amarras'],
    reserva: 'rede',
    c: ['M-1.2 -0.8 L-8.6 -6 Q-10 -0.8 -8.6 4.4 Z', 'M1.2 -0.8 L8.6 -6 Q10 -0.8 8.6 4.4 Z'],
    p: [[0, -0.8, 2.6]],
    t: ['M-1 1.6 L-4 8.6', 'M1 1.6 L4 8.6'],
  },
  {
    id: 'corrente',
    nome: 'Corrente',
    palavras: ['acorrentado', 'elos', 'preso', 'algema', 'grilhão', 'ligado'],
    reserva: 'rede',
    t: [capsula([-6.6, 6.6], [-1.2, 1.2], 3), capsula([1.2, -1.2], [6.6, -6.6], 3)],
  },
  {
    id: 'gravidade',
    nome: 'Gravidade',
    palavras: ['peso', 'pesado', 'esmagado', 'prensado', 'sobrecarga', 'afundar'],
    reserva: 'desce',
    c: ['M-8 8.6 L-6 -1.4 H6 L8 8.6 Z'],
    t: ['M-3.4 -1.4 V-4.6 A3.4 3.4 0 0 1 3.4 -4.6 V-1.4'],
  },
  {
    id: 'paralisado',
    nome: 'Paralisado',
    palavras: ['pausa', 'parado', 'imóvel', 'travado', 'congelado', 'suspenso'],
    reserva: 'xis',
    c: [retangulo(-6.6, -8, 4.6, 16, 1.2), retangulo(2, -8, 4.6, 16, 1.2)],
  },
  {
    id: 'parar',
    nome: 'Parar',
    palavras: ['pare', 'interrompido', 'proibido', 'bloqueado', 'impedido', 'stop'],
    reserva: 'xis',
    t: [poligono(8, 8.8, -67.5), 'M-3.4 0 H3.4'],
  },
  {
    id: 'marionete',
    nome: 'Controlado',
    palavras: ['marionete', 'controle mental', 'dominado', 'possuído', 'fantoche', 'manipulado'],
    reserva: 'rede',
    // A cruzeta e o boneco de busto: três bolinhas soltas embaixo dos fios viravam um borrão em 16 px.
    t: ['M-8.6 -8.4 H8.6', 'M0 -8.4 V-5.2', 'M-6.6 -8.4 V6.4', 'M6.6 -8.4 V6.4'],
    p: [[0, -2.4, 2.5]],
    c: ['M-6.6 9.4 C-6.6 5 -3.8 2.6 0 2.6 C3.8 2.6 6.6 5 6.6 9.4 Z'],
  },
  {
    id: 'empurrado',
    nome: 'Empurrado',
    palavras: ['repelido', 'afastado', 'empurrão', 'arremessado', 'recuo', 'jogado longe'],
    reserva: 'rede',
    t: ['M-2.4 0 H8.2', 'M3.8 -4.4 L8.4 0 L3.8 4.4', 'M-9 -4.6 H-5', 'M-9 4.6 H-5'],
  },
  {
    id: 'atraido',
    nome: 'Atraído',
    palavras: ['puxado', 'arrastado', 'sugado', 'atração', 'gancho', 'trazido'],
    reserva: 'alvo',
    t: ['M-9.2 0 H-3', 'M-6.2 -3.4 L-2.8 0 L-6.2 3.4', 'M9.2 0 H3', 'M6.2 -3.4 L2.8 0 L6.2 3.4'],
  },
  {
    id: 'algemas',
    nome: 'Algemas',
    palavras: ['algemado', 'capturado', 'prisão', 'preso', 'detido', 'cativo'],
    reserva: 'rede',
    t: [circulo(-5, 2.8, 3.6), circulo(5, 2.8, 3.6), 'M-2.6 -1.6 Q0 -5.8 2.6 -1.6'],
  },
  {
    id: 'jaula',
    nome: 'Jaula',
    palavras: ['gaiola', 'aprisionado', 'cela', 'confinado', 'preso', 'cativeiro'],
    reserva: 'rede',
    t: ['M-7.6 8.6 V-1.6 A7.6 7.6 0 0 1 7.6 -1.6 V8.6', 'M-9.4 8.6 H9.4', 'M0 -9.2 V8.6'],
  },
  {
    id: 'zona',
    nome: 'Zona',
    palavras: ['área', 'campo', 'alcance', 'raio de ação', 'aura', 'cercado'],
    reserva: 'alvo',
    t: ANEL_TRACEJADO,
    p: [[0, 0, 2.4]],
  },
] as const satisfies readonly IconeDoCatalogo[]
