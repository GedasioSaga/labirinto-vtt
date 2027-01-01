import type { CarriedItem, MapData, Pin, RegionPoint, Token } from '../../types/map'
import { tokenAsSeenByPlayer } from '../../lib/tokenPublicName'
import { idDePortaCabeNoFio, MAX_PORTAS_POR_ATRAVESSAR } from '../../lib/portasPorAtravessar'
import { pointInRing } from '../../lib/floorContour'
import { fichasNaCamadaDoJogador, pinClueForPlayer, type PlayerClueContent, type PlayerMapView } from '../../lib/fogFilter'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH } from '../../lib/clues'
import type { FalaParaJogador } from '../../types/cenarioEFalas'
import { ID_DA_FALA_ANTIGA } from '../../lib/falasDoPino'
import { SIGNAL_NEUTRAL_COLOR } from '../../lib/signals'
import { selectedTokenColor } from '../../lib/tokenColor'
import { type ClueEntry } from '../protocol'
import { NAME_MAX_LENGTH } from '../protocol'
import { nameSkeleton } from '../../lib/chat'
import { markRings, SEM_CASAS, type Exploration } from '../../lib/exploration'

// CONTAS PEQUENAS DA SESSÃO, sem estado: saíram de hostSession.ts (Fase 3).

/** A vaga sem o aceso: a tocha dada chega apagada (`CarriedItem.acesa`: largar, dar ou trocar não leva o aceso). */
export function vagaApagada(item: CarriedItem): CarriedItem {
  if (item.acesa !== true) return item
  const { acesa: _acesa, ...apagada } = item
  return apagada
}

/** A vaga com `n` na pilha; 1 é o ausente (a mochila gravada continua igual à de antes do campo). */
export function pilhaCom(vaga: CarriedItem, n: number): CarriedItem {
  const { quantidade: _antes, ...semPilha } = vaga
  return n > 1 ? { ...semPilha, quantidade: n } : semPilha
}

/** O que veio do fio como valor: o texto JSON lido (torto = `null`) ou o objeto já desserializado. */
export function valorDoFio(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/** O nome da ficha no aviso do "Dar a…" e do "Pagar a…"; ficha sem nome (ou o vulto) é "Alguém". */
export function nomeOuAlguem(nome: string): string {
  const limpo = nome.trim()
  return limpo === '' ? 'Alguém' : limpo
}

/**
 * DISFARCE NO SINAL. A mesa lê o sinal pela FICHA, nunca pela jogadora: o
 * nome de entrada e a cor fixa por jogador (`signalColor`) denunciavam a
 * ficha disfarçada. Ficha como `isOwner` a vê (o dono lê o nome real; os
 * outros, o "Nome para os jogadores") e na cor dela; sem cor, o cinza neutro
 * em que a mesa já desenha a ficha. Sem ficha, sem nome. Vale também para o
 * laser do jogador. Nome de ficha não tem teto no editor; o do sinal e o do
 * laser têm (`NAME_MAX_LENGTH`), e acima dele o jogador descartaria a mensagem.
 */
export function signalAsToken(token: Token | null, isOwner: boolean): { from: string; color: string } {
  if (token === null) return { from: '', color: SIGNAL_NEUTRAL_COLOR }
  const from = tokenAsSeenByPlayer(token, isOwner).name.slice(0, NAME_MAX_LENGTH)
  return { from, color: selectedTokenColor(token) ?? SIGNAL_NEUTRAL_COLOR }
}

/** A ficha mais perto do ponto; lista vazia, nenhuma. */
export function nearestTokenTo(tokens: readonly Token[], point: RegionPoint): Token | null {
  let best: Token | null = null
  let bestDistance = Infinity
  for (const t of tokens) {
    const distance = Math.hypot(t.x - point.x, t.y - point.y)
    if (distance < bestDistance) {
      best = t
      bestDistance = distance
    }
  }
  return best
}

/**
 * As fichas que a mesa pode enxergar: nem oculta, nem secreta, nem na camada
 * Fichas escondida. Nome de ficha que o mestre esconde não sai pelo sinal.
 */
export function tokensTheTableSees(tokens: readonly Token[], map: MapData): Token[] {
  return fichasNaCamadaDoJogador(map, tokens).filter((t) => !t.hidden && !t.secret)
}

/** Põe `member` no conjunto de `key`, criando o conjunto na primeira vez. */
export function addToSet(sets: Map<string, Set<string>>, key: string, member: string): void {
  const found = sets.get(key)
  if (found === undefined) sets.set(key, new Set([member]))
  else found.add(member)
}

/**
 * Chave de comparação do nome: o esqueleto (`nameSkeleton`, `lib/chat.ts`),
 * sem maiúsculas, espaços, invisíveis nem letra de outro alfabeto disfarçada
 * de latina.
 */
export function normalizeName(name: string): string {
  return nameSkeleton(name)
}

/** O ponto cai dentro de algum anel com área (anel degenerado não conta). */
export function inAnyRing(rings: readonly RegionPoint[][], point: RegionPoint): boolean {
  return rings.some((ring) => ring.length >= 3 && pointInRing(point, ring))
}

/**
 * PORTAS POR ATRAVESSAR como vão no fio: as do recorte, sem id que o jogador
 * recusaria (e com ele o snapshot inteiro) e no teto de ids por mensagem.
 */
export function porAtravessarNoFio(view: Pick<PlayerMapView, 'portasPorAtravessar'>): string[] {
  return view.portasPorAtravessar.filter(idDePortaCabeNoFio).slice(0, MAX_PORTAS_POR_ATRAVESSAR)
}

/** Como uma entrada do "?" (P5) entra no caderno: a chave, o conteúdo e, na fala, o tipo e quem disse. */
export interface PistaDaFala {
  /** `pino`: a entrada antiga, que é a pista do toque de antes (leva a peça de coleção do pino, como levava). */
  de: 'pino' | 'fala'
  source: string
  content: PlayerClueContent
  tipo?: ClueEntry['tipo']
  quem?: string
}

/**
 * A entrada do "?" como pista do caderno: chave própria (dita de novo, troca;
 * lida livre de novo, não duplica), "Fala · Bento" de título e o texto como
 * foi dito, na seção Falas e pistas.
 * O "?" ANTIGO (auditoria de 16/11/2026): a entrada que nasceu do texto dele
 * (`ID_DA_FALA_ANTIGA`, na 1ª mexida do mestre) continua a pista do toque de
 * antes — a chave do pino e o conteúdo de `pinClueForPlayer` (título da 1ª
 * linha, o nome do lugar, e a foto), no lugar e não nas falas. Sem isto, quem
 * já tinha lido ganhava uma 2ª entrada, de título "Pista".
 */
export function pistaDaFala(mapId: string, pin: Pin, fala: FalaParaJogador): PistaDaFala {
  if (fala.id === ID_DA_FALA_ANTIGA) {
    const doPino = pinClueForPlayer({ ...pin, description: fala.texto })
    if (doPino !== null) return { de: 'pino', source: `pino|${mapId}|${pin.id}`, content: doPino }
  }
  const title = fala.quem === undefined ? fala.etiqueta : `${fala.etiqueta} · ${fala.quem}`
  return {
    de: 'fala',
    source: `fala|${mapId}|${pin.id}|${fala.id}`,
    content: { title: title.slice(0, CLUE_TITLE_MAX_LENGTH), text: fala.texto.slice(0, CLUE_TEXT_MAX_LENGTH), image: null },
    tipo: 'fala',
    ...(fala.quem === undefined ? {} : { quem: fala.quem }),
  }
}

/**
 * MAPA DE PAPEL — a Sala deixa marca na memória? Marca só ela, sob os mesmos
 * vetos, em `scratch` (exploração vazia da MESMA grade, reaproveitada entre as
 * Salas): sobrou célula ou contorno, entra. Sala toda sob zona oculta ativa não
 * deixa nada, e contá-la como entregue anunciaria um mapa que não existe.
 */
export function roomLeavesMark(scratch: Exploration, points: readonly RegionPoint[], blocked: readonly RegionPoint[][]): boolean {
  scratch.blocos = SEM_CASAS
  scratch.rings = []
  scratch.ringVertices = 0
  markRings(scratch, [points], blocked)
  return scratch.rings.length > 0 || scratch.blocos.size > 0
}
