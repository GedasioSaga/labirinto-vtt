import type { Pin } from '../../types/map'
import { falaComoElaLe, pinoComoElaLe, preludioEsconde, type LeitorDoPreludio, type VerbeteRevelado } from '../../regras/reveladoNoPino'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH } from '../../lib/clues'
import type { PecaDeColecao } from '../../lib/colecao'
import { VERBETE_NOME_MAX_LENGTH, VERBETE_TEXTO_MAX_LENGTH } from '../protocolo/limitesDoProtocolo'
import { pinoDoVerbete, type VerbeteNaTela } from '../protocolo/verbetesRevelados'
import type { ClueEntry } from '../protocol'
import { allScenes, type HostWorld } from './mundoDaSessao'
import type { HostSessionOptions } from './opcoesDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'

/**
 * O PRELÚDIO NA SESSÃO (24/12/2026): a regra única de `regras/reveladoNoPino.ts`
 * nas portas que não são o recorte.
 *
 * - `leitorPara`: o que ESTA jogadora pode ler (a conta dela; sem conta, só o
 *   revelado a todos). O recorte, o "Ler agora", o "Mostrar agora" e o "Dizer"
 *   perguntam a ele.
 * - `syncPreludio`: a cada difusão, os cartões dos verbetes revelados a ela, só
 *   o que mudou. Um verbete que apareceu ou cresceu ABRE na tela dela, pelo
 *   `cenario.ler` de sempre; vários de uma vez só entram na lista, para não
 *   empilhar cartões. A primeira lista da conexão também não abre nada: quem
 *   entra depois acha tudo no Caderno, em "O que vocês já sabem".
 * - Ocultar tira o cartão da lista, fecha o que estiver aberto e tira do
 *   caderno a pista do pino ligado que ela não pode mais ler.
 */

interface PistaGuardada {
  source: string
  entry: ClueEntry
  peca: PecaDeColecao | null
}

export interface ContextoDoPreludio {
  options: Pick<HostSessionOptions, 'getPreludio'>
  players: ReadonlyMap<string, PlayerRecord>
  byClient: ReadonlyMap<string, string>
  statusOf: (playerId: string) => PlayerStatus
  cluebooks: Map<string, PistaGuardada[]>
  /** Por conexão: os cartões que a tela dela já tem, e de que campanha. A queda da conexão a apaga. */
  enviados: Map<string, CartoesNaTela>
}

interface CartoesNaTela {
  readonly campanhaId: string | null
  readonly cartoes: ReadonlyMap<string, VerbeteRevelado>
}

/** Os pinos com algo do Prelúdio, por lista de pinos: o tique da vida troca o mapa, não os pinos. */
const ligadosPorLista = new WeakMap<readonly Pin[], ReadonlyMap<string, Pin>>()

function pinosLigados(pins: readonly Pin[]): ReadonlyMap<string, Pin> {
  const prontos = ligadosPorLista.get(pins)
  if (prontos !== undefined) return prontos
  const ligados = new Map<string, Pin>()
  for (const pin of pins) {
    if (pin.fonte !== undefined || pin.falas?.some((fala) => fala.fonte !== undefined) === true) ligados.set(pin.id, pin)
  }
  ligadosPorLista.set(pins, ligados)
  return ligados
}

function naTela({ id, nome, texto, imagem }: VerbeteRevelado): VerbeteNaTela {
  return { id, nome: nome.slice(0, VERBETE_NOME_MAX_LENGTH), texto: texto.slice(0, VERBETE_TEXTO_MAX_LENGTH), ...(typeof imagem === 'string' ? { imagem } : {}) }
}

export function criarPreludioNaSessao({ options, players, byClient, statusOf, cluebooks, enviados }: ContextoDoPreludio) {
  const leitorPara = (playerId: string): LeitorDoPreludio | undefined => options.getPreludio?.()?.leitorDe(players.get(playerId)?.conta?.id ?? null)
  const leitorDaMesa = (): LeitorDoPreludio | undefined => options.getPreludio?.()?.leitorDe(null)

  /** O pino da pista `source` (`pino|mapa|pino` ou `fala|mapa|pino|entrada`), se ela não pode mais lê-lo. */
  const pinoEscondido = (source: string, world: HostWorld, leitor: LeitorDoPreludio | undefined): string | null => {
    const [de, mapId, pinId, falaId] = source.split('|')
    if ((de !== 'pino' && de !== 'fala') || mapId === undefined || pinId === undefined) return null
    const cena = allScenes(world).find((uma) => uma.map.id === mapId)
    const pin = cena === undefined ? undefined : pinosLigados(cena.map.pins).get(pinId)
    if (pin === undefined) return null
    if (de === 'pino') return preludioEsconde(pin, leitor) ? pinId : null
    const fala = pin.falas?.find((uma) => uma.id === falaId)
    return fala !== undefined && falaComoElaLe(fala, leitor) === null ? pinId : null
  }

  /** Tira do caderno dela o que o Prelúdio esconde agora. Devolve os pinos que saíram. */
  const limparCaderno = (playerId: string, world: HostWorld): string[] => {
    const caderno = cluebooks.get(playerId)
    if (caderno === undefined || caderno.length === 0) return []
    const leitor = leitorPara(playerId)
    const sairam: string[] = []
    const ficam = caderno.filter(({ source }) => {
      const pinId = pinoEscondido(source, world, leitor)
      if (pinId !== null) sairam.push(pinId)
      return pinId === null
    })
    if (sairam.length > 0) cluebooks.set(playerId, ficam)
    return sairam
  }

  /**
   * Os cartões desta conexão, contra os que a tela dela já tem. A lista
   * recomeça, e nada abre, na entrada, na troca de campanha e quando o Prelúdio
   * acaba de ser lido: nenhuma delas é uma revelação de agora.
   */
  const cartoesPara = (clientId: string, playerId: string, fechar: readonly string[], entrou: boolean): Outbound[] => {
    const mesa = options.getPreludio?.() ?? null
    const naTelaDela = entrou ? undefined : enviados.get(clientId)
    const antes: ReadonlyMap<string, VerbeteRevelado> = naTelaDela?.cartoes ?? new Map()
    if (mesa === null) {
      enviados.delete(clientId)
      if (antes.size === 0 && fechar.length === 0) return []
      const sairam = [...antes.keys()]
      return [{ clientId, msg: { type: 'verbetes.revelados', verbetes: [], sairam, fechar: [...sairam.map(pinoDoVerbete), ...fechar] } }]
    }
    const primeira = naTelaDela === undefined || naTelaDela.campanhaId !== mesa.campanhaId
    const agora = new Map<string, VerbeteRevelado>()
    const mudaram: VerbeteRevelado[] = []
    const cresceram: VerbeteRevelado[] = []
    for (const revelado of mesa.reveladosPara(players.get(playerId)?.conta?.id ?? null)) {
      const velho = antes.get(revelado.id)
      // O retrato ainda está vindo do disco: o cartão novo espera por ele, o que ela já tem fica com o de antes.
      if (revelado.imagem === undefined && velho === undefined && !primeira) continue
      const cartao = revelado.imagem === undefined ? { ...revelado, imagem: velho?.imagem ?? null } : revelado
      agora.set(cartao.id, cartao)
      if (velho === undefined || velho.nome !== cartao.nome || velho.texto !== cartao.texto || velho.imagem !== cartao.imagem) mudaram.push(cartao)
      if (velho === undefined || !cartao.partes.every((parte) => velho.partes.includes(parte))) cresceram.push(cartao)
    }
    enviados.set(clientId, { campanhaId: mesa.campanhaId, cartoes: agora })
    const sairam = [...antes.keys()].filter((id) => !agora.has(id))
    const outbound: Outbound[] = []
    if (primeira && agora.size === 0 && sairam.length === 0 && fechar.length === 0) return outbound
    if (primeira || sairam.length > 0 || fechar.length > 0) {
      outbound.push({ clientId, msg: { type: 'verbetes.revelados', verbetes: [], sairam, fechar: [...sairam.map(pinoDoVerbete), ...fechar], ...(primeira ? { zera: true } : {}) } })
    }
    // Um por mensagem: cada retrato tem até 48 mil letras, e a mensagem inteira tem teto.
    for (const cartao of mudaram) outbound.push({ clientId, msg: { type: 'verbetes.revelados', verbetes: [naTela(cartao)], sairam: [], fechar: [] } })
    const [unico, ...outros] = cresceram
    if (!primeira && unico !== undefined && outros.length === 0 && (unico.nome !== '' || unico.texto !== '' || typeof unico.imagem === 'string')) {
      outbound.push({ clientId, msg: { type: 'cenario.ler', pinId: pinoDoVerbete(unico.id), nome: unico.nome.slice(0, CLUE_TITLE_MAX_LENGTH), texto: unico.texto.slice(0, CLUE_TEXT_MAX_LENGTH) } })
    }
    return outbound
  }

  return {
    leitorPara,
    leitorDaMesa,
    /** O pino como ela o lê: para as portas que partem do pino do mestre. */
    pinoPara: (playerId: string, pin: Pin): Pin => pinoComoElaLe(pin, leitorPara(playerId)),
    /** O texto deste pino do mestre está oculto a ela? */
    preludioEscondeDe: (playerId: string, pin: Pin): boolean => preludioEsconde(pin, leitorPara(playerId)),
    /** A pista guardada com esta `source` pode ir a esta jogadora? */
    podeLerAPista: (playerId: string, source: string, world: HostWorld): boolean => pinoEscondido(source, world, leitorPara(playerId)) === null,
    limparCaderno,
    /** Logo depois do `welcome`: a lista inteira, sem abrir cartão. */
    preludioNaEntrada: (clientId: string, playerId: string): Outbound[] => cartoesPara(clientId, playerId, [], true),
    /** A cada difusão, depois dos mapas: só o que mudou para cada conexão em jogo. */
    syncPreludio(world: HostWorld): Outbound[] {
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        const fechar = limparCaderno(playerId, world)
        if (fechar.length > 0) outbound.push({ clientId, msg: { type: 'clues.book', clues: (cluebooks.get(playerId) ?? []).map((item) => ({ ...item.entry })) } })
        outbound.push(...cartoesPara(clientId, playerId, fechar, false))
      }
      return outbound
    },
  }
}
