import { fbm, hash, limitar01, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { criarMapa, lerMapa, noRisco, riscoDe, type Mapa, type Risco } from './tintaDeChapa'

/**
 * PLACA DE PEDRA CREME: o piso dos andares nobres, em placas de 2 x 2 casas de pedra creme suja, assentadas com uma
 * junta fina de latão. É um chão claro, e ainda assim sujo: a pedra é um creme rosado e apagado, com
 * nuvens largas e manchinhas, e veios discretos que correm num rumo diferente em cada placa (cada uma saiu de um
 * bloco). O meio da placa clareou de tanto ser pisado; a sujeira junta na beira, rente ao latão, e mais ainda nos
 * cantos onde quatro placas se encontram.
 *
 * A beira da placa é levemente boleada: acende do lado da luz (em cima, à esquerda) e apaga do outro. O latão é uma
 * tira abaulada, clara do lado da luz, escurecida pelo tempo, com o azinhavre que pega em trechos.
 *
 * A história do lugar: uma placa foi trocada (pedra mais nova e mais amarela, sem o gasto das outras), três cantos
 * lascaram, uma trinca fina atravessa duas placas e duas manchas de água secaram em anel. De longe nada disso salta:
 * o ladrilho repete a cada 8 casas, e uma marca forte viraria carimbo pela sala inteira.
 *
 * A emenda do ladrilho cai no meio das placas (a grade das placas anda 1 casa), nunca numa junta de latão.
 */

const CASAS = 8
const LADO_DA_PLACA = 2
const PLACAS = CASAS / LADO_DA_PLACA
/** A grade das placas anda 1 casa: a emenda do ladrilho cai no meio de uma placa. */
const DESLOCAMENTO = 1
const SEMENTE = 27310

/** A tira de latão: meia largura (casas) e o boleado da beira da pedra. */
const MEIA_JUNTA = 0.017
const BOLEADO = 0.05
/** A luz no boleado: o lado aceso (esquerda e cima) e o apagado. */
const BEIRA_ACESA = 0.035
const BEIRA_APAGADA = 0.09

/** A pedra: do creme sujo ao creme gasto, a placa trocada, o veio, o veio claro (calcita), a sujeira e a lasca. */
const PEDRA_ESCURA: Rgb = rgb('#8a7776')
const PEDRA: Rgb = rgb('#907d7d')
const PEDRA_MEIA: Rgb = rgb('#9a8786')
const PEDRA_GASTA: Rgb = rgb('#af9f9e')
const PEDRA_TROCADA: Rgb = rgb('#94817c')
const VEIO: Rgb = rgb('#76656a')
const VEIO_CLARO: Rgb = rgb('#b6a9a5')
const SUJEIRA: Rgb = rgb('#6e5f5c')
const LASCA: Rgb = rgb('#7a6a66')
const TRINCA: Rgb = rgb('#5f5150')
const MANCHA: Rgb = rgb('#84716f')
/** O latão: o da ficha, o polido, o escurecido e o azinhavre. */
const LATAO: Rgb = rgb('#7a6238')
const LATAO_CLARO: Rgb = rgb('#97804f')
const LATAO_ESCURO: Rgb = rgb('#5c4a2c')
const AZINHAVRE: Rgb = rgb('#5d6350')

/** A placa trocada e o quanto de gasto cada placa tem (as do caminho mais, as de canto menos). */
const PLACA_TROCADA = 6
/** As lascas: a placa, o canto (0 em cima à esquerda, 1 em cima à direita, 2 embaixo à esquerda, 3 embaixo à direita) e o tamanho. */
const LASCAS: readonly { readonly placa: number; readonly canto: number; readonly tamanho: number }[] = [
  { placa: 1, canto: 3, tamanho: 0.2 },
  { placa: 9, canto: 0, tamanho: 0.15 },
  { placa: 14, canto: 1, tamanho: 0.24 },
]
/** A trinca: um fio quebrado em quatro trechos, em casas da grade das placas (já andada). */
const TRINCA_TRECHOS: readonly Risco[] = [
  riscoDe(4.25, 2.6, 4.95, 3.1, 0.011),
  riscoDe(4.9, 3.05, 5.55, 3.25, 0.01),
  riscoDe(5.5, 3.22, 6.35, 3.9, 0.01),
  riscoDe(6.3, 3.86, 6.8, 4.45, 0.008),
]
/** As manchas de água secas: centro (casas da grade andada), raio. */
const MANCHAS: readonly { readonly x: number; readonly y: number; readonly raio: number }[] = [
  { x: 2.6, y: 5.4, raio: 0.42 },
  { x: 6.9, y: 0.8, raio: 0.3 },
]

function naVolta(t: number): number {
  return t - Math.floor(t)
}

interface Campos {
  readonly nuvem: Mapa
  readonly manchinha: Mapa
  readonly torcao: Mapa
  readonly gasto: Mapa
  readonly sujeira: Mapa
  readonly grao: Mapa
  readonly latao: Mapa
}

let campos: Campos | null = null
/** Os campos do ladrilho, tabelados na primeira vez. */
function osCampos(): Campos {
  campos ??= {
    nuvem: criarMapa(128, (u, v) => fbm(u, v, 2, 3, SEMENTE + 1)),
    manchinha: criarMapa(128, (u, v) => fbm(u, v, 9, 3, SEMENTE + 2)),
    torcao: criarMapa(128, (u, v) => fbm(u, v, 3, 3, SEMENTE + 3)),
    gasto: criarMapa(64, (u, v) => fbm(u, v, 4, 2, SEMENTE + 4)),
    sujeira: criarMapa(128, (u, v) => fbm(u, v, 6, 2, SEMENTE + 5)),
    grao: criarMapa(128, (u, v) => valor(u * 128, v * 128, 128, SEMENTE + 6)),
    latao: criarMapa(128, (u, v) => fbm(u, v, 12, 2, SEMENTE + 7)),
  }
  return campos
}

/** O que cada placa tem de seu: o tom, o rumo e a fase dos veios, e o quanto foi pisada. */
interface Placa {
  readonly tom: number
  readonly rx: number
  readonly ry: number
  readonly frequencia: number
  readonly fase: number
  readonly gasto: number
}

const PLACAS_DO_LADRILHO: readonly Placa[] = Array.from({ length: PLACAS * PLACAS }, (_, p) => {
  const angulo = hash(p, 1, SEMENTE) * Math.PI
  return {
    tom: hash(p, 2, SEMENTE),
    rx: Math.cos(angulo),
    ry: Math.sin(angulo),
    frequencia: 0.45 + hash(p, 3, SEMENTE) * 0.35,
    fase: hash(p, 4, SEMENTE) * 7,
    gasto: p === PLACA_TROCADA ? 0 : 0.25 + hash(p, 5, SEMENTE) * 0.75,
  }
})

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

/** Quanto do veio cobre o ponto a `d` casas do meio dele: miolo fino e halo largo e fraco. */
function veioEm(d: number): number {
  return passoSuave(0.012, 0, d) * 0.55 + passoSuave(0.07, 0, d) * 0.25
}

/** A distância ao veio mais perto de uma família de veios tortos (o campo cresce no rumo e o veio é onde ele é inteiro). */
function distanciaAoVeio(x: number, y: number, pl: Placa, onda: number): number {
  const campo = (x * pl.rx + y * pl.ry) * pl.frequencia + pl.fase + onda
  return Math.abs(campo - Math.round(campo)) / pl.frequencia
}

/** A pedra da placa no ponto: o tom, as nuvens, os veios, o gasto do meio, a sujeira da beira, as marcas. */
function pintarPedra(p: number, lx: number, ly: number, gx: number, gy: number, uu: number, vv: number, f: Campos): number {
  const pl = PLACAS_DO_LADRILHO[p]
  const trocada = p === PLACA_TROCADA
  if (trocada) pintar(PEDRA_TROCADA)
  else {
    pintar(PEDRA_ESCURA)
    mesclar(PEDRA, pl.tom * 1.6)
    mesclar(PEDRA_MEIA, pl.tom - 0.55)
  }
  let k = (lerMapa(f.nuvem, uu, vv) * 0.07 + (lerMapa(f.manchinha, uu, vv) - 0.1) * 0.09) * (trocada ? 0.5 : 1)
  // Os veios: uma família por placa, torcida pelo ruído (deslocado por placa, para nenhuma repetir a vizinha).
  const onda = lerMapa(f.torcao, uu + p * 0.37, vv + p * 0.61) * 1.1
  const veio = veioEm(distanciaAoVeio(gx, gy, pl, onda)) * (trocada ? 0.4 : 1)
  if (veio > 0) mesclar(VEIO, veio * 0.5)
  const claro = veioEm(distanciaAoVeio(gy, -gx, pl, onda * 0.7 + 0.31) * 1.6) * 0.45
  if (claro > 0) mesclar(VEIO_CLARO, claro * 0.5)
  // O gasto do meio da placa: claro e liso onde mais se pisa, com a forma torta.
  const dx = lx - 1
  const dy = ly - 1
  const meio = Math.sqrt(dx * dx + dy * dy) + lerMapa(f.gasto, uu, vv) * 0.45
  const gasto = passoSuave(1.05, 0.2, meio) * pl.gasto
  if (gasto > 0) mesclar(PEDRA_GASTA, gasto * 0.26)
  // A sujeira da beira, rente ao latão, e a dos cantos onde quatro placas se encontram.
  const beira = Math.min(lx, LADO_DA_PLACA - lx, ly, LADO_DA_PLACA - ly)
  const cx = Math.min(lx, LADO_DA_PLACA - lx)
  const cy = Math.min(ly, LADO_DA_PLACA - ly)
  const canto = Math.sqrt(cx * cx + cy * cy)
  const suja = passoSuave(0.22, 0.02, beira) * (0.45 + 0.55 * passoSuave(-0.2, 0.4, lerMapa(f.sujeira, uu, vv)))
  mesclar(SUJEIRA, (suja * 0.32 + passoSuave(0.45, 0, canto) * 0.25) * (trocada ? 0.5 : 1))
  // As marcas: as manchas de água em anel, a trinca e as lascas.
  for (let i = 0; i < MANCHAS.length; i += 1) {
    const { x: mx, y: my, raio } = MANCHAS[i]
    const ex = gx - mx
    const ey = gy - my
    if (Math.abs(ex) > raio * 1.6 || Math.abs(ey) > raio * 1.6) continue
    const d = Math.sqrt(ex * ex + ey * ey) / raio + lerMapa(f.gasto, uu * 3, vv * 3) * 0.35
    mesclar(MANCHA, passoSuave(1.05, 0.5, d) * 0.3 + passoSuave(0.1, 0, Math.abs(d - 0.95)) * 0.4)
  }
  let trinca = 0
  for (const r of TRINCA_TRECHOS) trinca = Math.max(trinca, noRisco(r, gx, gy))
  if (trinca > 0) mesclar(TRINCA, trinca * 0.75)
  // O boleado da beira: acende do lado da luz e apaga do outro.
  const acesa = Math.max(passoSuave(BOLEADO, 0, lx - MEIA_JUNTA), passoSuave(BOLEADO, 0, ly - MEIA_JUNTA))
  const apagada = Math.max(passoSuave(BOLEADO, 0, LADO_DA_PLACA - lx - MEIA_JUNTA), passoSuave(BOLEADO, 0, LADO_DA_PLACA - ly - MEIA_JUNTA))
  k += acesa * BEIRA_ACESA - apagada * BEIRA_APAGADA
  k += (lerMapa(f.grao, uu, vv) - 0.5) * 0.035
  return k
}

/** A lasca no canto `qual` da placa: 1 dentro dela (com a beira torta), 0 fora. */
function lascaEm(p: number, lx: number, ly: number, uu: number, vv: number, f: Campos): number {
  for (let i = 0; i < LASCAS.length; i += 1) {
    const { placa, canto: qual, tamanho } = LASCAS[i]
    if (placa !== p) continue
    const ex = qual === 1 || qual === 3 ? LADO_DA_PLACA - lx : lx
    const ey = qual === 2 || qual === 3 ? LADO_DA_PLACA - ly : ly
    const torta = lerMapa(f.manchinha, uu * 2, vv * 2) * 0.08
    return passoSuave(tamanho + 0.012, tamanho - 0.012, ex + ey * 0.8 + torta)
  }
  return 0
}

/** O latão da junta: a tira abaulada (clara do lado da luz), o escurecido do tempo e o azinhavre. */
function pintarLatao(lx: number, ly: number, uu: number, vv: number, f: Campos): number {
  pintar(LATAO)
  const tempo = lerMapa(f.latao, uu, vv)
  mesclar(LATAO_ESCURO, passoSuave(-0.05, 0.45, tempo) * 0.7)
  mesclar(AZINHAVRE, passoSuave(0.42, 0.62, tempo) * 0.45)
  // Qual metade da tira: a do lado da luz é a que fica na placa à esquerda (ou em cima).
  const ladoDaLuz = Math.min(LADO_DA_PLACA - lx, LADO_DA_PLACA - ly) < Math.min(lx, ly)
  const doMeio = Math.min(lx, LADO_DA_PLACA - lx, ly, LADO_DA_PLACA - ly) / MEIA_JUNTA
  if (ladoDaLuz) mesclar(LATAO_CLARO, (1 - doMeio) * 0.55 + 0.15)
  return ladoDaLuz ? 0 : -0.12 * doMeio
}

/** A cor da placa de pedra creme no ponto (u, v) do ladrilho. */
export function texturaPlacaCreme(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const gx = naVolta(uu + DESLOCAMENTO / CASAS) * CASAS
  const gy = naVolta(vv + DESLOCAMENTO / CASAS) * CASAS
  const px = Math.min(PLACAS - 1, Math.floor(gx / LADO_DA_PLACA))
  const py = Math.min(PLACAS - 1, Math.floor(gy / LADO_DA_PLACA))
  const p = py * PLACAS + px
  const lx = gx - px * LADO_DA_PLACA
  const ly = gy - py * LADO_DA_PLACA
  const f = osCampos()
  const beira = Math.min(lx, LADO_DA_PLACA - lx, ly, LADO_DA_PLACA - ly)
  let k: number
  if (beira < MEIA_JUNTA) k = pintarLatao(lx, ly, uu, vv, f)
  else {
    k = pintarPedra(p, lx, ly, gx, gy, uu, vv, f)
    const lasca = lascaEm(p, lx, ly, uu, vv, f)
    if (lasca > 0) {
      // A lasca é funda: a pedra crua, mais escura, e a sombra da beira dela.
      mesclar(LASCA, lasca)
      k -= lasca * 0.08
    }
  }
  const luz = 1 + k
  return (canal(tr * luz) << 16) | (canal(tg * luz) << 8) | canal(tb * luz)
}
