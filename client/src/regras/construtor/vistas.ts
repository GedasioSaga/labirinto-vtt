/**
 * AS VISTAS DA CIDADE: a casa na cor de quantos moram nela, do que a gente dela faz, do tipo, da riqueza ou do perigo do bairro. Só a tela do
 * mestre as desenha: não mudam o mapa nem vão pela rede. Puro.
 */
import { sorte } from '../cidade/contas'
import { AREAS, VISTAS, ZONAS, type OndeTrabalha } from './catalogo'
import { fichaQueVale, type ContaDaGente, type DeOndeVem } from './genteDoMapa'
import type { Olhar } from './olhar'
import type { Casa, FichaDaGente } from './tipos'

export type VistaDaCidade = 'moradores' | 'oficio' | 'tipo' | 'riqueza' | 'perigo'
export const VISTAS_DA_CIDADE: readonly { readonly id: VistaDaCidade; readonly nome: string; readonly dica: string }[] = [
  { id: 'moradores', nome: 'Gente por casa', dica: 'Quantos moram em cada casa' },
  { id: 'oficio', nome: 'Ofício', dica: 'Onde trabalha quem sustenta a casa' },
  { id: 'tipo', nome: 'Tipo de casa', dica: 'Para que cada casa serve' },
  { id: 'riqueza', nome: 'Riqueza', dica: 'Do mais pobre ao mais rico' },
  { id: 'perigo', nome: 'Perigo', dica: 'Do mais seguro ao mais perigoso' },
]

/** Os tons da rampa. Mais que isto não se distingue, e cada tom é um traço só na tela. */
const TONS = 14
/** Casa com tanta gente já é a cor mais clara. */
const CHEIA = 14
/** Casas do mesmo bairro não têm a mesma riqueza: cada uma foge um pouco da do bairro. */
const FOGE = 0.18
const FORA_DE_CASA: Readonly<Record<Exclude<OndeTrabalha, keyof typeof ZONAS>, { readonly nome: string; readonly cor: string }>> = {
  plantacao: { nome: 'Na plantação', cor: AREAS.plantacao.cor }, rua: { nome: 'Pelas ruas', cor: '#8fa7b8' }, casa: { nome: 'Em casa', cor: '#a8998a' },
}
const NINGUEM = { nome: 'Ninguém trabalha', cor: '#4b4a52' }

/** Um tom e as casas dele. `nome` só nas vistas de categoria. */
export interface TomDaVista {
  readonly cor: string
  readonly nome: string | null
  readonly casas: readonly Casa[]
}
type Rampa = (typeof VISTAS)['moradores' | 'riqueza' | 'perigo']
export const rampaDa = (vista: VistaDaCidade): Rampa | null => (vista === 'oficio' || vista === 'tipo' ? null : VISTAS[vista])

const canal = (cor: string, k: number): number => Number.parseInt(cor.slice(1 + k * 2, 3 + k * 2), 16)
/** A cor da rampa em `t`, de 0 a 1. */
function corNaRampa(rampa: readonly string[], t: number): string {
  const em = Math.min(1, Math.max(0, t)) * (rampa.length - 1)
  const k = Math.min(rampa.length - 2, Math.floor(em))
  const [a, b] = [rampa[k], rampa[k + 1]]
  return `rgb(${[0, 1, 2].map((c) => Math.round(canal(a, c) + (canal(b, c) - canal(a, c)) * (em - k))).join(', ')})`
}

const quantos = new WeakMap<ContaDaGente, ReadonlyMap<number, ContaDaGente['porCasa'][number]>>()
/** A conta de cada casa pelo número dela. */
export function contaPorCasa(conta: ContaDaGente): ReadonlyMap<number, ContaDaGente['porCasa'][number]> {
  const pronta = quantos.get(conta) ?? new Map(conta.porCasa.map((linha) => [linha[0], linha]))
  quantos.set(conta, pronta)
  return pronta
}

function categoria(vista: 'oficio' | 'tipo', casa: Casa, onde: OndeTrabalha | null): { readonly nome: string; readonly cor: string } {
  if (vista === 'tipo') return ZONAS[casa.uso]
  if (onde === null) return NINGUEM
  return onde === 'plantacao' || onde === 'rua' || onde === 'casa' ? FORA_DE_CASA[onde] : ZONAS[onde]
}

/** As casas por tom, do maior grupo ao menor nas categorias e de baixo para cima nas rampas. */
export function pintarAVista(vista: VistaDaCidade, olhar: Olhar, conta: ContaDaGente, de: DeOndeVem): readonly TomDaVista[] {
  const porCasa = contaPorCasa(conta)
  const { casas, zonas } = olhar.dados.tabelas
  const rampa = rampaDa(vista)
  if (rampa === null || vista === 'oficio' || vista === 'tipo') {
    const grupos = new Map<string, { readonly cor: string; readonly casas: Casa[] }>()
    for (const casa of casas) {
      const { nome, cor } = categoria(vista === 'tipo' ? 'tipo' : 'oficio', casa, porCasa.get(casa.id)?.[2] ?? null)
      const grupo = grupos.get(nome)
      if (grupo === undefined) grupos.set(nome, { cor, casas: [casa] })
      else grupo.casas.push(casa)
    }
    return [...grupos].map(([nome, g]) => ({ ...g, nome })).sort((a, b) => b.casas.length - a.casas.length)
  }
  const fichas = new Map<number, FichaDaGente>(zonas.map((z) => [z.id, fichaQueVale(de, z)]))
  const valor = (casa: Casa): number => (vista === 'moradores' ? (porCasa.get(casa.id)?.[1] ?? 0) / CHEIA : (fichas.get(casa.zona)?.[vista] ?? 0) + (sorte(casa.semente, vista.length) - 0.5) * FOGE)
  const tons = Array.from({ length: TONS }, (_, k): { readonly cor: string; readonly nome: null; readonly casas: Casa[] } => ({ cor: corNaRampa(rampa.rampa, k / (TONS - 1)), nome: null, casas: [] }))
  for (const casa of casas) tons[Math.min(TONS - 1, Math.floor(Math.min(1, Math.max(0, valor(casa))) * TONS))].casas.push(casa)
  return tons.filter((t) => t.casas.length > 0)
}
