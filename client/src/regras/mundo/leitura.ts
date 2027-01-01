/**
 * O MUNDO QUE VEM DE FORA (arquivo do mapa, receita colada): cada parte é conferida sozinha, e a que veio torta cai sozinha.
 * Um gesto com número errado não derruba o mundo nem os outros gestos.
 */
import type { ConhecidoDoMundo, EstiloDoMundo, GestoDoMundo, IdDoBioma, LigaDoMundo, ModoDeViagem, MundoDaCena, PecaDaFolha, PontoDoMundo, QualSolto, SoltoDoMar, TemaDoReino, TipoDeLugar, TransporteDoGrupo } from '../../types/mapa/mundo'
import { FINA, entre } from './base'
import { BIOMAS } from './clima'
import { ESTILO_DE_FABRICA, LIGAS, LISTA_DE_ESTILOS, escolhasDe } from './escolhas'
import { TEMAS } from './reinos'
import { SOLTOS_MAXIMOS } from './soltos'
import { EH_IMAGEM, lerVeiculoNoMapa } from './veiculoNaViagem'

/** A maior semente que se digita e que cabe na conta. */
export const SEMENTE_MAXIMA = 2_000_000_000
/** Tetos do que um arquivo pode trazer: bem acima de uma campanha. Uma campanha de anos não perde traço nenhum ao reabrir. */
const MAX_GESTOS = 20_000, MAX_PONTOS = 6_000, MAX_NOME = 60, MAX_BRASAO = 60_000, MAX_LINHAS = 20_000
/** O campo da nota para na mesma conta: o que ele escreveu nunca volta cortado. */
export const MAX_NOTA = 4_000
const RITMO_MAXIMO = 20_000
/** Até onde o mestre leva a velocidade na tela. */
export const KM_POR_DIA_MAXIMO = 1200
export const FAIXA_MAXIMA = 400
const COR = /^#[0-9a-f]{6}$/i
export const OS_TIPOS: readonly TipoDeLugar[] = ['capital', 'cidade', 'porto', 'fortaleza', 'vila', 'mina', 'torre', 'templo', 'ruina', 'misterio']
export const AS_PECAS: readonly PecaDaFolha[] = ['titulo', 'legenda', 'rosa', 'escala']
export const OS_SOLTOS: readonly QualSolto[] = ['navio', 'monstro']
/** De quantas vezes menor a quantas vezes maior fica o que ele pega do sorteio. */
export const ESCALA_MINIMA = 0.05, ESCALA_MAXIMA = 20
const OS_MODOS: readonly ModoDeViagem[] = ['pe', 'cavalo', 'carroca', 'navio', 'dirigivel']

type Bruto = Readonly<Record<string, unknown>>
const objeto = (v: unknown): Bruto | undefined => (typeof v === 'object' && v !== null && !Array.isArray(v) ? { ...v } : undefined)
const numero = (v: unknown, min: number, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined)
const umDe = <T extends string>(lista: readonly T[], v: unknown): T | undefined => lista.find((o) => o === v)
const texto = (v: unknown, max: number): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined)
/** Fora da folha ainda serve: o traço dele pode começar no vidro em volta. Longe demais, o ponto fica preso na beira, e o traço continua valendo. */
export const naFolha = (v: number): number => entre(v, -500, 3000)
const lugarNaFolha = (v: unknown): number | undefined => { const n = numero(v, -Infinity, Infinity); return n === undefined ? undefined : naFolha(n) }
const raioDe = (v: unknown): number | undefined => numero(v, 1, 1500)
function pontos(v: unknown, minimo = 2): number[] | undefined {
  if (!Array.isArray(v) || v.length < minimo || v.length % 2 !== 0) return undefined
  const lidos: number[] = []
  for (const n of v.slice(0, MAX_PONTOS)) { const q = lugarNaFolha(n); if (q === undefined) return undefined; lidos.push(q) }
  return lidos
}
const ponto = (v: unknown): PontoDoMundo | undefined => { const o = objeto(v), x = lugarNaFolha(o?.x), y = lugarNaFolha(o?.y); return x === undefined || y === undefined ? undefined : { x, y } }

function gestoDe(v: unknown): GestoDoMundo | null {
  const g = objeto(v)
  if (!g) return null
  const { tipo } = g, id = texto(g.id, 80), x = lugarNaFolha(g.x), y = lugarNaFolha(g.y), raio = raioDe(g.raio), noPonto = x !== undefined && y !== undefined
  switch (tipo) {
    case 'terra': case 'mar': case 'aplainar': { const pts = pontos(g.pts); return pts && raio !== undefined ? { tipo, pts, raio } : null }
    case 'clima': { const pts = pontos(g.pts), bioma = umDe<IdDoBioma>(BIOMAS.map((b) => b.id), g.bioma); return pts && raio !== undefined && bioma && bioma !== 'mar' ? { tipo, pts, raio, bioma } : null }
    case 'fronteira': { const pts = pontos(g.pts), reino = numero(g.reino, -1, 999); return pts && raio !== undefined && reino !== undefined ? { tipo, reino, pts, raio } : null }
    case 'serra': { const pts = pontos(g.pts, 4), largura = numero(g.largura, 1, 600), altura = numero(g.altura, 0, 3); return pts && id && largura !== undefined && altura !== undefined ? { tipo, id, pts, largura, altura } : null }
    case 'rio': { const pts = pontos(g.pts); return pts ? { tipo, pts } : null }
    case 'lago': return noPonto && raio !== undefined ? { tipo, x, y, raio, a: numero(g.a, -10, 10) ?? 0.4 } : null
    case 'ilha': return noPonto && raio !== undefined ? { tipo, x, y, raio } : null
    case 'vulcao': return noPonto && id && raio !== undefined ? { tipo, id, x, y, raio } : null
    case 'lugar': { const qual = umDe(OS_TIPOS, g.qual); return noPonto && id && qual ? { tipo, id, qual, x, y } : null }
    case 'mover': return noPonto && id ? { tipo, id, x, y } : null
    case 'tirar': return id ? { tipo, id } : null
    case 'unir': { const a = numero(g.a, 0, 999), b = numero(g.b, 0, 999); return a !== undefined && b !== undefined ? { tipo, a, b } : null }
    case 'separar': return noPonto ? { tipo, x, y } : null
    case 'estrada': { const a = texto(g.a, 80), b = texto(g.b, 80), pts = Array.isArray(g.pts) && g.pts.length === 0 ? [] : pontos(g.pts); return a && b && a !== b && pts ? { tipo, a, b, pts, ...(g.fora === true && { fora: true }) } : null }
    case 'pedaco': { const qual = umDe(['ilha', 'lago'], g.qual), k = numero(g.k, 0, FINA.w * FINA.h - 1), escala = escalaDe(g.escala); return noPonto && qual && k !== undefined && raio !== undefined && escala !== undefined ? { tipo, qual, k: Math.round(k), x, y, raio, escala, ...levado(g) } : null }
    case 'mata': { const bioma = umDe<IdDoBioma>(BIOMAS.map((b) => b.id), g.bioma), escala = escalaDe(g.escala); return noPonto && id && bioma && bioma !== 'mar' && raio !== undefined && escala !== undefined ? { tipo, id, x, y, raio, escala, bioma, ...levado(g) } : null }
    default: return null
  }
}
const escalaDe = (v: unknown): number | undefined => numero(v, ESCALA_MINIMA, ESCALA_MAXIMA)
const levado = (g: Bruto): { copia?: true; fora?: true } => ({ ...(g.copia === true && { copia: true }), ...(g.fora === true && { fora: true }) })
function soltoDe(v: unknown): SoltoDoMar | null {
  const q = objeto(v) ?? {}, id = texto(q.id, 80), qual = umDe(OS_SOLTOS, q.qual), p = ponto(q), escala = escalaDe(q.escala)
  return id && qual && p && escala !== undefined ? { id, qual, ...p, escala } : null
}
function conhecidoDe(v: unknown): ConhecidoDoMundo | null {
  const g = objeto(v)
  if (!g) return null
  const { tipo } = g
  if (tipo === 'tudo' || tipo === 'nada') return { tipo }
  if (tipo === 'reino') { const id = numero(g.id, 0, 999); return id === undefined ? null : { tipo, id } }
  if (tipo !== 'andou' && tipo !== 'abriu' && tipo !== 'fechou') return null
  const pts = pontos(g.pts), raio = raioDe(g.raio)
  return pts && raio !== undefined ? { tipo, pts, raio } : null
}
function lista<T>(v: unknown, ler: (q: unknown) => T | null): T[] | undefined {
  if (!Array.isArray(v)) return undefined
  const boas: T[] = []
  for (const q of v.slice(0, MAX_GESTOS)) { const lido = ler(q); if (lido !== null) boas.push(lido) }
  return boas.length ? boas : undefined
}
/** Um dicionário com o valor de cada chave conferido. Vazio não se grava. */
function dicionario<T>(v: unknown, ler: (q: unknown) => T | undefined): Record<string, T> | undefined {
  const o = objeto(v), bom: Record<string, T> = {}
  if (!o) return undefined
  for (const [id, q] of Object.entries(o).slice(0, MAX_LINHAS)) { const lido = ler(q); if (lido !== undefined && id.length <= 80 && id !== '__proto__') bom[id] = lido }
  return Object.keys(bom).length ? bom : undefined
}
function porChave<K extends string, T>(chaves: readonly K[], v: unknown, ler: (q: unknown) => T | undefined): Partial<Record<K, T>> | undefined {
  const o = objeto(v), bom: Partial<Record<K, T>> = {}
  if (!o) return undefined
  for (const k of chaves) { const lido = ler(o[k]); if (lido !== undefined) bom[k] = lido }
  return Object.keys(bom).length ? bom : undefined
}
const bandeira = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)
function reinoDe(v: unknown): { cor?: string; tema?: TemaDoReino } | undefined {
  const o = objeto(v), cor = typeof o?.cor === 'string' && COR.test(o.cor) ? o.cor : undefined, tema = umDe<TemaDoReino>(TEMAS.map((t) => t.id), o?.tema)
  return cor === undefined && tema === undefined ? undefined : { ...(cor === undefined ? {} : { cor }), ...(tema === undefined ? {} : { tema }) }
}

function transporteDe(v: unknown): TransporteDoGrupo | null {
  const o = objeto(v) ?? {}, desenho = lerVeiculoNoMapa(o), ficha = texto(o.ficha, 80), modo = umDe(OS_MODOS, o.modo)
  return desenho && ficha && modo ? { ...desenho, ficha, modo, ...(o.escondido === true && { escondido: true }) } : null
}
/** O que é só desta campanha: a chave de consultar e os veículos dela. Numa receita colada não faria sentido. */
function lerDaMesa(o: Bruto): Pick<MundoDaCena, DaMesa> {
  const transporte = transporteDe(o.transporte), ritmoDosVeiculos = dicionario(o.ritmoDosVeiculos, (q) => numero(q, 1, RITMO_MAXIMO))
  return { ...(o.consulta === true && { consulta: true }), ...(o.visitado === true && { visitado: true }), ...(transporte && { transporte }), ...(ritmoDosVeiculos && { ritmoDosVeiculos }), ...(o.semVeiculo === true && { semVeiculo: true }) }
}

/** O que o mestre desenhou, trocou e contou: a parte que a receita leva no fim da linha. O que é só desta mesa fica de fora. */
export type FeitoPeloMestre = Omit<MundoDaCena, 'semente' | 'escolhas' | 'estilo' | 'pele' | DaMesa>
type DaMesa = 'consulta' | 'visitado' | 'transporte' | 'ritmoDosVeiculos' | 'semVeiculo'
export function lerFeitoPeloMestre(v: unknown): FeitoPeloMestre {
  const o = objeto(v) ?? {}
  const ligas = porChave<LigaDoMundo, boolean>(LIGAS.map(([id]) => id), o.ligas, bandeira), gestos = lista(o.gestos, gestoDe), nomes = dicionario(o.nomes, (q) => texto(q, MAX_NOME)), reinos = dicionario(o.reinos, reinoDe)
  const pecas = porChave(AS_PECAS, o.pecas, ponto), segredos = dicionario(o.segredos, bandeira), notas = dicionario(o.notas, (q) => texto(q, MAX_NOTA) || undefined)
  const brasoes = dicionario(o.brasoes, (q) => (typeof q === 'string' && q.length <= MAX_BRASAO && EH_IMAGEM.test(q) ? q : undefined)), conhecido = lista(o.conhecido, conhecidoDe), grupo = ponto(o.grupo)
  // A lista vazia se guarda: é o mestre que tirou todos.
  const soltos = Array.isArray(o.soltos) ? (lista(o.soltos.slice(0, SOLTOS_MAXIMOS), soltoDe) ?? []) : undefined
  const minutos = numero(o.minutos, 0, 1e9), faixa = numero(o.faixa, 0, FAIXA_MAXIMA), ritmo = porChave(OS_MODOS, o.ritmo, (q) => numero(q, 1, RITMO_MAXIMO))
  const pinos = dicionario(o.pinos, (q) => texto(q, 80) || undefined), sementesDasCidades = dicionario(o.sementesDasCidades, (q) => { const n = numero(q, 0, SEMENTE_MAXIMA); return n === undefined ? undefined : Math.round(n) })
  return {
    ...(ligas && { ligas }), ...(gestos && { gestos }), ...(soltos && { soltos }), ...(nomes && { nomes }), ...(reinos && { reinos }), ...(pecas && { pecas }), ...(segredos && { segredos }), ...(notas && { notas }), ...(brasoes && { brasoes }),
    ...(conhecido && { conhecido }), ...(grupo && { grupo }), ...(minutos && { minutos }), ...(faixa !== undefined && { faixa }), ...(ritmo && { ritmo }), ...(pinos && { pinos }), ...(sementesDasCidades && { sementesDasCidades }),
  }
}

/** O mundo gravado na cena, ou nada se nem a semente se salva. */
export function lerMundoDaCena(v: unknown): MundoDaCena | undefined {
  const o = objeto(v), semente = numero(o?.semente, 0, SEMENTE_MAXIMA)
  if (!o || semente === undefined) return undefined
  const estilo: EstiloDoMundo = umDe(LISTA_DE_ESTILOS, o.estilo) ?? ESTILO_DE_FABRICA
  return { semente: Math.round(semente), escolhas: escolhasDe(objeto(o.escolhas) ?? {}), estilo, pele: Math.round(entre(numero(o.pele, 0, SEMENTE_MAXIMA) ?? 1, 1, SEMENTE_MAXIMA)), ...lerFeitoPeloMestre(o), ...lerDaMesa(o) }
}
