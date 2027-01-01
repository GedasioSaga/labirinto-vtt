/**
 * O CATÁLOGO DO CONSTRUTOR: os tipos de rua, de bairro, de estilo, de telhado e de peça. Só dado, e o mesmo do protótipo aprovado.
 * Tudo o que aparece numa gaveta da barra sai daqui, e trocar um número daqui muda a cidade inteira.
 */
import { PALETAS_DO_IMPERIO } from '../cidade/imperio/estilos'
import { MODELOS, PALETAS } from '../cidade/modelos'
import type { EstiloDoImperio } from '../../types/mapa/imperio'
import type { ChaoDaRua, CorDaParede, EstiloDaCasa, FeitioDaObra, FichaDaGente, FormaDoTelhado, GrupoDePlanta, MaterialDoTelhado, TipoDeArea, TipoDeLote, TipoDeZona, TravessiaPedida } from './tipos'

/** `[id, nome]`: uma escolha da tela. */
export type Opcao<T extends string> = readonly [id: T, nome: string]
/** Frente x fundo, em casas da grade. */
export type Medida = readonly [frente: number, fundo: number]

/** As medidas de casa que têm planta por dentro. */
export const FRENTES: readonly Medida[] = MODELOS

export interface TipoDeRua {
  readonly id: string
  readonly nome: string
  readonly largura: number
  readonly chao: ChaoDaRua
}
const RUA_DE_PEDRA: TipoDeRua = { id: 'pedra', nome: 'Rua de pedra', largura: 3.2, chao: 'paralelepipedo' }
export const RUAS: readonly TipoDeRua[] = [
  { id: 'beco', nome: 'Beco de terra', largura: 1.6, chao: 'terra-batida' },
  { id: 'estrada', nome: 'Estrada de terra', largura: 3, chao: 'terra-batida' },
  { id: 'cascalho', nome: 'Rua de cascalho', largura: 2.6, chao: 'cascalho' },
  RUA_DE_PEDRA,
  { id: 'avenida', nome: 'Avenida', largura: 5.4, chao: 'lajotas' },
  { id: 'asfalto', nome: 'Asfalto', largura: 5, chao: 'asfalto' },
]
export const tipoDeRua = (id: string | undefined): TipoDeRua => RUAS.find((r) => r.id === id) ?? RUA_DE_PEDRA
export const PONTES: readonly Opcao<TravessiaPedida>[] = [['auto', 'Sozinha'], ['madeira', 'Madeira'], ['pedra', 'Pedra'], ['casas', 'Com casas'], ['castelo', 'Com torres'], ['nada', 'Sem ponte']]
export const CHAOS: readonly Opcao<ChaoDaRua>[] = [['terra-batida', 'Terra'], ['cascalho', 'Cascalho'], ['paralelepipedo', 'Pedra'], ['lajotas', 'Lajota'], ['asfalto', 'Asfalto']]

/** Onde aquele ofício trabalha: num tipo de lote ou na plantação; `rua`: anda pela cidade o dia todo; `casa`: onde mora. */
export type OndeTrabalha = TipoDeLote | 'plantacao' | 'rua' | 'casa'
export interface OficioDaCidade {
  readonly nome: readonly [dele: string, dela: string]
  readonly onde: OndeTrabalha
  readonly sai: number
  readonly volta: number
}
const oficio = (dele: string, dela: string, onde: OndeTrabalha, sai: number, volta: number): OficioDaCidade => ({ nome: [dele, dela], onde, sai, volta })
/** O ofício que ele escreveu à mão não está aqui: quem o tem trabalha em casa. */
export const OFICIOS: Readonly<Partial<Record<string, OficioDaCidade>>> = {
  lavrador: oficio('lavrador', 'lavradora', 'plantacao', 5, 17),
  pastor: oficio('pastor', 'pastora', 'plantacao', 5, 18),
  moleiro: oficio('moleiro', 'moleira', 'plantacao', 5, 17),
  pescador: oficio('pescador', 'pescadora', 'porto', 4, 14),
  estivador: oficio('estivador', 'estivadora', 'porto', 6, 17),
  calafate: oficio('calafate', 'calafate', 'porto', 7, 17),
  marinheiro: oficio('marinheiro', 'marinheira', 'porto', 6, 20),
  ferreiro: oficio('ferreiro', 'ferreira', 'oficina', 6, 18),
  carpinteiro: oficio('carpinteiro', 'carpinteira', 'oficina', 6, 17),
  curtidor: oficio('curtidor', 'curtidora', 'oficina', 7, 17),
  oleiro: oficio('oleiro', 'oleira', 'oficina', 7, 17),
  aprendiz: oficio('aprendiz', 'aprendiz', 'oficina', 6, 18),
  pedreiro: oficio('pedreiro', 'pedreira', 'oficina', 6, 17),
  padeiro: oficio('padeiro', 'padeira', 'comercio', 3, 13),
  taverneiro: oficio('taverneiro', 'taverneira', 'comercio', 11, 25),
  acougueiro: oficio('açougueiro', 'açougueira', 'comercio', 5, 15),
  peixeiro: oficio('peixeiro', 'peixeira', 'comercio', 4, 13),
  boticario: oficio('boticário', 'boticária', 'comercio', 8, 19),
  vendedor: oficio('vendedor', 'vendedora', 'comercio', 7, 19),
  alfaiate: oficio('alfaiate', 'costureira', 'comercio', 8, 18),
  mercador: oficio('mercador', 'mercadora', 'comercio', 7, 18),
  carregador: oficio('carregador', 'carregadora', 'comercio', 6, 18),
  curandeiro: oficio('curandeiro', 'curandeira', 'casa', 8, 20),
  lavadeira: oficio('lavadeiro', 'lavadeira', 'rua', 6, 15),
  guarda: oficio('guarda', 'guarda', 'rua', 7, 19),
  capitao: oficio('capitão da guarda', 'capitã da guarda', 'rua', 8, 20),
  mensageiro: oficio('mensageiro', 'mensageira', 'rua', 7, 19),
  ambulante: oficio('ambulante', 'ambulante', 'rua', 6, 18),
  sacerdote: oficio('sacerdote', 'sacerdotisa', 'templo', 5, 20),
  acolito: oficio('acólito', 'acólita', 'templo', 5, 19),
  coveiro: oficio('coveiro', 'coveira', 'templo', 7, 17),
  criado: oficio('criado', 'criada', 'nobre', 5, 21),
  escrivao: oficio('escrivão', 'escrivã', 'nobre', 8, 17),
  juiz: oficio('juiz', 'juíza', 'nobre', 9, 16),
  nobre: oficio('fidalgo', 'fidalga', 'casa', 10, 22),
  mendigo: oficio('mendigo', 'mendiga', 'rua', 8, 21),
}

/** O que uma cidade pede: um para cada tantos moradores. É a lista dos ofícios que faltam. */
export const PRECISA: Readonly<Record<string, number>> = { padeiro: 130, taverneiro: 220, ferreiro: 200, carpinteiro: 180, curandeiro: 200, guarda: 90, sacerdote: 350, alfaiate: 260, acougueiro: 260, lavrador: 30 }

export interface LojaDaCidade {
  readonly artigo: 'a' | 'o'
  readonly nome: string
  /** O ofício do dono. */
  readonly dono: string
  readonly uso: TipoDeLote
}
const loja = (artigo: 'a' | 'o', nome: string, dono: string, uso: TipoDeLote): LojaDaCidade => ({ artigo, nome, dono, uso })
/** O que funciona numa casa. Sem escolha dele, a casa sorteia uma das que cabem ali. */
export const LOJAS: Readonly<Partial<Record<string, LojaDaCidade>>> = {
  padaria: loja('a', 'Padaria', 'padeiro', 'comercio'), taverna: loja('a', 'Taverna', 'taverneiro', 'comercio'), acougue: loja('o', 'Açougue', 'acougueiro', 'comercio'), peixaria: loja('a', 'Peixaria', 'peixeiro', 'comercio'),
  alfaiataria: loja('a', 'Alfaiataria', 'alfaiate', 'comercio'), botica: loja('a', 'Botica', 'boticario', 'comercio'), emporio: loja('o', 'Empório', 'mercador', 'comercio'), livraria: loja('a', 'Livraria', 'escrivao', 'comercio'),
  ferraria: loja('a', 'Ferraria', 'ferreiro', 'oficina'), carpintaria: loja('a', 'Carpintaria', 'carpinteiro', 'oficina'), olaria: loja('a', 'Olaria', 'oleiro', 'oficina'), curtume: loja('o', 'Curtume', 'curtidor', 'oficina'),
  armazem: loja('o', 'Armazém', 'estivador', 'porto'), estaleiro: loja('o', 'Estaleiro', 'calafate', 'porto'), cura: loja('a', 'Casa de cura', 'curandeiro', 'simples'), guarda: loja('a', 'Casa da guarda', 'guarda', 'simples'), moinho: loja('o', 'Moinho', 'moleiro', 'oficina'),
}
/** As que se sorteiam sozinhas em cada tipo de bairro. */
export const LOJAS_DO_USO: Readonly<Partial<Record<TipoDeZona, readonly string[]>>> = { comercio: ['padaria', 'taverna', 'acougue', 'peixaria', 'alfaiataria', 'botica', 'emporio', 'emporio', 'livraria'], oficina: ['ferraria', 'carpintaria', 'olaria', 'curtume'], porto: ['armazem', 'armazem', 'peixaria', 'estaleiro'] }

const gente = (porCasa: readonly [number, number], oficios: Readonly<Record<string, number>>, movimento: number, riqueza: number, perigo: number): FichaDaGente => ({ porCasa, oficios, sai: 0, volta: 0, movimento, riqueza, perigo })

export interface FichaDoTipo {
  readonly nome: string
  readonly cor: string
  /** As medidas de casa que nascem. */
  readonly frentes: readonly Medida[]
  /** Da casa até a rua. */
  readonly recuo: number
  /** Entre vizinhas. */
  readonly vao: number
  /** De quintal. */
  readonly fundo: number
  /** Até que distância da rua o quarteirão vai antes de ganhar outra rua. */
  readonly limite: number
  readonly andares: readonly [de: number, ate: number]
  readonly verde: number
  readonly gente: FichaDaGente
}
export const ZONAS: Readonly<Record<TipoDeZona, FichaDoTipo>> = {
  simples: { nome: 'Casas simples', cor: '#9cc06c', frentes: [[4, 5], [5, 5], [4, 6], [5, 6], [6, 6], [6, 7]], recuo: 0.7, vao: 1.1, fundo: 5, limite: 13, andares: [1, 2], verde: 0.6, gente: gente([3, 6], { lavrador: 6, pescador: 3, lavadeira: 3, carregador: 3, pedreiro: 2, carpinteiro: 2, estivador: 3, curandeiro: 1, guarda: 2, mendigo: 1 }, 0.5, 0.3, 0.35) },
  densas: { nome: 'Casas densas', cor: '#d9c25a', frentes: [[4, 6], [5, 6], [5, 8], [6, 8], [4, 5]], recuo: 0.35, vao: 0.12, fundo: 2.5, limite: 11.5, andares: [2, 3], verde: 0.2, gente: gente([6, 11], { carregador: 4, lavadeira: 3, estivador: 4, carpinteiro: 2, padeiro: 1, alfaiate: 2, guarda: 2, criado: 3, mensageiro: 1, mendigo: 2 }, 0.8, 0.2, 0.55) },
  nobre: { nome: 'Nobre', cor: '#b48ad0', frentes: [[10, 8], [12, 11], [8, 6], [14, 12], [10, 8]], recuo: 2, vao: 2.6, fundo: 6, limite: 19, andares: [2, 3], verde: 0.9, gente: gente([4, 9], { nobre: 4, criado: 5, escrivao: 2, guarda: 1 }, 0.3, 0.95, 0.1) },
  comercio: { nome: 'Comércio', cor: '#e08a4e', frentes: [[6, 6], [7, 6], [5, 6], [6, 8], [8, 6]], recuo: 1.3, vao: 0.2, fundo: 2.5, limite: 12.5, andares: [2, 2], verde: 0.1, gente: gente([3, 6], { mercador: 5, padeiro: 2, taverneiro: 2, acougueiro: 1, alfaiate: 2, carregador: 2, guarda: 1 }, 1, 0.65, 0.3) },
  oficina: { nome: 'Oficina', cor: '#c96a5a', frentes: [[7, 8], [8, 6], [6, 8], [10, 8]], recuo: 1, vao: 1.4, fundo: 5, limite: 15, andares: [1, 2], verde: 0.1, gente: gente([3, 7], { ferreiro: 3, carpinteiro: 3, curtidor: 2, oleiro: 2, pedreiro: 2, carregador: 1 }, 0.6, 0.45, 0.35) },
  porto: { nome: 'Porto', cor: '#5fa3c4', frentes: [[12, 8], [14, 8], [10, 8], [7, 8]], recuo: 1.6, vao: 2, fundo: 3, limite: 14, andares: [1, 1], verde: 0, gente: gente([2, 5], { estivador: 5, pescador: 4, marinheiro: 4, calafate: 2, taverneiro: 1, guarda: 1 }, 0.8, 0.4, 0.6) },
  templo: { nome: 'Templo', cor: '#e8e2c6', frentes: [[16, 14], [14, 12], [12, 11]], recuo: 4, vao: 5, fundo: 5, limite: 24, andares: [2, 2], verde: 1, gente: gente([4, 9], { sacerdote: 3, acolito: 4, coveiro: 1, criado: 1 }, 0.7, 0.6, 0.05) },
  vazio: { nome: 'Deixar vazio', cor: '#7f8b6a', frentes: [[5, 6]], recuo: 0.7, vao: 1, fundo: 2, limite: 13, andares: [1, 1], verde: 0, gente: gente([0, 0], {}, 0, 0.3, 0.2) },
}
/** O bairro em que nada nasce. */
export const ehVazia = (zona: { readonly tipo: TipoDeZona }): boolean => zona.tipo === 'vazio'
/** O chão desenhado, que ocupa o lugar dos lotes. */
export const AREAS: Readonly<Record<TipoDeArea, { readonly nome: string; readonly cor: string }>> = { plantacao: { nome: 'Plantação', cor: '#cfa64a' }, praca: { nome: 'Praça', cor: '#c9c3b4' } }
/** Como as ruas de dentro de um bairro nascem. */
export const TRACADOS = [['torto', 'Torto'], ['grade', 'Em grade'], ['anel', 'Em anel'], ['nenhum', 'Sem ruas']] as const // as const: cada id é um traçado do tipo Tracado
/** O jeito de cada bairro aparecer na tela enquanto ele não escreve um nome: o que ele é. */
export const tituloDaZona = (zona: { readonly tipo: TipoDeZona; readonly nome: string }): string => (zona.nome === '' ? ZONAS[zona.tipo].nome : zona.nome)

type Tom = readonly [material: MaterialDoTelhado, cor: string]
export interface PaletaDoEstilo {
  readonly nome: string
  readonly tons: readonly Tom[]
  readonly parede?: CorDaParede
}
export interface EstiloDoCatalogo {
  readonly nome: string
  /** Os telhados que nascem sozinhos nele, com o peso de cada um. */
  readonly formas: readonly (readonly [forma: FormaDoTelhado, peso: number])[]
  /** O tipo de rua que ele abre. */
  readonly rua: string
  readonly cores: Readonly<Partial<Record<string, PaletaDoEstilo>>>
  /** As cores de quem não escolheu. */
  readonly padrao: string
}

const TONS_DE_IMPERIO = 14
const doImperio = (estilo: EstiloDoImperio, material: MaterialDoTelhado): readonly Tom[] =>
  PALETAS_DO_IMPERIO.filter((p) => p.estilo === estilo && p.classe !== 'estrangeiros').flatMap((p) => p.tons.map(([, cor]): Tom => [material, cor])).slice(0, TONS_DE_IMPERIO)
const CAL_BRANCA: CorDaParede = [237, 232, 221]
const CAL_CREME: CorDaParede = [236, 222, 192]

export const ESTILOS: Readonly<Record<EstiloDaCasa, EstiloDoCatalogo>> = {
  medieval: { nome: 'Medieval', formas: [['duas', 6], ['meia', 2], ['quatro', 2]], rua: 'pedra', padrao: 'barro', cores: Object.fromEntries(PALETAS.map((p) => [p.id, { nome: p.nome, tons: p.tons }])) },
  costeiro: {
    nome: 'Costeiro', formas: [['cubo', 6], ['cupula', 2], ['cone', 1], ['abobada', 2]], rua: 'pedra', padrao: 'azul',
    cores: {
      azul: { nome: 'Branca e azul', tons: [['cal', '#4270b0'], ['cal', '#3f689f'], ['cal', '#4a7cc0']], parede: CAL_BRANCA },
      agua: { nome: 'Verde-água', tons: [['cal', '#3f9a94'], ['cal', '#4aa59c']], parede: CAL_BRANCA },
      terracota: { nome: 'Terracota', tons: [['cal', '#b8613f'], ['cal', '#a9573a']], parede: CAL_CREME },
    },
  },
  imperio: {
    nome: 'Império', formas: [['quatro', 3], ['duas', 4]], rua: 'avenida', padrao: 'classico',
    cores: { classico: { nome: 'Clássico', tons: doImperio('classico', 'telhas') }, oriental: { nome: 'Oriental', tons: doImperio('oriental', 'curva') }, deserto: { nome: 'Do deserto', tons: doImperio('deserto', 'terraco') } },
  },
  moderno: {
    nome: 'Moderno', formas: [['laje', 1]], rua: 'asfalto', padrao: 'concreto',
    cores: {
      concreto: { nome: 'Concreto', tons: [['laje', '#a9a89f'], ['laje', '#8f9594'], ['laje', '#b7ab98'], ['laje', '#c9c4b8'], ['laje', '#7f868c'], ['laje', '#9c8d7c']] },
      tijolo: { nome: 'Tijolo', tons: [['laje', '#a07a66'], ['laje', '#8d6656'], ['laje', '#b49a86'], ['laje', '#9b948a']] },
    },
  },
}
export const paletaPadrao = (estilo: EstiloDaCasa): string => ESTILOS[estilo].padrao

/** As formas de telhado que ele escolhe à mão, em qualquer estilo. */
export const TELHADOS: readonly Opcao<FormaDoTelhado>[] = [
  ['duas', 'Duas águas'], ['quatro', 'Quatro águas'], ['meia', 'Meia água cortada'], ['curvo', 'Curvo'], ['terraco', 'Terraço'], ['patio', 'Pátio no meio'],
  ['cubo', 'Cal e terraço'], ['cupula', 'Cúpula'], ['cone', 'Cone'], ['abobada', 'Abóbada'], ['laje', 'Laje'],
]
export const MATERIAIS: readonly Opcao<MaterialDoTelhado>[] = [['telhas', 'Telha'], ['ardosia', 'Ardósia'], ['tabuinhas', 'Tabuinha'], ['palha', 'Palha']]
export const CORES_DE_TELHADO: readonly string[] = ['#a1654a', '#8a5a46', '#b0755a', '#85443a', '#5b6670', '#7f8789', '#6b7455', '#b39a5e', '#7f7062', '#587a70', '#d8c39a', '#4270b0', '#3f9a94', '#a9a89f']

export interface PredioDoCatalogo {
  readonly id: string
  readonly nome: string
  readonly w: number
  readonly d: number
  readonly uso: TipoDeLote
  readonly andares?: number
  readonly loja?: string
  readonly telhado?: FormaDoTelhado
  readonly estilo?: EstiloDaCasa
}
/** O que nasce à mão, com um clique. */
export const PREDIOS: readonly PredioDoCatalogo[] = [
  { id: 'casinha', nome: 'Casa pequena', w: 5, d: 5, uso: 'simples' },
  { id: 'casa', nome: 'Casa comprida', w: 6, d: 8, uso: 'simples' },
  { id: 'sobrado', nome: 'Sobrado', w: 5, d: 8, uso: 'densas', andares: 3 },
  { id: 'loja', nome: 'Loja', w: 7, d: 6, uso: 'comercio', andares: 2 },
  { id: 'taverna', nome: 'Taverna', w: 10, d: 8, uso: 'comercio', andares: 2, loja: 'taverna' },
  { id: 'ferraria', nome: 'Ferraria', w: 7, d: 8, uso: 'oficina', loja: 'ferraria' },
  { id: 'armazem', nome: 'Armazém', w: 14, d: 8, uso: 'porto', loja: 'armazem' },
  { id: 'casarao', nome: 'Casarão', w: 14, d: 12, uso: 'nobre', andares: 2, telhado: 'patio' },
  { id: 'templo', nome: 'Templo', w: 16, d: 14, uso: 'templo', andares: 3, telhado: 'quatro' },
  { id: 'predio', nome: 'Prédio de hoje', w: 12, d: 11, uso: 'densas', andares: 8, estilo: 'moderno' },
]

export interface PecaSolta {
  readonly id: string
  readonly nome: string
  readonly peca: string
  /** O que ela ocupa. */
  readonly raio: number
}
export const SOLTAS: readonly PecaSolta[] = [
  { id: 'chafariz', nome: 'Chafariz', peca: 'chafariz', raio: 2 },
  { id: 'poco', nome: 'Poço', peca: 'poco', raio: 1 },
  { id: 'estatua', nome: 'Estátua', peca: 'estatua', raio: 1 },
  { id: 'barraca', nome: 'Barraca', peca: 'barraca0', raio: 1.1 },
  { id: 'carroca', nome: 'Carroça', peca: 'carroca', raio: 1.3 },
  { id: 'caixas', nome: 'Caixas', peca: 'caixas', raio: 1 },
  { id: 'horta', nome: 'Horta', peca: 'horta0', raio: 1.4 },
  { id: 'torre', nome: 'Torre', peca: 'torre', raio: 2.2 },
  // Este entra no mapa como moinho da cidade (`moinhoNoConstrutor.ts`), com as pás girando.
  { id: 'moinho', nome: 'Moinho', peca: 'moinho', raio: 7 },
]

export interface PlantaDoCatalogo {
  readonly nome: string
  readonly pecas: readonly string[]
  /** O do desenho em tamanho 1. */
  readonly raio: number
  readonly passo: number
}
export const PLANTAS: Readonly<Record<GrupoDePlanta, PlantaDoCatalogo>> = {
  arvore: { nome: 'Árvores', pecas: ['copa0', 'copa1', 'copa2', 'copa3', 'copa4', 'copa5', 'copa6'], raio: 1.7, passo: 3.1 },
  palmeira: { nome: 'Palmeiras', pecas: ['palmeira0', 'palmeira1'], raio: 1.5, passo: 3.2 },
  oliveira: { nome: 'Oliveiras', pecas: ['copaOliva0', 'copaOliva1', 'copaManso0', 'copaManso1'], raio: 1.5, passo: 3 },
  moita: { nome: 'Moitas', pecas: ['moita0', 'moita1', 'moita2'], raio: 0.8, passo: 1.9 },
  flor: { nome: 'Flores', pecas: ['moitaFlor0', 'moitaFlor1', 'moitaFlor2'], raio: 0.8, passo: 1.8 },
  pedra: { nome: 'Pedras', pecas: ['rochaDoMar0', 'rochaDoMar1', 'rochedo0', 'pedraDaPraia'], raio: 0.8, passo: 2.6 },
}
export const LAVOURAS: readonly Opcao<string>[] = [['trigo', 'Trigo'], ['verdura', 'Verdura'], ['arada', 'Terra arada'], ['pasto', 'Pasto']]
export const MEIOS_DE_PRACA: readonly Opcao<string>[] = [['chafariz', 'Chafariz'], ['poco', 'Poço'], ['estatua', 'Estátua'], ['nada', 'Nada']]

export const OBRAS: Readonly<Record<FeitioDaObra, { readonly nome: string; readonly largura: number; readonly chao: ChaoDaRua }>> = {
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
  pier: { nome: 'Píer', largura: 2.6, chao: 'terra-batida' },
  cais: { nome: 'Cais', largura: 5, chao: 'lajotas' },
}

/** De beira a beira, em casas: do riacho ao rio que é quase um braço de mar; e do píer estreito ao cais largo. */
export const LARGURA_DA_AGUA = [1, 60] as const // as const: o menor e o maior
export const LARGURA_DA_OBRA = [1.4, 14] as const // as const: o menor e o maior

/** As vistas: a rampa de cor de cada uma, do pouco ao muito. O trabalho usa a cor do tipo de bairro. */
export const VISTAS = {
  moradores: { nome: 'Moradores', pouco: 'casa vazia', muito: 'casa cheia', rampa: ['#2c4258', '#3f7391', '#6fb0a8', '#cfd88a', '#f6e3a0'] },
  trabalho: { nome: 'Trabalho', pouco: '', muito: '', rampa: [] },
  riqueza: { nome: 'Riqueza', pouco: 'pobre', muito: 'rico', rampa: ['#4a3b52', '#7a4f64', '#b06f5a', '#dda24c', '#ffe08a'] },
  perigo: { nome: 'Perigo', pouco: 'seguro', muito: 'perigoso', rampa: ['#3d6b5e', '#7f9a62', '#d6b45a', '#cf7440', '#b0332f'] },
  movimento: { nome: 'Movimento', pouco: 'rua parada', muito: 'rua cheia', rampa: ['#3a4a63', '#4f7fa0', '#8fbf9a', '#efc457', '#e8683c'] },
} as const // as const: os nomes das vistas são o tipo Vista
export type Vista = keyof typeof VISTAS
