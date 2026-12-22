/**
 * A LEITURA DO CALENDÁRIO do `adventure.json` (22/12/2026, item 44), que pode ter sido editado à mão: a entrada torta sai
 * sozinha, número fora da faixa vai ao limite, e sem nenhum mês válido não há calendário (a agenda fica como antes). Pura.
 */
import { textoAparado } from '../../documentos/leituraBasica'
import { lerCorDoAmbiente } from '../../lib/corDoAmbiente'
import { isRecord } from '../../lib/fio/validar'
import { limitarComPasso, limitarNaFaixa, type Faixa } from '../faixa'
import type { CalendarioDaCampanha, EstacaoDoCalendario, LuaDoCalendario, MesDoCalendario } from './tipos'

export const TETO_DE_MESES = 24
export const TETO_DA_SEMANA = 14
export const TETO_DE_LUAS = 4
export const TETO_DE_ESTACOES = 8
export const NOME_NO_CALENDARIO_MAX = 40
export const SUFIXO_DO_ANO_MAX = 24
const ID_MAX = 80

export const DIAS_DO_MES: Faixa = { minimo: 1, maximo: 60, padrao: 30 }
export const CICLO_DA_LUA: Faixa = { minimo: 2, maximo: 400, padrao: 28 }
export const ANO_DO_CALENDARIO: Faixa = { minimo: 0, maximo: 99_999, padrao: 1 }
/** Minutos do dia: o sol nasce entre as 2h e as 12h, e se põe entre as 13h e as 23h. */
export const NASCER_DO_SOL: Faixa = { minimo: 120, maximo: 720, padrao: 360 }
export const POR_DO_SOL: Faixa = { minimo: 780, maximo: 1380, padrao: 1080 }
export const FORCA_DA_LUA: Faixa = { minimo: 0, maximo: 1, padrao: 0.5 }
const PASSO_DA_FORCA = 0.05
const COR_DA_LUA_PADRAO = '#e8e4d8'
const COR_DA_ESTACAO_PADRAO = '#8fae6b'

const numero = (valor: unknown, faixa: Faixa): number => (typeof valor === 'number' ? limitarNaFaixa(valor, faixa) : faixa.padrao)
const lista = (valor: unknown): readonly unknown[] => (Array.isArray(valor) ? valor : [])

function lerMes(valor: unknown): MesDoCalendario | null {
  if (!isRecord(valor)) return null
  const nome = textoAparado(valor.nome, NOME_NO_CALENDARIO_MAX)
  return nome === '' || typeof valor.dias !== 'number' ? null : { nome, dias: numero(valor.dias, DIAS_DO_MES) }
}

function lerLua(valor: unknown): LuaDoCalendario | null {
  if (!isRecord(valor)) return null
  const id = textoAparado(valor.id, ID_MAX)
  const nome = textoAparado(valor.nome, NOME_NO_CALENDARIO_MAX)
  if (id === '' || nome === '' || typeof valor.ciclo !== 'number') return null
  const ciclo = numero(valor.ciclo, CICLO_DA_LUA)
  return { id, nome, ciclo, deslocamento: numero(valor.deslocamento, { minimo: 0, maximo: ciclo - 1, padrao: 0 }), cor: lerCorDoAmbiente(valor.cor) ?? COR_DA_LUA_PADRAO }
}

/** Um mês (a partir de 0) e um dia dele (a partir de 1) que existem: fora da faixa cai no último válido. */
function diaQueExiste(mes: unknown, dia: unknown, meses: readonly MesDoCalendario[]): { mes: number; dia: number } {
  const qual = numero(mes, { minimo: 0, maximo: meses.length - 1, padrao: 0 })
  return { mes: qual, dia: numero(dia, { minimo: 1, maximo: meses[qual].dias, padrao: 1 }) }
}

function lerEstacao(valor: unknown, meses: readonly MesDoCalendario[]): EstacaoDoCalendario | null {
  if (!isRecord(valor)) return null
  const nome = textoAparado(valor.nome, NOME_NO_CALENDARIO_MAX)
  if (nome === '' || typeof valor.mes !== 'number') return null
  return {
    nome,
    ...diaQueExiste(valor.mes, valor.dia, meses),
    cor: lerCorDoAmbiente(valor.cor) ?? COR_DA_ESTACAO_PADRAO,
    nascer: numero(valor.nascer, NASCER_DO_SOL),
    por: numero(valor.por, POR_DO_SOL),
  }
}

function lerLuas(valor: unknown): LuaDoCalendario[] {
  const vistas = new Set<string>()
  const luas: LuaDoCalendario[] = []
  for (const bruta of lista(valor)) {
    const lua = lerLua(bruta)
    if (lua === null || vistas.has(lua.id)) continue
    vistas.add(lua.id)
    luas.push(lua)
  }
  return luas.slice(0, TETO_DE_LUAS)
}

export function lerCalendario(valor: unknown): CalendarioDaCampanha | undefined {
  if (!isRecord(valor)) return undefined
  const meses = lista(valor.meses).map(lerMes).filter((mes): mes is MesDoCalendario => mes !== null).slice(0, TETO_DE_MESES)
  if (meses.length === 0) return undefined
  const semana = lista(valor.semana).map((dia) => textoAparado(dia, NOME_NO_CALENDARIO_MAX)).filter((dia) => dia !== '').slice(0, TETO_DA_SEMANA)
  const inicio = isRecord(valor.inicio) ? valor.inicio : {}
  // O sufixo começa com espaço (" d.C."): só o teto, sem aparar.
  const sufixoDoAno = typeof valor.sufixoDoAno === 'string' ? valor.sufixoDoAno.slice(0, SUFIXO_DO_ANO_MAX) : ''
  return {
    meses,
    semana,
    luas: lerLuas(valor.luas),
    estacoes: lista(valor.estacoes).map((estacao) => lerEstacao(estacao, meses)).filter((estacao): estacao is EstacaoDoCalendario => estacao !== null).slice(0, TETO_DE_ESTACOES),
    inicio: {
      ano: numero(inicio.ano, ANO_DO_CALENDARIO),
      ...diaQueExiste(inicio.mes, inicio.dia, meses),
      semana: numero(inicio.semana, { minimo: 0, maximo: Math.max(0, semana.length - 1), padrao: 0 }),
    },
    ...(sufixoDoAno.trim() === '' ? {} : { sufixoDoAno }),
    ...(valor.mudaALuz === true ? { mudaALuz: true } : {}),
    ...(typeof valor.forcaDaLua === 'number' ? { forcaDaLua: limitarComPasso(valor.forcaDaLua, FORCA_DA_LUA, PASSO_DA_FORCA) } : {}),
    ...(valor.dataParaTodos === true ? { dataParaTodos: true } : {}),
    ...(valor.horaParaTodos === true ? { horaParaTodos: true } : {}),
  }
}
