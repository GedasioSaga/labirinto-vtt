import type { FalaDoPino } from '../../types/cenarioEFalas'
import type { Pin } from '../../types/map'
import { falaComoElaLe, leONomeDe, LUGAR_INTEIRO, pinoComoElaLe, preludioEsconde, type LeitorDoPreludio, type VerbeteRevelado } from '../../regras/reveladoNoPino'
import { pinClueForPlayer } from '../../lib/nevoa/pinosParaJogador'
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
 *   empilhar cartões, e a tela avisa quantos são (`novas`). A primeira lista da conexão também não abre nada: quem
 *   entra depois acha tudo no Caderno, em "O que vocês já sabem".
 * - O cartão que perde uma parte (a seção que virou segredo) sai mudado na
 *   lista, e o que estiver aberto na tela dela segue a lista (`comOCartaoDeAgora`).
 * - Ocultar tira o cartão da lista, fecha o que estiver aberto e tira do
 *   caderno a pista do pino ligado que ela não pode mais ler (e só o nome de
 *   quem disse, quando o texto continua à vista).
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
    if (pin.fonte !== undefined || pin.falas?.some((fala) => fala.fonte !== undefined || fala.quemVerbeteId !== undefined) === true) ligados.set(pin.id, pin)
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

  /** O pino da pista `source` (`pino|mapa|pino` ou `fala|mapa|pino|entrada`), se ele tem algo do Prelúdio, e a entrada dele. */
  const donoDaPista = (source: string, world: HostWorld): { pin: Pin; fala?: FalaDoPino } | null => {
    const [de, mapId, pinId, falaId] = source.split('|')
    if ((de !== 'pino' && de !== 'fala') || mapId === undefined || pinId === undefined) return null
    const cena = allScenes(world).find((uma) => uma.map.id === mapId)
    const pin = cena === undefined ? undefined : pinosLigados(cena.map.pins).get(pinId)
    if (pin === undefined) return null
    return de === 'pino' ? { pin } : { pin, fala: pin.falas?.find((uma) => uma.id === falaId) }
  }

  /**
   * A pista guardada (o texto como foi dito) como ela pode lê-la AGORA: a mesma;
   * sem quem disse, se o mestre ocultou o Personagem depois; `null` = o texto está oculto.
   */
  const pistaComoElaLe = (playerId: string, source: string, entry: ClueEntry, world: HostWorld): ClueEntry | null => {
    const dono = donoDaPista(source, world)
    if (dono === null) return entry
    const leitor = leitorPara(playerId)
    const { pin, fala } = dono
    if (fala === undefined) {
      if (!source.startsWith('pino|')) return entry
      return preludioEsconde(pin, leitor) ? null : pistaDoLugar(playerId, pin, entry)
    }
    if (falaComoElaLe(fala, leitor) === null) return null
    if (fala.quemVerbeteId === undefined || leONomeDe(leitor, fala.quemVerbeteId)) return entry
    // O título da fala é "Fala · Bento" (`pistaDaFala`): fica só a etiqueta, também na que uma colega mostrou, que não tem `quem`.
    const [title = entry.title] = entry.title.split(' · ')
    if (entry.quem === undefined && title === entry.title) return entry
    const { quem: _oculto, ...semQuem } = entry
    return { ...semQuem, title }
  }

  /**
   * O "!" do lugar inteiro lê a primeira seção que ela vê. A seção que ela leu virou segredo: a pista fica com a que
   * ela vê agora; `null` = não sobrou nada. O texto que ainda está à vista no cartão do verbete fica como foi dito.
   */
  const pistaDoLugar = (playerId: string, pin: Pin, entry: ClueEntry): ClueEntry | null => {
    if (pin.fonte?.secaoId !== LUGAR_INTEIRO) return entry
    const agora = pinClueForPlayer(pinoComoElaLe(pin, leitorPara(playerId)))
    if (agora?.text === entry.text) return entry
    const { verbeteId } = pin.fonte
    const cartao = options.getPreludio?.()?.reveladosPara(players.get(playerId)?.conta?.id ?? null).find((um) => um.id === verbeteId)
    if (cartao?.texto.includes(entry.text) === true) return entry
    return agora === null ? null : { ...entry, title: agora.title, text: agora.text, image: agora.image }
  }

  /** Põe o caderno dela em dia com o que o Prelúdio esconde agora: os pinos das pistas que saíram, e se algo mudou. */
  const limparCaderno = (playerId: string, world: HostWorld): { sairam: string[]; mudou: boolean } => {
    const sairam: string[] = []
    const caderno = cluebooks.get(playerId) ?? []
    const ficam = caderno.flatMap((pista) => {
      const entry = pistaComoElaLe(playerId, pista.source, pista.entry, world)
      // Também a que só mudou: o cartão aberto na tela dela ainda diz o que saiu.
      if (entry !== pista.entry) sairam.push(pista.source.split('|')[2] ?? '')
      return entry === null ? [] : [entry === pista.entry ? pista : { ...pista, entry }]
    })
    const mudou = ficam.length !== caderno.length || ficam.some((pista, indice) => pista !== caderno[indice])
    if (mudou) cluebooks.set(playerId, ficam)
    return { sairam, mudou }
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
    const comAlgo = primeira ? [] : cresceram.filter(({ nome, texto, imagem }) => nome !== '' || texto !== '' || typeof imagem === 'string')
    const novas = comAlgo.length > 1 ? { novas: comAlgo.length } : {}
    // As da conta por último: são as últimas da lista na tela dela, e é assim que o aviso sabe quais são.
    const naOrdem = [...mudaram.filter((cartao) => !comAlgo.includes(cartao)), ...comAlgo]
    naOrdem.forEach((cartao, indice) => outbound.push({ clientId, msg: { type: 'verbetes.revelados', verbetes: [naTela(cartao)], sairam: [], fechar: [], ...(indice === naOrdem.length - 1 ? novas : {}) } }))
    const [unico, ...outros] = comAlgo
    if (unico !== undefined && outros.length === 0) {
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
    pistaComoElaLe,
    limparCaderno,
    /** Logo depois do `welcome`: a lista inteira, sem abrir cartão. */
    preludioNaEntrada: (clientId: string, playerId: string): Outbound[] => cartoesPara(clientId, playerId, [], true),
    /** A cada difusão, depois dos mapas: só o que mudou para cada conexão em jogo. */
    syncPreludio(world: HostWorld): Outbound[] {
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        const { sairam: fechar, mudou } = limparCaderno(playerId, world)
        if (mudou) outbound.push({ clientId, msg: { type: 'clues.book', clues: (cluebooks.get(playerId) ?? []).map((item) => ({ ...item.entry })) } })
        outbound.push(...cartoesPara(clientId, playerId, fechar, false))
      }
      return outbound
    },
  }
}
