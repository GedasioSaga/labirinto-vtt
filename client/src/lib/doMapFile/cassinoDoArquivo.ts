import { COMECA, COTACAO } from '../../regras/cassino/fichas'
import type { MapData } from '../../types/map'
import type { CassinoDaCena, ContaDoCassino } from '../../types/mapa/cassino'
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

const contagem = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const naFaixa = (v: unknown, { minimo, maximo }: Faixa): v is number => contagem(v) && v >= minimo && v <= maximo

function lerConta(valor: unknown): ContaDoCassino | null {
  if (!isRecord(valor) || !idBom(valor.de)) return null
  const { de, nome, mentira, compradas, pilhas } = valor
  return {
    de,
    nome: typeof nome === 'string' ? nome.slice(0, NOME_MAX) : '',
    ...(contagem(mentira) ? { mentira } : {}),
    ...(contagem(compradas) ? { compradas } : {}),
    ...(contagem(pilhas) && pilhas > 0 ? { pilhas } : {}),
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
