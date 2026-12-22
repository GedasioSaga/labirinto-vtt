/**
 * A FAIXA DO PÉ (22/12/2026, item 1): a sombra macia e torta que assenta a parede e o móvel no chão. Aqui só a conta,
 * igual no mestre e no jogador: quanto escurece um ponto a tantas casas do pé. Pura. Quem pinta é `pixi/sombra/`.
 *
 * O torto é ANCORADO NO MAPA: sai da coordenada do mundo, em casas, e não da peça. Assim dois pedaços vizinhos emendam
 * sem costura, a jogadora vê a mesma beira do mestre, e o móvel arrastado passa por cima da mancha, sem levá-la junto.
 */

/** A beira vai e vem entre esta fração e a largura toda: a faixa nunca passa do que o mestre pediu. */
const MENOR_PARTE_DA_LARGURA = 0.42
/** As duas ondas da beira, em casas: a comprida dá as barrigas, a curta quebra o contorno delas. */
const ONDA_COMPRIDA = 1.25
const ONDA_CURTA = 0.4
const PARTE_DA_ONDA_CURTA = 0.38
/** O ruído de valor quase nunca chega às pontas: o miolo dele (daqui até 1 menos isto) é esticado para 0 a 1. */
const SOBRA_DO_RUIDO = 0.2
/** Como o escuro cai do pé para fora: acima de 1 ele se junta no pé e some devagar. */
const QUEDA = 1.3
/** O grão: quanto o escuro falha em pintinhas, e o tamanho delas em casas. Sem ele a faixa parece aerógrafo. */
const FORCA_DO_GRAO = 0.16
const TAMANHO_DO_GRAO = 0.1

/** Um número de 0 a 1 fixo para a casa do reticulado. */
function acaso(ix: number, iy: number, semente: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ semente
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Ruído de valor macio, de 0 a 1. */
function ruido(x: number, y: number, semente: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = acaso(ix, iy, semente)
  const b = acaso(ix + 1, iy, semente)
  const c = acaso(ix, iy + 1, semente)
  const d = acaso(ix + 1, iy + 1, semente)
  const deCima = a + (b - a) * u
  return deCima + (c + (d - c) * u - deCima) * v
}

/** Que parte da largura a faixa tem neste ponto do mapa (em casas), de `MENOR_PARTE_DA_LARGURA` a 1. */
export function parteDaLargura(xCasas: number, yCasas: number): number {
  const comprida = ruido(xCasas / ONDA_COMPRIDA, yCasas / ONDA_COMPRIDA, 11)
  const curta = ruido(xCasas / ONDA_CURTA, yCasas / ONDA_CURTA, 29)
  const cru = comprida + (curta - comprida) * PARTE_DA_ONDA_CURTA
  const n = Math.min(1, Math.max(0, (cru - SOBRA_DO_RUIDO) / (1 - 2 * SOBRA_DO_RUIDO)))
  return MENOR_PARTE_DA_LARGURA + (1 - MENOR_PARTE_DA_LARGURA) * n
}

/**
 * O escuro de um ponto, de 0 a 1 (a força do mestre entra depois). `perto` = a distância até o pé dividida pela largura:
 * 0 é encostado (ou embaixo da peça), 1 é onde a faixa acaba.
 */
export function escuroDoPe(perto: number, xCasas: number, yCasas: number): number {
  if (!(perto < 1)) return 0
  const s = Math.max(0, perto) / parteDaLargura(xCasas, yCasas)
  if (s >= 1) return 0
  const grao = 1 - FORCA_DO_GRAO * ruido(xCasas / TAMANHO_DO_GRAO, yCasas / TAMANHO_DO_GRAO, 53)
  return (1 - s) ** QUEDA * grao
}

/** A altura (em casas) em que o pé já tem a faixa inteira: a parede, o armário. A mesa, mais baixa, tem um pouco menos. */
const ALTURA_DA_FAIXA_INTEIRA = 1.25
/** O rente ao chão ainda assenta, com esta parte da largura. */
const FAIXA_DO_RASTEIRO = 0.3
/** O lado menor (em casas) a partir do qual a peça já não é miúda. */
const LADO_DA_FAIXA_INTEIRA = 0.75
const FAIXA_DO_MIUDO = 0.5

/**
 * Que parte da largura vale para uma peça: a parede e o armário têm a faixa inteira; a mesa, a banqueta (miúda) e os
 * ossos (rentes), cada vez mais estreita. Com a mesma largura em tudo, a banqueta viraria uma bolha escura.
 */
export function parteDaPeca(altura: number, ladoMenor: number): number {
  if (!(altura > 0)) return 0
  const daAltura = FAIXA_DO_RASTEIRO + (1 - FAIXA_DO_RASTEIRO) * Math.min(1, altura / ALTURA_DA_FAIXA_INTEIRA)
  const doLado = FAIXA_DO_MIUDO + (1 - FAIXA_DO_MIUDO) * Math.min(1, Math.max(0, ladoMenor) / LADO_DA_FAIXA_INTEIRA)
  return daAltura * doLado
}
