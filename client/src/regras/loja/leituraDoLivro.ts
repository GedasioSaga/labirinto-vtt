import { lerLojaDoArquivo } from '../../lib/loja'
import type { ContaNaLoja, EncomendaDaLoja, FaixaDaAmizade, FiadoDaLoja, LivroDaLoja, RegrasDaCasa } from '../../types/mapa/loja'
import { AMIZADE_MAX, casaCompleta, soODaCasaMudado } from './casa'
import { TEXTO_DA_ENCOMENDA_MAX } from './encomenda'
import { CONTAS_MAX, ENCOMENDAS_MAX, FIADOS_POR_CONTA_MAX } from './livro'

/** AS REGRAS DA CASA E O LIVRO como vieram do disco: campo a campo. O torto sai sozinho; o que não dá para ler inteiro (uma dívida sem valor) não entra. */

const ID_MAX = 80
const NOME_MAX = 60
/** O teto de um valor em moedas no livro. */
const MOEDAS_NO_LIVRO_MAX = 1_000_000_000

const isRecord = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null && !Array.isArray(valor)
const numero = (valor: unknown): number | undefined => (typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined)
const inteiro = (valor: unknown, max = MOEDAS_NO_LIVRO_MAX): number | undefined => (typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0 && valor <= max ? valor : undefined)
const dia = (valor: unknown): number | undefined => (typeof valor === 'number' && Number.isSafeInteger(valor) ? valor : undefined)
const texto = (valor: unknown, teto: number): string => (typeof valor === 'string' ? valor.slice(0, teto) : '')
const umDe = <T extends string>(valor: unknown, opcoes: readonly T[]): T | undefined => opcoes.find((opcao) => opcao === valor)

function faixa(valor: unknown): FaixaDaAmizade[] {
  if (!isRecord(valor) || texto(valor.id, ID_MAX) === '') return []
  return [{ id: texto(valor.id, ID_MAX), nome: texto(valor.nome, NOME_MAX), de: numero(valor.de) ?? 0, desconto: numero(valor.desconto) ?? 0, folga: numero(valor.folga) ?? 0 }]
}

export function lerCasaDoArquivo(valor: unknown): RegrasDaCasa | undefined {
  if (!isRecord(valor)) return undefined
  const parte = (chave: string): Record<string, unknown> => {
    const lida = valor[chave]
    return isRecord(lida) ? lida : {}
  }
  const [caixa, amizade, fiado, encomenda, pericia, disputa, leilao] = ['caixa', 'amizade', 'fiado', 'encomenda', 'pericia', 'disputa', 'leilao'].map(parte)
  // Os números entram na faixa em `casaCompleta`, e o que ficou igual ao de fábrica não volta ao arquivo.
  return soODaCasaMudado(casaCompleta({
    caixa: { volta: numero(caixa.volta), quandoAcaba: umDe(caixa.quandoAcaba, ['espera', 'troca']) },
    amizade: { ...(Array.isArray(amizade.faixas) ? { faixas: amizade.faixas.flatMap(faixa) } : {}), porCompra: numero(amizade.porCompra), porPresente: numero(amizade.porPresente) },
    fiado: { prazo: numero(fiado.prazo), quemNaoPaga: umDe(fiado.quemNaoPaga, ['nada', 'sobe', 'naoVende']), sobe: numero(fiado.sobe) },
    encomenda: { sinal: numero(encomenda.sinal) },
    pericia: { nome: texto(pericia.nome, NOME_MAX), muda: umDe(pericia.muda, ['paciencia', 'piso']) },
    disputa: { modo: umDe(disputa.modo, ['antes', 'lance']) },
    leilao: { passo: numero(leilao.passo) },
  }))
}

function fiado(valor: unknown): FiadoDaLoja[] {
  if (!isRecord(valor)) return []
  const id = texto(valor.id, ID_MAX)
  const deve = inteiro(valor.valor)
  const desde = dia(valor.dia)
  const vence = dia(valor.vence)
  return id === '' || deve === undefined || deve === 0 || desde === undefined || vence === undefined ? [] : [{ id, valor: deve, dia: desde, vence }]
}

function conta(valor: unknown): ContaNaLoja[] {
  if (!isRecord(valor) || texto(valor.de, ID_MAX) === '') return []
  const amizade = inteiro(valor.amizade, AMIZADE_MAX)
  const subiu = isRecord(valor.subiuEm) ? { compra: dia(valor.subiuEm.compra), presente: dia(valor.subiuEm.presente) } : {}
  const limite = inteiro(valor.limite)
  const fiados = Array.isArray(valor.fiados) ? valor.fiados.flatMap(fiado).slice(0, FIADOS_POR_CONTA_MAX) : []
  return [{
    de: texto(valor.de, ID_MAX), nome: texto(valor.nome, NOME_MAX), ...(amizade === undefined || amizade === 0 ? {} : { amizade }),
    ...(subiu.compra === undefined && subiu.presente === undefined ? {} : { subiuEm: { ...(subiu.compra === undefined ? {} : { compra: subiu.compra }), ...(subiu.presente === undefined ? {} : { presente: subiu.presente }) } }),
    ...(limite === undefined ? {} : { limite }), ...(fiados.length === 0 ? {} : { fiados }),
  }]
}

function encomenda(valor: unknown): EncomendaDaLoja[] {
  if (!isRecord(valor)) return []
  const estado = umDe(valor.estado, ['pedida', 'proposta', 'feita', 'recusada'])
  const [id, de] = [texto(valor.id, ID_MAX), texto(valor.de, ID_MAX)]
  const item = lerLojaDoArquivo([valor.item])?.[0]
  const chega = dia(valor.chega)
  // A proposta e a feita sem a coisa não têm o que entregar.
  if (estado === undefined || id === '' || de === '' || ((estado === 'proposta' || estado === 'feita') && item === undefined)) return []
  const [preco, sinal, dias] = [inteiro(valor.preco), inteiro(valor.sinal), inteiro(valor.dias, 366)]
  return [{
    id, de, nome: texto(valor.nome, NOME_MAX), texto: texto(valor.texto, TEXTO_DA_ENCOMENDA_MAX), estado, ...(item === undefined ? {} : { item }),
    ...(preco === undefined ? {} : { preco }), ...(sinal === undefined ? {} : { sinal }), ...(dias === undefined ? {} : { dias }), ...(chega === undefined ? {} : { chega }),
  }]
}

const semRepetir = <T,>(lista: T[], chave: (x: T) => string, teto: number): T[] => [...new Map(lista.map((x) => [chave(x), x])).values()].slice(0, teto)

export function lerLivroDoArquivo(valor: unknown): LivroDaLoja | undefined {
  if (!isRecord(valor)) return undefined
  const tem = isRecord(valor.caixa) ? inteiro(valor.caixa.tem) : undefined
  const contado = isRecord(valor.caixa) ? dia(valor.caixa.dia) : undefined
  const contas = Array.isArray(valor.contas) ? semRepetir(valor.contas.flatMap(conta), ({ de }) => de, CONTAS_MAX) : []
  const encomendas = Array.isArray(valor.encomendas) ? semRepetir(valor.encomendas.flatMap(encomenda), ({ id }) => id, ENCOMENDAS_MAX) : []
  const livro: LivroDaLoja = { ...(tem === undefined || contado === undefined ? {} : { caixa: { tem, dia: contado } }), ...(contas.length === 0 ? {} : { contas }), ...(encomendas.length === 0 ? {} : { encomendas }) }
  return Object.keys(livro).length === 0 ? undefined : livro
}
