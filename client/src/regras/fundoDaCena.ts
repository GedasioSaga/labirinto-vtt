/**
 * O FUNDO DA CENA, regra pura (26/12/2026): os 15 fundos com o nome, a cor de fábrica e a altura em que nascem, e o efeito
 * de cada altura. As três vistas do alto de 16/12/2026 continuam com a conta delas em `vistaDoPredio.ts`.
 * Desde 27/12/2026, também quais se mexem parados (`vivo`) e a família de cada um, para a viagem do veículo.
 * Quem chama: `vistaDoPredio.ts` (`efeitoDeFora`), `lib/doMapFile/` (leitura e formato 13), `lib/vista/fundos/ladrilho.ts`
 * (a cor de fábrica), `pixi/fundoDaCena.ts` (o desenho dos dois lados) e `components/fundo/FundoDaCena.tsx` (o painel).
 */
import { FUNDOS_DA_CENA, type AjusteFinoDeFora, type AlturaDoFundo, type IdDoFundo, type LadoDeFora } from '../types/mapa/vista'

export interface FichaDoFundo {
  readonly nome: string
  /** A cor de fábrica, a que o mestre pode trocar. */
  readonly cor: string
  /** A cor média do desenho pronto, de dia e na cor de fábrica: é ela que segura a tela enquanto ele é pintado. */
  readonly tom: string
  /** O que a cor pinta, para o rótulo do campo ("Cor da água"). */
  readonly daCor: string
  /** A altura em que o fundo nasce: chão e água encostados no mapa; céu e abismo, longe. */
  readonly altura: AlturaDoFundo
  /** Por que a hora não muda este fundo; ausente = muda. */
  readonly semHora?: string
  /** O que se mexe nele com "O fundo se mexe" ligado, para a frase do painel; ausente = só corre com o veículo. */
  readonly vivo?: string
}

/** Como o fundo passa quando o veículo anda, e que som e balanço ele pede. */
export type FamiliaDoFundo = 'agua' | 'ar' | 'trilhos' | 'tunel' | 'terra'

const DENTRO_DO_TUNEL = 'Dentro do túnel a hora não muda: quem ilumina são os lampiões.'

export const FICHA_DO_FUNDO: Readonly<Record<IdDoFundo, FichaDoFundo>> = {
  marAberto: { nome: 'Mar', cor: '#25557f', tom: '#234d71', daCor: 'da água', altura: 'rente', vivo: 'As ondas andam devagar.' },
  campo: { nome: 'Campo', cor: '#8cbf80', tom: '#99ad7b', daCor: 'da grama', altura: 'rente' },
  mata: { nome: 'Mata', cor: '#4a9b62', tom: '#66945d', daCor: 'das copas', altura: 'rente' },
  cidade: { nome: 'Cidade', cor: '#b56e50', tom: '#9b8f74', daCor: 'dos telhados', altura: 'rente' },
  trilhos: { nome: 'Trilhos', cor: '#a9a07f', tom: '#979a72', daCor: 'do chão', altura: 'rente' },
  tunel: { nome: 'Túnel', cor: '#8f8577', tom: '#796759', daCor: 'da pedra', altura: 'rente', semHora: DENTRO_DO_TUNEL },
  tunelCongelado: { nome: 'Túnel congelado', cor: '#9ccbe0', tom: '#6f92ad', daCor: 'do gelo', altura: 'rente', semHora: DENTRO_DO_TUNEL },
  nuvens: { nome: 'Nuvens', cor: '#5f9fd4', tom: '#6691b6', daCor: 'do céu', altura: 'media', vivo: 'As nuvens andam com o vento, as de cima mais devagar.' },
  rio: { nome: 'Rio', cor: '#4f8fa8', tom: '#7fa081', daCor: 'da água', altura: 'rente' },
  marDeTempestade: { nome: 'Mar de tempestade', cor: '#31505f', tom: '#35505c', daCor: 'da água', altura: 'rente', vivo: 'As ondas andam depressa.' },
  fundoDoMar: { nome: 'Fundo do mar', cor: '#2f7f96', tom: '#4a7d7f', daCor: 'da água', altura: 'rente', vivo: 'A luz da superfície mexe, e as algas balançam.' },
  deserto: { nome: 'Deserto', cor: '#deb67c', tom: '#d3a871', daCor: 'da areia', altura: 'rente', vivo: 'O vento sopra a areia.' },
  neve: { nome: 'Neve', cor: '#e4ecf3', tom: '#b8cadb', daCor: 'da neve', altura: 'rente', vivo: 'O vento sopra a neve.' },
  ponteSobreOAbismo: { nome: 'Ponte sobre o abismo', cor: '#46526e', tom: '#645f60', daCor: 'do abismo', altura: 'rente' },
  estrelas: { nome: 'Estrelas', cor: '#1a2147', tom: '#151930', daCor: 'do céu', altura: 'alta', semHora: 'As estrelas já são da noite.', vivo: 'As estrelas maiores piscam devagar.' },
}

/** "O fundo se mexe": a força em que o fundo escolhido agora nasce, e os limites da barra. */
export const VIDA_DE_FABRICA = 50
export const VIDA_MIN = 10
export const VIDA_MAX = 100

const FAMILIA_DO_FUNDO: Readonly<Record<IdDoFundo, FamiliaDoFundo>> = {
  marAberto: 'agua',
  marDeTempestade: 'agua',
  fundoDoMar: 'agua',
  rio: 'agua',
  nuvens: 'ar',
  estrelas: 'ar',
  trilhos: 'trilhos',
  tunel: 'tunel',
  tunelCongelado: 'tunel',
  campo: 'terra',
  mata: 'terra',
  cidade: 'terra',
  deserto: 'terra',
  neve: 'terra',
  ponteSobreOAbismo: 'terra',
}

const TODOS: ReadonlySet<string> = new Set(FUNDOS_DA_CENA)
export const ehFundoDaCena = (id: string): id is IdDoFundo => TODOS.has(id)

/** A família do fundo; cena sem fundo, ou com uma vista do alto, anda como em terra. */
export const familiaDoFundo = (paisagem: string | undefined): FamiliaDoFundo => (paisagem !== undefined && ehFundoDaCena(paisagem) ? FAMILIA_DO_FUNDO[paisagem] : 'terra')

/** O que se mexe neste fundo parado, na frase do painel; `null` = nada. */
export const vidaDoFundo = (paisagem: string): string | null => (ehFundoDaCena(paisagem) ? (FICHA_DO_FUNDO[paisagem].vivo ?? null) : null)

/** "Fundo no lugar do escuro" como o mestre deixou: ligado de fábrica nos 15, desligado nas três vistas do alto. */
export const fundoNoLugarDoEscuro = ({ paisagem, noEscuro }: Pick<LadoDeFora, 'paisagem' | 'noEscuro'>): boolean => noEscuro ?? ehFundoDaCena(paisagem)

/** Uma cor de tinta como o arquivo e o fio a aceitam. */
export const COR_DO_FUNDO = /^#[0-9a-f]{6}$/i

/** O efeito que cada altura dá ao fundo. `mexe`: quanto ele anda com o mapa (100 = junto). O tamanho segue o zoom do mapa. */
export const EFEITO_DO_FUNDO: Readonly<Record<AlturaDoFundo, Readonly<Required<AjusteFinoDeFora>>>> = {
  rente: { tamanho: 100, desfoque: 0, escuro: 0, mexe: 100, beirada: true },
  baixa: { tamanho: 80, desfoque: 1, escuro: 10, mexe: 80, beirada: true },
  media: { tamanho: 62, desfoque: 2, escuro: 18, mexe: 60, beirada: true },
  alta: { tamanho: 46, desfoque: 3, escuro: 24, mexe: 42, beirada: true },
}
