import { empacotar, fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * CALÇADA PORTUGUESA (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna; cartão "Rua e calçada"): o mosaico de pedrinhas de calcário claro e de basalto escuro, assentadas à mão em
 * ONDAS largas, como o calçadão da praia. Cada pedra é um cubinho torto (um quadrado de canto gasto, um nada girado e
 * fora do lugar), com a junta de areia entre elas e o topo abaulado que pega a luz de cima à esquerda; a cor de cada
 * pedra sai da onda no meio dela, então a divisa entre o claro e o escuro anda em degraus de pedra, como na calçada de
 * verdade, e não numa curva lisa de tinta.
 *
 * As medidas, em casas: a pedra tem 0,2 de lado (40 por ladrilho de 8 casas); a onda tem 8/3 de comprimento (três
 * por ladrilho) e a faixa de cada cor 1 casa de largura (o claro e o escuro se repetem a cada 2), com a crista um nada
 * mais cheia que o cavado, que é o que faz ler "onda" e não "seno". A emenda do ladrilho cai entre pedras inteiras.
 *
 * O claro e o escuro ficam perto na luz (~0,60 e ~0,40): o portão da biblioteca (`embutidas.test.ts`, desvio da luz
 * até 0,09) não deixa meio a meio mais longe que isso. O que separa as duas pedras é também a cor: o calcário creme
 * quente e o basalto cinza frio. As contas de cada pedra (desvio, tamanho, giro, tom, cor) saem de uma tabela feita
 * uma vez na 1ª cor pedida, e cada pixel olha só as 4 pedras que podem cobri-lo: o ladrilho não trava ao pintar.
 */

const CASAS = 8
const PEDRAS_POR_LADO = 40
const PEDRA = CASAS / PEDRAS_POR_LADO
/** A onda: o comprimento, a altura (casas) e a largura de cada faixa de cor. */
const COMPRIMENTO_DA_ONDA = CASAS / 3
const ALTURA_DA_ONDA = 0.5
const FAIXA = 1
/** O quanto o meio de cada pedra sai do meio da casinha dela e o giro máximo (radianos). */
const DESVIO = 0.1
const GIRO = 0.16
/** O meio lado de cada pedra (fração da casinha) e o raio do canto gasto (casas). */
const MEIO_LADO = { min: 0.37, max: 0.45 } as const
const CANTO = { min: 0.012, max: 0.026 } as const
/** O topo abaulado: o ombro (casas a partir da borda), a inclinação nele e o quanto a luz pesa. */
const OMBRO = 0.024
const INCLINACAO = 0.55
const LUZ_DO_RELEVO = 0.14
/** A passagem da pedra para a junta, em casas a partir da borda: macia, sem fio de 1 px. */
const PASSAGEM = { dentro: -0.007, fora: 0.006 } as const

/** O calcário: creme quente, um ou outro mais amarelado ou mais cinza. */
const CALCARIO: readonly Rgb[] = [rgb('#a19a8a'), rgb('#a49c89'), rgb('#9d988b'), rgb('#a39b8d'), rgb('#9f9886')]
/** O basalto: cinza frio de pedra de rio, um ou outro mais azulado. */
const BASALTO: readonly Rgb[] = [rgb('#646669'), rgb('#616468'), rgb('#67686b'), rgb('#626569')]
/** A junta de areia e o pó claro dela: entre as duas pedras na luz, para nenhuma das faixas virar grade escura. */
const JUNTA: Rgb = rgb('#78746b')
const PO: Rgb = rgb('#847f75')

/** Quantos sorteios guarda cada pedra: desvio x e y, meio lado x e y, canto, giro, tom, sorteio do tom e escura. */
const SORTEIOS = 9

let tabelaDasPedras: Float64Array | null = null

/** A onda no x (casas): a altura da divisa, com a crista mais cheia que o cavado. */
function onda(x: number): number {
  const t = (x / COMPRIMENTO_DA_ONDA) * 2 * Math.PI
  return ALTURA_DA_ONDA * (Math.sin(t) + 0.24 * Math.sin(2 * t + 0.9)) / 1.12
}

/** As contas de cada pedra, feitas uma vez: o índice é `j * PEDRAS_POR_LADO + i`. */
function pedrasDaTabela(): Float64Array {
  if (tabelaDasPedras !== null) return tabelaDasPedras
  const tabela = new Float64Array(PEDRAS_POR_LADO * PEDRAS_POR_LADO * SORTEIOS)
  for (let j = 0; j < PEDRAS_POR_LADO; j += 1) {
    for (let i = 0; i < PEDRAS_POR_LADO; i += 1) {
      const k = (j * PEDRAS_POR_LADO + i) * SORTEIOS
      const dx = (hash(i, j, 2701) - 0.5) * 2 * DESVIO * PEDRA
      const dy = (hash(i, j, 2702) - 0.5) * 2 * DESVIO * PEDRA
      tabela[k] = dx
      tabela[k + 1] = dy
      tabela[k + 2] = (MEIO_LADO.min + (MEIO_LADO.max - MEIO_LADO.min) * hash(i, j, 2703)) * PEDRA
      tabela[k + 3] = (MEIO_LADO.min + (MEIO_LADO.max - MEIO_LADO.min) * hash(i, j, 2704)) * PEDRA
      tabela[k + 4] = CANTO.min + (CANTO.max - CANTO.min) * hash(i, j, 2705)
      tabela[k + 5] = (hash(i, j, 2706) - 0.5) * 2 * GIRO
      tabela[k + 6] = hash(i, j, 2707)
      tabela[k + 7] = hash(i, j, 2708)
      // A cor da pedra sai da onda no meio dela (a divisa anda em degraus de pedra).
      const cx = (i + 0.5) * PEDRA + dx
      const cy = (j + 0.5) * PEDRA + dy
      tabela[k + 8] = mod(Math.floor((cy - onda(cx)) / FAIXA), 2)
    }
  }
  tabelaDasPedras = tabela
  return tabela
}

/** A pedra que cobre o ponto, reaproveitada de pixel em pixel: a borda, o rumo para fora dela e o índice da tabela. */
const achada = { borda: Infinity, nx: 0, ny: 0, k: 0 }

/** Acha, entre as 4 pedras que podem cobrir (x, y), a de borda mais funda; preenche `achada`. */
function pedraEm(x: number, y: number): void {
  const tabela = pedrasDaTabela()
  const ci = Math.floor(x / PEDRA)
  const cj = Math.floor(y / PEDRA)
  const di0 = x / PEDRA - ci < 0.5 ? -1 : 0
  const dj0 = y / PEDRA - cj < 0.5 ? -1 : 0
  achada.borda = Infinity
  for (let dj = dj0; dj <= dj0 + 1; dj += 1) {
    for (let di = di0; di <= di0 + 1; di += 1) {
      const i = ci + di
      const j = cj + dj
      const k = (mod(j, PEDRAS_POR_LADO) * PEDRAS_POR_LADO + mod(i, PEDRAS_POR_LADO)) * SORTEIOS
      const cx = (i + 0.5) * PEDRA + tabela[k]
      const cy = (j + 0.5) * PEDRA + tabela[k + 1]
      const giro = tabela[k + 5]
      const cos = Math.cos(giro)
      const sen = Math.sin(giro)
      // O ponto no referencial da pedra girada.
      const lx = (x - cx) * cos + (y - cy) * sen
      const ly = -(x - cx) * sen + (y - cy) * cos
      const canto = tabela[k + 4]
      const qx = Math.abs(lx) - (tabela[k + 2] - canto)
      const qy = Math.abs(ly) - (tabela[k + 3] - canto)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const foraDoCanto = Math.sqrt(ox * ox + oy * oy)
      const borda = foraDoCanto + Math.min(Math.max(qx, qy), 0) - canto
      if (borda >= achada.borda) continue
      // O rumo para fora da borda, no referencial da pedra, levado de volta para x e y.
      let na = 0
      let nb = 0
      if (foraDoCanto > 0) {
        na = (Math.sign(lx) * ox) / foraDoCanto
        nb = (Math.sign(ly) * oy) / foraDoCanto
      } else if (qx > qy) na = Math.sign(lx)
      else nb = Math.sign(ly)
      achada.borda = borda
      achada.nx = na * cos - nb * sen
      achada.ny = na * sen + nb * cos
      achada.k = k
    }
  }
}

/** A cor da calçada portuguesa no ponto (u, v) do ladrilho. */
export function texturaCalcadaPortuguesa(u: number, v: number): number {
  const uu = u - Math.floor(u)
  const vv = v - Math.floor(v)
  pedraEm(uu * CASAS, vv * CASAS)
  const tabela = pedrasDaTabela()
  const k = achada.k
  const escura = tabela[k + 8] === 1
  const tons = escura ? BASALTO : CALCARIO
  let pedra = tons[Math.floor(tabela[k + 7] * tons.length) % tons.length]
  // O tom de cada pedra, a mancha larga do uso e o grão miúdo (abaixo de 600 por ladrilho: não vira chuvisco).
  const mancha = fbm(uu, vv, 6, 3, 2710) * 0.03
  const grao = (valor(uu * 288, vv * 288, 288, 2711) - 0.5) * 0.025
  pedra = luz(pedra, (tabela[k + 6] - 0.5) * 0.07 + mancha + grao)
  // O topo abaulado: inclinado no ombro, plano no alto, com a luz de cima à esquerda.
  const ombro = INCLINACAO * (1 - passoSuave(0, OMBRO, -achada.borda))
  pedra = luz(pedra, (luzNaInclinacao(achada.nx * ombro, achada.ny * ombro) - LUZ_NO_PLANO) * LUZ_DO_RELEVO)
  // A junta de areia, com o pó claro que o vento junta nela, e a mesma mancha larga.
  const junta = luz(misturar(JUNTA, PO, passoSuave(0.5, 0.85, valor(uu * 320, vv * 320, 320, 2712)) * 0.4), mancha)
  return empacotar(misturar(pedra, junta, passoSuave(PASSAGEM.dentro, PASSAGEM.fora, achada.borda)))
}
