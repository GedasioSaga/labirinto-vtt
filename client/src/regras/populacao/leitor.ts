/**
 * A LEITURA TOLERANTE DA POPULAÇÃO (Cidade viva, contrato da V4; tipos em `types/populacao.ts`).
 *
 * - `populacaoDoArquivo`: `Adventure.populacao` do `adventure.json`. Ausente continua ausente (a aventura antiga abre e
 *   grava igual). Torto sai com o aviso do campo (o caminho, nunca o valor) e o resto vale: a cidade sem semente sai e as
 *   outras ficam; a zona torta sai e a cidade fica; o consultado de zona que não existe sai. A gente da zona (parte 6,
 *   fatia b: lotação, liga, senta, susto, balanço e o vai e vem) é opcional e presa por `genteDaZona.ts`; torta, só o campo sai.
 * - `lerCensoDaFicha`: o `Token.censo` (quem chama é `lib/doMapFile/vidaDoArquivo.ts`).
 *
 * LEVE de propósito, como `regras/interior/meusArranjos.ts`: o `lib/adventure.ts` lê daqui, e o jogador importa o
 * `lib/adventure.ts`. A regra do censo e das zonas (B1) mora ao lado, em módulos próprios.
 */

import { lerSomDoObjeto } from '../../lib/brilhoESomDoObjeto'
import { avisarCampoIgnorado, leitorTolerante } from '../../lib/fio/leitorTolerante'
import { isRecord } from '../../lib/fio/validar'
import { EPOCAS, PADROES_DA_ZONA } from '../../types/mapa/epoca'
import { FAZERES_DA_GENTE, type GenteNaHora, type PassagemDaGente, PORCENTAGEM_MAXIMA_DA_HORA, type SentaDaGente, type SustoDaGente } from '../../types/mapa/genteDeFundo'
import { RODAS_DA_FESTA } from '../../types/mapa/festaNoMapa'
import type { BalancoDaGente } from '../../types/mapa/vida'
import {
  BANCAS_DA_FEIRA,
  type CensoDaFicha,
  type Cidade,
  type Consultado,
  ENFEITES_DE_FABRICA,
  type EnfeitesDaFesta,
  EVENTOS_DA_CIDADE_PADRAO,
  type EventoDaCidade,
  type EventosDaCidade,
  LETRAS_DA_MEMORIA,
  LIMITES_DOS_ENFEITES,
  type MemoriaDoConsultado,
  MORADORES_DA_CIDADE_PADRAO,
  MORADORES_MAXIMOS_DA_CIDADE,
  MORADORES_MINIMOS_DA_CIDADE,
  type MudadoNoCenso,
  NOMES_DOS_EVENTOS,
  type PopulacaoDaCampanha,
  TETO_DE_CIDADES,
  TETO_DE_CONSULTADOS,
  TETO_DE_MORADORES_POR_CASA,
  TETO_DE_ZONAS_DA_CIDADE,
  USOS_DA_ZONA,
  type Zona,
} from '../../types/populacao'
import { idBom } from '../vida/diaNoArquivo'
import { mudadoLimpo } from './mudadoNoCenso'
import { balancoPreso, lotacaoPresa, passagemPresa, sentaPreso, sustoPreso } from './genteDaZona'

const ROTA = 'arquivo:aventura'
const opcionalDaAventura = leitorTolerante(ROTA)

/** Teto de letras do nome da cidade e da zona, do ofício e da semente lidos do arquivo (o que passa é cortado). */
const LETRAS_DO_NOME = 80
const LETRAS_DO_OFICIO = 60
const LETRAS_DA_SEMENTE = 64
/** Teto de cenas de uma cidade e de memórias de uma pessoa (uma por sessão). */
const TETO_DE_CENAS_DA_CIDADE = 500
const TETO_DE_MEMORIAS = 500

function inteiroEntre(valor: unknown, min: number, max: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
}

function preso(valor: unknown, min: number, max: number): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : undefined
}

function texto(valor: unknown, letras: number): string | null {
  return typeof valor === 'string' ? valor.slice(0, letras) : null
}

function lerPorHora(valor: unknown): GenteNaHora | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  const dia = preso(valor.dia, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const tarde = preso(valor.tarde, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  const noite = preso(valor.noite, 0, PORCENTAGEM_MAXIMA_DA_HORA)
  return dia === undefined || tarde === undefined || noite === undefined ? undefined : { ligada: valor.ligada, dia, tarde, noite }
}

/** Uma zona; `null` = torta. Os opcionais tortos saem com aviso, e a zona fica. */
function lerZona(valor: unknown, onde: string): Zona | null {
  if (!isRecord(valor) || !idBom(valor.id)) return null
  const nome = texto(valor.nome, LETRAS_DO_NOME)
  const uso = USOS_DA_ZONA.find((u) => u === valor.uso)
  const padrao = PADROES_DA_ZONA.find((p) => p === valor.padrao)
  if (nome === null || uso === undefined || padrao === undefined || !inteiroEntre(valor.moradores, 0, MORADORES_MAXIMOS_DA_CIDADE)) return null
  const zona: Zona = { id: valor.id, nome, uso, padrao, moradores: valor.moradores }
  if (valor.fazer !== undefined) {
    const fazer = FAZERES_DA_GENTE.find((f) => f === valor.fazer)
    if (fazer === undefined) avisarCampoIgnorado(ROTA, `${onde}.fazer`)
    else zona.fazer = fazer
  }
  if (valor.porHora !== undefined) {
    const porHora = lerPorHora(valor.porHora)
    if (porHora === undefined) avisarCampoIgnorado(ROTA, `${onde}.porHora`)
    else zona.porHora = porHora
  }
  if (valor.moradoresPorCasa !== undefined) {
    const m = valor.moradoresPorCasa
    if (isRecord(m) && typeof m.ligado === 'boolean' && inteiroEntre(m.valor, 1, TETO_DE_MORADORES_POR_CASA)) zona.moradoresPorCasa = { ligado: m.ligado, valor: m.valor }
    else avisarCampoIgnorado(ROTA, `${onde}.moradoresPorCasa`)
  }
  comGenteDaZona(zona, valor, onde)
  return zona
}

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Um opcional da zona: ausente fica ausente; torto sai com o aviso do caminho, e a zona fica. */
function opcional<T>(valor: unknown, onde: string, ler: (v: unknown) => T | undefined): T | undefined {
  if (valor === undefined) return undefined
  const lido = ler(valor)
  if (lido === undefined) avisarCampoIgnorado(ROTA, onde)
  return lido
}

function lerSenta(v: unknown): SentaDaGente | undefined {
  if (!isRecord(v) || typeof v.ligado !== 'boolean' || !numero(v.chance) || !numero(v.quantos) || !numero(v.minS) || !numero(v.maxS)) return undefined
  return sentaPreso({ ligado: v.ligado, chance: v.chance, quantos: v.quantos, minS: v.minS, maxS: v.maxS })
}

function lerSusto(v: unknown): SustoDaGente | undefined {
  return isRecord(v) && typeof v.ligado === 'boolean' && numero(v.volta) ? sustoPreso({ ligado: v.ligado, volta: v.volta }) : undefined
}

function lerPassagem(v: unknown): PassagemDaGente | undefined {
  return isRecord(v) && typeof v.ligada === 'boolean' && numero(v.chance) ? passagemPresa({ ligada: v.ligada, chance: v.chance }) : undefined
}

function lerBalanco(v: unknown): BalancoDaGente | undefined {
  return isRecord(v) && typeof v.ligado === 'boolean' && numero(v.forca) ? balancoPreso({ ligado: v.ligado, forca: v.forca }) : undefined
}

/**
 * A GENTE DA ZONA (parte 6, fatia b): a lotação, o liga, o senta, o susto e o balanço, presos nas faixas da área de gente
 * (`genteDaZona.ts`, a mesma conta da store). Ausente = o de cada sala; a zona de antes desta fatia abre igual.
 */
function comGenteDaZona(zona: Zona, valor: Record<string, unknown>, onde: string): void {
  const lotacao = opcional(valor.lotacao, `${onde}.lotacao`, (v) => (numero(v) ? lotacaoPresa(v) : undefined))
  if (lotacao !== undefined) zona.lotacao = lotacao
  const ligada = opcional(valor.ligada, `${onde}.ligada`, (v) => (typeof v === 'boolean' ? v : undefined))
  if (ligada !== undefined) zona.ligada = ligada
  const senta = opcional(valor.senta, `${onde}.senta`, lerSenta)
  if (senta !== undefined) zona.senta = senta
  const susto = opcional(valor.susto, `${onde}.susto`, lerSusto)
  if (susto !== undefined) zona.susto = susto
  const balanco = opcional(valor.balanco, `${onde}.balanco`, lerBalanco)
  if (balanco !== undefined) zona.balanco = balanco
  const passagem = opcional(valor.passagem, `${onde}.passagem`, lerPassagem)
  if (passagem !== undefined) zona.passagem = passagem
}

function lerMemorias(valor: unknown): MemoriaDoConsultado[] | null {
  if (!Array.isArray(valor)) return null
  const vistas = new Set<number>()
  const memorias: MemoriaDoConsultado[] = []
  for (const m of valor.slice(0, TETO_DE_MEMORIAS)) {
    if (!isRecord(m) || !inteiroEntre(m.sessao, 1, Number.MAX_SAFE_INTEGER) || typeof m.texto !== 'string' || vistas.has(m.sessao)) continue
    vistas.add(m.sessao)
    memorias.push({ sessao: m.sessao, texto: m.texto.slice(0, LETRAS_DA_MEMORIA) })
  }
  return memorias
}

/** Um consultado; `null` = torto (inclusive o de zona que não existe ou número fora dos moradores dela). */
function lerConsultado(valor: unknown, moradoresDaZona: ReadonlyMap<string, number>): Consultado | null {
  if (!isRecord(valor) || typeof valor.zona !== 'string') return null
  const moradores = moradoresDaZona.get(valor.zona)
  if (moradores === undefined || !inteiroEntre(valor.n, 0, moradores - 1)) return null
  const oficio = texto(valor.oficio, LETRAS_DO_OFICIO)
  const memorias = lerMemorias(valor.memorias)
  const sessao = (s: unknown): s is number => inteiroEntre(s, 1, Number.MAX_SAFE_INTEGER)
  if (oficio === null || memorias === null || !sessao(valor.desde) || !sessao(valor.vista)) return null
  return { zona: valor.zona, n: valor.n, oficio, desde: valor.desde, vista: valor.vista, memorias }
}

/** O que o mestre mudou numa pessoa: o campo torto sai e os outros ficam; `null` = nada bom, ou a pessoa não existe. */
function lerMudado(valor: unknown, moradoresDaZona: ReadonlyMap<string, number>): MudadoNoCenso | null {
  if (!isRecord(valor) || typeof valor.zona !== 'string') return null
  const moradores = moradoresDaZona.get(valor.zona)
  if (moradores === undefined || !inteiroEntre(valor.n, 0, moradores - 1)) return null
  const letras = (v: unknown): string | null => (typeof v === 'string' ? v : null)
  const inteiro = (v: unknown): number | null => (numero(v) ? v : null)
  const { zona, n, nome, dela, idade, oficio, traco, sai, volta, nota } = valor
  return mudadoLimpo({ zona, n, nome: letras(nome), dela: typeof dela === 'boolean' ? dela : null, idade: inteiro(idade), oficio: letras(oficio), traco: letras(traco), sai: inteiro(sai), volta: inteiro(volta), nota: letras(nota) })
}

/** Os enfeites da festa: o campo torto volta ao de fábrica, e o que não é nem objeto deixa a festa com a chave desligada. */
function lerEnfeites(valor: unknown, onde: string): EnfeitesDaFesta {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') {
    avisarCampoIgnorado(ROTA, onde)
    return { ...ENFEITES_DE_FABRICA, ligado: false }
  }
  const { horas: doDisco, cor } = valor
  const fabrica = ENFEITES_DE_FABRICA
  const horas = Array.isArray(doDisco) ? fabrica.horas.filter((h) => doDisco.includes(h)) : []
  const quantos = (campo: 'musicos' | 'bandeirinhas' | 'lanternas', max: number): number => Math.round(preso(valor[campo], 0, max) ?? fabrica[campo])
  return {
    ligado: valor.ligado,
    horas: horas.length === 0 ? [...fabrica.horas] : horas,
    palco: typeof valor.palco === 'boolean' ? valor.palco : fabrica.palco,
    musicos: quantos('musicos', LIMITES_DOS_ENFEITES.musicos),
    roda: RODAS_DA_FESTA.find((r) => r === valor.roda) ?? fabrica.roda,
    bandeirinhas: quantos('bandeirinhas', LIMITES_DOS_ENFEITES.varais),
    lanternas: quantos('lanternas', LIMITES_DOS_ENFEITES.varais),
    cor: typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor) ? cor : fabrica.cor,
    musica: lerSomDoObjeto(valor.musica) ?? { ...fabrica.musica },
    ...(typeof valor.limpa === 'boolean' ? { limpa: valor.limpa } : {}),
  }
}

/** Os eventos: cada um torto sai com aviso; o valor fora do limite fica no limite. `undefined` = nenhum bom. */
function lerEventos(valor: unknown, onde: string): EventosDaCidade | undefined {
  if (!isRecord(valor)) {
    avisarCampoIgnorado(ROTA, onde)
    return undefined
  }
  const eventos: EventosDaCidade = {}
  for (const nome of NOMES_DOS_EVENTOS) {
    const e = valor[nome]
    if (e === undefined) continue
    const limites = EVENTOS_DA_CIDADE_PADRAO[nome]
    const v = isRecord(e) && typeof e.ligado === 'boolean' ? preso(e.valor, limites.min, limites.max) : undefined
    if (!isRecord(e) || typeof e.ligado !== 'boolean' || v === undefined || (e.onde !== undefined && !idBom(e.onde))) {
      avisarCampoIgnorado(ROTA, `${onde}.${nome}`)
      continue
    }
    const evento: EventoDaCidade = typeof e.onde === 'string' ? { ligado: e.ligado, valor: v, onde: e.onde } : { ligado: e.ligado, valor: v }
    const bancas = nome === 'feira' ? preso(e.bancas, 0, BANCAS_DA_FEIRA.max) : undefined
    if (bancas !== undefined) evento.bancas = Math.round(bancas)
    if (nome === 'festa' && e.enfeites !== undefined) evento.enfeites = lerEnfeites(e.enfeites, `${onde}.festa.enfeites`)
    eventos[nome] = evento
  }
  return Object.keys(eventos).length === 0 ? undefined : eventos
}

/** A lista boa de `valor`, cada item por `ler`; o torto e o de chave repetida saem com o aviso de `onde`. */
function listaBoa<T>(valor: unknown, onde: string, teto: number, ler: (item: unknown, i: number) => T | null, chave: (item: T) => string): T[] | null {
  if (!Array.isArray(valor)) return null
  const vistas = new Set<string>()
  const boas: T[] = []
  for (const [i, bruto] of valor.entries()) {
    const item = ler(bruto, i)
    if (item === null || vistas.has(chave(item))) {
      avisarCampoIgnorado(ROTA, onde)
      continue
    }
    if (boas.length >= teto) break
    vistas.add(chave(item))
    boas.push(item)
  }
  return boas
}

/**
 * O total da cidade: a vila pequena de 10 a 99 vale como está (parte 6, fatia a; até 19/12/2026 o piso era 100 e a vila
 * de 10 voltava com 5.000). O número fora da faixa fica no limite, com aviso; o que não é número vira os 5.000 de fábrica.
 */
function lerMoradoresDaCidade(valor: unknown, onde: string): number {
  if (inteiroEntre(valor, MORADORES_MINIMOS_DA_CIDADE, MORADORES_MAXIMOS_DA_CIDADE)) return valor
  avisarCampoIgnorado(ROTA, onde)
  const limite = preso(valor, MORADORES_MINIMOS_DA_CIDADE, MORADORES_MAXIMOS_DA_CIDADE)
  return limite === undefined ? MORADORES_DA_CIDADE_PADRAO : Math.round(limite)
}

/** Uma cidade; `null` = torta (sem id, nome, semente, época, zonas ou consultados legíveis). */
function lerCidade(valor: unknown, i: number): Cidade | null {
  if (!isRecord(valor) || !idBom(valor.id)) return null
  const onde = `populacao.cidades[${i}]`
  const nome = texto(valor.nome, LETRAS_DO_NOME)
  const semente = texto(valor.semente, LETRAS_DA_SEMENTE)
  const epoca = EPOCAS.find((e) => e === valor.epoca)
  if (nome === null || semente === null || semente === '' || epoca === undefined) return null
  const zonas = listaBoa(valor.zonas, `${onde}.zonas`, TETO_DE_ZONAS_DA_CIDADE, (z, j) => lerZona(z, `${onde}.zonas[${j}]`), (z) => z.id)
  if (zonas === null) return null
  const moradoresDaZona = new Map(zonas.map((z) => [z.id, z.moradores]))
  const consultados = listaBoa(valor.consultados, `${onde}.consultados`, TETO_DE_CONSULTADOS, (c) => lerConsultado(c, moradoresDaZona), (c) => `${c.zona}:${c.n}`)
  const cenas = listaBoa(valor.cenas, `${onde}.cenas`, TETO_DE_CENAS_DA_CIDADE, (c) => (idBom(c) ? c : null), (c) => c)
  if (consultados === null || cenas === null) return null
  const moradores = lerMoradoresDaCidade(valor.moradores, `${onde}.moradores`)
  const cidade: Cidade = { id: valor.id, nome, semente, epoca, moradores, zonas, consultados, cenas }
  const mudados = valor.mudados === undefined ? null : listaBoa(valor.mudados, `${onde}.mudados`, TETO_DE_CONSULTADOS, (m) => lerMudado(m, moradoresDaZona), (m) => `${m.zona}:${m.n}`)
  if (mudados !== null && mudados.length > 0) cidade.mudados = mudados
  const eventos = valor.eventos === undefined ? undefined : lerEventos(valor.eventos, `${onde}.eventos`)
  return eventos === undefined ? cidade : { ...cidade, eventos }
}

function lerPopulacao(valor: unknown): PopulacaoDaCampanha | null {
  if (!isRecord(valor)) return null
  const cidades = listaBoa(valor.cidades, 'populacao.cidades', TETO_DE_CIDADES, lerCidade, (c) => c.id)
  if (cidades === null) return null
  if (inteiroEntre(valor.sessao, 1, Number.MAX_SAFE_INTEGER)) return { sessao: valor.sessao, cidades }
  avisarCampoIgnorado(ROTA, 'populacao.sessao')
  return { sessao: 1, cidades }
}

/** `Adventure.populacao` lida do arquivo; `undefined` = ausente ou torta (com aviso). */
export function populacaoDoArquivo(valor: unknown): PopulacaoDaCampanha | undefined {
  return opcionalDaAventura('populacao', valor, lerPopulacao)
}

/** O `Token.censo` lido do arquivo; `null` = torto. */
export function lerCensoDaFicha(valor: unknown): CensoDaFicha | null {
  if (!isRecord(valor) || typeof valor.semente !== 'string' || valor.semente === '' || valor.semente.length > LETRAS_DA_SEMENTE) return null
  if (!idBom(valor.zona) || !inteiroEntre(valor.n, 0, MORADORES_MAXIMOS_DA_CIDADE - 1)) return null
  return { semente: valor.semente, zona: valor.zona, n: valor.n }
}
