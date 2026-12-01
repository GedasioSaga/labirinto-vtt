import type { PedidoDaSerie } from './cemLutas'
import type { LutaDaMedida, LutaDoBalanco } from './balanceador'
import type { AjusteDaFicha, BalancoDaSerie, BotaoDoAjuste, MetaDoAchar, PropostaDoAchar } from './balanceadorComum'
import type { OpcoesDoRobo } from './opcoesDoRobo'
import { ehRegistro } from './protocoloDasLutas'
import type { CondicaoPropria } from '../../types/map'

/**
 * O PROTOCOLO ENTRE A PÁGINA "COMPARAR E BALANCEAR" E O WORKER DO
 * BALANCEADOR. Como o das 100 lutas (`protocoloDasLutas.ts`): um worker por
 * pedido, progresso e UMA resposta final. Só tipos e leituras: a página não
 * carrega o motor.
 */

/** A parte comum: o sistema, os lutadores e a semente, no formato do pedido da série (o worker relê com `pedidoDoFio`). */
export type SerieDoBalanceador = Omit<PedidoDaSerie, 'tetos'>

/**
 * B4: o que o robô considera (o menu "O que considerar"; ausente = o padrão do balanceador, tudo ligado) e o catálogo
 * do mestre (as condições criadas; valem com as peças só com a opção `condicoesDoMestre`). O worker relê os dois.
 */
export interface RoboAoBalanceador {
  opcoes?: OpcoesDoRobo
  catalogo?: readonly CondicaoPropria[]
}

/**
 * B2 (lutas em K workers, `balanceadorNoWorker.ts`): `lutas` = uma parte das N lutas do "Testar" (índices `inicio` a
 * `fim - 1`); `fecharBalanco` = as N lutas juntadas na ordem do índice, para UM worker somar e refazer a luta típica;
 * `medida` = uma parte das lutas de uma medida do "Achar os números" (a busca roda na página).
 */
export type PedidoAoBalanceador =
  | ({ tipo: 'balanco'; serie: SerieDoBalanceador; n: number } & RoboAoBalanceador)
  | ({ tipo: 'achar'; serie: SerieDoBalanceador; alvos: readonly string[]; meta: MetaDoAchar; botoes: Readonly<Record<BotaoDoAjuste, boolean>> } & RoboAoBalanceador)
  | ({ tipo: 'lutas'; serie: SerieDoBalanceador; inicio: number; fim: number } & RoboAoBalanceador)
  | ({ tipo: 'fecharBalanco'; serie: SerieDoBalanceador; n: number; lutas: readonly LutaDoBalanco[] } & RoboAoBalanceador)
  /** `contar` (botão "Técnicas"): as lutas saem contadas, com o que os alvos fizeram (`LutaDaMedida.alvo`); ausente = não. */
  | ({ tipo: 'medida'; serie: SerieDoBalanceador; alvos: readonly string[]; ajuste: AjusteDaFicha; semente: number; inicio: number; fim: number; contar?: boolean } & RoboAoBalanceador)

export type RespostaDoBalanceador =
  | { tipo: 'progresso'; feitas: number; total: number; fase: string }
  | { tipo: 'balanco'; balanco: BalancoDaSerie; ms: number }
  | { tipo: 'achar'; proposta: PropostaDoAchar; ms: number }
  | { tipo: 'lutas'; lutas: LutaDoBalanco[]; ms: number }
  | { tipo: 'medida'; lutas: LutaDaMedida[]; ms: number }
  | { tipo: 'erro'; motivo: string }

function ehNumero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor)
}

/**
 * Como `ehBalanco`: a forma de fora de uma luta do "Testar" (os contadores saem como o worker montou). A página relê
 * as partes que chegam, e o worker que soma relê a lista juntada.
 */
export function ehLutaDoBalanco(valor: unknown): valor is LutaDoBalanco {
  return (
    ehRegistro(valor) &&
    ehNumero(valor.semente) &&
    ehNumero(valor.rodada) &&
    (valor.vencedor === null || valor.vencedor === 'a' || valor.vencedor === 'b') &&
    typeof valor.noTeto === 'boolean' &&
    ehRegistro(valor.dePe) &&
    ehNumero(valor.dePe.a) &&
    ehNumero(valor.dePe.b) &&
    Array.isArray(valor.contadores) &&
    (valor.primeiraACair === null || typeof valor.primeiraACair === 'string')
  )
}

function ehLutaDaMedida(valor: unknown): valor is LutaDaMedida {
  return ehRegistro(valor) && ehNumero(valor.rodada) && typeof valor.aVenceu === 'boolean' && (valor.alvo === undefined || (ehRegistro(valor.alvo) && ehRegistro(valor.alvo.usos)))
}

/** A lista em que todo item tem a forma; um torto = `null`. */
export function listaDe<T>(valor: unknown, eh: (item: unknown) => item is T): T[] | null {
  if (!Array.isArray(valor)) return null
  const lista: T[] = []
  for (const item of valor) {
    if (!eh(item)) return null
    lista.push(item)
  }
  return lista
}

/**
 * Confere a forma de fora do balanço (os números e as listas que a página
 * percorre). O worker é deste mesmo pacote e a mensagem chega por clone
 * estruturado: o miolo de cada item da lista sai como o worker montou.
 */
function ehBalanco(valor: unknown): valor is BalancoDaSerie {
  return (
    ehRegistro(valor) &&
    ehNumero(valor.n) &&
    ehNumero(valor.mediana) &&
    ehRegistro(valor.vitorias) &&
    ehRegistro(valor.dePe) &&
    Array.isArray(valor.histograma) &&
    Array.isArray(valor.vagas) &&
    Array.isArray(valor.tecnicas) &&
    ehCobertura(valor.cobertura)
  )
}

/** Como `ehBalanco`: as quatro listas do "O que ficou de fora" (B4) e o nome da estratégia (B9). */
function ehCobertura(valor: unknown): boolean {
  return ehRegistro(valor) && typeof valor.estrategia === 'string' && Array.isArray(valor.desligadas) && Array.isArray(valor.aindaNao) && Array.isArray(valor.puladas) && Array.isArray(valor.nuncaUsadas)
}

/** Como `ehBalanco`: a forma de fora da proposta. */
function ehProposta(valor: unknown): valor is PropostaDoAchar {
  return ehRegistro(valor) && ehRegistro(valor.ajuste) && ehRegistro(valor.hoje) && ehRegistro(valor.conferencia) && Array.isArray(valor.tentativas) && Array.isArray(valor.avisos) && ehRegistro(valor.usosDasTecnicas)
}

/** A resposta do worker relida; forma torta = `null`. */
export function respostaDoBalanceador(valor: unknown): RespostaDoBalanceador | null {
  if (!ehRegistro(valor)) return null
  switch (valor.tipo) {
    case 'progresso':
      return ehNumero(valor.feitas) && ehNumero(valor.total) && typeof valor.fase === 'string' ? { tipo: 'progresso', feitas: valor.feitas, total: valor.total, fase: valor.fase } : null
    case 'erro':
      return typeof valor.motivo === 'string' ? { tipo: 'erro', motivo: valor.motivo } : null
    case 'balanco':
      return ehBalanco(valor.balanco) && ehNumero(valor.ms) ? { tipo: 'balanco', balanco: valor.balanco, ms: valor.ms } : null
    case 'achar':
      return ehProposta(valor.proposta) && ehNumero(valor.ms) ? { tipo: 'achar', proposta: valor.proposta, ms: valor.ms } : null
    case 'lutas': {
      const lutas = listaDe(valor.lutas, ehLutaDoBalanco)
      return lutas !== null && ehNumero(valor.ms) ? { tipo: 'lutas', lutas, ms: valor.ms } : null
    }
    case 'medida': {
      const lutas = listaDe(valor.lutas, ehLutaDaMedida)
      return lutas !== null && ehNumero(valor.ms) ? { tipo: 'medida', lutas, ms: valor.ms } : null
    }
    default:
      return null
  }
}
