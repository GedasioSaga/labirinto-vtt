/**
 * O SEGUNDO LOTE DOS VISUAIS DE MÁQUINA (24/12/2026): farol, planetário, órgão, elevador, cabine do navio, moinho,
 * central telefônica e templo do sol. Em todos a causa se vê: uma parte move a outra, e a luz do fim muda a sala inteira.
 *
 * Os números de cada parte saem do estúdio (`~/jogos/puzzles/blender/<modelo>.py`; o `pos.py` escreve a pose em CSS).
 *
 * Puro: sem React, sem disco.
 */
import type { ModeloDeMaquina } from '../tipos'
import type { VisualDaMaquina } from './maquinas'

export type ModeloDoSegundoLote = Extract<ModeloDeMaquina, 'farol' | 'planetario' | 'orgao' | 'elevador' | 'navio' | 'moinho' | 'centralTelefonica' | 'temploDoSol'>

/** A mesma letra clara das placas de latão do primeiro lote. */
const NO_LATAO = { cor: '#fff1c9', brilho: 'rgba(24, 14, 2, 0.9)' }

export const SEGUNDO_LOTE: Readonly<Record<ModeloDoSegundoLote, VisualDaMaquina>> = {
  // O relógio de peso roda a lente: 22 dentes na roda, 9 no pinhão. O facho é o seno do giro, visto de frente.
  farol: {
    partes: [
      { id: 'roda', vai: 'rotate(360deg)', curva: 'trem', duraMs: 2300 },
      { id: 'pinhao', vai: 'rotate(-880deg)', curva: 'trem', duraMs: 2300 },
      { id: 'facho', de: 'scaleX(0)', vai: 'scaleX(1)', curva: 'facho', duraMs: 2000, atrasoMs: 350, soma: true },
    ],
    luzes: [{ x: 800, y: 438, raio: 330, cor: 'rgba(255, 238, 196, 0.75)', atrasoMs: 200 }],
    fim: { atrasoMs: 150, duraMs: 450 },
    inscricao: { x: 800, y: 877, largura: 310, letra: 33, ...NO_LATAO },
    esperaMs: 2450,
  },
  // Cada braço no seu passo, o de dentro com uma volta a mais; os três param na seta, e o sol acende.
  planetario: {
    partes: [
      { id: 'braco3', vai: 'rotate(118deg)', curva: 'trem', duraMs: 2000 },
      { id: 'braco2', vai: 'rotate(236deg)', curva: 'trem', duraMs: 2000 },
      { id: 'braco1', vai: 'rotate(693deg)', curva: 'trem', duraMs: 2000 },
      { id: 'sol', vai: 'rotate(90deg)', curva: 'trem', duraMs: 2000 },
      { id: 'manivela', vai: 'rotate(720deg)', curva: 'trem', duraMs: 2000 },
    ],
    luzes: [{ x: 645, y: 500, raio: 240, cor: 'rgba(255, 214, 130, 0.8)', atrasoMs: 1650 }],
    fim: { atrasoMs: 1600, duraMs: 600 },
    inscricao: { x: 1354, y: 754, largura: 330, letra: 30, ...NO_LATAO },
    esperaMs: 2450,
    voltaDasPecas: { cx: 645, cy: 500, graus: [693, 236, 118], curva: 'trem', duraMs: 2000 },
  },
  // O fole enche em três bombadas; o ar chega às três torres uma por uma, e a rosácea acende por trás.
  orgao: {
    partes: [
      { id: 'fole', de: 'scale(1, 0.3)', curva: 'fole', duraMs: 1400 },
      { id: 'tampa', de: 'translate(0, 116.6%)', curva: 'fole', duraMs: 1400 },
    ],
    luzes: [],
    fim: { atrasoMs: 700, duraMs: 700, faixas: [{ ate: 580, atrasoMs: 700 }, { ate: 1020, atrasoMs: 1150 }, { ate: 1600, atrasoMs: 1600 }] },
    inscricao: { x: 800, y: 776, largura: 380, letra: 30, ...NO_LATAO },
    esperaMs: 2450,
  },
  // O contrapeso desce e puxa a cabina; ela assenta no andar, o ponteiro chega ao cinco e só então a grade corre.
  elevador: {
    partes: [
      { id: 'contrapeso', vai: 'translate(0, 87%)', curva: 'cabina', duraMs: 1500, vao: [230, 265, 630, 670] },
      { id: 'cabina', de: 'translate(0, 97.7%)', curva: 'cabina', duraMs: 1500, vao: [230, 265, 630, 670] },
      { id: 'grade', vai: 'scale(0.2, 1)', curva: 'trem', duraMs: 900, atrasoMs: 1450 },
      { id: 'ponteiro', vai: 'rotate(144deg)', curva: 'cabina', duraMs: 1500 },
    ],
    luzes: [],
    fim: { atrasoMs: 1150, duraMs: 500 },
    inscricao: { x: 1275, y: 802, largura: 270, letra: 28, ...NO_LATAO },
    esperaMs: 2450,
  },
  // O telégrafo pede força, o timão corre, a rosa dos ventos acha o norte, e o mar nivela com o dia.
  navio: {
    partes: [
      { id: 'mar', de: 'rotate(-5.5deg)', curva: 'prumo', duraMs: 2300, vao: [0, 100, 1600, 320] },
      { id: 'marDia', acende: true, duraMs: 1000, atrasoMs: 1000, vao: [0, 100, 1600, 320] },
      { id: 'caixilho' },
      { id: 'rosa', de: 'rotate(138deg)', curva: 'agulha', duraMs: 1700, atrasoMs: 350 },
      { id: 'lampiao', de: 'rotate(-9deg)', curva: 'prumo', duraMs: 2300 },
      { id: 'timao', vai: 'rotate(225deg)', curva: 'leme', duraMs: 1900, atrasoMs: 120 },
      { id: 'telegrafo', vai: 'rotate(95deg)', curva: 'chave', duraMs: 260 },
    ],
    luzes: [],
    fim: { atrasoMs: 1050, duraMs: 1000 },
    inscricao: { x: 1300, y: 848, largura: 320, letra: 32, ...NO_LATAO },
    esperaMs: 2450,
  },
  // A água enche as pás, a roda empurra o pinhão, o eixo leva o giro à mó, e a farinha desce pela bica até o saco.
  moinho: {
    partes: [
      { id: 'rodaDagua', vai: 'rotate(150deg)', curva: 'roda', duraMs: 2300 },
      { id: 'pinhao', vai: 'rotate(-420deg)', curva: 'roda', duraMs: 2300 },
      { id: 'coroa', vai: 'rotate(560deg)', curva: 'roda', duraMs: 2300 },
      { id: 'mo', vai: 'translate(48.6%, 0)', curva: 'roda', duraMs: 2300, vao: [1007, 526, 384, 88] },
      { id: 'monte', de: 'translate(0, 80%)', curva: 'roda', duraMs: 1400, atrasoMs: 950, vao: [1350, 700, 230, 175] },
    ],
    luzes: [],
    quedas: [
      { id: 'agua', vao: [258, 196, 84, 200], naFrente: true, desfaz: true, atrasoMs: 0, passoMs: 420, voltas: 6 },
      { id: 'farinha', vao: [1446, 764, 36, 116], naFrente: true, desfaz: true, atrasoMs: 850, passoMs: 300, voltas: 8 },
    ],
    fim: { atrasoMs: 1200, duraMs: 900 },
    inscricao: { x: 1161, y: 708, largura: 330, letra: 26, ...NO_LATAO },
    esperaMs: 2450,
  },
  // As ligações correm o painel de uma ponta à outra e fecham o circuito da campainha.
  centralTelefonica: {
    partes: [{ id: 'martelo', vai: 'rotate(17deg)', para: 'none', curva: 'sino', duraMs: 1100, atrasoMs: 1250 }],
    luzes: [],
    fim: {
      atrasoMs: 150,
      duraMs: 240,
      faixas: [324, 562, 800, 1038, 1276, 1600].map((ate, i) => ({ ate, atrasoMs: 150 + i * 190 })),
    },
    inscricao: { x: 800, y: 87, largura: 310, letra: 28, ...NO_LATAO },
    esperaMs: 2450,
  },
  // O sol entra pela fresta e bate no disco da laje; a pedra desce, e a câmara de ouro devolve a luz.
  temploDoSol: {
    partes: [
      { id: 'laje', vai: 'translate(0, 100%)', curva: 'pedra', duraMs: 1600, atrasoMs: 800, vao: [395, 192, 810, 728] },
      { id: 'raio', acende: true, soma: true, duraMs: 700, atrasoMs: 100 },
    ],
    luzes: [{ x: 800, y: 535, raio: 260, cor: 'rgba(255, 214, 138, 0.8)', atrasoMs: 450 }],
    fim: { atrasoMs: 1100, duraMs: 1000 },
    inscricao: { x: 800, y: 126, largura: 760, letra: 46, cor: '#f8ecce', brilho: 'rgba(30, 18, 6, 0.85)' },
    esperaMs: 2450,
  },
}
