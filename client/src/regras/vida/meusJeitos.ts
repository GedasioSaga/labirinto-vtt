import type { Periodo } from '../../types/map'
import { type FazerDoDia, FAZERES_DO_DIA, type JeitoDaFicha, type JeitoSalvo, type PontoDoDia } from '../../types/mapa/diaDaFicha'
import { ATENCOES_DO_GUARDA, type VidaDaFicha } from '../../types/mapa/vida'
import { lerCor, lerJeito, PONTOS_DA_RONDA_NO_ARQUIVO } from './diaNoArquivo'
import { JEITOS } from './jeitos'
import { rondaDoDia, rondaVale } from './ronda'

/**
 * "MEUS JEITOS" (R2.4 da rotina de NPC): o mestre guarda o jeito que ajustou numa ficha (o que faz em cada hora, a
 * ronda, a atenção e a cor) com um nome e reusa em qualquer cena da aventura (`Adventure.jeitos`, `lib/adventure.ts`).
 * Como no protótipo aprovado (`docs/design/imersao/rotina/app.js`, `guardarJeito`): o nome nasce "Guarda do Tomé".
 *
 * A ronda vai em casas, relativa a onde a ficha estava: no outro mapa ela anda o mesmo desenho a partir de onde a
 * ficha nova está (`rondaDoJeitoSalvo`); o lugar de cada coisa sai de novo do palpite. Puro (muro `regras-puras`).
 */

/** Teto de jeitos guardados numa aventura (lido do disco). */
export const TETO_DE_MEUS_JEITOS = 60
/** Teto do nome de um jeito guardado. */
export const NOME_MAXIMO_DO_JEITO = 40
const ID_MAXIMO = 80
/** Teto de cada coordenada da ronda em casas (a ronda de fábrica fica a até 9). */
const RONDA_MAXIMA_CASAS = 200
const PERIODOS: readonly Periodo[] = ['dia', 'tarde', 'noite']

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(valor: unknown, teto: number): string | undefined {
  if (typeof valor !== 'string') return undefined
  const limpo = valor.trim()
  return limpo.length > 0 && limpo.length <= teto ? limpo : undefined
}

function casa(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= RONDA_MAXIMA_CASAS
}

function lerFaz(valor: unknown): Record<Periodo, FazerDoDia> | undefined {
  if (!ehRegistro(valor)) return undefined
  const [dia, tarde, noite] = PERIODOS.map((p) => FAZERES_DO_DIA.find((f) => f === valor[p]))
  return dia === undefined || tarde === undefined || noite === undefined ? undefined : { dia, tarde, noite }
}

function lerRonda(valor: unknown): PontoDoDia[] | undefined {
  if (!Array.isArray(valor) || valor.length < 2 || valor.length > PONTOS_DA_RONDA_NO_ARQUIVO) return undefined
  const pontos: PontoDoDia[] = []
  for (const p of valor) {
    if (!ehRegistro(p) || !casa(p.x) || !casa(p.y)) return undefined
    pontos.push({ x: p.x, y: p.y })
  }
  return pontos
}

/** Um jeito guardado; `null` = torto (sem id, nome, base ou o que faz). Os opcionais tortos saem sozinhos. */
function lerJeitoSalvo(valor: unknown): JeitoSalvo | null {
  if (!ehRegistro(valor)) return null
  const id = texto(valor.id, ID_MAXIMO)
  const nome = texto(valor.nome, NOME_MAXIMO_DO_JEITO)
  const base = lerJeito(valor.base)
  const faz = lerFaz(valor.faz)
  if (id === undefined || nome === undefined || base === undefined || faz === undefined) return null
  const salvo: JeitoSalvo = { id, nome, base, faz }
  if (valor.sempreIgual === true) salvo.sempreIgual = true
  const ronda = lerRonda(valor.ronda)
  if (ronda !== undefined) salvo.ronda = ronda
  const atencao = ATENCOES_DO_GUARDA.find((a) => a === valor.atencao)
  if (atencao !== undefined) salvo.atencao = atencao
  const cor = lerCor(valor.cor)
  if (cor !== undefined) salvo.cor = cor
  return salvo
}

/**
 * O campo `jeitos` da aventura lido do disco: `undefined` = ausente, torto ou vazio (a aventura grava sem a chave).
 * Um jeito torto sai sozinho e os bons ficam; id repetido fica só o primeiro.
 */
export function lerMeusJeitos(valor: unknown): JeitoSalvo[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const vistos = new Set<string>()
  const lidos: JeitoSalvo[] = []
  for (const item of valor.slice(0, TETO_DE_MEUS_JEITOS)) {
    const salvo = lerJeitoSalvo(item)
    if (salvo === null || vistos.has(salvo.id)) continue
    vistos.add(salvo.id)
    lidos.push(salvo)
  }
  return lidos.length === 0 ? undefined : lidos
}

/** "Guarda do Tomé", "Guarda do Tomé 2"... o primeiro nome que ainda não existe. */
export function nomeDoJeitoSalvo(nomeDaFicha: string, nomeDoJeito: string, existentes: readonly JeitoSalvo[]): string {
  const primeiro = nomeDaFicha.trim().split(/\s+/)[0] ?? ''
  const raiz = (primeiro === '' ? nomeDoJeito : `${nomeDoJeito} do ${primeiro}`).slice(0, NOME_MAXIMO_DO_JEITO - 3)
  const usados = new Set(existentes.map((j) => j.nome))
  if (!usados.has(raiz)) return raiz
  let n = 2
  while (usados.has(`${raiz} ${n}`)) n += 1
  return `${raiz} ${n}`
}

/**
 * O jeito guardado a partir da vida da ficha em `origem` (px), com a grade `grid`: `null` = ela não tem jeito ou dia.
 * A ronda só vai quando o mestre a desenhou (a do palpite sai de novo do palpite no outro mapa).
 */
export function jeitoSalvoDaVida(vida: VidaDaFicha, origem: PontoDoDia, grid: number, id: string, nome: string): JeitoSalvo | null {
  const { jeito, dia } = vida
  if (jeito === undefined || dia === undefined || grid <= 0) return null
  const salvo: JeitoSalvo = { id, nome: nome.trim().slice(0, NOME_MAXIMO_DO_JEITO), base: jeito, faz: { dia: dia.dia.faz, tarde: dia.tarde.faz, noite: dia.noite.faz } }
  if (dia.sempreIgual === true) salvo.sempreIgual = true
  const ronda = rondaDoDia(dia)
  if (ronda !== null && ronda.desenhada && rondaVale(ronda.pontos)) {
    salvo.ronda = ronda.pontos.map((p) => ({ x: (p.x - origem.x) / grid, y: (p.y - origem.y) / grid }))
  }
  if (vida.atencao !== undefined) salvo.atencao = vida.atencao
  if (vida.cor !== undefined) salvo.cor = vida.cor
  return salvo
}

/** A ronda do jeito guardado em px, a partir de onde a ficha nova está; `null` = ele não guardou ronda. */
export function rondaDoJeitoSalvo(salvo: JeitoSalvo, origem: PontoDoDia, grid: number): PontoDoDia[] | null {
  if (salvo.ronda === undefined || grid <= 0) return null
  return salvo.ronda.map((p) => ({ x: origem.x + p.x * grid, y: origem.y + p.y * grid }))
}

/** O que o jeito faz em cada hora: o do jeito guardado, ou o de fábrica. */
export function fazDoJeito(base: JeitoDaFicha, salvo?: JeitoSalvo): Readonly<Record<Periodo, FazerDoDia>> {
  return salvo?.faz ?? JEITOS[base].dia
}
