/**
 * O PLANO DA CIDADE PRONTA (P35): o que as três plantas têm em comum. As partes de uma planta, o tamanho do terreno para as casas
 * pedidas, as coroas, os bairros e a beira ondulada, com os números do protótipo aprovado
 * (`docs/design/cidades/fonte/cidadeGrande.js`). Pura.
 */
import type { EscolhasDaCidade, EscolhasDoBairro, PaletaDoBairro } from '../../../types/mapa/cidade'
import { entre, mistura, sorte, type Ponto } from '../contas'
import { ESCOLHAS_PADRAO } from '../gestos'
import { MURALHA_PADRAO, type MedidasDaMuralha } from '../muralha'
import type { ChaoDaRua } from '../ruas'

export interface RuaDaPlanta {
  readonly traco: readonly Ponto[]
  readonly largura: number
  readonly chao: ChaoDaRua
}

export interface BairroDaPlanta {
  readonly contorno: readonly Ponto[]
  readonly semente: number
  readonly paleta: PaletaDoBairro
  readonly escolhas: EscolhasDoBairro
}

export interface MuroDaPlanta {
  /** Dá a volta: a primeira quina se repete no fim. */
  readonly traco: readonly Ponto[]
  readonly medidas: MedidasDaMuralha
}

export interface PlantaDaCidade {
  readonly largura: number
  readonly altura: number
  readonly ruas: readonly RuaDaPlanta[]
  readonly bairros: readonly BairroDaPlanta[]
  readonly muralhas: readonly MuroDaPlanta[]
}

export const VOLTA = Math.PI * 2
/** O maior lado que uma cidade pede: o do maior mapa (`MAP_SIDE_MAX`). */
export const MAIOR_LADO = 1000
/** Casas por quadrado do mapa: é a conta que diz o tamanho do mapa para as casas pedidas. */
const CASAS_POR_QUADRADO = 0.01145
/** Bem espaçadas, cabem tantas quanto nesta parte do mapa. */
const PARTE_DAS_ESPACADAS = 0.56
const LARGURA_DA_COROA = 80
const CASAS_POR_BAIRRO = 230
/** O bairro maior que isto demora demais para nascer, e o menor não tem lugar para uma rua. */
const CASAS_DO_MAIOR_BAIRRO = 700
const CASAS_DO_MENOR_BAIRRO = 60
/** Daqui para cima a cidade tem coroas de bairros; abaixo é a do protótipo pequeno. */
export const CASAS_DA_GRANDE = 1000
export const MURO_DA_CIDADE_GRANDE: MedidasDaMuralha = { ...MURALHA_PADRAO, largura: 2.5, cadaTorre: 26 }

const CORES_DA_CIDADE: readonly PaletaDoBairro[] = ['vinho', 'barro', 'palha', 'barro', 'ardosia', 'barro', 'musgo', 'barro', 'vinho', 'ardosia', 'palha', 'barro', 'vinho']

/** A cor do telhado do bairro `k`, só entre as que o mestre marcou. */
export function corDoBairro({ telhados }: Pick<EscolhasDaCidade, 'telhados'>, k: number): PaletaDoBairro {
  const cores = CORES_DA_CIDADE.filter((cor) => telhados.includes(cor))
  return cores.length === 0 ? CORES_DA_CIDADE[k % CORES_DA_CIDADE.length] : cores[k % cores.length]
}

export const escolhasDoBairro = ({ campo }: Pick<EscolhasDaCidade, 'campo'>, muda: Pick<EscolhasDoBairro, 'aperto' | 'tamanho' | 'praca'>): EscolhasDoBairro => ({ ...ESCOLHAS_PADRAO, ...muda, campo })

/** Quantas casas cabem num quadrado do mapa com esta escolha. */
const casasPorQuadrado = ({ juntas }: Pick<EscolhasDaCidade, 'juntas'>): number => CASAS_POR_QUADRADO * mistura(PARTE_DAS_ESPACADAS, 1, Math.sqrt(juntas))

/** Das casas pedidas, quantas cabem no maior mapa. */
export const casasQueCabem = (escolhas: Pick<EscolhasDaCidade, 'juntas'>, pedidas: number): number => Math.min(pedidas, Math.floor((MAIOR_LADO ** 2 * casasPorQuadrado(escolhas)) / 100) * 100)

/** Quantos bairros a cidade desse tamanho tem; os pedidos pelo mestre, dentro do que dá para erguer. */
export function quantosBairros(casas: number, pedidos: number | null): number {
  if (casas >= CASAS_DA_GRANDE && pedidos === null) return planoDaCidade(casas, { bairros: null, ruasGrandes: null, juntas: 1 }).setores.reduce((a, b) => a + b, 0)
  return entre(pedidos ?? Math.round(casas / CASAS_POR_BAIRRO), Math.max(1, Math.ceil(casas / CASAS_DO_MAIOR_BAIRRO)), Math.ceil(casas / CASAS_DO_MENOR_BAIRRO))
}

export interface PlanoDaCidade {
  readonly lado: number
  readonly raio: number
  /** Até onde vai cada coroa de bairros, em parte do raio, e em quantos bairros ela se parte. */
  readonly coroas: readonly number[]
  readonly setores: readonly number[]
  readonly avenidas: number
  readonly aneis: readonly number[]
  readonly largos: number
  /** Quantos pontos a mais têm as voltas de uma cidade maior que a de 520 casas de lado. */
  readonly pontos: number
}

/** Parte os bairros pedidos entre as coroas, pela área de cada uma. */
function setoresPedidos(total: number, areas: readonly number[]): number[] {
  const deFora = areas.slice(1)
  const soma = deFora.reduce((a, b) => a + b, 0)
  const setores = [1, ...deFora.map((area) => Math.max(1, Math.round(((total - 1) * area) / soma)))]
  // O que o arredondamento sobrou ou faltou fica na coroa de fora, a maior.
  setores[setores.length - 1] = Math.max(1, setores[setores.length - 1] + total - setores.reduce((a, b) => a + b, 0))
  return setores
}

export function planoDaCidade(casas: number, { bairros, ruasGrandes, juntas }: Pick<EscolhasDaCidade, 'bairros' | 'ruasGrandes' | 'juntas'>): PlanoDaCidade {
  const avenidas = ruasGrandes ?? (casas > 4000 ? 12 : 8)
  // A de 3.000 foi a primeira, escrita à mão; as outras seguem as proporções dela.
  if (casas === 3000 && bairros === null && juntas === 1) return { lado: 520, raio: 241, coroas: [0.34, 0.67, 1], setores: [1, 4, 8], avenidas, aneis: [0.19, 0.51, 0.84], largos: 4, pontos: 1 }
  // Na cidade pequena a muralha e a praça comem uma parte maior do mapa.
  const lado = Math.min(MAIOR_LADO, Math.round((Math.sqrt(casas / casasPorQuadrado({ juntas })) * (casas < 1500 ? 1.025 : 1)) / 5) * 5)
  const raio = lado * 0.4635
  const quantas = Math.max(2, Math.round(raio / LARGURA_DA_COROA))
  const coroas = Array.from({ length: quantas }, (_, k) => (k + 1.08) / (quantas + 0.08))
  const areas = coroas.map((f, k) => f ** 2 - (k > 0 ? coroas[k - 1] ** 2 : 0))
  return {
    lado, raio, coroas, avenidas,
    setores: bairros === null ? areas.map((area, k) => (k > 0 ? Math.max(3, Math.round((casas * area) / CASAS_POR_BAIRRO)) : 1)) : setoresPedidos(Math.max(quantas, quantosBairros(casas, bairros)), areas),
    aneis: coroas.map((f, k) => (k > 0 ? (f + coroas[k - 1]) / 2 : f * 0.56)),
    largos: Math.max(2, Math.round(casas / 750)),
    pontos: Math.max(1, raio / 241),
  }
}

/** Onde passa a muralha de fora, em parte do raio. */
export const VOLTA_DA_MURALHA = 1.045
/** Quanto sobra de mapa depois da muralha: a torre e um passo de campo. */
const SOBRA_DO_MAPA = 5

/**
 * Quanto a cidade encolhe para a muralha não passar da beira do mapa: 1 = nada. Só acontece na semente em que as ondas da beira se
 * somam; as outras ficam iguais às do protótipo. `muralha` = onde ela passa na direção `a`, a partir do meio do mapa.
 */
export function escalaQueCabe(muralha: (a: number) => Ponto, [meioX, meioY]: Ponto): number {
  const volta = Array.from({ length: 360 }, (_, k) => muralha((k / 360) * VOLTA))
  const alcance = (eixo: 0 | 1): number => Math.max(...volta.map((p) => Math.abs(p[eixo])))
  return Math.min(1, (meioX - SOBRA_DO_MAPA) / alcance(0), (meioY - SOBRA_DO_MAPA) / alcance(1))
}

/** A beira da cidade grande: um quadrado bem arredondado, com ondas. `f` = a parte do raio. */
export function beiraDaCidade(semente: number, { lado, raio }: Pick<PlanoDaCidade, 'lado' | 'raio'>): (a: number, f: number) => Ponto {
  const q = (k: number): number => sorte(semente, 9, k) - 0.5
  const doMeio = (a: number, f: number): Ponto => {
    const onda = 1 + q(1) * 0.08 * Math.sin(2 * a + q(2) * VOLTA) + q(3) * 0.08 * Math.sin(3 * a + q(4) * VOLTA)
    const r = raio * f * onda * (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2)
    return [Math.cos(a) * r, Math.sin(a) * r]
  }
  const escala = escalaQueCabe((a) => doMeio(a, VOLTA_DA_MURALHA), [lado / 2, lado / 2])
  return (a, f) => {
    const [x, y] = doMeio(a, f)
    return [lado / 2 + x * escala, lado / 2 + y * escala]
  }
}

/** Onde ficam as praças pequenas; numa cidade maior, elas alternam entre perto e longe do meio. */
export function lugaresDosLargos(semente: number, plano: PlanoDaCidade, em: (a: number, f: number) => Ponto): Ponto[] {
  return Array.from({ length: plano.largos }, (_, k) => em(((k + 0.5) / plano.largos) * VOLTA + (sorte(semente, 9, 40 + k) - 0.5) * 0.3, plano.largos > 4 ? (k % 2 === 1 ? 0.74 : 0.42) : 0.5))
}
