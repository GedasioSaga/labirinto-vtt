import { COMECA, COTACAO, QUINTOS_DA_FICHA } from '../../regras/cassino/fichas'
import { BOLAS_POR_ABERTURA, NUMEROS_DA_TELA } from '../../regras/cassino/pachinko/maquina'
import type { MapData } from '../../types/map'
import type { CassinoDaCena, ContaDoCassino, FestaGuardada, RestoDoPachinko } from '../../types/mapa/cassino'
import { idBom } from '../../regras/vida/diaNoArquivo'
import type { Faixa } from '../../regras/faixa'
import { leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'

/**
 * AS FICHAS DO CASSINO NO ARQUIVO (26/12/2026): `MapData.cassino` pelo leitor tolerante. Ausente continua ausente; a conta
 * torta sai sozinha e as outras ficam; o número torto da conta volta a ser "ainda não mexeu".
 */
const opcional = leitorTolerante('arquivo:mapa')
const NOME_MAX = 120
/** Muito mais do que duas festas juntas numa conta só. */
const ABERTURAS_MAX = 100

const contagem = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const naFaixa = (v: unknown, { minimo, maximo }: Faixa): v is number => contagem(v) && v >= minimo && v <= maximo

function lerFestaGuardada(festa: unknown): FestaGuardada | undefined {
  if (!isRecord(festa)) return undefined
  const { tipo, aberturas, entraram, valor, de, ganhou, trinca } = festa
  if (tipo !== 'grande' && tipo !== 'curta') return undefined
  if (!contagem(aberturas) || aberturas < 1 || aberturas > ABERTURAS_MAX) return undefined
  if (!contagem(entraram) || entraram >= BOLAS_POR_ABERTURA || !contagem(valor) || valor < 1) return undefined
  // O que só conta a história dela sai sozinho se estiver torto: a festa continua valendo.
  return {
    tipo, aberturas, entraram, valor,
    ...(contagem(de) && de > aberturas && de <= ABERTURAS_MAX ? { de } : {}),
    ...(contagem(ganhou) && ganhou > 0 ? { ganhou } : {}),
    ...(tipo === 'curta' && NUMEROS_DA_TELA.some((numero) => numero === trinca) ? { trinca: Number(trinca) } : {}),
  }
}

/** A sobra de fichas e a festa do pachinko: cada uma torta sai sozinha. */
function lerRestoDoPachinko(valor: unknown): RestoDoPachinko | undefined {
  if (!isRecord(valor)) return undefined
  const { quintos } = valor
  const festa = lerFestaGuardada(valor.festa)
  const resto: RestoDoPachinko = { ...(contagem(quintos) && quintos > 0 && quintos < QUINTOS_DA_FICHA ? { quintos } : {}), ...(festa === undefined ? {} : { festa }) }
  return Object.keys(resto).length === 0 ? undefined : resto
}

function lerPachinkoDaConta(valor: unknown): Pick<ContaDoCassino, 'pachinko'> {
  if (!isRecord(valor)) return {}
  const [mentira, moedas] = [lerRestoDoPachinko(valor.mentira), lerRestoDoPachinko(valor.moedas)]
  return mentira === undefined && moedas === undefined ? {} : { pachinko: { ...(mentira === undefined ? {} : { mentira }), ...(moedas === undefined ? {} : { moedas }) } }
}

function lerConta(valor: unknown): ContaDoCassino | null {
  if (!isRecord(valor) || !idBom(valor.de)) return null
  const { de, nome, mentira, compradas, pilhas } = valor
  return {
    de,
    nome: typeof nome === 'string' ? nome.slice(0, NOME_MAX) : '',
    ...(contagem(mentira) ? { mentira } : {}),
    ...(contagem(compradas) ? { compradas } : {}),
    ...(contagem(pilhas) && pilhas > 0 ? { pilhas } : {}),
    ...lerPachinkoDaConta(valor.pachinko),
  }
}

function lerCassino(valor: unknown): CassinoDaCena | null {
  if (!isRecord(valor)) return null
  const { modo, comeca, cotacao, pote, contas } = valor
  const boas = new Map<string, ContaDoCassino>()
  for (const crua of Array.isArray(contas) ? contas : []) {
    const conta = lerConta(crua)
    if (conta !== null && !boas.has(conta.de)) boas.set(conta.de, conta)
  }
  return {
    ...(modo === 'moedas' ? { modo } : {}),
    ...(naFaixa(comeca, COMECA) ? { comeca } : {}),
    ...(naFaixa(cotacao, COTACAO) ? { cotacao } : {}),
    ...(contagem(pote) ? { pote } : {}),
    ...(boas.size === 0 ? {} : { contas: [...boas.values()] }),
  }
}

/** O campo `cassino` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou vazio. */
export function cassinoDoArquivo(valor: unknown): Pick<MapData, 'cassino'> {
  const cassino = opcional('cassino', valor, lerCassino)
  return cassino === undefined || Object.keys(cassino).length === 0 ? {} : { cassino }
}
