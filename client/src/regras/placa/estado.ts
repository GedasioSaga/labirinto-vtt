/**
 * A PLACA DE PRESSÃO (29/12/2026): o feitio, o estado (solta ou afundada), quando funciona e a leitura do disco. Quem pesa nela mora em
 * `pesos.ts`; quem vigia o mapa e roda a lista "Ao acionar" é `net/vigiaDasPlacas.ts`. A placa NÃO se toca com a mão: ela não está em
 * `objetoMudaOMundo` (o que a jogadora aciona encostada), só em `objetoComLista`, que é do mestre.
 *
 * A escondida é só mais um feitio (uma junta fina no piso) num objeto com `secret`: o recorte dela já não leva nada até o mestre revelar
 * ou o pé de um jogador afundar a placa.
 */
import { isRecord } from '../../lib/fio/validar'
import { normalizarVersaoDoMovel, versaoEmVigor } from '../../lib/mobilia/versoes'
import type { AutomacaoDoAcionavel, DeNovoDaLista, PassagemNaTela, PlacaDePressao, Prop } from '../../types/map'
import { novaAutomacao } from '../automacao/limites'

/** Os feitios da placa, na ordem da ficha, com o desenho de cada estado. O feitio É o par: o estado mora na versão. */
export const FEITIOS_DA_PLACA = [
  { id: 'quadrada', nome: 'Pedra', afundada: 'afundada' },
  { id: 'losango', nome: 'Pedra, de quina', afundada: 'losangoAfundado' },
  { id: 'metal', nome: 'Metal', afundada: 'metalAfundada' },
  { id: 'escondida', nome: 'Rente ao piso', afundada: 'escondidaAfundada' },
] as const

export type FeitioDaPlaca = (typeof FEITIOS_DA_PLACA)[number]['id']

export const ehPlaca = (prop: Pick<Prop, 'mobilia'>): boolean => prop.mobilia === 'placaDePressao'

/** Funciona agora: o mestre ligou. A placa de mapa antigo não tem o campo e continua enfeite. */
export const placaLigada = (prop: Pick<Prop, 'mobilia' | 'placa'>): boolean => ehPlaca(prop) && prop.placa !== undefined && prop.placa.desligada !== true

export function feitioDaPlaca(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): (typeof FEITIOS_DA_PLACA)[number] {
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  return FEITIOS_DA_PLACA.find(({ id, afundada }) => id === versao || afundada === versao) ?? FEITIOS_DA_PLACA[0]
}

/** Está afundada? */
export const placaApertada = (prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): boolean => ehPlaca(prop) && versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === feitioDaPlaca(prop).afundada

/** A versão que desenha a placa afundada ou solta, no feitio dela; `undefined` = a de fábrica. */
export function versaoDaPlaca(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>, apertada: boolean, feitio: FeitioDaPlaca = feitioDaPlaca(prop).id): string | undefined {
  const par = FEITIOS_DA_PLACA.find(({ id }) => id === feitio) ?? FEITIOS_DA_PLACA[0]
  return normalizarVersaoDoMovel(prop.mobilia, apertada ? par.afundada : par.id)
}

/** A placa afundada ou solta, no feitio dela; já como pedido, a MESMA referência. */
export function comPlaca(prop: Prop, apertada: boolean, feitio?: FeitioDaPlaca): Prop {
  const versao = versaoDaPlaca(prop, apertada, feitio)
  if (normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao) === versao) return prop
  const { mobiliaVersao: _antes, ...resto } = prop
  return versao === undefined ? resto : { ...resto, mobiliaVersao: versao }
}

/**
 * O que a jogadora recebe dela: a força do som, e só com a placa afundada, que ela já viu descer. Com a solta não vai nada: seria contar
 * que esta placa funciona e a do lado é enfeite.
 */
export function marcaDaPlaca(prop: Prop): PassagemNaTela | undefined {
  const som = placaLigada(prop) && placaApertada(prop) ? prop.placa?.som : undefined
  return som === undefined ? undefined : { som }
}

// ------------------------------------------------------------------ quando funciona

/** Enquanto há peso, troca a cada pisada, repete a cada pisada, ou uma vez só. As três últimas são o "de novo" da lista. */
export type ModoDaPlaca = 'enquanto' | 'troca' | 'repete' | 'umaVez'

const MODO_DO_DE_NOVO: Readonly<Record<DeNovoDaLista, ModoDaPlaca>> = { volta: 'troca', repete: 'repete', nada: 'umaVez' }
const DE_NOVO_DO_MODO: Readonly<Record<Exclude<ModoDaPlaca, 'enquanto'>, DeNovoDaLista>> = { troca: 'volta', repete: 'repete', umaVez: 'nada' }

export const modoDaPlaca = ({ placa, automacao }: Pick<Prop, 'placa' | 'automacao'>): ModoDaPlaca => (placa?.porPisada === true ? MODO_DO_DE_NOVO[automacao?.deNovo ?? 'volta'] : 'enquanto')

/** A placa no modo pedido: a chave dela e o "de novo" da lista mudam juntos. */
export function comModoDaPlaca(prop: Prop, modo: ModoDaPlaca): Prop {
  const { porPisada: _antes, ...placa } = prop.placa ?? {}
  if (modo === 'enquanto') return { ...prop, placa }
  const automacao: AutomacaoDoAcionavel = { ...(prop.automacao ?? novaAutomacao()), deNovo: DE_NOVO_DO_MODO[modo] }
  return { ...prop, placa: { ...placa, porPisada: true }, automacao }
}

/** A de uma vez só que já valeu: fica afundada até o mestre rearmar. */
export const placaGasta = (prop: Pick<Prop, 'placa' | 'automacao'>): boolean => modoDaPlaca(prop) === 'umaVez' && prop.automacao?.puxada === true

// ------------------------------------------------------------------ o disco

const CHAVES = ['desligada', 'porPisada', 'semJogadores', 'semNpcs', 'semVeiculos', 'semObjetos', 'naoAparece'] as const

/** As escolhas em ordem: chave torta sai, o som fica entre 0 e 1. */
export function escolhasDaPlaca(cru: Readonly<Record<string, unknown>>): PlacaDePressao {
  const placa: PlacaDePressao = {}
  for (const chave of CHAVES) if (cru[chave] === true) placa[chave] = true
  const { som } = cru
  if (typeof som === 'number' && Number.isFinite(som) && som < 1) placa.som = Math.max(0, som)
  return placa
}

/** O objeto lido do disco: `placa` fora da placa ou torta sai. Sem o campo, a MESMA referência. */
export function lerPlacaDoArquivo(prop: Prop): Prop {
  if (!('placa' in prop)) return prop
  const { placa: bruta, ...resto } = prop
  return ehPlaca(prop) && isRecord(bruta) ? { ...resto, placa: escolhasDaPlaca(bruta) } : resto
}
