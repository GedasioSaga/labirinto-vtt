/**
 * TEIA DE CANTO (22/12/2026): um quarto de teia preso numa quina de parede, visto de cima. Como lê a 25% de zoom: um
 * leque de fios claros saindo do canto. A teia que já existe (`teiaDeAranha.ts`, um móvel) é a roda inteira, que só
 * cabe no meio do vão.
 *
 * O ponto de saída fica no canto exato do quadro nos giros de 90 graus, para encaixar na quina de dois lados; nos giros
 * do meio (45, 135...) fica no meio do lado e a teia abre para os dois lados, para a parede reta. Os fios somem na
 * ponta. No piso claro o fio branco some, então cada um tem a sombra fina dele, e um véu de pó fecha o canto.
 *
 * São três fichas do mesmo desenho: a de sempre (7 a 9 fios), a gasta (os arcos partidos e, na velha, o fio frouxo e
 * peludo de pó) e a miúda, de mesa e caixote. A gasta é ficha própria porque girar troca o desenho: com as rasgadas
 * entre os oito, o canto de baixo só tinha teia rasgada. A miúda tem menos fios, e não os mesmos fios menores:
 * encolhida, a grande virava uma mancha. O fio velho aberto em três na ponta lia como galho seco: quem envelhece a teia
 * é a lanugem curta, as voltas caídas e os retalhos de pó.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import { fioFrouxo, FIO_DA_TEIA, ESCURO_DA_SEDA, formaDaTrama, lanugem, pingo, pontaSolta, SEDA, tecerTrama, texturaDaTrama, VEU_DA_TEIA, type FioDeTeia } from '../../texturas/meioTermo/moveis/apoioDasTeias'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Meia grossura dos fios que saem do canto e das voltas (px): 0,025 casa e um pouco menos. Mais finos, sumiam na mesa. */
const MEIA_DO_RAIO = 0.7
const MEIA_DA_VOLTA = 0.5
const FORCA_NO_CANTO = 0.92
const FORCA_NA_PONTA = 0.42
const VEU_NO_CANTO = 0.44
/** A sombra do fio, mais forte que a dos móveis: é ela que mostra a teia na pedra clara, no tamanho de mesa. */
const FORCA_DA_SOMBRA = 0.6
const FORCA_DO_RETALHO = 0.17

/** Uma teia: quantos fios, em que alturas ficam as voltas (frações do fio) e o quanto o tempo a estragou. */
interface Receita {
  readonly fios: number
  readonly voltas: readonly number[]
  /** A chance de cada volta ter rompido. */
  readonly rompidas: number
  /** Os vãos fechados por um retalho de pó: [o vão, a volta de baixo]. */
  readonly retalhos?: readonly (readonly [number, number])[]
  /** Os fios que partiram no meio do caminho. */
  readonly partidos?: readonly number[]
  /** O fio frouxo e peludo, com as voltas caídas. */
  readonly velha?: true
}

const INTEIRAS: readonly Receita[] = [
  { fios: 7, voltas: [0.17, 0.31, 0.47, 0.66], rompidas: 0.06, retalhos: [[1, 1], [3, 0]] },
  { fios: 8, voltas: [0.2, 0.37, 0.57, 0.76], rompidas: 0.06, retalhos: [[2, 1], [5, 0]] },
  { fios: 9, voltas: [0.12, 0.22, 0.34, 0.47, 0.62, 0.79], rompidas: 0.07, retalhos: [[2, 2], [5, 3], [3, 1]] },
  { fios: 9, voltas: [0.16, 0.29, 0.44, 0.6, 0.78], rompidas: 0.08, retalhos: [[4, 1], [6, 2]] },
  { fios: 7, voltas: [0.18, 0.33, 0.51, 0.7], rompidas: 0.06, retalhos: [[2, 1], [4, 0]] },
  { fios: 8, voltas: [0.18, 0.35, 0.54, 0.75], rompidas: 0.07, retalhos: [[1, 0], [4, 1]] },
  { fios: 9, voltas: [0.13, 0.24, 0.37, 0.52, 0.7], rompidas: 0.06, retalhos: [[3, 2], [6, 1], [1, 1]] },
  { fios: 9, voltas: [0.15, 0.27, 0.41, 0.57, 0.75], rompidas: 0.08, retalhos: [[2, 1], [5, 2]] },
]
const GASTAS: readonly Receita[] = [
  { fios: 7, voltas: [0.18, 0.33, 0.51, 0.7], rompidas: 0.42, partidos: [3], retalhos: [[1, 0]] },
  { fios: 8, voltas: [0.18, 0.35, 0.54, 0.75], rompidas: 0.4, partidos: [5], retalhos: [[2, 0]] },
  { fios: 7, voltas: [0.2, 0.36, 0.54, 0.73], rompidas: 0.16, velha: true, retalhos: [[1, 0], [2, 1], [4, 0], [3, 2]] },
  { fios: 8, voltas: [0.2, 0.37, 0.56, 0.75], rompidas: 0.16, velha: true, retalhos: [[2, 0], [3, 1], [5, 0], [4, 2]] },
  { fios: 8, voltas: [0.16, 0.31, 0.48, 0.67], rompidas: 0.4, partidos: [2, 6], retalhos: [[4, 1]] },
  { fios: 8, voltas: [0.2, 0.38, 0.6], rompidas: 0.42, partidos: [3], retalhos: [[5, 0]] },
  { fios: 8, voltas: [0.18, 0.34, 0.52, 0.72], rompidas: 0.16, velha: true, retalhos: [[1, 1], [3, 0], [5, 1], [4, 2]] },
  { fios: 7, voltas: [0.22, 0.4, 0.58, 0.76], rompidas: 0.16, velha: true, retalhos: [[0, 0], [2, 0], [3, 1], [4, 2]] },
]
const MIUDAS: readonly Receita[] = [
  { fios: 5, voltas: [0.3, 0.6], rompidas: 0 },
  { fios: 6, voltas: [0.34, 0.66], rompidas: 0 },
  { fios: 5, voltas: [0.26, 0.48, 0.74], rompidas: 0.08 },
  { fios: 6, voltas: [0.36, 0.7], rompidas: 0.1 },
  { fios: 5, voltas: [0.34, 0.66], rompidas: 0.1 },
  { fios: 6, voltas: [0.3, 0.6], rompidas: 0 },
  { fios: 5, voltas: [0.3, 0.52, 0.76], rompidas: 0 },
  { fios: 6, voltas: [0.32, 0.64], rompidas: 0.1 },
]

/** Um fio que sai do canto: o rumo, o comprimento, o quanto treme (px) e até onde vai (1 = inteiro). */
interface Raio {
  readonly rumo: number
  readonly comprido: number
  readonly treme: number
  readonly semente: number
  readonly vai: number
}

interface Leque {
  /** O ponto de saída dos fios. */
  readonly ox: number
  readonly oy: number
  readonly raios: readonly Raio[]
}

function abrirLeque(receita: Receita, meio: number, giro: number, semente: number): Leque {
  const sorte = (i: number, k: number): number => hash(i, k, 7300 + semente)
  const naQuina = semente % 2 === 0
  // O meio do leque, sem giro, vai do canto de cima à esquerda para dentro (45 graus).
  const paraDentro = Math.PI / 4 + giro
  const longe = naQuina ? Math.SQRT2 : 1
  const abre = naQuina ? Math.PI / 2 - 0.1 : Math.PI * 0.8
  const n = receita.fios
  const raios = Array.from({ length: n }, (_, i): Raio => {
    const naPonta = i === 0 || i === n - 1
    const passo = i / (n - 1) - 0.5
    return {
      rumo: paraDentro + (passo + (naPonta ? 0 : (sorte(i, 1) - 0.5) * (0.5 / n))) * abre,
      // O fio que corre rente à parede vai mais longe; os do meio param antes.
      comprido: meio * (naQuina ? 2 : 1.35) * (naPonta ? 0.94 : 0.7 + 0.24 * sorte(i, 2)),
      treme: receita.velha === true ? 3.2 : 1.1,
      semente: i + semente * 11,
      vai: receita.partidos?.includes(i) === true ? 0.52 + 0.14 * sorte(i, 4) : receita.velha === true && !naPonta ? 0.8 + 0.1 * sorte(i, 4) : 1,
    }
  })
  return { ox: -Math.cos(paraDentro) * longe * meio, oy: -Math.sin(paraDentro) * longe * meio, raios }
}

/** O ponto do fio na altura `ate` (fração do comprimento). */
function noRaio(leque: Leque, r: Raio, ate: number): Ponto {
  const ao = r.comprido * ate
  const co = Math.cos(r.rumo)
  const si = Math.sin(r.rumo)
  // Junto do canto os fios não tremem: saem todos do mesmo ponto.
  const lado = ruido(ao * 0.11 + r.semente * 7.3, r.semente * 3.1) * r.treme * Math.min(1, ao / 12)
  return [leque.ox + co * ao - si * lado, leque.oy + si * ao + co * lado]
}

function forcaEm(ate: number): number {
  return FORCA_NO_CANTO + (FORCA_NA_PONTA - FORCA_NO_CANTO) * Math.min(1, ate)
}

const PASSOS_DO_RAIO = 9

function fiosDoCanto(leque: Leque, velha: boolean): FioDeTeia[] {
  return leque.raios.flatMap((r, i) => {
    const pontos = Array.from({ length: PASSOS_DO_RAIO + 1 }, (_, k): Ponto => noRaio(leque, r, (r.vai * k) / PASSOS_DO_RAIO))
    const fio: FioDeTeia = { pontos, meia: MEIA_DO_RAIO, forca: (t) => forcaEm(t * r.vai) }
    if (velha) return [fio, ...lanugem(pontos.slice(1), 90 + r.semente)]
    if (r.vai === 1) return [fio]
    const solta = pontaSolta(pontos[pontos.length - 1], r.rumo, r.comprido * 0.17, i % 2 === 0 ? 2.6 : -2.6)
    return [fio, { pontos: solta, meia: 0.55, forca: (t: number) => 0.64 - 0.2 * t }]
  })
}

/** As voltas entre um fio e o seguinte: a inteira faz barriga para o canto, a rompida fica pendurada de um lado só. */
function voltasDaTeia(leque: Leque, receita: Receita, semente: number): { fios: FioDeTeia[]; retalhos: Ponto[][] } {
  const fios: FioDeTeia[] = []
  const retalhos: Ponto[][] = []
  const funda = receita.velha === true ? 1.7 : 1
  leque.raios.slice(0, -1).forEach((r, i) => {
    const seguinte = leque.raios[i + 1]
    const meioDoVao = (r.rumo + seguinte.rumo) / 2
    const cordas = receita.voltas.map((altura, v): Ponto[] => {
      const treme = (k: number): number => altura + (hash(k, v, 7310 + semente) - 0.5) * 0.05
      const a = noRaio(leque, r, treme(i))
      const b = noRaio(leque, seguinte, treme(i + 1))
      const barriga = (0.1 + 0.09 * hash(i, v, 7320 + semente)) * funda * (seguinte.rumo - r.rumo) * Math.min(r.comprido, seguinte.comprido) * altura
      return fioFrouxo(a, b, -Math.cos(meioDoVao) * barriga, -Math.sin(meioDoVao) * barriga)
    })
    cordas.forEach((corda, v) => {
      const altura = receita.voltas[v]
      if (altura > Math.min(r.vai, seguinte.vai)) return
      const a = corda[0]
      const b = corda[corda.length - 1]
      const forca = forcaEm(altura + 0.08)
      fios.push(pingo(a[0], a[1], 0.92, forca), pingo(b[0], b[1], 0.92, forca))
      if (hash(i * 11 + v, 3, 7300 + semente) >= receita.rompidas) fios.push({ pontos: corda, meia: MEIA_DA_VOLTA, forca })
      else fios.push({ pontos: pontaSolta(a, Math.atan2(b[1] - a[1], b[0] - a[0]) + 0.25, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.42, 1.5, 5), meia: MEIA_DA_VOLTA, forca })
    })
    for (const [vao, v] of receita.retalhos ?? []) if (vao === i && v + 1 < cordas.length) retalhos.push([...cordas[v], ...[...cordas[v + 1]].reverse()])
  })
  return { fios, retalhos }
}

function montar(receitas: readonly Receita[], casas: number, c: ContextoDoCarimbo, cena: Cena): void {
  const meio = (casas * 56) / 2
  const receita = receitas[c.semente % receitas.length]
  const leque = abrirLeque(receita, meio, c.giro, c.semente)
  const { fios, retalhos } = voltasDaTeia(leque, receita, c.semente)
  const trama = tecerTrama([...fiosDoCanto(leque, receita.velha === true), ...fios])
  const alcanceDoVeu = meio * 1.05
  const veu = (x: number, y: number): number => {
    const r = Math.hypot(x - leque.ox, y - leque.oy) / alcanceDoVeu
    if (r >= 1) return 0
    return (1 - r) * (1 - r) * VEU_NO_CANTO * Math.min(1, Math.max(0, 0.55 + ruido(x * 0.1 + c.semente * 9.7, y * 0.1) * 1.5))
  }
  cena.corDoPiso = ESCURO_DA_SEDA
  for (const [i, pontos] of retalhos.entries()) {
    cena.partes.push(c.peca(poligono(pontos), SEDA, { bisel: 0, contorno: 0, alfa: FORCA_DO_RETALHO * (receita.velha === true ? 1.5 : 1), suave: 0.8, semente: 2 + i }))
  }
  cena.partes.push(c.peca(formaDaTrama(trama, [-meio, -meio, meio, meio], veu), SEDA, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDaTrama({ trama, veu, forcaDaSombra: FORCA_DA_SOMBRA }), semente: 1 }))
}

function teia(id: string, nome: string, casas: number, receitas: readonly Receita[]): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(receitas, casas, c, cena) })
}

export const carimbo = teia('teia-de-canto', 'Teia de canto', 1.2, INTEIRAS)
/** A mesma teia com os arcos partidos ou o fio velho e peludo, para o canto que ninguém visita há anos. */
export const gasta = teia('teia-de-canto-gasta', 'Teia de canto rasgada', 1.2, GASTAS)
/** Para a quina da mesa, do caixote e da estante. */
export const miuda = teia('teia-de-canto-miuda', 'Teia miúda', 0.6, MIUDAS)

export const paleta: readonly Rgb[] = [FIO_DA_TEIA, VEU_DA_TEIA]
