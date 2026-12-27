/**
 * O FUNDO DA CENA, regra pura (26/12/2026): os 15 fundos com o nome, a cor de fábrica e a altura em que nascem, e o efeito
 * de cada altura. As três vistas do alto de 16/12/2026 continuam com a conta delas em `vistaDoPredio.ts`.
 * Quem chama: `vistaDoPredio.ts` (`efeitoDeFora`), `lib/doMapFile/` (leitura e formato 13), `lib/vista/fundos/ladrilho.ts`
 * (a cor de fábrica), `pixi/fundoDaCena.ts` (o desenho dos dois lados) e `components/fundo/FundoDaCena.tsx` (o painel).
 */
import { FUNDOS_DA_CENA, type AjusteFinoDeFora, type AlturaDoFundo, type IdDoFundo, type LadoDeFora } from '../types/mapa/vista'

export interface FichaDoFundo {
  readonly nome: string
  /** A cor de fábrica, a que o mestre pode trocar. */
  readonly cor: string
  /** O que a cor pinta, para o rótulo do campo ("Cor da água"). */
  readonly daCor: string
  /** A altura em que o fundo nasce: chão e água encostados no mapa; céu e abismo, longe. */
  readonly altura: AlturaDoFundo
  /** Por que a hora não muda este fundo; ausente = muda. */
  readonly semHora?: string
}

const DENTRO_DO_TUNEL = 'Dentro do túnel a hora não muda: quem ilumina são os lampiões.'

export const FICHA_DO_FUNDO: Readonly<Record<IdDoFundo, FichaDoFundo>> = {
  marAberto: { nome: 'Mar', cor: '#25557f', daCor: 'da água', altura: 'rente' },
  campo: { nome: 'Campo', cor: '#8cbf80', daCor: 'da grama', altura: 'rente' },
  mata: { nome: 'Mata', cor: '#4a9b62', daCor: 'das copas', altura: 'rente' },
  cidade: { nome: 'Cidade', cor: '#b56e50', daCor: 'dos telhados', altura: 'rente' },
  trilhos: { nome: 'Trilhos', cor: '#a9a07f', daCor: 'do chão', altura: 'rente' },
  tunel: { nome: 'Túnel', cor: '#8f8577', daCor: 'da pedra', altura: 'rente', semHora: DENTRO_DO_TUNEL },
  tunelCongelado: { nome: 'Túnel congelado', cor: '#9ccbe0', daCor: 'do gelo', altura: 'rente', semHora: DENTRO_DO_TUNEL },
  nuvens: { nome: 'Nuvens', cor: '#5f9fd4', daCor: 'do céu', altura: 'media' },
  rio: { nome: 'Rio', cor: '#4f8fa8', daCor: 'da água', altura: 'rente' },
  marDeTempestade: { nome: 'Mar de tempestade', cor: '#31505f', daCor: 'da água', altura: 'rente' },
  fundoDoMar: { nome: 'Fundo do mar', cor: '#2f7f96', daCor: 'da água', altura: 'rente' },
  deserto: { nome: 'Deserto', cor: '#deb67c', daCor: 'da areia', altura: 'rente' },
  neve: { nome: 'Neve', cor: '#e4ecf3', daCor: 'da neve', altura: 'rente' },
  ponteSobreOAbismo: { nome: 'Ponte sobre o abismo', cor: '#46526e', daCor: 'do abismo', altura: 'rente' },
  estrelas: { nome: 'Estrelas', cor: '#1a2147', daCor: 'do céu', altura: 'alta', semHora: 'As estrelas já são da noite.' },
}

const TODOS: ReadonlySet<string> = new Set(FUNDOS_DA_CENA)
export const ehFundoDaCena = (id: string): id is IdDoFundo => TODOS.has(id)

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
