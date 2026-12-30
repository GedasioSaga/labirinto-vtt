/**
 * OS TRÊS ESTILOS DE IMPÉRIO: o que cada um tem de seu (pedra do muro, telhado, cor das casas) e o que o mestre escolhe para a
 * capital inteira. Os números são os do protótipo aprovado (`docs/design/cidades/fonte/imperio`). Puro.
 */
import type { ChaoDaRua } from '../ruas'
import type { AvenidaDoImperio, ClasseDoBairro, CorDaBandeira, EscolhasDoImperio, EstiloDoImperio, PaletaDoImperio, TipoDoMonumento } from '../../../types/mapa/imperio'
import type { EscolhasDoBairro } from '../../../types/mapa/cidade'
import type { Cor } from './tiposDasObras'

type Opcao<T> = readonly { readonly id: T; readonly nome: string }[]

export const ESTILOS_DO_IMPERIO: Opcao<EstiloDoImperio> = [{ id: 'classico', nome: 'Clássico' }, { id: 'oriental', nome: 'Oriental' }, { id: 'deserto', nome: 'Do Deserto' }]
export const CLASSES: Opcao<ClasseDoBairro> = [
  { id: 'nobres', nome: 'Nobres' }, { id: 'comerciantes', nome: 'Comerciantes' }, { id: 'artesaos', nome: 'Artesãos' }, { id: 'povo', nome: 'Povo' }, { id: 'estrangeiros', nome: 'Estrangeiros' },
]
export const AVENIDAS: Opcao<AvenidaDoImperio> = [{ id: 'uma', nome: 'Uma' }, { id: 'cruz', nome: 'Em cruz' }, { id: 'estrela', nome: 'Em estrela' }]
export const CORES_DA_BANDEIRA: readonly { readonly id: CorDaBandeira; readonly nome: string; readonly cor: string }[] = [
  { id: 'vermelha', nome: 'Vermelha', cor: '#a8443c' }, { id: 'azul', nome: 'Azul', cor: '#3f638c' }, { id: 'verde', nome: 'Verde', cor: '#4f7a58' },
  { id: 'ouro', nome: 'Ouro', cor: '#c0943f' }, { id: 'roxa', nome: 'Roxa', cor: '#6d4f80' }, { id: 'branca', nome: 'Branca', cor: '#e6dfcf' },
]
/** Os que ele liga e desliga. O palácio não entra na lista: sem ele não há capital. */
export const QUAIS_MONUMENTOS: readonly TipoDoMonumento[] = ['forum', 'templo', 'termas', 'arena', 'circo', 'mercado', 'quartel', 'biblioteca', 'jardim', 'porto', 'cemiterio', 'acampamento']

const MONUMENTOS_DE_FABRICA = 13
export const FABRICA_DO_IMPERIO: EscolhasDoImperio = {
  estilo: 'classico', muralhas: 3, avenida: 'uma', monumentos: null, quais: QUAIS_MONUMENTOS.join('+'), tamanho: 100,
  aqueduto: true, canal: true, mata: 0.5, riqueza: 0.8, bandeiras: 0.5, bandeira: 'vermelha',
}

/** Até onde a cidade cresce, em por cento. */
export const MAIOR_TAMANHO = 150
export const MENOR_TAMANHO = 70
export const MAIS_MONUMENTOS = 40

/** As escolhas com o número de monumentos já resolvido. */
export type EscolhasCompletas = EscolhasDoImperio & { readonly monumentos: number }

/** Quantos monumentos a capital cheia tem se ele não disser. */
export const monumentosDaCheia = (casas: number): number => Math.min(MAIS_MONUMENTOS, MONUMENTOS_DE_FABRICA + Math.round(casas / 420))
/** `casas` = as da cidade cheia; `null` = a comum, que quem mede é o tamanho. */
export const escolhasCompletas = (escolhas: EscolhasDoImperio, casas: number | null = null): EscolhasCompletas =>
  ({ ...escolhas, monumentos: escolhas.monumentos ?? (casas === null ? MONUMENTOS_DE_FABRICA : monumentosDaCheia(casas)) })

const COR_ESCRITA = /^#[0-9a-f]{6}$/i
export const ehCorDaBandeira = (v: unknown): v is CorDaBandeira => typeof v === 'string' && (COR_ESCRITA.test(v) || CORES_DA_BANDEIRA.some((c) => c.id === v))
export const corDaBandeira = (bandeira: CorDaBandeira): string => CORES_DA_BANDEIRA.find((c) => c.id === bandeira)?.cor ?? bandeira

export type NomeDaTinta = 'muro' | 'parede' | 'telhado' | 'cumeeira' | 'nobre' | 'chao' | 'coluna' | 'ouro' | 'detalhe' | 'cais'
export type TintasDoEstilo = Readonly<Record<NomeDaTinta, Cor>>
/** O que o desenho usa em cada estilo. `cumeeira` é a linha clara do telhado; `chao`, o piso nobre dos pátios. */
export const TINTAS_DO_IMPERIO: Readonly<Record<EstiloDoImperio, TintasDoEstilo>> = {
  classico: { muro: [196, 184, 160], parede: [226, 216, 196], telhado: [176, 112, 86], cumeeira: [206, 154, 124], nobre: [186, 122, 94], chao: [214, 204, 184], coluna: [240, 234, 220], ouro: [204, 164, 88], detalhe: [150, 66, 54], cais: [214, 206, 188] },
  oriental: { muro: [158, 78, 62], parede: [166, 74, 58], telhado: [190, 150, 78], cumeeira: [224, 196, 132], nobre: [92, 122, 112], chao: [206, 200, 188], coluna: [150, 58, 48], ouro: [206, 164, 78], detalhe: [70, 104, 128], cais: [212, 208, 196] },
  deserto: { muro: [206, 176, 130], parede: [214, 188, 144], telhado: [220, 198, 158], cumeeira: [238, 222, 190], nobre: [212, 184, 138], chao: [224, 206, 170], coluna: [236, 220, 188], ouro: [208, 160, 70], detalhe: [72, 142, 146], cais: [226, 206, 168] },
}
/** O chão da rua comum e o da avenida. */
export const CHAO_DAS_RUAS: Readonly<Record<EstiloDoImperio, readonly [comum: ChaoDaRua, nobre: ChaoDaRua]>> = {
  classico: ['paralelepipedo', 'lajotas'], oriental: ['cascalho', 'lajotas'], deserto: ['terra-batida', 'lajotas'],
}

/** Como cada classe mora: o aperto, o tamanho e a desordem das casas dela. */
export const JEITO_DA_CLASSE: Readonly<Record<ClasseDoBairro, EscolhasDoBairro>> = {
  nobres: { aperto: 0.4, torto: 0, tamanho: 0.95, becos: true, patio: true },
  comerciantes: { aperto: 0.9, torto: 0.06, tamanho: 0.7, becos: true, patio: true },
  artesaos: { aperto: 0.82, torto: 0.14, tamanho: 0.4, becos: true, patio: true },
  povo: { aperto: 1, torto: 0.3, tamanho: 0, becos: true, patio: false },
  estrangeiros: { aperto: 0.7, torto: 0.42, tamanho: 0.5, becos: true, patio: true },
}

export type TelhaDoImperio = 'telhas' | 'curva' | 'terraco'
export interface PaletaDeClasse {
  readonly id: PaletaDoImperio
  readonly nome: string
  readonly estilo: EstiloDoImperio
  readonly classe: ClasseDoBairro
  readonly tons: readonly (readonly [telha: TelhaDoImperio, cor: string])[]
}
export const paletaDaClasse = (estilo: EstiloDoImperio, classe: ClasseDoBairro): PaletaDoImperio => `imperio-${estilo}-${classe}`
const paleta = (estilo: EstiloDoImperio, classe: ClasseDoBairro, telha: TelhaDoImperio, cores: readonly string[]): PaletaDeClasse =>
  ({ id: paletaDaClasse(estilo, classe), nome: CLASSES.find((c) => c.id === classe)?.nome ?? classe, estilo, classe, tons: cores.map((cor) => [telha, cor]) })
/** Os estrangeiros moram como na terra deles: o telhado é o de outro estilo. */
export const PALETAS_DO_IMPERIO: readonly PaletaDeClasse[] = [
  paleta('classico', 'nobres', 'telhas', ['#b9805f', '#c08c6a', '#ad7353', '#b78463', '#a86f52', '#c29373']),
  paleta('classico', 'comerciantes', 'telhas', ['#b0694b', '#a35f45', '#bd7a58', '#985840', '#b37256', '#a86a4e']),
  paleta('classico', 'artesaos', 'telhas', ['#a5694f', '#93604a', '#b17e60', '#8a5845', '#9c6b55', '#a9745a']),
  paleta('classico', 'povo', 'telhas', ['#8f6552', '#7f5a49', '#9d735c', '#86604f', '#94705f', '#7a5647']),
  paleta('classico', 'estrangeiros', 'terraco', ['#d8c39a', '#cdb68c', '#e0cda8', '#c6ad82', '#d3bd96', '#dcc7a0']),
  paleta('oriental', 'nobres', 'curva', ['#587a70', '#64867a', '#4f6f68', '#5d7f77', '#6b8a80', '#547468']),
  paleta('oriental', 'comerciantes', 'curva', ['#6c747c', '#5f6870', '#788087', '#666e74', '#727a80', '#5a636b']),
  paleta('oriental', 'artesaos', 'curva', ['#7b7a76', '#6d6c69', '#878580', '#73716c', '#807d76', '#67665f']),
  paleta('oriental', 'povo', 'curva', ['#877b6b', '#796e60', '#938775', '#80745f', '#8b8070', '#71675a']),
  paleta('oriental', 'estrangeiros', 'terraco', ['#d2bd96', '#c6b088', '#dac7a2', '#bfa77f', '#cdb78f', '#d6c19a']),
  paleta('deserto', 'nobres', 'terraco', ['#e6d6b4', '#ddcaa3', '#ecdec0', '#d8c49a', '#e2d0ab', '#d3bd92']),
  paleta('deserto', 'comerciantes', 'terraco', ['#d9c094', '#ceb385', '#e1cba2', '#c8ab7c', '#d5ba8d', '#dcc59b']),
  paleta('deserto', 'artesaos', 'terraco', ['#cbae80', '#bfa074', '#d3b98d', '#b8986b', '#c6a87a', '#cfb488']),
  paleta('deserto', 'povo', 'terraco', ['#bd9d72', '#b08f66', '#c5a77d', '#a9875f', '#b8976c', '#c0a176']),
  paleta('deserto', 'estrangeiros', 'telhas', ['#a8664b', '#985b44', '#b57557', '#8d543f', '#a56e54', '#b07a5d']),
]
export const ehPaletaDoImperio = (id: unknown): id is PaletaDoImperio => PALETAS_DO_IMPERIO.some((p) => p.id === id)

/** As vilas dos nobres, com pátio no meio: frente x fundo. Só este bairro as sorteia. */
export const VILAS: readonly (readonly [frente: number, fundo: number])[] = [[12, 11], [14, 12], [16, 14]]
/** As formas de telhado do Império: de 6 em diante o número traz chaminé e mansarda, que aqui nenhuma casa tem. */
export const PINTURAS_DO_IMPERIO = 6
