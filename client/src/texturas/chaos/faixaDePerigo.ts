import { fbm, gradiente, hash, limitar01, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { criarMapa, lerMapa, noRisco, riscoDe, type Mapa, type Risco } from './tintaDeChapa'

/**
 * FAIXA AMARELA E PRETA: o quadriculado de aviso pintado na chapa, nas beiradas e nas bocas de máquina. Quadrados de
 * 1 casa, amarelo queimado e quase preto, pintados à mão sobre o ferro: a divisa entre eles treme um pouco, e cada
 * quadrado levou a sua demão (uns mais amarelos, outros mais apagados).
 *
 * A tinta descascou e mostra o ferro em um quarto do chão, nas quinas e nas beiras das casas, onde a pintura bate e
 * racha: lascas de lados retos e quebrados (cada uma um polígono, juntas em pedaços maiores), nunca bolinhas nem
 * manchas no meio da casa. A casa preta fica no preto da ficha, quase por igual. Na beira de cada lasca a tinta tem
 * espessura: o lado da lasca que olha para a luz (em cima, à esquerda) acende num fio,
 * e o fundo da lasca fica na sombra da tinta logo acima dela. O ferro que aparece é pardo-arroxeado, ruivo onde a
 * água parou. Por cima correm as marcas de arrasto: riscos compridos, quase deitados, que tiraram a tinta até o ferro
 * claro, e manchas compridas de borracha e graxa no mesmo rumo.
 *
 * As cores da ficha (#8a7a3c e #2a2521) ficaram mais perto uma da outra na luz: com elas meio a meio, a luz do chão
 * varia o dobro do que o portão da biblioteca aceita (`embutidas.test.ts`, desvio até 0,09). O amarelo desceu e
 * ganhou cor para continuar amarelo, e o preto subiu um fio; o aviso se lê pela cor, como no xadrez da biblioteca.
 */

const CASAS = 8
const SEMENTE = 39120

/** O tremor da divisa entre os quadrados, em casas. */
const TREMOR = 0.022
/**
 * O risco do traçado: a linha reta, riscada na chapa antes da pintura, que fica por baixo da tinta na linha da grade.
 * Só ela até o `fio` e some no `fim` (casas a partir da linha). O `fio` passa de 1/128 de casa: no ladrilho medido na
 * metade, o pixel de cada lado da emenda cai inteiro nela, e a emenda (que é uma divisa entre amarelo e preto) não
 * aparece.
 */
const TRACADO = { fio: 0.0098, fim: 0.017 } as const
const TRACADO_COR: Rgb = rgb('#2a231f')
/**
 * A tinta que caiu: as lascas são células de lados retos, `porCasa` por lado de casa. Cai a fração `area` das células,
 * as de nota mais alta. `torto` é o quanto o miúdo quebra o lado reto da lasca (casas).
 */
const LASCA = { porCasa: 8, area: 0.25, torto: 0.008 } as const
/**
 * Onde a pintura apanhou, em cada casa: uma parte das quinas (`quinas`, a chance de cada uma), lascada até `raio`
 * casa, e um trecho de uma ou outra beira (`beiras`, a chance de cada lado), até `fundo` casa para dentro, com meio
 * comprimento `trecho`. As outras quinas e beiras ficam inteiras: se a casa perde a beira toda em volta, ela vira uma
 * flor, e o xadrez vira bolinhas de longe.
 */
const GOLPE = { quinas: 0.55, raio: [0.16, 0.36], beiras: 0.4, fundo: [0.07, 0.18], trecho: [0.12, 0.3] } as const
/** O lado da tabela das lascas (128 pontos por casa, um por pixel do ladrilho: o lado reto da lasca não sai em escada). */
const LADO_DAS_LASCAS = 1024
/** A espessura da tinta: o quanto a luz anda até a beira da lasca (casas), o fio aceso e a sombra no fundo dela. */
const ESPESSURA = { anda: 0.022, fio: 0.11, sombra: 0.22 } as const

/** A tinta: o amarelo, o amarelo apagado, o preto e o preto empoeirado. */
const AMARELO: Rgb = rgb('#6e5821')
const AMARELO_APAGADO: Rgb = rgb('#5f5130')
const PRETO: Rgb = rgb('#2a2521')
const PRETO_EMPOEIRADO: Rgb = rgb('#3a332e')
/** O ferro debaixo da tinta, a ferrugem, o ferro raspado claro e a graxa. */
const FERRO: Rgb = rgb('#3d3432')
const FERRUGEM: Rgb = rgb('#55362f')
const FERRUGEM_FUNDA: Rgb = rgb('#3f2a27')
const RASPADO: Rgb = rgb('#5c544e')
const GRAXA: Rgb = rgb('#221d1b')

/** Os riscos de arrasto, em casas do ladrilho (de onde, para onde, a meia largura), quase todos no mesmo rumo. */
const RISCOS: readonly Risco[] = [
  riscoDe(0.4, 1.3, 7.5, 1.75, 0.014),
  riscoDe(1.1, 1.52, 5.2, 1.8, 0.008),
  riscoDe(2.3, 3.65, 7.6, 3.4, 0.011),
  riscoDe(0.5, 4.9, 4.8, 5.3, 0.018),
  riscoDe(3.6, 6.2, 7.4, 6.55, 0.009),
  riscoDe(0.6, 6.95, 3.4, 7.1, 0.012),
  riscoDe(5.2, 0.35, 7.3, 0.7, 0.007),
]

function naVolta(t: number): number {
  return t - Math.floor(t)
}

interface Campos {
  readonly tremor: Mapa
  /** 1 onde a tinta caiu, 0 onde ficou: a tabela das lascas, lida com mistura entre os pontos (a beira sai lisa). */
  readonly lascas: Mapa
  /** O miúdo que quebra o lado reto da lasca. */
  readonly rasgo: Mapa
  readonly ferrugem: Mapa
  readonly sujeira: Mapa
  readonly grao: Mapa
  /** O ruído esticado das manchas de arrasto: lido com o v multiplicado, corre comprido no rumo dos riscos. */
  readonly arrasto: Mapa
}

let campos: Campos | null = null
/** Os campos do ladrilho, tabelados na primeira vez. */
function osCampos(): Campos {
  campos ??= {
    tremor: criarMapa(128, (u, v) => fbm(u, v, 16, 2, SEMENTE + 1)),
    lascas: tabelaDasLascas(),
    rasgo: criarMapa(128, (u, v) => fbm(u, v, 24, 2, SEMENTE + 8)),
    ferrugem: criarMapa(128, (u, v) => fbm(u, v, 10, 3, SEMENTE + 3)),
    sujeira: criarMapa(64, (u, v) => fbm(u, v, 3, 3, SEMENTE + 4)),
    grao: criarMapa(128, (u, v) => valor(u * 128, v * 128, 128, SEMENTE + 5)),
    arrasto: criarMapa(128, (u, v) => gradiente(u * 4, v * 4, 4, SEMENTE + 6)),
  }
  return campos
}

/** A demão de cada quadrado: o quanto ele é mais claro ou mais apagado que o vizinho. */
const DEMAO = Float64Array.from({ length: CASAS * CASAS }, (_, i) => hash(i % CASAS, Math.floor(i / CASAS), SEMENTE) - 0.5)

/** A tinta do pixel em três números soltos (sem lista nova a cada mistura). */
let tr = 0
let tg = 0
let tb = 0

function pintar(c: Rgb): void {
  tr = c[0]
  tg = c[1]
  tb = c[2]
}

function mesclar(c: Rgb, t: number): void {
  const k = limitar01(t)
  tr += (c[0] - tr) * k
  tg += (c[1] - tg) * k
  tb += (c[2] - tb) * k
}

function canal(n: number): number {
  return Math.round(Math.min(255, Math.max(0, n)))
}

/**
 * As lascas: cada célula tem um ponto sorteado, e cada ponto da tabela é da célula do ponto mais perto (os lados entre
 * elas saem retos). A nota de cada célula diz se ela caiu: só onde a casa apanhou (`golpe`); no meio, nada.
 */
/** O quanto a pintura apanhou no ponto (fx, fy) da casa (sx, sy), de 0 a 1: nas quinas e nos trechos de beira sorteados. */
function golpe(fx: number, fy: number, sx: number, sy: number): number {
  let forca = 0
  for (let q = 0; q < 4; q += 1) {
    if (hash(sx * 4 + q, sy, SEMENTE + 21) > GOLPE.quinas) continue
    const raio = GOLPE.raio[0] + (GOLPE.raio[1] - GOLPE.raio[0]) * hash(sx * 4 + q, sy, SEMENTE + 22)
    const longe = Math.hypot(fx - (q & 1), fy - (q >> 1))
    forca = Math.max(forca, passoSuave(raio, raio * 0.35, longe))
  }
  for (let lado = 0; lado < 4; lado += 1) {
    if (hash(sx * 4 + lado, sy, SEMENTE + 23) > GOLPE.beiras) continue
    const fundo = GOLPE.fundo[0] + (GOLPE.fundo[1] - GOLPE.fundo[0]) * hash(sx * 4 + lado, sy, SEMENTE + 24)
    const meio = 0.2 + 0.6 * hash(sx * 4 + lado, sy, SEMENTE + 25)
    const trecho = GOLPE.trecho[0] + (GOLPE.trecho[1] - GOLPE.trecho[0]) * hash(sx * 4 + lado, sy, SEMENTE + 26)
    // Os lados: 0 esquerdo, 1 direito, 2 de cima, 3 de baixo; `dentro` mede da beira para o meio, `ao` corre ao longo dela.
    const dentro = lado === 0 ? fx : lado === 1 ? 1 - fx : lado === 2 ? fy : 1 - fy
    const ao = lado < 2 ? fy : fx
    forca = Math.max(forca, passoSuave(fundo, fundo * 0.3, dentro) * passoSuave(trecho, trecho * 0.5, Math.abs(ao - meio)))
  }
  return forca
}

function tabelaDasLascas(): Mapa {
  const n = CASAS * LASCA.porCasa
  const pontoX = new Float64Array(n * n)
  const pontoY = new Float64Array(n * n)
  const nota = new Float64Array(n * n)
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const k = j * n + i
      pontoX[k] = (i + 0.1 + 0.8 * hash(i, j, SEMENTE + 11)) / LASCA.porCasa
      pontoY[k] = (j + 0.1 + 0.8 * hash(i, j, SEMENTE + 12)) / LASCA.porCasa
      const sx = Math.floor(pontoX[k])
      const sy = Math.floor(pontoY[k])
      // O desgaste largo (umas 3 casas): numa região a tinta apanhou mais que na outra.
      const desgaste = 0.6 + 0.8 * limitar01(0.5 + fbm(pontoX[k] / CASAS, pontoY[k] / CASAS, 3, 2, SEMENTE + 7) * 1.3)
      nota[k] = golpe(pontoX[k] - sx, pontoY[k] - sy, sx, sy) * desgaste * (0.7 + 0.6 * hash(i, j, SEMENTE + 13))
    }
  }
  const corte = Float64Array.from(nota).sort()[Math.floor(n * n * (1 - LASCA.area))]
  return criarMapa(LADO_DAS_LASCAS, (u, v) => {
    const x = u * CASAS
    const y = v * CASAS
    const ci = Math.floor(x * LASCA.porCasa)
    const cj = Math.floor(y * LASCA.porCasa)
    let perto = Infinity
    let dela = 0
    for (let dj = -1; dj <= 1; dj += 1) {
      for (let di = -1; di <= 1; di += 1) {
        const i = (ci + di + n) % n
        const j = (cj + dj + n) % n
        const k = j * n + i
        // O ponto da célula vizinha, levado para perto deste (o ladrilho dá a volta).
        const px = pontoX[k] + Math.round((x - pontoX[k]) / CASAS) * CASAS
        const py = pontoY[k] + Math.round((y - pontoY[k]) / CASAS) * CASAS
        const d = (px - x) ** 2 + (py - y) ** 2
        if (d < perto) {
          perto = d
          dela = nota[k] > corte ? 1 : 0
        }
      }
    }
    return dela
  })
}

/** O quanto da tinta caiu no ponto: 0 com tinta, 1 no ferro. O miúdo quebra um pouco o lado reto da lasca. */
function caiu(uu: number, vv: number, f: Campos): number {
  const torto = (LASCA.torto / CASAS) * lerMapa(f.rasgo, uu, vv)
  return passoSuave(0.3, 0.7, lerMapa(f.lascas, uu + torto, vv - torto))
}

/** A tinta do quadrado no ponto: amarela ou preta, com a demão dele, a sujeira e o fio aceso na beira de uma lasca. */
function pintarTinta(amarelo: boolean, quadrado: number, sujeira: number): number {
  const demao = DEMAO[quadrado]
  if (amarelo) {
    pintar(AMARELO)
    mesclar(AMARELO_APAGADO, 0.35 + demao * 0.7 + sujeira * 0.4)
  } else {
    // O preto fica no preto da ficha, quase por igual: a poeira só o desbota de leve.
    pintar(PRETO)
    mesclar(PRETO_EMPOEIRADO, 0.08 + demao * 0.16 + sujeira * 0.1)
  }
  return demao * 0.05
}

/** O ferro que aparece na lasca: pardo-arroxeado, ruivo em manchas. */
function pintarFerro(uu: number, vv: number, f: Campos): void {
  pintar(FERRO)
  const ruivo = passoSuave(-0.1, 0.45, lerMapa(f.ferrugem, uu, vv))
  mesclar(FERRUGEM, ruivo * 0.5)
  mesclar(FERRUGEM_FUNDA, passoSuave(0.3, 0.6, lerMapa(f.ferrugem, uu * 2, vv * 2)) * 0.5)
}

/** A cor da faixa amarela e preta no ponto (u, v) do ladrilho. */
export function texturaFaixaDePerigo(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const f = osCampos()
  // O quadrado: a divisa treme um pouco, pintada à mão.
  const x = uu * CASAS + lerMapa(f.tremor, uu, vv) * TREMOR
  const y = vv * CASAS + lerMapa(f.tremor, uu + 0.5, vv + 0.5) * TREMOR
  const cx = ((Math.floor(x) % CASAS) + CASAS) % CASAS
  const cy = ((Math.floor(y) % CASAS) + CASAS) % CASAS
  const amarelo = (cx + cy) % 2 === 0
  const sujeira = passoSuave(-0.15, 0.45, lerMapa(f.sujeira, uu, vv))

  const ferro = caiu(uu, vv, f)
  // A tinta logo acima, à esquerda (de onde vem a luz): diz se o ponto é a beira acesa ou o fundo na sombra.
  const passo = ESPESSURA.anda / CASAS
  const ferroAcima = caiu(uu - passo, vv - passo, f)
  let k = 0
  if (ferro < 1) {
    k = pintarTinta(amarelo, cy * CASAS + cx, sujeira) + ferroAcima * ESPESSURA.fio
  }
  if (ferro > 0) {
    const r = tr
    const g = tg
    const b = tb
    const kTinta = k
    pintarFerro(uu, vv, f)
    const kFerro = -(1 - ferroAcima) * ESPESSURA.sombra
    tr = r + (tr - r) * ferro
    tg = g + (tg - g) * ferro
    tb = b + (tb - b) * ferro
    k = kTinta + (kFerro - kTinta) * ferro
  }
  // As marcas de arrasto: a graxa comprida por cima e os riscos que tiraram a tinta até o ferro claro.
  mesclar(GRAXA, passoSuave(0.25, 0.65, lerMapa(f.arrasto, uu + 0.37, vv * 6 + 0.11)) * 0.35)
  let risco = 0
  const rx = uu * CASAS
  const ry = vv * CASAS
  for (let i = 0; i < RISCOS.length; i += 1) risco = Math.max(risco, noRisco(RISCOS[i], rx, ry))
  if (risco > 0) mesclar(RASPADO, risco * 0.55)
  // O traçado, reto na linha da grade, por baixo de tudo o que é tinta.
  const dx = Math.abs(rx - Math.round(rx))
  const dy = Math.abs(ry - Math.round(ry))
  const tracado = passoSuave(TRACADO.fim, TRACADO.fio, Math.min(dx, dy))
  if (tracado > 0) {
    mesclar(TRACADO_COR, tracado)
    k *= 1 - tracado
  }
  k += -sujeira * 0.12 + (lerMapa(f.grao, uu, vv) - 0.5) * 0.06
  const luz = 1 + k
  return (canal(tr * luz) << 16) | (canal(tg * luz) << 8) | canal(tb * luz)
}
