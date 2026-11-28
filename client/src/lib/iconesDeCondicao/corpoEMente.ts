import { TOKEN_CONDITION_SYMBOLS } from '../tokenConditions'
import { capsula, desenhoDaFabrica, elipse, estrelaDe, gota, type Circulo } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** Os rostos não têm contorno: o disco da pastilha é a cara. Olhos de raio 1,9, que ainda leem em 16 px. */
const OLHOS: readonly Circulo[] = [
  [-3.6, -2.6, 1.9],
  [3.6, -2.6, 1.9],
]

/** CORPO E MENTE: o mudo, o confuso e o cego já vêm dos 24 de antes (`calado`, `espiral`, `olhoRiscado`). */
export const ICONES_DE_CORPO_E_MENTE = [
  { id: 'sono', nome: 'Sono', palavras: ['dormindo', 'dormir', 'zzz', 'cansado', 'adormecido', 'sonolento'], reserva: 'desce', pronto: desenhoDaFabrica(TOKEN_CONDITION_SYMBOLS.dormindo) },
  { id: 'atordoado', nome: 'Atordoado', palavras: ['ver estrelas', 'zonzo', 'tonto', 'nocauteado', 'estrela', 'confuso'], reserva: 'estrela', pronto: desenhoDaFabrica(TOKEN_CONDITION_SYMBOLS.atordoado) },
  { id: 'feliz', nome: 'Feliz', palavras: ['alegre', 'contente', 'sorriso', 'animado', 'rosto', 'riso'], reserva: 'estrela', p: OLHOS, t: ['M-5.2 2.2 Q0 8.2 5.2 2.2'] },
  { id: 'triste', nome: 'Triste', palavras: ['tristeza', 'deprimido', 'desânimo', 'abatido', 'rosto', 'melancolia'], reserva: 'desce', p: OLHOS, t: ['M-4.8 6.8 Q0 1.2 4.8 6.8'] },
  {
    id: 'raiva',
    nome: 'Raiva',
    palavras: ['fúria', 'irritado', 'bravo', 'ódio', 'furioso', 'enfurecido', 'frenesi'],
    reserva: 'chama',
    t: ['M-9 -3 Q-3 -3 -3 -9', 'M3 -9 Q3 -3 9 -3', 'M9 3 Q3 3 3 9', 'M-3 9 Q-3 3 -9 3'],
  },
  {
    id: 'medo',
    nome: 'Medo',
    palavras: ['assustado', 'pavor', 'terror', 'susto', 'amedrontado', 'apavorado', 'rosto'],
    reserva: 'olho',
    p: [
      [-3.6, -3, 2.3],
      [3.6, -3, 2.3],
    ],
    t: ['M-6 5.6 L-3 3 L0 5.6 L3 3 L6 5.6'],
  },
  {
    id: 'tonto',
    nome: 'Tonto',
    palavras: ['tontura', 'zonzo', 'vertigem', 'atordoado', 'girando', 'estrelas'],
    reserva: 'estrela',
    t: [elipse(0, 1.6, 8.8, 3.6)],
    c: [estrelaDe(4, 3.8, 1.3, -90, -7.6, -0.2), estrelaDe(4, 3.8, 1.3, -90, 7.6, 3.4), estrelaDe(4, 3.4, 1.2, -90, 0, -6.8)],
  },
  {
    id: 'nocaute',
    nome: 'Nocaute',
    palavras: ['desmaiado', 'inconsciente', 'apagado', 'derrotado', 'rosto', 'morto'],
    reserva: 'xis',
    t: ['M-8.4 -7.4 L-2.6 -1.6 M-2.6 -7.4 L-8.4 -1.6', 'M2.6 -7.4 L8.4 -1.6 M8.4 -7.4 L2.6 -1.6', 'M-4.4 5.4 H4.4'],
  },
  {
    id: 'encantado',
    nome: 'Encantado',
    palavras: ['apaixonado', 'charme', 'enfeitiçado', 'amor', 'flechado', 'seduzido'],
    reserva: 'coracao',
    c: ['M0 -2 C-1.5 -5.6 -7.4 -6 -7.4 -1 C-7.4 2.6 -3.6 5 0 8 C3.6 5 7.4 2.6 7.4 -1 C7.4 -6 1.5 -5.6 0 -2 Z', 'M9.45 -7.73 L7.75 -3.39 L4.81 -7.19 Z'],
    t: ['M-9 6.5 L8.5 -7'],
  },
  {
    id: 'surdo',
    nome: 'Surdo',
    palavras: ['ouvido', 'orelha', 'não ouve', 'ensurdecido', 'audição', 'zumbido', 'sem som'],
    reserva: 'xis',
    // O alto-falante calado: a orelha riscada virava um borrão em 16 px.
    c: ['M-9.4 -2.8 H-6.6 L-2.4 -7.2 V7.2 L-6.6 2.8 H-9.4 Z'],
    t: ['M1.8 -3.4 L8.6 3.4 M8.6 -3.4 L1.8 3.4'],
  },
  {
    id: 'fome',
    nome: 'Fome',
    palavras: ['faminto', 'comida', 'apetite', 'garfo', 'faca', 'refeição'],
    reserva: 'desce',
    t: ['M-7.6 -9 V-4.4 A3 3 0 0 0 -1.6 -4.4 V-9', 'M-4.6 -1.4 V9', 'M4.6 -9 V9'],
    c: ['M4.6 -9.6 C8.2 -7.6 8.8 -3 8.3 1.2 H4.6 Z'],
  },
  {
    id: 'sede',
    nome: 'Sede',
    palavras: ['desidratado', 'beber', 'copo', 'água', 'seco', 'calor'],
    reserva: 'gota',
    t: ['M-6.6 -8 L-5 8 H5 L6.6 -8'],
    c: ['M-5.6 1.8 H5.6 L5.1 7 H-5.1 Z'],
  },
  {
    id: 'cansaco',
    nome: 'Cansaço',
    palavras: ['exausto', 'fadiga', 'sem energia', 'esgotado', 'bateria', 'fraco'],
    reserva: 'desce',
    t: ['M-7.4 -5 H4.9 A1.6 1.6 0 0 1 6.5 -3.4 V3.4 A1.6 1.6 0 0 1 4.9 5 H-7.4 A1.6 1.6 0 0 1 -9 3.4 V-3.4 A1.6 1.6 0 0 1 -7.4 -5 Z'],
    c: ['M7.8 -2.4 H9.6 V2.4 H7.8 Z', 'M-6 -1.8 H-3.2 V1.8 H-6 Z'],
  },
  { id: 'dor', nome: 'Dor', palavras: ['machucado', 'ferido', 'impacto', 'ai', 'golpe', 'pancada'], reserva: 'estrela', c: [estrelaDe(8, 9.6, 4.4, -80)] },
  {
    id: 'doente',
    nome: 'Doente',
    palavras: ['febre', 'enfermo', 'termômetro', 'gripe', 'peste', 'doença'],
    reserva: 'cruz',
    t: ['M-2.4 3.2 V-6.4 A2.4 2.4 0 0 1 2.4 -6.4 V3.2'],
    p: [[0, 5.8, 3.8]],
  },
  {
    id: 'chorando',
    nome: 'Chorando',
    palavras: ['lágrima', 'choro', 'tristeza', 'luto', 'rosto', 'sofrendo'],
    reserva: 'gota',
    p: OLHOS,
    t: ['M-4 7 Q0 2.6 4 7'],
    c: [gota(-6.2, 0.4, 1.75)],
  },
  {
    id: 'pensamento',
    nome: 'Pensamento',
    palavras: ['pensar', 'ideia', 'mente', 'telepatia', 'sonhando', 'balão'],
    reserva: 'olho',
    c: [elipse(1.8, -3.2, 7.4, 5.4)],
    p: [
      [-5.2, 4.8, 1.9],
      [-7.8, 8, 1.3],
    ],
  },
  {
    id: 'fala',
    nome: 'Fala',
    palavras: ['conversa', 'voz', 'palavra', 'persuadir', 'balão', 'diálogo', 'lábia'],
    reserva: 'estrela',
    t: ['M-8.6 -5.6 Q-8.6 -8.6 -5.6 -8.6 H5.6 Q8.6 -8.6 8.6 -5.6 V0.6 Q8.6 3.6 5.6 3.6 H-1.6 L-6 8.2 V3.6 H-5.6 Q-8.6 3.6 -8.6 0.6 Z'],
  },
  {
    id: 'grito',
    nome: 'Grito',
    palavras: ['gritar', 'berro', 'susto', 'espanto', 'surpreso', 'rosto', 'rugido'],
    reserva: 'estrela',
    p: [
      [-3.6, -4.8, 1.9],
      [3.6, -4.8, 1.9],
    ],
    c: [elipse(0, 3.6, 3.6, 4.6)],
  },
  {
    id: 'coracaoPartido',
    nome: 'Coração partido',
    palavras: ['desilusão', 'luto', 'desespero', 'tristeza', 'amor perdido', 'rejeitado'],
    reserva: 'coracao',
    c: [
      'M-0.9 -4.4 C-2.7 -7.9 -9.2 -8.3 -9.2 -2.2 C-9.2 2.4 -4.6 6 -0.9 8.8 L-2.4 6 L0.1 2.5 L-2.9 -1 Z',
      'M0.9 -4.4 C2.7 -7.9 9.2 -8.3 9.2 -2.2 C9.2 2.4 4.6 6 0.9 8.8 L-0.6 6 L1.9 2.5 L-1.1 -1 Z',
    ],
  },
  {
    id: 'ferido',
    nome: 'Ferido',
    palavras: ['curativo', 'machucado', 'ferimento', 'corte', 'atadura', 'tratado'],
    reserva: 'cruz',
    t: [capsula([-5, 5], [5, -5], 3.5)],
    c: ['M0 -2 L2 0 L0 2 L-2 0 Z'],
  },
  {
    id: 'olhoFechado',
    nome: 'Olho fechado',
    palavras: ['oculto', 'furtivo', 'escondido', 'piscar', 'dormindo', 'ignorado'],
    reserva: 'olho',
    t: ['M-8.6 -1.2 Q0 6.6 8.6 -1.2', 'M-4.8 2.4 L-6.6 5.8', 'M0 3.8 V7.6', 'M4.8 2.4 L6.6 5.8'],
  },
] as const satisfies readonly IconeDoCatalogo[]
