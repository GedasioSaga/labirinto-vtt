/**
 * A LEITURA DA ATMOSFERA (31/12/2026), do arquivo do mapa e do da aventura: o número fora da faixa volta para ela, o ajuste torto sai sozinho, e a
 * pronta que esta versão não conhece derruba só a escolha dela. Pura.
 */
import type { AlturaDaNevoa, AtmosferaPorHora, AtmosferaSalva, EscolhaDaAtmosfera, IdDaAtmosfera, JogoDaAtmosfera, NumerosDaAtmosfera, OndeCaiORaio, RaioQueFere } from '../../types/mapa/atmosfera'
import { LIMITES_DO_JOGO, RAIOS_POR_MINUTO_MAX } from './limites'
import { RECEITAS } from './receitas'

export const ALTURAS_DA_NEVOA: readonly AlturaDaNevoa[] = ['chao', 'cintura', 'acima']
export const LUGARES_DO_RAIO: readonly OndeCaiORaio[] = ['qualquer', 'altos', 'mestre']
export const ATMOSFERAS_SALVAS_MAX = 24
export const NOME_DA_ATMOSFERA_MAX = 40
/** A troca mais longa, em segundos. */
export const TROCA_MAXIMA_S = 3600
const ID_MAXIMO = 200
const CORES = ['corDaLuz', 'corDaNevoa', 'corDaBrancura', 'corDaVinheta'] as const
const DE_ZERO_A_UM = [
  'luz', 'nuvens', 'tamanhoDaNuvem', 'velocidadeDaNuvem', 'nevoa', 'densidadeDaNevoa', 'chuva', 'neve', 'cinzas', 'brasas', 'areia', 'fumacaAlta', 'brancura', 'clarao', 'tremor',
  'vinheta', 'geada', 'fachos', 'aurora', 'sol', 'eclipse', 'som', 'volume',
] as const satisfies readonly (keyof NumerosDaAtmosfera)[]
/** A força geral vai além do cheio: o mestre pode querer mais que a de fábrica. */
export const FORCA_MAXIMA = 1.5

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const entre = (v: number, minimo: number, maximo: number): number => Math.min(maximo, Math.max(minimo, v))
const ehCor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const umDe = <T extends string>(lista: readonly T[], v: unknown): T | undefined => lista.find((item) => item === v)
const ehPronta = (v: unknown): v is IdDaAtmosfera => typeof v === 'string' && Object.hasOwn(RECEITAS, v)

function lerNumeros(valor: unknown): Partial<NumerosDaAtmosfera> {
  if (!ehObjeto(valor)) return {}
  const lidos: Partial<NumerosDaAtmosfera> = {}
  if (ehNumero(valor.forca)) lidos.forca = entre(valor.forca, 0, FORCA_MAXIMA)
  for (const campo of DE_ZERO_A_UM) {
    const v = valor[campo]
    if (ehNumero(v)) lidos[campo] = entre(v, 0, 1)
  }
  for (const cor of CORES) {
    const v = valor[cor]
    if (ehCor(v)) lidos[cor] = v.toLowerCase()
  }
  if (ehNumero(valor.raiosPorMinuto)) lidos.raiosPorMinuto = entre(valor.raiosPorMinuto, 0, RAIOS_POR_MINUTO_MAX)
  const altura = umDe(ALTURAS_DA_NEVOA, valor.alturaDaNevoa)
  if (altura !== undefined) lidos.alturaDaNevoa = altura
  return lidos
}

export function lerRaioQueFere(valor: unknown): RaioQueFere | undefined {
  if (!ehObjeto(valor) || !ehNumero(valor.dano) || !ehNumero(valor.casas)) return undefined
  const { dano, casas } = LIMITES_DO_JOGO
  return { dano: Math.round(entre(valor.dano, dano.minimo, dano.maximo)), casas: Math.round(entre(valor.casas, casas.minimo, casas.maximo)) }
}

function lerJogo(valor: unknown): JogoDaAtmosfera | undefined {
  if (!ehObjeto(valor)) return undefined
  const raioFere = lerRaioQueFere(valor.raioFere)
  const jogo: JogoDaAtmosfera = {
    ...(ehNumero(valor.visao) ? { visao: entre(valor.visao, LIMITES_DO_JOGO.visao.minimo, LIMITES_DO_JOGO.visao.maximo) } : {}),
    ...(valor.escuro === true ? { escuro: true } : {}),
    ...(ehNumero(valor.passo) ? { passo: entre(valor.passo, LIMITES_DO_JOGO.passo.minimo, LIMITES_DO_JOGO.passo.maximo) } : {}),
    ...(raioFere === undefined ? {} : { raioFere }),
    ...(valor.nasSalas === true ? { nasSalas: true } : {}),
    ...(ehNumero(valor.patio) ? { patio: Math.round(entre(valor.patio, LIMITES_DO_JOGO.patio.minimo, LIMITES_DO_JOGO.patio.maximo)) } : {}),
  }
  return Object.keys(jogo).length === 0 ? undefined : jogo
}

export function lerEscolha(valor: unknown): EscolhaDaAtmosfera | undefined {
  if (!ehObjeto(valor) || !ehPronta(valor.pronta)) return undefined
  const ajustes = lerNumeros(valor.ajustes)
  const onde = umDe(LUGARES_DO_RAIO, valor.onde)
  const jogo = lerJogo(valor.jogo)
  return { pronta: valor.pronta, ...(Object.keys(ajustes).length === 0 ? {} : { ajustes }), ...(onde === undefined ? {} : { onde }), ...(jogo === undefined ? {} : { jogo }) }
}

const lerTroca = (valor: Record<string, unknown>): { desde: number; duraS: number } | undefined =>
  ehNumero(valor.desde) && ehNumero(valor.duraS) && valor.desde > 0 && valor.duraS > 0 ? { desde: Math.round(valor.desde), duraS: entre(valor.duraS, 0.1, TROCA_MAXIMA_S) } : undefined

export function lerAtmosferaPorHora(valor: unknown): AtmosferaPorHora | undefined {
  if (!ehObjeto(valor)) return undefined
  const [sempre, dia, tarde, noite] = [valor.sempre, valor.dia, valor.tarde, valor.noite].map(lerEscolha)
  const lida: AtmosferaPorHora = {
    ...(sempre === undefined ? {} : { sempre }), ...(dia === undefined ? {} : { dia }), ...(tarde === undefined ? {} : { tarde }), ...(noite === undefined ? {} : { noite }),
  }
  return Object.keys(lida).length === 0 ? undefined : { ...lida, ...lerTroca(valor) }
}

export function lerAtmosferasSalvas(valor: unknown): AtmosferaSalva[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const ids = new Set<string>()
  const salvas = valor.flatMap((v: unknown): AtmosferaSalva[] => {
    if (!ehObjeto(v) || typeof v.id !== 'string' || v.id.length === 0 || v.id.length > ID_MAXIMO || ids.has(v.id) || typeof v.nome !== 'string') return []
    const [nome, escolha] = [v.nome.trim().slice(0, NOME_DA_ATMOSFERA_MAX), lerEscolha(v.escolha)]
    if (nome.length === 0 || escolha === undefined) return []
    ids.add(v.id)
    return [{ id: v.id, nome, escolha }]
  }).slice(0, ATMOSFERAS_SALVAS_MAX)
  return salvas.length === 0 ? undefined : salvas
}
