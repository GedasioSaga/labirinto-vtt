/**
 * O PLANO DA CIDADE PRONTA (P35): o que as três plantas têm em comum. As partes de uma planta, o tamanho do terreno para as casas
 * pedidas, as coroas, os bairros e a beira ondulada, com os números do protótipo aprovado
 * (`docs/design/cidades/fonte/cidadeGrande.js`). Pura.
 */
import type { EscolhasDaCidade, EscolhasDoBairro, PaletaDoBairro } from '../../../types/mapa/cidade'
import { entre, mistura, sorte, type Ponto } from '../contas'
import { ESCOLHAS_PADRAO } from '../gestos'
import { MURALHA_PADRAO, type MedidasDaMuralha } from '../muralha'
import type { LargoDaCidade, ManchaDaCidade } from '../../../types/mapa/formatoDaCidade'
import type { FeitioDoMestre, TerraDoMar, TravessiaDaRua } from '../../../types/mapa/cidadeDoMar'
import type { AquedutoDoMapa, ClasseDoBairro } from '../../../types/mapa/imperio'
import type { LugarDoMonumento } from '../imperio/capital'
import type { MarDoPlano } from '../mar/campo'
import type { ChaoDaRua } from '../ruas'

export interface RuaDaPlanta {
  readonly traco: readonly Ponto[]
  readonly largura: number
  readonly chao: ChaoDaRua
  /** Cais, píer ou quebra-mar. */
  readonly feitio?: FeitioDoMestre
  /** Como ela cruza a água, quando não é a largura que decide. */
  readonly travessia?: TravessiaDaRua
  /** De ponto a ponto, sem curva. */
  readonly reta?: true
  readonly largo?: LargoDaCidade
}

/** Um farol, uma ruína ou um barco naufragado, no lugar dele. */
export interface MarcoDaPlanta {
  readonly tipo: 'farol' | 'ruina' | 'naufragio'
  readonly x: number
  readonly y: number
}

export interface MarDaPlanta extends MarDoPlano {
  /** É o canal da capital: a beira toda é parede de pedra, sem areia, e nada nela treme. */
  readonly deCais?: true
  /** De que é a água. Ausente = o mar. */
  readonly agua?: 'rio' | 'abismo'
  readonly marcos: readonly MarcoDaPlanta[]
  /** Quantos armazéns o mestre pediu atrás do cais. Ausente = os que couberem. */
  readonly armazens?: number
  /** As ilhas de forma escolhida, para o cartão de cada uma já nascer sabendo a dela. Ausente = todas naturais. */
  readonly terras?: readonly TerraDoMar[]
}

export interface BairroDaPlanta {
  readonly contorno: readonly Ponto[]
  readonly semente: number
  readonly paleta: PaletaDoBairro
  readonly escolhas: EscolhasDoBairro
  /** Só na capital. */
  readonly classe?: ClasseDoBairro
}

export interface MuroDaPlanta {
  /** Dá a volta: a primeira quina se repete no fim. */
  readonly traco: readonly Ponto[]
  readonly medidas: MedidasDaMuralha
  /** Quanto o chão de dentro fica acima do de fora, em casas. */
  readonly degrau?: number
}

/** Os lados do terreno em que a planta se desenha, em casas. A cidade fica no meio dele. */
export type Terreno = readonly [largura: number, altura: number]

export interface PlantaDaCidade {
  readonly largura: number
  readonly altura: number
  /** Quantas ruas grandes saem do meio dela. */
  readonly ruasGrandes: number
  readonly ruas: readonly RuaDaPlanta[]
  readonly bairros: readonly BairroDaPlanta[]
  readonly muralhas: readonly MuroDaPlanta[]
  /** Só na costeira e no arquipélago. */
  readonly mar?: MarDaPlanta
  /** Só na capital. */
  readonly monumentos?: readonly LugarDoMonumento[]
  readonly aquedutos?: readonly Omit<AquedutoDoMapa, 'id'>[]
  /** O que o mestre pediu e não coube nela. */
  readonly avisos?: readonly string[]
  /** Das casas que couberem, no máximo estas nascem, divididas pelos bairros. Ausente = só o teto da cena segura. */
  readonly teto?: number
  /** Nasceu de um formato: a casa que a quina de duas ruas espremeu sai no fim, e o muro que não guarda ninguém também. */
  readonly doFormato?: true
  readonly manchas?: readonly ManchaDaCidade[]
}

export const VOLTA = Math.PI * 2
/** O maior lado que a cidade pode ter: com a muralha e o campo dela, ainda cabe no maior mapa (`MAP_SIDE_MAX`), em qualquer semente. */
const MAIOR_LADO = 945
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

/** Das casas que caberiam bem juntas, que parte cabe com esta escolha. */
export const parteDasJuntas = (juntas: number): number => mistura(PARTE_DAS_ESPACADAS, 1, Math.sqrt(juntas))
/** Quantas casas cabem num quadrado do mapa com esta escolha. */
const casasPorQuadrado = ({ juntas }: Pick<EscolhasDaCidade, 'juntas'>): number => CASAS_POR_QUADRADO * parteDasJuntas(juntas)

/** Das casas pedidas, quantas cabem no maior mapa. */
export const casasQueCabem = (escolhas: Pick<EscolhasDaCidade, 'juntas'>, pedidas: number): number => Math.min(pedidas, Math.floor((MAIOR_LADO ** 2 * casasPorQuadrado(escolhas)) / 100) * 100)

/** Quantos bairros pedir para a cidade desse tamanho; os que o mestre pediu, dentro do que dá para erguer. */
export const quantosBairros = (casas: number, pedidos: number | null): number =>
  entre(pedidos ?? Math.round(casas / CASAS_POR_BAIRRO), Math.max(1, Math.ceil(casas / CASAS_DO_MAIOR_BAIRRO)), Math.ceil(casas / CASAS_DO_MENOR_BAIRRO))

export interface PlanoDaCidade {
  /** Do meio à beira dos bairros, sem as ondas. */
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
  if (casas === 3000 && bairros === null && juntas === 1) return { raio: 241, coroas: [0.34, 0.67, 1], setores: [1, 4, 8], avenidas, aneis: [0.19, 0.51, 0.84], largos: 4, pontos: 1 }
  // Na cidade pequena a muralha e a praça comem uma parte maior do mapa.
  const lado = Math.min(MAIOR_LADO, Math.round((Math.sqrt(casas / casasPorQuadrado({ juntas })) * (casas < 1500 ? 1.025 : 1)) / 5) * 5)
  const raio = lado * RAIO_NO_LADO
  const quantas = Math.max(2, Math.round(raio / LARGURA_DA_COROA))
  const coroas = Array.from({ length: quantas }, (_, k) => (k + 1.08) / (quantas + 0.08))
  const areas = coroas.map((f, k) => f ** 2 - (k > 0 ? coroas[k - 1] ** 2 : 0))
  return {
    raio, coroas, avenidas,
    setores: bairros === null ? areas.map((area, k) => (k > 0 ? Math.max(3, Math.round((casas * area) / CASAS_POR_BAIRRO)) : 1)) : setoresPedidos(Math.max(quantas, quantosBairros(casas, bairros)), areas),
    aneis: coroas.map((f, k) => (k > 0 ? (f + coroas[k - 1]) / 2 : f * 0.56)),
    largos: Math.max(2, Math.round(casas / 750)),
    pontos: Math.max(1, raio / 241),
  }
}

/** O lado da cidade em raios dela. */
const RAIO_NO_LADO = 0.4635

/** O plano para uma cidade que já tem o raio certo: o da ilha onde ela vai. */
export const planoDoRaio = (raio: number, { ruasGrandes, juntas }: Pick<EscolhasDaCidade, 'ruasGrandes' | 'juntas'>): PlanoDaCidade =>
  ({ ...planoDaCidade(Math.max(40, Math.round((raio / RAIO_NO_LADO) ** 2 * casasPorQuadrado({ juntas }))), { bairros: null, ruasGrandes, juntas }), raio })

/** Onde passa a muralha de fora, em parte do raio. */
export const VOLTA_DA_MURALHA = 1.045
/** Quanto sobra de terreno depois da muralha: a torre e um passo de campo. */
const SOBRA_DO_TERRENO = 5
/** Quanto a beira da cidade grande ondula, em parte do raio: duas ondas, que em algumas sementes se somam. */
const ONDA_DA_BEIRA = 0.08

/** O lado do terreno para a muralha chegar a `alcance` casas do meio, sem nunca passar da borda do mapa. */
export const ladoDoTerreno = (alcance: number): number => Math.ceil(2 * (alcance + SOBRA_DO_TERRENO))

/** O terreno da cidade grande, com folga para as duas ondas somadas: o mesmo em toda semente, porque o cartão o diz antes de sortear uma. */
export function terrenoDoPlano({ raio }: Pick<PlanoDaCidade, 'raio'>): Terreno {
  const lado = ladoDoTerreno(raio * VOLTA_DA_MURALHA * (1 + ONDA_DA_BEIRA))
  return [lado, lado]
}

/** A beira da cidade grande: um quadrado bem arredondado, com ondas. `f` = a parte do raio. */
export function beiraDaCidade(semente: number, { raio }: Pick<PlanoDaCidade, 'raio'>, [meioX, meioY]: Ponto): (a: number, f: number) => Ponto {
  const q = (k: number): number => sorte(semente, 9, k) - 0.5
  return (a, f) => {
    const onda = 1 + q(1) * ONDA_DA_BEIRA * Math.sin(2 * a + q(2) * VOLTA) + q(3) * ONDA_DA_BEIRA * Math.sin(3 * a + q(4) * VOLTA)
    const r = raio * f * onda * (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2)
    return [meioX + Math.cos(a) * r, meioY + Math.sin(a) * r]
  }
}

/** O ponto está no terreno? Na maior cidade as ondas da beira se somam e encostam na borda: a rua que sai dali não tem para onde seguir. */
export const noTerreno = ([x, y]: Ponto, [largura, altura]: Terreno): boolean => x > 0 && y > 0 && x < largura && y < altura

/** Saindo de `p` na direção `d`, o ponto em que se chega à borda do terreno. */
export function ateABorda([x, y]: Ponto, [dx, dy]: Ponto, [largura, altura]: Terreno): Ponto {
  const t = Math.min(dx === 0 ? Infinity : ((dx > 0 ? largura : 0) - x) / dx, dy === 0 ? Infinity : ((dy > 0 ? altura : 0) - y) / dy)
  return [entre(x + dx * t, 0, largura), entre(y + dy * t, 0, altura)]
}

/** Onde ficam as praças pequenas; numa cidade maior, elas alternam entre perto e longe do meio. */
export function lugaresDosLargos(semente: number, plano: PlanoDaCidade, em: (a: number, f: number) => Ponto): Ponto[] {
  return Array.from({ length: plano.largos }, (_, k) => em(((k + 0.5) / plano.largos) * VOLTA + (sorte(semente, 9, 40 + k) - 0.5) * 0.3, plano.largos > 4 ? (k % 2 === 1 ? 0.74 : 0.42) : 0.5))
}
