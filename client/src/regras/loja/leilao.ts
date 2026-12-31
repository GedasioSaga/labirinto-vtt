import { entre, misturar, sorteio } from './sorteio'

/**
 * O LEILÃO e a disputa pela última: o mesmo motor. Sem relógio (o tempo vem de quem chama) e com semente fixa. O martelo bate depois de um
 * silêncio, contado do último lance: quem oferece sempre dá aos outros o tempo de responder.
 *
 * Quem o mestre põe para dar lance (`npcs`) cobre com o mínimo, depois de uma parte do silêncio, e nunca passa do teto. O teto é só do mestre.
 */

export const NPCS_NO_LEILAO_MAX = 4
/** Entre que partes do silêncio um deles responde. */
const RESPONDE_ENTRE: readonly [number, number] = [0.25, 0.7]
/** Os lances que ficam na lembrança; o mais alto de cada um basta para o martelo. */
const LANCES_GUARDADOS = 200

export interface NpcDoLeilao {
  nome: string
  teto: number
}

/** `quem`: o id da jogadora; `npc`: a posição em `npcs`. Um dos dois. */
export interface Lance {
  quem: string | null
  npc: number | null
  nome: string
  valor: number
}

export interface LeilaoDaLoja {
  id: string
  /** A mercadoria no martelo: uma unidade. */
  m: string
  minimo: number
  passo: number
  silencioMs: number
  npcs: NpcDoLeilao[]
  semente: number
  /** Do primeiro ao mais alto. */
  lances: Lance[]
  /** Quando saiu o último lance, ou quando abriu. */
  desde: number
  /** Quando o próximo deles cobre; `null` = ninguém vai cobrir. */
  npcEm: { quando: number; npc: number } | null
  /** A disputa: só estas dão lance. Ausente = todas as da mesa. */
  so?: string[]
  /** A cena parou: o tempo também. */
  pausadoEm: number | null
}

export interface PedidoDeLeilao {
  id: string
  m: string
  minimo: number
  passo: number
  silencioMs: number
  npcs: readonly NpcDoLeilao[]
  so?: readonly string[]
}

export const maiorLance = (l: Pick<LeilaoDaLoja, 'lances'>): Lance | null => l.lances[l.lances.length - 1] ?? null
/** O menor lance que vale agora. */
export const lanceMinimo = (l: Pick<LeilaoDaLoja, 'lances' | 'minimo' | 'passo'>): number => {
  const maior = maiorLance(l)
  return maior === null ? l.minimo : maior.valor + l.passo
}

/** Escolhe quem responde e quando. A mesma semente e os mesmos lances dão sempre a mesma resposta. */
function comResposta(l: LeilaoDaLoja): LeilaoDaLoja {
  const minimo = lanceMinimo(l)
  const naFrente = maiorLance(l)?.npc ?? null
  const podem = l.npcs.flatMap(({ teto }, i) => (i !== naFrente && teto >= minimo ? [i] : []))
  if (podem.length === 0) return { ...l, npcEm: null }
  const r = sorteio(misturar(l.semente, l.lances.length, minimo))
  const npc = podem[Math.min(podem.length - 1, Math.floor(r() * podem.length))]
  return { ...l, npcEm: { npc, quando: l.desde + Math.round(l.silencioMs * entre(r, RESPONDE_ENTRE[0], RESPONDE_ENTRE[1])) } }
}

export function abrirLeilao({ id, m, minimo, passo, silencioMs, npcs, so }: PedidoDeLeilao, agora: number, semente: number): LeilaoDaLoja {
  return comResposta({ id, m, minimo, passo, silencioMs, npcs: npcs.slice(0, NPCS_NO_LEILAO_MAX).map(({ nome, teto }) => ({ nome, teto })), semente, lances: [], desde: agora, npcEm: null, ...(so === undefined ? {} : { so: [...so] }), pausadoEm: null })
}

const comLance = (l: LeilaoDaLoja, lance: Lance, agora: number): LeilaoDaLoja => comResposta({ ...l, lances: [...l.lances, lance].slice(-LANCES_GUARDADOS), desde: agora })

/** O lance dela. `bolsa`: a de agora. O preço que ela viu pode já ter subido: vale o mínimo da hora em que chega. */
export function darLance(l: LeilaoDaLoja, quem: string, nome: string, valor: number, agora: number, bolsa: number): { leilao: LeilaoDaLoja; erro: string | null } {
  const nao = (erro: string): { leilao: LeilaoDaLoja; erro: string } => ({ leilao: l, erro })
  if (l.pausadoEm !== null) return nao('A mesa está em pausa.')
  if (bateu(l, agora)) return nao('O martelo já bateu.')
  if (l.so !== undefined && !l.so.includes(quem)) return nao('Esta disputa é de outras pessoas.')
  if (maiorLance(l)?.quem === quem) return nao('O maior lance já é seu.')
  if (!Number.isSafeInteger(valor) || valor < 1) return nao('Dê lances em moedas inteiras.')
  const minimo = lanceMinimo(l)
  if (valor < minimo) return nao(`O lance precisa ser de ${minimo.toLocaleString('pt-BR')} ou mais.`)
  if (valor > bolsa) return nao('A bolsa não cobre esse lance.')
  return { leilao: comLance(l, { quem, npc: null, nome, valor }, agora), erro: null }
}

/** Quem o mestre pôs responde no tempo dele. */
export function passarTempo(antes: LeilaoDaLoja, agora: number): LeilaoDaLoja {
  let l = antes
  while (l.pausadoEm === null && l.npcEm !== null && agora >= l.npcEm.quando) {
    const { npc, quando } = l.npcEm
    l = comLance(l, { quem: null, npc, nome: l.npcs[npc].nome, valor: lanceMinimo(l) }, quando)
  }
  return l
}

export const batidaEm = (l: Pick<LeilaoDaLoja, 'desde' | 'silencioMs'>): number => l.desde + l.silencioMs
export const bateu = (l: LeilaoDaLoja, agora: number): boolean => l.pausadoEm === null && l.npcEm === null && agora >= batidaEm(l)
/** Quando este leilão pede atenção de novo; `null` = parado com a cena. */
export const proximaHora = (l: LeilaoDaLoja): number | null => (l.pausadoEm !== null ? null : (l.npcEm?.quando ?? batidaEm(l)))

/** A cena parou ou voltou: o que faltava continua faltando. */
export function comPausa(l: LeilaoDaLoja, parada: boolean, agora: number): LeilaoDaLoja {
  if (parada === (l.pausadoEm !== null)) return l
  if (l.pausadoEm === null) return { ...l, pausadoEm: agora }
  const parou = agora - l.pausadoEm
  return { ...l, pausadoEm: null, desde: l.desde + parou, npcEm: l.npcEm === null ? null : { ...l.npcEm, quando: l.npcEm.quando + parou } }
}

/**
 * Quem leva: o lance mais alto que a bolsa ainda cobre, e se a de cima já não cobre vale a próxima pessoa, pelo lance dela. `bolsaDe`: a de
 * agora; `null` = a ficha já não está na cena. `null` = ninguém quis.
 */
export function quemLeva(l: Pick<LeilaoDaLoja, 'lances'>, bolsaDe: (quem: string) => number | null): Lance | null {
  return [...l.lances].reverse().find(({ quem, valor }) => quem === null || (bolsaDe(quem) ?? -1) >= valor) ?? null
}
