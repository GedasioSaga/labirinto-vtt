/**
 * COLUNA EGÍPCIA (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Deserto;
 * objeto novo). A coluna de papiro dos templos do deserto, no TIPO (nenhuma coluna copiada): o DISCO da base; o FUSTE
 * em feixe de hastes de papiro, que estreita no pé, onde as FOLHAS em ponta o abraçam; as CINCO AMARRAS no alto do
 * fuste; o CAPITEL aberto em sino, a flor de papiro, com as pétalas em lança desenhadas no sino e a boca larga vista um
 * nada de cima; e o ÁBACO, o bloco quadrado que segura a viga. A pintura de antes ficou só um resto apagado (o
 * verde-água e o vermelho-terra das amarras e das pétalas), sem cor viva.
 *
 * DESENHADA DE FRENTE nas duas vistas (perfil `EM_PE`, como o pilar de ossos e a estaca com crânio): de cima, uma
 * coluna é um quadrado; o que diz "coluna egípcia" é o sino aberto em cima do feixe amarrado. O fuste é redondo: o
 * lado da luz (à esquerda) clareia, o de lá escurece, e cada haste do feixe tem o seu fio de luz.
 *
 * QUEBRADA (`montarColunaEgipciaQuebrada`): o fuste partido pouco acima do meio, com a quebra em dentes, a beira de
 * cima das hastes à mostra; o sino do capitel caído no chão ao pé, de lado, e lascas em volta da base.
 *
 * A sombra no chão sai do pé, curta, para baixo à direita; a de baixo forte é a da 3/4 em pé. Desenhada em 56 x 56 px
 * (uma casa) e escala com o menor lado. Material: `pedra` (arenito de partida); o resto de pintura é fixo.
 */
import { caixa, capsula, cadeia, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

/** O lado do desenho (px do protótipo): uma casa. */
const LADO_DO_DESENHO = 56

// ---------- as medidas (px do desenho, meio da pegada em 0, 0; y para baixo) ----------

/** O disco da base: a meia largura, o alto do tampo (a elipse) e o pé. */
const BASE = { meia: 13.2, tampo: 20.6, pe: 26.4, achata: 3.1 } as const
/** O fuste: a meia largura no meio, no pé (o estreito das folhas) e em cima; do pé (y) até as amarras (y). */
const FUSTE = { meia: 8.6, noPe: 6.9, emCima: 7.8, pe: 20.6, alto: -7.4 } as const
/** As amarras: o y de cima e a altura de cada uma. */
const AMARRAS = { topo: -9.8, altura: 1.25, quantas: 5, sai: 0.9 } as const
/** O sino do capitel: a meia largura embaixo e na boca, e o y de cada uma; a boca é uma elipse achatada. */
const SINO = { meiaEmbaixo: 7.4, meiaNaBoca: 16.4, embaixo: -9.6, boca: -21.2, achata: 3.4 } as const
/** O ábaco em cima da boca. */
const ABACO = { meia: 8.2, topo: -27, frente: -24.2 } as const
/** Quantas hastes do feixe aparecem de frente. */
const HASTES = 6
/** Onde a coluna quebrada parte (y) e o quanto os dentes da quebra sobem e descem. */
const QUEBRA = { y: -1.5, dentes: 2.6 } as const
/** A altura (px) com que a sombra sai do pé. */
const ALTURA_DA_SOMBRA = 30

// ---------- as cores fixas (o resto apagado da pintura e o escuro dos vãos) ----------

const VERDE_AGUA: readonly [number, number, number] = [0x78, 0x94, 0x86]
const TERRA: readonly [number, number, number] = [0x9e, 0x68, 0x4e]
/** Quanto da pintura sobrou (o resto é a pedra). */
const RESTO_DA_PINTURA = 0.34
const VAO: MaterialDaPeca = { classe: 'liso', rgb: [0x5e, 0x4d, 0x3c] }

const PEDRA_DA_CLASSE = texturaDaClasse('pedra')

/** Sorteio fixo de 0 a 1 por índice: a mesma coluna em toda tela. */
function sorteio(i: number, semente: number): number {
  const s = Math.sin(i * 127.1 + semente * 311.7 + 74.7) * 43758.5453
  return s - Math.floor(s)
}

/** O redondo da peça: claro à esquerda do meio, escuro do lado de lá (a meia largura `meia` em px do desenho). */
function redondo(xd: number, meia: number): number {
  const t = Math.max(-1, Math.min(1, xd / meia))
  return 0.1 * Math.max(0, 1 - ((t + 0.42) / 0.5) ** 2) - 0.26 * Math.max(0, t) ** 1.6 - 0.05 * Math.max(0, -t - 0.75) * 4
}

/** O fuste em feixe: o redondo, o fio de luz de cada haste, o grão da pedra e as manchas do tempo. */
function texDoFuste(k: number, gasta: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    // Sem a textura da classe: as camadas do arenito cruzavam as hastes e o fuste lia xadrez (1a folha, 28/11/2026).
    const xd = x / k
    const yd = y / k
    const meia = FUSTE.meia
    const t = Math.max(-1, Math.min(1, xd / meia))
    // Cada haste é um arco do feixe: no meio da haste a luz, na emenda o escuro (mais fundo do lado de lá).
    const fase = (Math.asin(t) / Math.PI + 0.5) * HASTES
    const naHaste = Math.cos((fase - Math.floor(fase) - 0.5) * Math.PI)
    s[3] += redondo(xd, meia) + (naHaste - 0.7) * 0.13 * (1 - 0.4 * Math.abs(t))
    s[3] += ruido(xd * 0.4 + 3, yd * 0.12) * 0.06 * gasta + ruido(xd * 1.7, yd * 1.7 + 4) * 0.05
  }
}

/** O sino caído, deitado de lado: claro em cima, escuro embaixo (o redondo agora corre em y), com as amarras. */
function texDoSinoDeitado(k: number, meio: number, meia: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (PEDRA_DA_CLASSE !== null) PEDRA_DA_CLASSE(u, v, x, y, p, s, escala)
    const xd = x / k
    const yd = y / k
    s[3] += redondo(yd - meio, meia) + ruido(xd * 0.5 + 2, yd * 0.5) * 0.08
    // As amarras no pé do sino (à esquerda), em faixas de pé, com o resto de tinta.
    const amarra = xd - 11.6
    if (amarra > 0 && amarra < 4.6) {
      const faixa = Math.floor(amarra / 1.15)
      s[3] += faixa % 2 === 0 ? 0.04 : -0.05
      const quanto = RESTO_DA_PINTURA * 0.8
      const tinta = faixa % 2 === 0 ? TERRA : VERDE_AGUA
      s[0] += (tinta[0] * (s[0] / 200) - s[0]) * quanto
      s[1] += (tinta[1] * (s[1] / 180) - s[1]) * quanto
      s[2] += (tinta[2] * (s[2] / 150) - s[2]) * quanto
    }
  }
}

/** O redondo das peças largas (a base, o sino, as amarras), com a pintura apagada por cima onde houver. */
function texRedonda(k: number, meia: number, tinta: readonly [number, number, number] | null, desenho: ((xd: number, yd: number) => number) | null, gasta: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (PEDRA_DA_CLASSE !== null) PEDRA_DA_CLASSE(u, v, x, y, p, s, escala)
    const xd = x / k
    const yd = y / k
    s[3] += redondo(xd, meia) + ruido(xd * 0.5 + 9, yd * 0.5) * 0.05 * gasta
    if (tinta === null) return
    const quanto = (desenho === null ? 1 : desenho(xd, yd)) * RESTO_DA_PINTURA * (0.55 + 0.45 * ruido(xd * 0.7, yd * 0.7 + 5))
    if (quanto <= 0) return
    s[0] += (tinta[0] * (s[0] / 200) - s[0]) * quanto
    s[1] += (tinta[1] * (s[1] / 180) - s[1]) * quanto
    s[2] += (tinta[2] * (s[2] / 150) - s[2]) * quanto
  }
}

/** As pétalas em lança no sino: de cada ponto (xd, yd), o quanto está dentro de uma pétala (0 a 1). */
function petala(xd: number, yd: number): number {
  const alto = (yd - SINO.embaixo) / (SINO.boca - SINO.embaixo)
  if (alto < 0.08 || alto > 0.92) return 0
  const meia = SINO.meiaEmbaixo + (SINO.meiaNaBoca - SINO.meiaEmbaixo) * alto
  const t = Math.max(-1, Math.min(1, xd / meia))
  const fase = (Math.asin(t) / Math.PI + 0.5) * 7
  const dentro = Math.abs(fase - Math.floor(fase) - 0.5) * 2
  // A lança: larga embaixo, em ponta em cima.
  const largura = 0.72 * (1 - alto) + 0.12
  return dentro < largura ? 1 - (dentro / largura) ** 3 : 0
}

interface Desenho {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly k: number
}

function escalar(f: Forma, k: number): Forma {
  return { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

function por(d: Desenho, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  const projeta = o.projeta === undefined ? undefined : { ...o.projeta, dist: o.projeta.dist * d.k }
  d.cena.partes.push(d.c.peca(escalar(forma, d.k), mat, { ...o, bisel: (o.bisel ?? 0) * d.k, projeta }))
}

/** O contorno do fuste, do pé (estreito, abraçado pelas folhas) até `alto`, com a barriga do feixe. */
function contornoDoFuste(alto: number, dentes: boolean): Forma {
  const lado: Ponto[] = []
  const passos = 10
  for (let i = 0; i <= passos; i += 1) {
    const y = FUSTE.pe + ((alto - FUSTE.pe) * i) / passos
    const t = (y - FUSTE.pe) / (FUSTE.alto - FUSTE.pe)
    const meia = t < 0.18 ? FUSTE.noPe + (FUSTE.meia - FUSTE.noPe) * Math.sin((t / 0.18) * (Math.PI / 2)) : FUSTE.meia + (FUSTE.emCima - FUSTE.meia) * ((t - 0.18) / 0.82) ** 2
    lado.push([meia, y])
  }
  const direita = lado
  const esquerda = [...lado].reverse().map(([x, y]): Ponto => [-x, y])
  if (!dentes) return poligono([...direita, ...esquerda])
  // A quebra em dentes: do lado de lá para o da luz, sobe e desce.
  const topo: Ponto[] = []
  const meiaNoTopo = direita[direita.length - 1][0]
  for (let i = 0; i <= 7; i += 1) {
    const x = meiaNoTopo - (2 * meiaNoTopo * i) / 7
    topo.push([x, alto - (sorteio(i, 41) - 0.35) * QUEBRA.dentes * 2 - (i === 3 ? 2.4 : 0)])
  }
  return poligono([...direita.slice(0, -1), ...topo, ...esquerda.slice(1)])
}

function base(d: Desenho, quebrada: boolean): void {
  const pedra = d.c.m.pedra
  const k = d.k
  const gasta = quebrada ? 1.8 : 1
  por(d, caixa(-BASE.meia, BASE.tampo, BASE.meia, BASE.pe, 2.4), pedra, { tabua: 0, bisel: 1.2, contorno: 0.3, tom: 0.84, textura: texRedonda(k, BASE.meia, null, null, gasta), semente: 1300 })
  por(d, elipse(0, BASE.tampo, BASE.meia, BASE.achata), pedra, { tabua: 0, bisel: 1.4, contorno: 0.28, tom: 1.06, textura: texRedonda(k, BASE.meia, null, null, gasta), semente: 1301 })
}

function fuste(d: Desenho, quebrada: boolean): void {
  const pedra = d.c.m.pedra
  const k = d.k
  const gasta = quebrada ? 1.8 : 1
  const alto = quebrada ? QUEBRA.y : FUSTE.alto
  const corpo = contornoDoFuste(alto, quebrada)
  por(d, corpo, pedra, { tabua: 0, bisel: 1.1, contorno: 0.3, tom: 1, textura: texDoFuste(k, gasta), semente: 1310, projeta: { dist: 0.8, forca: 0.26 } })
  // As folhas em ponta do pé, que abraçam o estreito: cinco lanças de frente, a do meio inteira.
  for (let i = 0; i < 5; i += 1) {
    const x = (i - 2) * 3.4
    const alta = i === 2 ? 9.6 : i === 1 || i === 3 ? 8.4 : 6.6
    const folha = poligono([
      [x - 2.1, FUSTE.pe + 0.2],
      [x + 2.1, FUSTE.pe + 0.2],
      [x + 0.25, FUSTE.pe - alta],
      [x - 0.25, FUSTE.pe - alta],
    ])
    por(d, dentroDe(folha, corpo), pedra, { tabua: 0, bisel: 0.9, contorno: 0.18, tom: 1.06 + 0.04 * (i === 2 ? 1 : 0), textura: texRedonda(k, FUSTE.noPe + 1, VERDE_AGUA, null, gasta), semente: 1320 + i, projeta: { dist: 0.5, forca: 0.22 } })
  }
  if (quebrada) {
    // A boca da quebra, vista um nada de cima: o miolo áspero das hastes partidas, mais escuro atrás.
    const meia = contornoDoFuste(alto, false).b[2]
    const boca = elipse(0, alto - 0.4, meia - 0.4, 2.2)
    por(d, boca, pedra, { tabua: 0, bisel: 0.8, contorno: 0.3, tom: 0.9, textura: texRedonda(k, meia, null, null, 3), semente: 1330 })
    for (let i = 0; i < HASTES - 1; i += 1) {
      const x = -meia + 2.2 + i * ((2 * meia - 4.4) / (HASTES - 2))
      por(d, elipse(x, alto - 0.6 + (sorteio(i, 43) - 0.5) * 1.2, 0.5, 0.42), VAO, { tabua: 0, bisel: 0.2, contorno: 0, alfa: 0.55, semente: 1331 + i })
    }
    por(d, cadeia([[3, 4], [4.6, 9], [3.2, 14]], 0.42), VAO, { tabua: 0, bisel: 0.2, contorno: 0, alfa: 0.6, semente: 1338 })
  }
}

function capitel(d: Desenho): void {
  const pedra = d.c.m.pedra
  const k = d.k
  // As amarras: cinco aros, a pintura alternada (verde-água e terra).
  for (let i = 0; i < AMARRAS.quantas; i += 1) {
    const y = AMARRAS.topo + i * AMARRAS.altura
    const meia = FUSTE.emCima + AMARRAS.sai
    por(d, caixa(-meia, y, meia, y + AMARRAS.altura + 0.2, 0.6), pedra, { tabua: 0, bisel: 0.5, contorno: 0.24, tom: 1.02 - (i % 2) * 0.05, textura: texRedonda(k, meia, i % 2 === 0 ? TERRA : VERDE_AGUA, null, 1), semente: 1340 + i })
  }
  // O sino aberto: de baixo (estreito) até a boca, a curva do papiro, com as pétalas em lança.
  const lado: Ponto[] = []
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10
    const y = SINO.embaixo + (SINO.boca - SINO.embaixo) * t
    lado.push([SINO.meiaEmbaixo + (SINO.meiaNaBoca - SINO.meiaEmbaixo) * t ** 1.7, y])
  }
  const sino = poligono([...lado, ...[...lado].reverse().map(([x, y]): Ponto => [-x, y])])
  por(d, sino, pedra, { tabua: 0, bisel: 1.2, contorno: 0.3, tom: 1.02, textura: texRedonda(k, SINO.meiaNaBoca, VERDE_AGUA, petala, 1), semente: 1350, projeta: { dist: 1, forca: 0.3 } })
  // A boca, vista um nada de cima: a beira clara e, dentro, o ábaco que nasce dela.
  por(d, elipse(0, SINO.boca, SINO.meiaNaBoca, SINO.achata), pedra, { tabua: 0, bisel: 1.2, contorno: 0.28, tom: 1.1, textura: texRedonda(k, SINO.meiaNaBoca, null, null, 1), semente: 1351 })
  por(d, caixa(-ABACO.meia, ABACO.frente, ABACO.meia, SINO.boca + 0.6, 0.4), pedra, { tabua: 0, bisel: 0.8, contorno: 0.3, tom: 0.86, textura: texRedonda(k, ABACO.meia + 4, null, null, 1), semente: 1352, projeta: { dist: 0.9, forca: 0.3 } })
  por(d, caixa(-ABACO.meia, ABACO.topo, ABACO.meia, ABACO.frente + 0.4, 0.4), pedra, { tabua: 0, bisel: 0.8, contorno: 0.28, tom: 1.1, textura: texRedonda(k, ABACO.meia + 6, null, null, 1), semente: 1353 })
}

/** O que caiu da quebrada: o sino do capitel deitado no chão, à direita, e as lascas em volta da base. */
function caidos(d: Desenho): void {
  const pedra = d.c.m.pedra
  const k = d.k
  // O sino de lado, a boca para a direita: o tronco de cone deitado (o pé estreito junto da base, com as amarras),
  // por trás da base, e a boca, o tampo chato do capitel, vista de frente, com o toco do ábaco.
  const leque = poligono([
    [10.8, 20.4],
    [24.2, 15.2],
    [24.2, 26.8],
    [10.8, 25.6],
  ])
  por(d, leque, pedra, { tabua: 0, bisel: 1.1, contorno: 0.3, tom: 0.98, textura: texDoSinoDeitado(k, 21.2, 6.2), semente: 1360, projeta: { dist: 0.9, forca: 0.28 } })
  por(d, elipse(24.4, 21, 2.3, 5.9), pedra, { tabua: 0, bisel: 0.8, contorno: 0.3, tom: 1.08, textura: texRedonda(k, 30, null, null, 2), semente: 1361 })
  por(d, caixa(24.6, 18, 26.6, 24, 0.4), pedra, { tabua: 0, bisel: 0.5, contorno: 0.28, tom: 0.9, textura: texRedonda(k, 30, null, null, 2), semente: 1362 })
  const lascas: readonly (readonly [number, number, number, number, number])[] = [
    [-17.2, 25.4, 2.8, 1.7, 0.3],
    [-21.6, 23.6, 1.7, 1.2, -0.5],
    [8.4, 27, 1.6, 1.1, 0.2],
  ]
  lascas.forEach(([x, y, rx, ry, a], i) => {
    por(d, elipseGirada(x, y, rx, ry, a), pedra, { tabua: 0, bisel: 0.8, contorno: 0.3, tom: 0.9 + 0.1 * sorteio(i, 47), textura: texRedonda(k, 30, null, null, 2), semente: 1363 + i })
  })
}

function montar(c: ContextoDoMovel, cena: Cena, quebrada: boolean): void {
  const k = Math.min(c.w, c.h) / LADO_DO_DESENHO
  const d: Desenho = { c, cena, k }
  // A sombra sai do pé, mais estreita que a base (a de baixo, forte, é a da 3/4 em pé).
  const pe = elipse(0, (BASE.pe - 3.5) * k, (BASE.meia - 2) * k, 2 * k)
  cena.sombras.push({ forma: pe, z: (quebrada ? ALTURA_DA_SOMBRA * 0.62 : ALTURA_DA_SOMBRA) * k, suave: 1.4, forca: 0.18 })
  if (quebrada) caidos(d)
  base(d, quebrada)
  fuste(d, quebrada)
  if (!quebrada) capitel(d)
  // A mancha de areia no pé da base: o deserto que sobe nela.
  const areia = menos(elipse(0, BASE.pe - 0.6, BASE.meia + 1.6, 2.1), uniao(caixa(-BASE.meia, BASE.tampo, BASE.meia, BASE.pe - 1.4), elipse(0, BASE.tampo, BASE.meia, BASE.achata)))
  por(d, areia, { classe: 'liso', rgb: [0xc4, 0xab, 0x80] }, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.75, semente: 1370 })
  if (quebrada) por(d, capsula(-BASE.meia + 1, BASE.pe - 0.8, -3, BASE.pe - 0.4, 1.1), { classe: 'liso', rgb: [0xc4, 0xab, 0x80] }, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.7, semente: 1371 })
}

/** COLUNA EGÍPCIA inteira: a base, o fuste de papiro amarrado, o sino aberto e o ábaco. */
export const montarColunaEgipcia: MontarMovel = (c, cena) => montar(c, cena, false)

/** COLUNA EGÍPCIA quebrada: o fuste partido em dentes, o sino caído ao pé e as lascas. */
export const montarColunaEgipciaQuebrada: MontarMovel = (c, cena) => montar(c, cena, true)
