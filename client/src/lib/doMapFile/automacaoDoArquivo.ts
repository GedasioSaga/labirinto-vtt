/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS no DISCO (fatia a, 19/12/2026): a leitura tolerante de `Prop.automacao` e
 * `Pin.automacao`. Mapa sem o campo abre e grava igual (nada é posto). Campo torto sai e o resto fica:
 * - a opção torta volta ao padrão (o jogador sozinho, só de perto, volta tudo, trava 2 s);
 * - o efeito torto sai e os outros ficam (tipo desconhecido, sem `ligado`, alvo ou verbo que não vale, "só se"
 *   torto); o número fora da faixa fica no limite; acima de 12, ficam os 12 primeiros;
 * - a emperrada torta sai (o acionável fica sem ela);
 * - `automacao` que não é objeto sai inteira, e a entidade fica.
 */
import { ehNumeroFinito, isRecord } from '../fio/validar'
import { cleanItemName } from '../leituraDoItem'
import { GRADES_QUE_ABREM } from '../../regras/abreEFecha/chave'
import { limitarNaFaixa, type Faixa } from '../../regras/faixa'
import {
  ATE_DA_ENCHENTE,
  ATRASO_S,
  CADA_S_DA_ESTEIRA,
  cortarFrase,
  DE_NOVO_DA_LISTA,
  EFEITOS_MAX,
  ID_DA_AUTOMACAO_MAX,
  PARA_QUEM_AVISAR,
  PERIGOS_DA_AUTOMACAO,
  QUEM_ACIONA,
  RODADAS_DA_ESTEIRA,
  SEGUNDOS_DO_RELOGIO,
  TRAVA_S,
  VALORES_DE_MOSTRAR,
  VERBOS_DA_COMPORTA,
  VERBOS_DA_ENCHENTE,
  VERBOS_DA_LUZ,
  VERBOS_DA_PORTA,
  VERBOS_DO_GAS,
  VERBOS_DO_VULCAO,
  VERBOS_DO_RALO,
  VERBOS_DA_PASSAGEM,
  VERBOS_DO_NIVEL,
  VERBOS_DO_PERIGO,
  VERBOS_DO_RELOGIO,
} from '../../regras/automacao/limites'
import type { AutomacaoDoAcionavel, BaseDoEfeito, EfeitoDaAutomacao, EmperradaQuando, EstadoNoValor, Pin, QuandoEmperra } from '../../types/map'

const MARCA: true = true

function umDe<T extends string>(lista: readonly T[], valor: unknown): valor is T {
  return lista.some((item) => item === valor)
}

function idCheio(valor: unknown): valor is string {
  return typeof valor === 'string' && valor !== '' && valor.length <= ID_DA_AUTOMACAO_MAX
}

function numeroNaFaixa(valor: unknown, faixa: Faixa): number {
  return ehNumeroFinito(valor) ? limitarNaFaixa(valor, faixa) : faixa.padrao
}

function estadoNoValor(bruto: unknown): EstadoNoValor | undefined {
  if (!isRecord(bruto) || !idCheio(bruto.estadoId) || !idCheio(bruto.valor)) return undefined
  return { estadoId: bruto.estadoId, valor: bruto.valor }
}

/** O que todo efeito tem. `undefined` = o efeito sai (sem `ligado`, alvo torto, "só se" torto). */
function baseDoEfeito(bruto: Record<string, unknown>): BaseDoEfeito | undefined {
  const { ligado, alvo } = bruto
  if (typeof ligado !== 'boolean' || typeof alvo !== 'string' || alvo.length > ID_DA_AUTOMACAO_MAX) return undefined
  const soSe = bruto.soSe === undefined ? undefined : estadoNoValor(bruto.soSe)
  if (bruto.soSe !== undefined && soSe === undefined) return undefined
  const atrasoS = ehNumeroFinito(bruto.atrasoS) ? limitarNaFaixa(bruto.atrasoS, ATRASO_S) : 0
  return {
    ligado,
    alvo,
    ...(atrasoS > 0 ? { atrasoS } : {}),
    ...(soSe === undefined ? {} : { soSe }),
    ...(bruto.umaVezSo === true ? { umaVezSo: MARCA } : {}),
    ...(typeof bruto.antes === 'string' && bruto.antes.length <= ID_DA_AUTOMACAO_MAX ? { antes: bruto.antes } : {}),
    ...(bruto.usado === true ? { usado: MARCA } : {}),
  }
}

/** O tipo, o verbo e os números de um efeito, sobre a base já lida. */
function efeitoComTipo(base: BaseDoEfeito, bruto: Record<string, unknown>): EfeitoDaAutomacao | undefined {
  const { valor } = bruto
  switch (bruto.tipo) {
    case 'estado':
      return idCheio(valor) ? { ...base, tipo: 'estado', valor } : undefined
    case 'versao':
      return idCheio(valor) ? { ...base, tipo: 'versao', valor } : undefined
    case 'nivel':
      return umDe(VERBOS_DO_NIVEL, valor) ? { ...base, tipo: 'nivel', valor } : undefined
    case 'enchente':
      if (!umDe(VERBOS_DA_ENCHENTE, valor)) return undefined
      return { ...base, tipo: 'enchente', valor, ...(valor === 'comecar' && ehNumeroFinito(bruto.ate) ? { ate: limitarNaFaixa(bruto.ate, ATE_DA_ENCHENTE) } : {}) }
    case 'comporta':
      return umDe(VERBOS_DA_COMPORTA, valor) ? { ...base, tipo: 'comporta', valor } : undefined
    case 'porta':
      return umDe(VERBOS_DA_PORTA, valor) ? { ...base, tipo: 'porta', valor } : undefined
    case 'luz':
      return umDe(VERBOS_DA_LUZ, valor) ? { ...base, tipo: 'luz', valor } : undefined
    case 'perigo':
      return umDe(VERBOS_DO_PERIGO, valor) && umDe(PERIGOS_DA_AUTOMACAO, bruto.perigo) ? { ...base, tipo: 'perigo', valor, perigo: bruto.perigo } : undefined
    case 'gas':
      return umDe(VERBOS_DO_GAS, valor) ? { ...base, tipo: 'gas', valor } : undefined
    case 'ralo':
      return umDe(VERBOS_DO_RALO, valor) ? { ...base, tipo: 'ralo', valor } : undefined
    case 'vulcao':
      return umDe(VERBOS_DO_VULCAO, valor) ? { ...base, tipo: 'vulcao', valor } : undefined
    case 'passagem':
      return GRADES_QUE_ABREM && umDe(VERBOS_DA_PASSAGEM, valor) ? { ...base, tipo: 'passagem', valor } : undefined
    case 'esteira':
      if (valor !== 'avancar') return undefined
      return { ...base, tipo: 'esteira', valor, rodadas: numeroNaFaixa(bruto.rodadas, RODADAS_DA_ESTEIRA), cadaS: numeroNaFaixa(bruto.cadaS, CADA_S_DA_ESTEIRA) }
    case 'relogio':
      if (!umDe(VERBOS_DO_RELOGIO, valor)) return undefined
      return valor === 'somar' ? { ...base, tipo: 'relogio', valor, segundos: numeroNaFaixa(bruto.segundos, SEGUNDOS_DO_RELOGIO) } : { ...base, tipo: 'relogio', valor }
    case 'avisar':
      if (!umDe(PARA_QUEM_AVISAR, valor) || typeof bruto.frase !== 'string') return undefined
      return { ...base, tipo: 'avisar', valor, frase: cortarFrase(bruto.frase), ...(idCheio(bruto.som) ? { som: bruto.som } : {}) }
    case 'mostrar':
      return umDe(VALORES_DE_MOSTRAR, valor) ? { ...base, tipo: 'mostrar', valor } : undefined
    case 'som':
      return idCheio(valor) ? { ...base, tipo: 'som', valor, ...(bruto.daBiblioteca === true ? { daBiblioteca: MARCA } : {}) } : undefined
    case 'darItem':
      return { ...base, tipo: 'darItem', valor: typeof valor === 'string' ? cleanItemName(valor) : '', ...(idCheio(bruto.itemId) ? { itemId: bruto.itemId } : {}) }
    case 'guardar':
      return { ...base, tipo: 'guardar', valor: 'diario' }
    case 'aparecer':
      return { ...base, tipo: 'aparecer', valor: 'aparecer' }
    case 'batalha':
      return { ...base, tipo: 'batalha', valor: 'comecar' }
    case 'avisarMestre':
      return { ...base, tipo: 'avisarMestre', valor: 'avisar' }
    case 'revelar':
      return { ...base, tipo: 'revelar', valor: 'revelar' }
    case 'levar':
      return { ...base, tipo: 'levar', valor: 'levar' }
    default:
      return undefined
  }
}

function efeitoDoArquivo(bruto: unknown, semAlvo: boolean): EfeitoDaAutomacao | undefined {
  if (!isRecord(bruto)) return undefined
  const base = baseDoEfeito(bruto)
  if (base === undefined) return undefined
  // Só o aviso a quem tocou não tem alvo; os outros, sem alvo, não sabem onde mexer.
  const semAlvoVale = semAlvo || (bruto.tipo === 'avisar' && bruto.valor === 'quemTocou')
  if (base.alvo === '' && !semAlvoVale) return undefined
  return efeitoComTipo(base, bruto)
}

function quandoEmperraDoArquivo(bruto: unknown): QuandoEmperra | undefined {
  if (!isRecord(bruto)) return undefined
  if (bruto.tipo === 'estado') {
    const estado = estadoNoValor(bruto)
    return estado === undefined ? undefined : { tipo: 'estado', ...estado }
  }
  if (bruto.tipo !== 'semItem' || typeof bruto.item !== 'string') return undefined
  const item = cleanItemName(bruto.item)
  return item === '' ? undefined : { tipo: 'semItem', item }
}

function emperradaDoArquivo(bruto: unknown): EmperradaQuando | undefined {
  if (!isRecord(bruto) || typeof bruto.frase !== 'string') return undefined
  const quando = quandoEmperraDoArquivo(bruto.quando)
  if (quando === undefined) return undefined
  return { ligada: bruto.ligada !== false, quando, frase: cortarFrase(bruto.frase), fraseAoJogador: bruto.fraseAoJogador === true }
}

/**
 * A automação lida do disco; `undefined` = não é objeto (o campo sai). `semAlvo`: a frase do pino guarda também o bloco que ainda não tem alvo
 * ("Escolha a porta"), que não faz nada até o mestre escolher.
 */
export function lerAutomacaoDoArquivo(bruto: unknown, semAlvo = false): AutomacaoDoAcionavel | undefined {
  if (!isRecord(bruto)) return undefined
  const crus: readonly unknown[] = Array.isArray(bruto.efeitos) ? bruto.efeitos : []
  const efeitos = crus.flatMap((cru) => {
    const lido = efeitoDoArquivo(cru, semAlvo)
    return lido === undefined ? [] : [lido]
  })
  const emperrada = emperradaDoArquivo(bruto.emperrada)
  return {
    quem: umDe(QUEM_ACIONA, bruto.quem) ? bruto.quem : 'sozinho',
    soDePerto: bruto.soDePerto !== false,
    deNovo: umDe(DE_NOVO_DA_LISTA, bruto.deNovo) ? bruto.deNovo : 'volta',
    travaS: numeroNaFaixa(bruto.travaS, TRAVA_S),
    ...(emperrada === undefined ? {} : { emperrada }),
    efeitos: efeitos.slice(0, EFEITOS_MAX),
    ...(bruto.puxada === true ? { puxada: MARCA } : {}),
  }
}

/** O campo `automacao` de um objeto lido do disco: torto sai, o resto da entidade fica; ausente continua ausente. */
export function comAutomacaoDoArquivo<T extends { automacao?: AutomacaoDoAcionavel }>(entidade: T): T {
  if (entidade.automacao === undefined) return entidade
  const automacao = lerAutomacaoDoArquivo(entidade.automacao)
  if (automacao !== undefined) return { ...entidade, automacao }
  const copia = { ...entidade }
  Reflect.deleteProperty(copia, 'automacao')
  return copia
}

/** O mesmo no pino: só a ALAVANCA leva a lista (como o `mudaOMundo`); nos outros tipos o campo sai. */
export function pinoComAutomacaoDoArquivo(pino: Pin): Pin {
  if (pino.automacao === undefined || pino.kind === 'alavanca') return comAutomacaoDoArquivo(pino)
  const copia = { ...pino }
  Reflect.deleteProperty(copia, 'automacao')
  return copia
}
