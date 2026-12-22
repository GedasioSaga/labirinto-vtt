/**
 * FRANJA DE GRAMA (22/12/2026): a beirada de grama que debruça no barranco, vista de cima. Diz qual lado é o alto e tapa a
 * emenda da grama com a terra ou com a rocha. Como lê a 25% de zoom: uma borda verde mordida, de dentes desiguais, mais
 * escura do lado de fora.
 *
 * É um módulo de 1,2 casa, para riscar no modo Traço. Tem lado certo: sem giro, o alto fica em cima e os dentes caem para
 * baixo, com a beira no meio do quadro; quem risca para a direita põe o alto à esquerda da mão. As duas pontas acabam na
 * mesma altura em todos os desenhos, e os fios das pontas abrem para fora, para cobrir a cunha entre dois módulos na curva.
 * A de todo dia não tem marca forte, porque no traço o desenho se repete; o tufo que avança é outro carimbo, para pôr aqui
 * e ali por cima dela.
 *
 * De baixo para cima: a sombra na parede do barranco, os dentes escuros, a relva cheia e os fios da cor da grama. A sombra
 * é pintada aqui, só a dos dentes: a do programa, pela silhueta, riscava de escuro o lado cheio.
 *
 * O que não serviu: a relva com fio marcado (lia como cerca viva em cima da grama), dente por dente do mesmo tamanho (pente)
 * e a beira do lado de dentro cortada: ela some aos poucos para casar com qualquer grama.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { ateABeira } from './_capimETufos'
import { porFio, sombraDoFio, type Fio, type PoseDoFio, type TintaDoFio } from './_capimSecoEAlto'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.2
/** Em px, a partir do meio do carimbo: até onde vai a faixa de relva, o pé de um fio e a ponta dele. */
const MEIA = 0.565 * PX
const MEIA_DO_PE = MEIA - 3
const LONGE = 0.63 * PX

interface Cores {
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  readonly fundo: Rgb
  readonly ponta: Rgb
  readonly piso: Rgb
}

const VERDE: Cores = { escada: ['#2f5e37', '#3c7340', '#4f8c48', '#66a653', '#7dbf66', '#9bd37f'].map(rgb), fio: rgb('#d6ebb0'), fundo: rgb('#2c5233'), ponta: rgb('#b4d98c'), piso: PISO_DA_FOLHA }
const SECA: Cores = { escada: ['#5a5140', '#71664a', '#8a7d57', '#a39467', '#bdac78', '#d3c48e'].map(rgb), fio: rgb('#ece2b8'), fundo: rgb('#4a4133'), ponta: rgb('#e0d4a0'), piso: rgb('#3a2e22') }
/** Da raiz: a sombra, o corpo e o realce; e a terra que aparece no lugar ralo. */
const RAIZES: readonly Rgb[] = ['#7a5d46', '#a78864', '#ccb48c'].map(rgb)
const TERRA = rgb('#8a6a4c')

/** Uma camada da franja. Para baixo da beira as medidas são positivas, em casas. */
interface Camada {
  readonly mechas: number
  readonly fios: number
  /** De onde nascem: da mais de dentro à mais da beira. */
  readonly de: number
  readonly ate: number
  /** Até onde passam da beira: da mais curta à mais comprida. */
  readonly curta: number
  readonly comprida: number
  readonly largura: number
  /** Quanto a mecha abre no pé, em px. */
  readonly abre: number
  readonly tom: number
  readonly nasce: number
  /** Quanto o rumo e a ponta variam de uma mecha para outra. */
  readonly torce: number
  readonly gancho: number
  /** Quanto um fio se destaca do de baixo: os de dentro quase nada, para a relva fechar com a grama do chão. */
  readonly destaca: number
}

interface Jeito {
  readonly cores: Cores
  /** De baixo para cima; a primeira passa por baixo da relva. */
  readonly camadas: readonly Camada[]
  readonly raizes: number
}

/** Onde a franja avança (quanto > 0) ou recua, em frações da meia faixa. */
interface Calombo {
  readonly em: number
  readonly quanto: number
  readonly largo: number
}
interface Desenho {
  readonly calombos: readonly Calombo[]
  /** O tufo que avança: onde, e até quantas casas da beira. */
  readonly tufos?: readonly { readonly em: number; readonly ate: number }[]
  /** Onde a grama falhou e a terra aparece. */
  readonly falhas?: readonly { readonly em: number; readonly largo: number }[]
}

function suave(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  return x * x * (3 - 2 * x)
}

/** Quanto a franja falha em `t` (fração da meia faixa): 0 = cheia, 1 = só terra. */
function falha(d: Desenho, t: number): number {
  let f = 0
  for (const q of d.falhas ?? []) f = Math.max(f, Math.exp(-(((t - q.em) / q.largo) ** 4)))
  return f
}

/** Quanto a franja avança em `t`. As duas pontas acabam sempre na mesma altura. */
function avanco(d: Desenho, t: number): number {
  let a = 1
  for (const q of d.calombos) a += q.quanto * Math.exp(-(((t - q.em) / q.largo) ** 2))
  return Math.max(0.2, a + (0.7 - a) * suave((Math.abs(t) - 0.62) / 0.34))
}

/** Do desenho sem giro (`u` corre pela beira, `v` cai no barranco) para a cena. */
function virado(giro: number, u: number, v: number): readonly [number, number] {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [u * co - v * si, u * si + v * co]
}

/** A relva por baixo dos fios: cheia na beira, some para dentro da grama, nas duas pontas e na falha. */
function porRelva(c: ContextoDoCarimbo, cena: Cena, { cores }: Jeito, d: Desenho): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const topo = 0.24 * PX
  const labio = (u: number): number => 0.6 + 1.4 * ruido(u * 0.11 + c.semente * 7.3, 3.1)
  const forma: Forma = {
    b: [-MEIA - 2, -MEIA - 2, MEIA + 2, MEIA + 2],
    d: (x, y) => {
      const u = x * co + y * si
      const v = -x * si + y * co
      return Math.max(Math.abs(u) - MEIA, v - labio(u), -topo - v)
    },
  }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = x * co + y * si
    const v = -x * si + y * co
    const treme = ruido(u * 0.35, v * 0.35 + 9) * 3
    s[5] = suave((v + topo + treme) / (topo * 0.62)) * suave((MEIA - Math.abs(u) + treme) / 7) * (1 - suave(falha(d, u / MEIA) * 1.4 + treme * 0.06))
    // A beira cai: escurece um tom antes do lábio.
    const cai = suave((v + 4.5) / 6) * 0.6
    for (let i = 0; i < 3; i += 1) s[i] += (cores.escada[2][i] - s[i]) * cai
    s[3] += ruido(x * 0.22, y * 0.22) * 0.1 + ruido(x * 0.7, y * 0.7) * 0.05
  }
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: misturar(cores.escada[3], cores.escada[4], 0.7) }, { textura, bisel: 0, contorno: 0, semente: 1 }))
}

/** Põe um fio que nasce em (`u`, `v`) do desenho sem giro, sem deixar a ponta sair do quadro. */
function porNaBeira(c: ContextoDoCarimbo, cena: Cena, u: number, v: number, f: Omit<Fio, 'x' | 'y'>, tinta: (virada: number) => TintaDoFio, pose: PoseDoFio, sombra: number): void {
  const [x, y] = virado(c.giro, u, v)
  const rumo = f.rumo + c.giro
  const teto = ateABeira(x, y, rumo + Math.atan(f.gancho), LONGE) / Math.hypot(1, f.gancho)
  const pronto: Fio = { ...f, x, y, rumo, comprimento: Math.max(2.5, Math.min(f.comprimento, teto)) }
  if (sombra > 0) cena.sombras.push({ forma: sombraDoFio({ ...pronto, largura: f.largura * 2.4 }, 2, 5), z: 2, suave: 1.8, forca: sombra })
  porFio(c, cena, pronto, tinta(Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y), pose)
}

function tintaDe(cores: Cores, tom: number, destaca: number, nasce: number, deBaixo: boolean): TintaDoFio {
  const cor = tomDaEscada(cores.escada, tom)
  return { cor, fio: misturar(cor, cores.fio, 0.45), forcaDoFio: 0.4 * destaca, dobra: 0.1 * destaca, fundo: cores.fundo, pe: deBaixo ? 0.6 : 0, peCheio: 0.1, peFim: 0.6, nasce, ponta: { cor: cores.ponta, desde: 0.5, forca: deBaixo ? 0 : 0.25 } }
}

function porCamada(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, k: number, d: Desenho): void {
  const camada = jeito.camadas[k]
  const { destaca } = camada
  const sorte = sorteioDaPeca(c.semente, 5200 + k * 31)
  for (let m = 0; m < camada.mechas; m += 1) {
    const u0 = ((m + 0.5 + 0.8 * (sorte(m, 1) - 0.5)) / camada.mechas - 0.5) * 2 * MEIA * 0.97
    const t = u0 / MEIA
    if (sorte(m, 14) < falha(d, t) * 1.15) continue
    // Nas duas pontas a relva já sumiu: lá o pé dos dentes de baixo apareceria cortado.
    const nasce = Math.max(camada.nasce, 0.34 * suave((Math.abs(t) - 0.7) / 0.2))
    const v0 = (camada.de + (camada.ate - camada.de) * sorte(m, 2)) * PX
    const passa = (camada.curta + (camada.comprida - camada.curta) * sorte(m, 3) ** 1.8) * avanco(d, t) * PX
    // Para fora nas pontas: é o que cobre a cunha entre dois módulos na curva.
    const paraFora = -0.34 * Math.sign(t) * suave((Math.abs(t) - 0.3) / 0.7)
    const rumoDaMecha = Math.PI / 2 + paraFora + (sorte(m, 4) - 0.5) * camada.torce
    const gancho = (sorte(m, 5) - 0.5) * camada.gancho
    for (let i = 0; i < camada.fios; i += 1) {
      const n = m * 6 + i
      const lugar = camada.fios === 1 ? 0 : i / (camada.fios - 1) - 0.5
      // Os de fora entortam para o meio: a mecha acaba em ponta, e é ela o dente.
      const rumo = rumoDaMecha + lugar * 0.5 + (sorte(n, 6) - 0.5) * 0.16
      const v = v0 + (sorte(n, 7) - 0.5) * 2
      const comprimento = ((passa - v) * (1 - 0.7 * Math.abs(lugar) * sorte(n, 8))) / Math.max(0.6, Math.sin(rumo))
      porNaBeira(
        c,
        cena,
        Math.max(-MEIA_DO_PE, Math.min(MEIA_DO_PE, u0 + lugar * camada.abre)),
        v,
        { rumo, comprimento, largura: camada.largura * (0.8 + 0.4 * sorte(n, 9)), arco: (sorte(n, 10) - 0.5) * 0.1, gancho: gancho + (sorte(n, 11) - 0.5) * 0.1, pe: 0.8, fita: 0.75 },
        (virada) => tintaDe(jeito.cores, camada.tom + 0.6 * virada + ((sorte(m, 12) - 0.5) * 1.1 + (sorte(n, 13) - 0.5) * 0.6) * destaca, destaca, nasce, k === 0),
        { semente: k * 300 + n + 2, sombra: 0, contorno: 0.04 * destaca, bisel: 0.35 * destaca, projeta: 0.3 * destaca },
        k === 0 && i === Math.floor(camada.fios / 2) ? 0.24 : 0,
      )
    }
  }
}

/** Os fios do tufo que avança, em leque: os escuros e compridos por baixo da relva, os claros e curtos por cima dela. */
const FIOS_DO_TUFO = [17, 13]
function porTufos(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, d: Desenho, deBaixo: boolean): void {
  ;(d.tufos ?? []).forEach((tufo, q) => {
    const sorte = sorteioDaPeca(c.semente, 5700 + q * 17 + (deBaixo ? 0 : 7))
    const quantos = FIOS_DO_TUFO[deBaixo ? 0 : 1]
    const pende = (sorte(90, 1) - 0.5) * 0.5
    for (let i = 0; i < quantos; i += 1) {
      const lugar = (i + 0.5 + 0.9 * (sorte(i, 1) - 0.5)) / quantos - 0.5
      const nasce = deBaixo ? -0.05 : -0.13
      const alcance = (deBaixo ? tufo.ate : tufo.ate * 0.66) - nasce
      porNaBeira(
        c,
        cena,
        tufo.em * MEIA + lugar * 15 + (sorte(i, 2) - 0.5) * 5,
        (nasce + 0.09 * (sorte(i, 3) - 0.5)) * PX,
        {
          rumo: Math.PI / 2 - lugar * 1.35 + pende + (sorte(i, 4) - 0.5) * 0.3,
          comprimento: alcance * PX * (1 - 0.9 * lugar * lugar) * (0.68 + 0.36 * sorte(i, 5)),
          largura: 2 + 0.6 * sorte(i, 6),
          arco: (sorte(i, 7) - 0.5) * 0.16,
          gancho: -lugar * 0.4 + (sorte(i, 8) - 0.5) * 0.3,
          pe: 0.8,
          fita: 0.75,
        },
        (virada) => tintaDe(jeito.cores, (deBaixo ? 1.3 : 3.1) + 0.7 * virada + (sorte(i, 9) - 0.5) * 1.5, 1, deBaixo ? 0 : 0.5, deBaixo),
        { semente: 1300 + q * 80 + i + (deBaixo ? 0 : 40), sombra: 0, contorno: 0.04, bisel: 0.35, projeta: 0.32 },
        deBaixo && i % 3 === 1 ? 0.26 : 0,
      )
    }
    // A folha que se soltou, uma mão adiante do tufo.
    if (deBaixo) porNaBeira(c, cena, (tufo.em + 0.3 * (sorte(91, 1) - 0.5)) * MEIA, (tufo.ate + 0.07) * PX, { rumo: Math.PI * sorte(91, 2), comprimento: 0.11 * PX, largura: 2, arco: 0.12, gancho: 0, pe: 0.3, fita: 0.4 }, (virada) => tintaDe(jeito.cores, 2.6 + virada, 1, 0, false), { semente: 1290 + q, sombra: 0.2, alto: 0.5, solta: 0.5, contorno: 0.04, projeta: 0 }, 0)
  })
}

/** As raízes que ficaram no ar: a principal e dois fiapos dela, por baixo dos dentes. */
function porRaizes(c: ContextoDoCarimbo, cena: Cena, quantas: number): void {
  const sorte = sorteioDaPeca(c.semente, 5900)
  for (let i = 0; i < quantas; i += 1) {
    const u0 = ((i + 0.5 + 0.8 * (sorte(i, 1) - 0.5)) / quantas - 0.5) * 2 * MEIA * 0.84
    const comprimento = (0.24 + 0.26 * sorte(i, 2)) * PX
    const arco = (sorte(i, 3) - 0.5) * 0.36
    const rumo = Math.PI / 2 + (sorte(i, 4) - 0.5) * 0.7
    const cor = tomDaEscada(RAIZES, 0.3 + 1.7 * sorte(i, 5))
    const tinta: TintaDoFio = { cor, fio: misturar(cor, RAIZES[2], 0.6), forcaDoFio: 0.5, dobra: 0.16, fundo: RAIZES[0], pe: 0.5, peCheio: 0.1, peFim: 0.5 }
    const porUma = (n: number, u: number, v: number, f: Pick<Fio, 'rumo' | 'comprimento' | 'largura' | 'arco' | 'gancho'>): void =>
      porNaBeira(c, cena, u, v, { ...f, pe: 1, fita: 0.3 }, () => tinta, { semente: 1700 + i * 4 + n, sombra: 0, contorno: 0.08, bisel: 0.5, projeta: 0.3 }, n === 0 ? 0.26 : 0)
    // O S da raiz: a barriga para um lado, a ponta para o outro.
    porUma(0, u0, -1, { rumo, comprimento, largura: 2.3 + 0.9 * sorte(i, 6), arco, gancho: -arco * 1.8 })
    for (let q = 0; q < 2; q += 1) {
      const t = 0.3 + 0.3 * q + 0.1 * sorte(i, 20 + q)
      const lado = (sorte(i, 7) < 0.5 ? 1 : -1) * (q === 0 ? 1 : -1)
      const deLado = comprimento * (4 * arco * t * (1 - t) - arco * 1.8 * t * t * t)
      porUma(1 + q, u0 + Math.cos(rumo) * t * comprimento - Math.sin(rumo) * deLado, -1 + Math.sin(rumo) * t * comprimento + Math.cos(rumo) * deLado, { rumo: rumo + lado * (0.6 + 0.5 * sorte(i, 8 + q)), comprimento: comprimento * (0.34 + 0.2 * sorte(i, 10 + q)), largura: 1.5, arco: lado * 0.14, gancho: -lado * 0.2 })
    }
  }
}

/** A terra do lugar ralo: a mancha no lábio e os torrões que caíram dela. */
function porTerra(c: ContextoDoCarimbo, cena: Cena, d: Desenho): void {
  ;(d.falhas ?? []).forEach((q, k) => {
    const sorte = sorteioDaPeca(c.semente, 6100 + k * 13)
    const meia = q.largo * MEIA
    for (let i = 0; i < 4; i += 1) {
      const [x, y] = virado(c.giro, q.em * MEIA + (i / 3 - 0.5) * 1.5 * meia, -2.4 + (sorte(i, 1) - 0.5) * 3)
      const raio = meia * (0.42 + 0.2 * sorte(i, 2))
      cena.partes.push(c.peca(elipse(x, y, raio, raio * 0.8), { classe: 'liso', rgb: misturar(TERRA, RAIZES[0], 0.4 * sorte(i, 3)) }, { bisel: 0, contorno: 0, suave: 2.6, alfa: 0.8, semente: 1900 + k * 20 + i }))
    }
    for (let i = 0; i < 6; i += 1) {
      const [x, y] = virado(c.giro, q.em * MEIA + (sorte(i, 4) - 0.5) * 2.6 * meia, (0.02 + 0.16 * sorte(i, 5)) * PX)
      const raio = 1 + 1.3 * sorte(i, 6)
      const quinas = Array.from({ length: 5 }, (_, n): Ponto => {
        const a = ((n + 0.5 * sorte(i * 8 + n, 8)) / 5) * VOLTA
        const longe = raio * (0.7 + 0.4 * sorte(i * 8 + n, 9))
        return [x + Math.cos(a) * longe * 1.2, y + Math.sin(a) * longe]
      })
      const forma = poligono(quinas)
      cena.sombras.push({ forma, z: 1.2, suave: 0.8, forca: 0.24 })
      cena.partes.push(c.peca(forma, { classe: 'liso', rgb: misturar(TERRA, RAIZES[2], 0.7 * sorte(i, 7)) }, { bisel: 0.6, contorno: 0.08, semente: 1910 + k * 20 + i }))
    }
  })
}

export type FranjaPintada = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

function franja(id: string, nome: string, jeito: Jeito, desenhos: readonly Desenho[]): FranjaPintada {
  const pintado = carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = jeito.cores.piso
      const d = desenhos[c.semente % desenhos.length]
      if (jeito.raizes > 0) porRaizes(c, cena, jeito.raizes)
      porTerra(c, cena, d)
      porCamada(c, cena, jeito, 0, d)
      porTufos(c, cena, jeito, d, true)
      porRelva(c, cena, jeito, d)
      for (let k = 1; k < jeito.camadas.length; k += 1) porCamada(c, cena, jeito, k, d)
      porTufos(c, cena, jeito, d, false)
    },
  })
  // O módulo emenda no vizinho e segue o rumo da mão: escolher a franja liga o Traço.
  return { ...pintado, traco: { espaco: 0.8, emenda: true, rumo: true, preferido: true } }
}

const CALMOS: readonly Desenho[] = [
  { calombos: [{ em: -0.3, quanto: 0.4, largo: 0.2 }, { em: 0.25, quanto: -0.35, largo: 0.2 }] },
  { calombos: [{ em: 0.1, quanto: 0.5, largo: 0.16 }, { em: -0.45, quanto: -0.35, largo: 0.2 }] },
  { calombos: [{ em: 0.4, quanto: 0.4, largo: 0.2 }, { em: 0, quanto: -0.4, largo: 0.16 }] },
  { calombos: [{ em: -0.1, quanto: 0.35, largo: 0.3 }] },
  { calombos: [{ em: -0.5, quanto: 0.45, largo: 0.14 }, { em: 0.45, quanto: 0.4, largo: 0.14 }, { em: 0, quanto: -0.3, largo: 0.2 }] },
  { calombos: [{ em: 0.2, quanto: -0.45, largo: 0.2 }, { em: -0.25, quanto: 0.35, largo: 0.2 }] },
  { calombos: [{ em: 0.5, quanto: 0.5, largo: 0.18 }, { em: -0.2, quanto: 0.2, largo: 0.2 }] },
  { calombos: [{ em: 0, quanto: 0.45, largo: 0.12 }, { em: -0.4, quanto: 0.3, largo: 0.12 }, { em: 0.35, quanto: -0.35, largo: 0.16 }] },
]
/** Cada um com o tufo num lugar e de um tamanho. */
const COM_TUFO: readonly Desenho[] = [
  { calombos: CALMOS[0].calombos, tufos: [{ em: 0, ate: 0.44 }] },
  { calombos: CALMOS[1].calombos, tufos: [{ em: -0.32, ate: 0.38 }] },
  { calombos: CALMOS[2].calombos, tufos: [{ em: 0.3, ate: 0.42 }] },
  { calombos: CALMOS[5].calombos, tufos: [{ em: -0.36, ate: 0.32 }, { em: 0.26, ate: 0.42 }] },
  { calombos: CALMOS[3].calombos, tufos: [{ em: 0.12, ate: 0.46 }] },
  { calombos: CALMOS[4].calombos, tufos: [{ em: -0.1, ate: 0.36 }] },
  { calombos: CALMOS[6].calombos, tufos: [{ em: -0.24, ate: 0.44 }, { em: 0.38, ate: 0.3 }] },
  { calombos: CALMOS[7].calombos, tufos: [{ em: 0.22, ate: 0.38 }] },
]
const RALOS: readonly Desenho[] = [
  { calombos: [], falhas: [{ em: -0.1, largo: 0.24 }] },
  { calombos: [], falhas: [{ em: -0.42, largo: 0.16 }, { em: 0.3, largo: 0.2 }] },
  { calombos: [], falhas: [{ em: 0.2, largo: 0.28 }] },
  { calombos: [], falhas: [{ em: -0.36, largo: 0.24 }, { em: 0.44, largo: 0.12 }] },
  { calombos: [], falhas: [{ em: 0.05, largo: 0.16 }] },
  { calombos: [], falhas: [{ em: 0.42, largo: 0.2 }, { em: -0.12, largo: 0.12 }] },
  { calombos: [], falhas: [{ em: -0.26, largo: 0.3 }] },
  { calombos: [], falhas: [{ em: -0.48, largo: 0.12 }, { em: 0, largo: 0.12 }, { em: 0.46, largo: 0.12 }] },
]

const RELVA_DE_CIMA: Camada = { mechas: 26, fios: 2, de: -0.26, ate: -0.06, curta: -0.05, comprida: 0.12, largura: 1.8, abre: 3, tom: 3.8, nasce: 0.6, torce: 1, gancho: 0.5, destaca: 0.4 }
const MIUDA: Jeito = {
  cores: VERDE,
  raizes: 0,
  camadas: [
    { mechas: 13, fios: 4, de: -0.08, ate: 0, curta: 0.11, comprida: 0.4, largura: 2.1, abre: 5.5, tom: 1.1, nasce: 0, torce: 0.7, gancho: 0.4, destaca: 1 },
    { mechas: 14, fios: 3, de: -0.12, ate: -0.03, curta: 0.06, comprida: 0.25, largura: 2, abre: 4.5, tom: 2.7, nasce: 0.45, torce: 0.7, gancho: 0.4, destaca: 0.8 },
    RELVA_DE_CIMA,
  ],
}
const COMPRIDA: Jeito = {
  cores: VERDE,
  raizes: 0,
  camadas: [
    { mechas: 11, fios: 5, de: -0.08, ate: 0, curta: 0.22, comprida: 0.52, largura: 2, abre: 6.5, tom: 1.1, nasce: 0, torce: 0.8, gancho: 0.8, destaca: 1 },
    { mechas: 12, fios: 4, de: -0.14, ate: -0.03, curta: 0.12, comprida: 0.38, largura: 1.9, abre: 5.5, tom: 2.6, nasce: 0.35, torce: 0.8, gancho: 0.8, destaca: 0.85 },
    { ...RELVA_DE_CIMA, comprida: 0.2, gancho: 0.7 },
  ],
}

export const carimbo = franja('franja-de-grama', 'Franja de grama', MIUDA, CALMOS)
/** De lâmina comprida, que cai: o barranco alto e o mato sem cuidado. */
export const comprida = franja('franja-de-grama-comprida', 'Franja comprida', COMPRIDA, CALMOS)
/** Com o tufo que avança e a folha solta: aqui e ali, por cima da de todo dia. */
export const comTufo = franja('franja-de-grama-tufo', 'Franja com tufo', MIUDA, COM_TUFO)
/** Rala, com a terra aparecendo: a beira pisada. */
export const rala = franja('franja-de-grama-rala', 'Franja rala', MIUDA, RALOS)
/** Com as raízes no ar: o barranco que desabou faz pouco. */
export const raiz = franja('franja-de-grama-raiz', 'Franja com raízes', { ...MIUDA, raizes: 7 }, CALMOS)
/** A mesma beirada no campo morto. */
export const seca = franja('franja-de-grama-seca', 'Franja de grama seca', { ...COMPRIDA, cores: SECA }, CALMOS)

export const paleta: readonly Rgb[] = [...[VERDE, SECA].flatMap((t) => [...t.escada, t.fio, t.ponta]), ...RAIZES, TERRA]
