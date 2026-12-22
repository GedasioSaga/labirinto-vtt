/**
 * HERA SOBRE O MURO (22/12/2026): o cacho de hera que sobe no topo da parede e cai para o chão, visto de cima. Quebra a
 * linha reta do muro e diz que o lugar é velho. Como lê a 25% de zoom: uma mancha verde-funda atravessada na parede, de
 * beira em pontas, com três ou quatro fios de folhas que escorrem para o chão.
 *
 * Tem lado certo: sem giro, a parede fica em cima e o chão embaixo, com a face da parede no meio do quadro. O cacho é um
 * monte comprido: a crista corre pelo topo do muro, dela saem hastes para os dois lados, e cada folha aponta para longe da
 * crista. As de perto da crista vão por cima e são as claras.
 *
 * O que não serviu: um fundo escuro pintado em mancha por baixo das folhas, que aparecia na beira como buraco; folha
 * grande enfileirada do lado do muro, que lia como coroa; e luz tirada só da posição da folha, que fazia do cacho uma bola
 * clara de um lado e escura do outro. A luz vem em clarões, como numa copa, e o escuro é folha.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { folhasDaHaste, haste, PETROLEO_DA_HERA, porHaste, porHera, SECA_DA_HERA, tonsDaHera, VERDE_DA_HERA, type CoresDaHera, type FolhaDeHera, type MedidasDaHaste } from './_hera'
import { mancha, type Lobulo } from './_matoRasteiro'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Um lado do cacho: quantas hastes saem da crista, e a mais curta e a mais comprida (px). */
interface Lado {
  readonly hastes: number
  readonly curta: number
  readonly comprida: number
}

interface Jeito {
  readonly casas: number
  readonly cores: CoresDaHera
  /** Meio comprimento da crista e a altura dela (px): negativa = para dentro da parede. */
  readonly meia: number
  readonly crista: number
  readonly chao: Lado
  readonly parede: Lado
  /** Quanto as hastes das pontas da crista encolhem: 0 = a faixa corre toda igual. */
  readonly encolhe: number
  /** Hastes que correm pela parede, em cada ponta da crista, e o comprimento da maior (px). */
  readonly ladeiras: { readonly quantas: number; readonly comprida: number }
  /** O comprimento da folha no monte e na ponta da haste (px), e o vão entre duas. */
  readonly folha: readonly [number, number]
  readonly vao: readonly [number, number]
  /** Folhas grandes e escuras por baixo de tudo, e as soltas por cima da crista. */
  readonly deBaixo: number
  readonly deCima: number
  /** Meia altura do monte (px): por onde as folhas de cima se espalham. */
  readonly corpo: number
  /** Quanto o monte desce pelo chão no meio da crista (px); 0 = fica só no muro. */
  readonly barriga: number
}

/** Uma folha com o lugar dela na pilha: 0 = rente ao chão, 1 = no alto do monte. */
interface NaPilha {
  readonly folha: FolhaDeHera
  readonly alto: number
  readonly ponta: number
}

/** As hastes de um lado: vizinhas têm tamanho parecido, então a beira sai em línguas, e não em franja. */
function hastesDoLado(j: Jeito, lado: Lado, paraBaixo: boolean, semente: number): MedidasDaHaste[] {
  const sorte = sorteioDaPeca(semente, paraBaixo ? 12100 : 12200)
  return Array.from({ length: lado.hastes }, (_, i): MedidasDaHaste => {
    const t = ((i + 0.5 + (sorte(i, 1) - 0.5) * 0.9) / lado.hastes) * 2 - 1
    const lingua = Math.min(1, Math.max(0, 0.45 + 2.2 * ruido(t * 2.4 + semente * 5.3, paraBaixo ? 1.7 : 9.2)))
    const folego = 0.75 * lingua + 0.25 * sorte(i, 2)
    const abre = t * (0.2 + j.encolhe) + (sorte(i, 3) - 0.5) * 0.7
    return {
      x: t * j.meia,
      y: j.crista + (sorte(i, 4) - 0.5) * 5 + (paraBaixo ? j.barriga * (1 - t * t) * sorte(i, 6) : 0),
      rumo: paraBaixo ? Math.PI / 2 - abre : -Math.PI / 2 + abre,
      comprimento: (lado.curta + (lado.comprida - lado.curta) * folego) * (1 - j.encolhe * t * t),
      vira: (sorte(i, 5) - 0.5) * 0.9,
      treme: 0.7,
      numero: semente * 60 + i + (paraBaixo ? 0 : 30),
    }
  })
}

/** As que correm pela parede, em cada ponta. */
function ladeiras(j: Jeito, semente: number): MedidasDaHaste[] {
  const sorte = sorteioDaPeca(semente, 12300)
  const { quantas, comprida } = j.ladeiras
  return [-1, 1].flatMap((lado) =>
    Array.from({ length: quantas }, (_, i): MedidasDaHaste => {
      const n = i * 2 + (lado > 0 ? 1 : 0)
      return { x: lado * j.meia * 0.9, y: j.crista + (i - 0.5 * (quantas - 1)) * 7 + (sorte(n, 1) - 0.5) * 5, rumo: (lado > 0 ? 0 : Math.PI) + (sorte(n, 2) - 0.5) * 0.9, comprimento: comprida * (0.6 + 0.4 * sorte(n, 3)), vira: (sorte(n, 4) - 0.5) * 1, treme: 0.6, numero: semente * 60 + 50 + n }
    }),
  )
}

/** O escuro por baixo do monte: a sombra que ele joga na parede e o fundo entre as folhas. */
function porFundo(c: ContextoDoCarimbo, cena: Cena, j: Jeito, gira: (x: number, y: number) => Ponto): void {
  const sorte = sorteioDaPeca(c.semente, 12400)
  const colunas = Math.max(2, Math.round((j.meia * 2) / 10))
  const filas = 1 + Math.round(j.barriga / 11)
  const lobulos = Array.from({ length: colunas * filas }, (_, i): Lobulo => {
    const t = (((i % colunas) + 0.5) / colunas) * 2 - 1
    const desce = filas > 1 ? (Math.floor(i / colunas) / (filas - 1)) * j.barriga * (1 - t * t) : 0
    const [x, y] = gira(t * j.meia * 0.92, j.crista + desce + (sorte(i, 1) - 0.5) * 4)
    return { x, y, raio: j.corpo * (0.6 + 0.2 * sorte(i, 2)) }
  })
  const forma = mancha(lobulos, [], { semente: 12450 + c.semente, liga: 8, torta: 3, onda: 7 })
  cena.sombras.push({ forma, z: 6, suave: 3.4, forca: 0.3 })
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: misturar(j.cores.escada[0], [0, 0, 0], 0.12) }, { bisel: 0, contorno: 0, semente: 1 }))
}

function montar(c: ContextoDoCarimbo, cena: Cena, j: Jeito): void {
  cena.corDoPiso = PISO_DA_FOLHA
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const gira = (x: number, y: number): Ponto => [x * co - y * si, x * si + y * co]
  porFundo(c, cena, j, gira)
  const pilha: NaPilha[] = []
  /** Folha solta no monte: `t` de -1 a 1 no comprimento, `y` a partir da crista, `desce` de 0 a 1 na barriga. */
  const noMonte = (n: number, t: number, y: number, desce: number, rumo: number, comprimento: number, alto: number): void => {
    const [px, py] = gira(t * j.meia, j.crista + y + j.barriga * (1 - t * t) * desce)
    pilha.push({ folha: { feitio: 'tres', x: px, y: py, rumo: c.giro + rumo, comprimento, semente: 9000 + n }, alto, ponta: 0 })
  }
  const baixas = sorteioDaPeca(c.semente, 12700)
  for (let i = 0; i < j.deBaixo; i += 1) {
    const t = ((i + baixas(i, 1)) / j.deBaixo) * 2 - 1
    const lado = i % 2 === 0 ? 1 : -1
    noMonte(i, t, lado * j.corpo * (0.1 + 0.4 * baixas(i, 2)), baixas(i, 6), lado * (Math.PI / 2 - t * 0.7 * lado) + (baixas(i, 3) - 0.5) * 2.4, j.folha[0] * (0.95 + 0.25 * baixas(i, 4)), -0.1 - 0.1 * baixas(i, 5))
  }
  const medidas = [...hastesDoLado(j, j.chao, true, c.semente), ...hastesDoLado(j, j.parede, false, c.semente), ...ladeiras(j, c.semente)]
  medidas.forEach((m, n) => {
    const sorte = sorteioDaPeca(c.semente, 12500 + n)
    const [x, y] = gira(m.x, m.y)
    const h = haste({ ...m, x, y, rumo: m.rumo + c.giro })
    porHaste(c, cena, h, j.cores.haste, 0.62, 5 + n)
    const levanta = 0.3 * sorte(0, 1)
    for (const { folha, ponta } of folhasDaHaste(h, { feitio: 'tres', vao: j.vao, tamanho: j.folha, abre: 0.95, semente: c.semente * 70 + n })) {
      pilha.push({ folha, ponta, alto: (1 - ponta) * 0.62 + levanta })
    }
  })
  const altas = sorteioDaPeca(c.semente, 12600)
  for (let i = 0; i < j.deCima; i += 1) {
    const t = ((i + altas(i, 1)) / j.deCima) * 2 - 1
    const desce = j.barriga > 0 ? altas(i, 6) : 0
    noMonte(100 + i, t * 0.96, (altas(i, 2) - 0.45) * 1.5 * j.corpo, desce, Math.PI / 2 + (altas(i, 3) - 0.5) * VOLTA * 0.62, j.folha[0] * (0.84 + 0.42 * altas(i, 4)), 0.92 + 0.28 * altas(i, 5) - 0.25 * desce)
  }
  pilha.sort((a, b) => a.alto - b.alto)
  const alcance = (j.casas * 56) / 2
  for (const { folha, alto, ponta } of pilha) {
    const luz = (folha.x * LUZ_X + folha.y * LUZ_Y) / alcance
    const daVirada = Math.cos(folha.rumo) * LUZ_X + Math.sin(folha.rumo) * LUZ_Y
    // Clarões de um terço de casa: sem eles a massa lia como uma bola só, clara de um lado e escura do outro.
    const clarao = ruido(folha.x * 0.07 + c.semente * 3.3, folha.y * 0.07 + 7)
    const tom = 0.35 + 3.8 * alto + 0.55 * luz + 2.2 * clarao + 0.5 * daVirada
    porHera(c, cena, folha, tonsDaHera(j.cores, Math.round(tom * 2) / 2, ponta > 0.75 ? (ponta - 0.75) * 2.4 : 0), { fio: 0.55, alto: 1.5 + 1.5 * Math.max(0, alto) })
  }
}

function hera(id: string, nome: string, j: Jeito): CarimboPintado {
  return carimboPintado({ id, nome, casas: j.casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, j) })
}

const CACHO: Jeito = { casas: 1.8, cores: VERDE_DA_HERA, meia: 30, crista: -9, chao: { hastes: 12, curta: 11, comprida: 45 }, parede: { hastes: 9, curta: 6, comprida: 17 }, encolhe: 0.4, ladeiras: { quantas: 1, comprida: 15 }, folha: [9.8, 5.6], vao: [4, 5.4], deBaixo: 12, deCima: 18, corpo: 11, barriga: 0 }

export const carimbo = hera('hera-em-cacho', 'Hera sobre o muro', CACHO)
/** O punhado redondo, para canto de muro, telhado, viga e alto de rocha. */
export const tufo = hera('hera-em-cacho-tufo', 'Tufo de hera', { ...CACHO, casas: 1.2, meia: 9, crista: 0, chao: { hastes: 7, curta: 12, comprida: 25 }, parede: { hastes: 7, curta: 12, comprida: 25 }, encolhe: 0.15, ladeiras: { quantas: 3, comprida: 18 }, deBaixo: 8, deCima: 9 })
/** Poucas folhas no monte e fios compridos, com a haste à vista: a hera que começa a tomar o muro. */
export const pontas = hera('hera-em-cacho-pontas', 'Hera de pontas soltas', { ...CACHO, meia: 22, chao: { hastes: 7, curta: 18, comprida: 50 }, parede: { hastes: 5, curta: 8, comprida: 20 }, encolhe: 0.25, ladeiras: { quantas: 2, comprida: 24 }, vao: [4.6, 7.2], deBaixo: 7, deCima: 9, corpo: 8 })
/** A que já tomou o chão: a parede fica quase meia casa acima do meio do quadro, e o resto é tapete. */
export const noPiso = hera('hera-em-cacho-no-piso', 'Hera que invade o piso', { ...CACHO, casas: 2.6, meia: 42, crista: -36, chao: { hastes: 20, curta: 12, comprida: 54 }, parede: { hastes: 9, curta: 4, comprida: 25 }, ladeiras: { quantas: 2, comprida: 17 }, vao: [4.4, 5.6], deBaixo: 30, deCima: 44, corpo: 12, barriga: 48 })
export const petroleo = hera('hera-em-cacho-petroleo', 'Hera azulada sobre o muro', { ...CACHO, cores: PETROLEO_DA_HERA })
export const seca = hera('hera-em-cacho-seca', 'Hera seca sobre o muro', { ...CACHO, cores: SECA_DA_HERA })

export type HeraEmFaixa = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>
/** A faixa: a mesma altura de ponta a ponta, para um módulo entrar no outro quando o mestre risca o muro. */
export const faixa: HeraEmFaixa = {
  ...hera('hera-em-cacho-faixa', 'Faixa de hera no muro', { ...CACHO, casas: 2, meia: 42, chao: { hastes: 17, curta: 13, comprida: 27 }, parede: { hastes: 13, curta: 5, comprida: 11 }, encolhe: 0.1, ladeiras: { quantas: 1, comprida: 7 }, deBaixo: 16, deCima: 24, corpo: 9 }),
  traco: { espaco: 0.8, emenda: true, rumo: true, preferido: true },
}

export const paleta: readonly Rgb[] = [VERDE_DA_HERA, PETROLEO_DA_HERA, SECA_DA_HERA].flatMap((c) => [...c.escada, c.fio, c.nova, c.haste])
