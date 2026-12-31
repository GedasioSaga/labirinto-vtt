import { cleanItemName } from '../../lib/items'
import { semPreco } from '../../lib/loja'
import { pinMasterLabel } from '../../lib/pins'
import { moedasDe } from '../../lib/troca'
import type { LeilaoAoVivo } from '../../regras/loja/aoVivo'
import { levadaParaFora } from '../../regras/loja/caixaDoBalcao'
import { abrirLeilao, batidaEm, bateu, comPausa, darLance, lanceMinimo, maiorLance, passarTempo, proximaHora, quemLeva, type LeilaoDaLoja, type NpcDoLeilao } from '../../regras/loja/leilao'
import { misturar } from '../../regras/loja/sorteio'
import type { LidaPorEla } from '../../regras/loja/vista'
import { desenhoDaCategoria } from '../../regras/loja/desenhoDaCategoria'
import type { LojaItem, MapData, Pin, Token } from '../../types/map'
import type { LeilaoParaEla } from '../protocoloDaLoja'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound } from './tiposDosPedidos'

/**
 * O LEILÃO NA SESSÃO (31/12/2026), e a disputa pela última, que é o mesmo martelo só entre as que a querem. Mora na memória da sala: fechou a
 * sala, a peça segue na vitrine e ninguém pagou. Entra quem joga na cena da loja e tem o ponto na própria tela, mesmo longe do balcão. As
 * moedas só saem na batida, com a bolsa daquela hora: quem já não cobre dá lugar ao próximo lance.
 *
 * O relógio é da ponte (`proximaBatida`). O que sai para ela é só `LeilaoParaEla`: o teto de quem o mestre pôs e a hora do lance dele não vão.
 */

const LANCES_NA_TELA = 6

export interface PedidoDoMartelo {
  m: string
  minimo: number
  passo: number
  segundos: number
  npcs: readonly NpcDoLeilao[]
  /** A disputa: só entre estas. */
  so?: readonly string[]
}
/** O que o mestre faz com o leilão de uma loja. */
export type GestoDoLeilao = ({ t: 'abrir' } & PedidoDoMartelo) | { t: 'bater' } | { t: 'cancelar' }

export interface NoMartelo {
  chave: string
  mapId: string
  pinId: string
  leilao: LeilaoDaLoja
  /** O que cada tela já recebeu. */
  enviadas: Map<string, string>
}

export interface ContextoDoLeilao {
  now: () => number
  randomId: () => string
  players: ReadonlyMap<string, { clientId: string | null }>
  ownership: Record<string, string[]>
  jogando: (playerId: string) => boolean
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene) => boolean
  telaDoJogador: ReadonlyMap<string, MapData>
  cenaDoMapa: (mapId: string, world: HostWorld) => HostScene | null
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  dia: () => number
  /** A ficha com que ela está nesta loja, se está dentro. */
  fichaNaLoja: (playerId: string, chave: string) => string | null
  /** A peça como ELA a lê. */
  comoElaLe: (playerId: string, scene: HostScene, pin: Pin, m: string) => { nomeDaLoja: string; coisa: LidaPorEla } | null
  /** A venda do martelo, gravada como toda venda. `depois` roda com ela já valendo. */
  vender: (playerId: string, token: Token, scene: HostScene, pin: Pin, lote: { m: string; minimo: number; valor: number }, world: HostWorld, depois: () => Outbound[], recusada: () => Outbound[]) => HostResult & { erro?: string }
  /** Uma linha no diário do mestre. `quem` nulo = foi a loja. */
  anotar: (mapId: string, pinId: string, quem: string | null, texto: string) => void
  mudou: () => void
}

const emMoedas = (valor: number): string => valor.toLocaleString('pt-BR')

/** O ponto com a peça sem etiqueta ("vale o que derem") valendo o lance mínimo: sem um preço ela não apareceria a ninguém. Só para ler e vender; não se grava. */
export function pinoNoMartelo(pin: Pin, m: string, minimo: number): Pin {
  const comPreco = (item: LojaItem): LojaItem => (item.id === m && semPreco(item) ? { ...item, preco: String(minimo) } : item)
  return pin.loja === undefined ? pin : { ...pin, loja: pin.loja.map(comPreco) }
}

export function criarLeilaoNaLoja(ctx: ContextoDoLeilao) {
  const abertos = new Map<string, NoMartelo>()

  const noPonto = (pinId: string): NoMartelo | undefined => [...abertos.values()].find((a) => a.pinId === pinId)
  const pecaDe = (map: MapData, { pinId, leilao }: Pick<NoMartelo, 'pinId' | 'leilao'>): string => cleanItemName(map.pins.find((p) => p.id === pinId)?.loja?.find((i) => i.id === leilao.m)?.nome ?? 'A peça')

  /** A ficha que paga: a que está na loja, senão a primeira dela na cena. */
  function fichaDe(playerId: string, scene: HostScene, chave: string): Token | undefined {
    const naLoja = ctx.fichaNaLoja(playerId, chave)
    const minhas = ctx.ownership[playerId] ?? []
    return scene.map.tokens.find((t) => t.id === naLoja && minhas.includes(t.id)) ?? scene.map.tokens.find((t) => minhas.includes(t.id))
  }

  function participa(playerId: string, { mapId, pinId, leilao }: NoMartelo, world: HostWorld): boolean {
    const tela = ctx.telaDoJogador.get(playerId)
    return (leilao.so === undefined || leilao.so.includes(playerId)) && ctx.jogando(playerId) && ctx.sceneFor(playerId, world)?.map.id === mapId && tela?.id === mapId && tela.pins.some((p) => p.id === pinId)
  }

  /** O nome de quem deu o lance, como ELA lê aquela ficha no mapa dela. */
  function nomePara(playerId: string, quem: string | null, nome: string, aberto: NoMartelo, scene: HostScene): string {
    if (quem === null) return nome
    if (quem === playerId) return 'Você'
    const token = fichaDe(quem, scene, aberto.chave)
    return ctx.telaDoJogador.get(playerId)?.tokens.find((t) => t.id === token?.id)?.name.trim() || 'Alguém'
  }

  function vistaDe(playerId: string, aberto: NoMartelo, scene: HostScene, pin: Pin): LeilaoParaEla | null {
    const { leilao } = aberto
    const le = ctx.comoElaLe(playerId, scene, pinoNoMartelo(pin, leilao.m, leilao.minimo), leilao.m)
    if (le === null) return null
    const agora = leilao.pausadoEm ?? ctx.now()
    const maior = maiorLance(leilao)
    const { nome, imagem, categoria } = le.coisa
    return {
      id: leilao.id, loja: le.nomeDaLoja, peca: { nome, desenho: desenhoDaCategoria(categoria), ...(imagem === undefined ? {} : { imagem }) },
      minimo: lanceMinimo(leilao), passo: leilao.passo, meu: maior !== null && maior.quem === playerId, bolsa: livreDe(playerId, scene, aberto),
      lances: leilao.lances.slice(-LANCES_NA_TELA).map((l) => ({ nome: nomePara(playerId, l.quem, l.nome, aberto, scene), valor: l.valor })),
      falta: Math.max(0, batidaEm(leilao) - agora), silencio: leilao.silencioMs, ...(leilao.so === undefined ? {} : { disputa: true as const }), ...(leilao.pausadoEm === null ? {} : { pausa: true as const }),
    }
  }

  /** O lance dela que está na frente, em qualquer loja: essas moedas não compram outra coisa. `menos`: sem contar este leilão. */
  const presoDe = (playerId: string, menos?: NoMartelo): number =>
    [...abertos.values()].reduce((soma, aberto) => {
      const maior = maiorLance(aberto.leilao)
      return soma + (aberto !== menos && maior?.quem === playerId ? maior.valor : 0)
    }, 0)
  const livreDe = (playerId: string, scene: HostScene, aberto: NoMartelo): number => {
    const token = fichaDe(playerId, scene, aberto.chave)
    return token === undefined ? 0 : Math.max(0, moedasDe(token) - presoDe(playerId, aberto))
  }

  /** O que mudou em cada tela. Quem saiu da cena, ou já não pode ver o ponto, recebe o fim. */
  function mudancas(world: HostWorld): Outbound[] {
    return [...abertos.values()].flatMap((aberto) => {
      const scene = ctx.cenaDoMapa(aberto.mapId, world)
      const pin = scene?.map.pins.find((p) => p.id === aberto.pinId)
      return [...ctx.players].flatMap(([playerId, { clientId }]): Outbound[] => {
        if (clientId === null) return []
        const vista = scene === null || pin === undefined || !participa(playerId, aberto, world) ? null : vistaDe(playerId, aberto, scene, pin)
        const antes = aberto.enviadas.get(playerId)
        if (vista === null) {
          aberto.enviadas.delete(playerId)
          return antes === undefined ? [] : [{ clientId, msg: { type: 'loja.leilao', pinId: aberto.pinId, leilao: null } }]
        }
        // O tempo que falta anda sozinho na tela dela: só um lance novo ou a pausa o mandam de novo.
        const agora = JSON.stringify([{ ...vista, falta: 0 }, aberto.leilao.desde, aberto.leilao.pausadoEm])
        if (agora === antes) return []
        aberto.enviadas.set(playerId, agora)
        return [{ clientId, msg: { type: 'loja.leilao', pinId: aberto.pinId, leilao: vista } }]
      })
    })
  }

  /** O martelo bateu (ou o mestre recolheu a peça): cada tela que acompanhava lê como acabou, e o leilão some da sala. */
  function encerrar(aberto: NoMartelo, scene: HostScene | null, fim: { quem: string | null } | 'ninguem' | 'recolhida'): Outbound[] {
    abertos.delete(aberto.chave)
    ctx.mudou()
    const pin = scene?.map.pins.find((p) => p.id === aberto.pinId)
    return [...aberto.enviadas.keys()].flatMap((playerId): Outbound[] => {
      const clientId = ctx.players.get(playerId)?.clientId ?? null
      if (clientId === null) return []
      const vista = scene === null || pin === undefined || fim === 'recolhida' ? null : vistaDe(playerId, aberto, scene, pin)
      const como = fim === 'ninguem' || fim === 'recolhida' ? 'ninguem' as const : fim.quem === playerId ? 'voce' as const : 'outro' as const
      return [{ clientId, msg: { type: 'loja.leilao', pinId: aberto.pinId, leilao: vista === null ? null : { ...vista, falta: 0, fim: como } } }]
    })
  }

  function abrir(chave: string, scene: HostScene, pin: Pin, { m, minimo, passo, segundos, npcs, so }: PedidoDoMartelo, quem: string | null, world: HostWorld): string | null {
    if (abertos.has(chave)) return 'Já há uma peça no martelo desta loja.'
    const item = pin.loja?.find((i) => i.id === m)
    if (item === undefined || (item.estoque !== undefined && item.estoque < 1)) return 'Essa peça acabou.'
    if (!Number.isSafeInteger(minimo) || minimo < 1 || !Number.isSafeInteger(passo) || passo < 1) return 'O lance mínimo e o passo são moedas inteiras.'
    const leilao = abrirLeilao({ id: ctx.randomId(), m, minimo, passo, silencioMs: segundos * 1000, npcs, ...(so === undefined ? {} : { so }) }, ctx.now(), misturar(ctx.randomId(), chave))
    const aberto: NoMartelo = { chave, mapId: scene.map.id, pinId: pin.id, leilao: ctx.inPausedScene(scene) ? comPausa(leilao, true, ctx.now()) : leilao, enviadas: new Map() }
    const quemVe = [...ctx.players].flatMap(([playerId, { clientId }]) => (clientId !== null && participa(playerId, aberto, world) ? [playerId] : []))
    if (quemVe.length === 0) return 'Ninguém da mesa vê esta loja agora.'
    if (quemVe.every((playerId) => vistaDe(playerId, aberto, scene, pin) === null)) return 'Os jogadores não conseguem ler essa peça. Confira o nome dela antes.'
    abertos.set(chave, aberto)
    ctx.anotar(aberto.mapId, aberto.pinId, quem, so === undefined ? `${pecaDe(scene.map, aberto)} foi para o martelo, a partir de ${emMoedas(minimo)}.` : `Começou a disputa por ${pecaDe(scene.map, aberto)}, a partir de ${emMoedas(minimo)}.`)
    ctx.mudou()
    return null
  }

  /** `qual`: o leilão que ela via. A peça já é outra, e o lance não vale nela. */
  function lance(playerId: string, pinId: string, valor: number, world: HostWorld, qual?: string): string | null {
    const aberto = noPonto(pinId)
    const scene = aberto === undefined ? null : ctx.cenaDoMapa(aberto.mapId, world)
    if (aberto === undefined || scene === null || (qual !== undefined && qual !== aberto.leilao.id) || !participa(playerId, aberto, world)) return 'O martelo já bateu.'
    const token = fichaDe(playerId, scene, aberto.chave)
    if (token === undefined) return 'Sua ficha não está nesta cena.'
    const agora = ctx.now()
    // Quem o mestre pôs já pode ter respondido antes de o lance dela chegar.
    const { leilao, erro } = darLance(passarTempo(aberto.leilao, agora), playerId, token.name, valor, agora, livreDe(playerId, scene, aberto))
    aberto.leilao = leilao
    ctx.mudou()
    if (erro === null) ctx.anotar(aberto.mapId, pinId, playerId, `${token.name} deu um lance de ${emMoedas(valor)} em ${pecaDe(scene.map, aberto)}.`)
    return erro
  }

  function bater(aberto: NoMartelo, world: HostWorld): HostResult & { erro?: string } {
    const scene = ctx.cenaDoMapa(aberto.mapId, world)
    const pin = scene?.map.pins.find((p) => p.id === aberto.pinId)
    const item = pin?.loja?.find((i) => i.id === aberto.leilao.m)
    const semNinguem = (texto: string): HostResult & { erro?: string } => {
      ctx.anotar(aberto.mapId, aberto.pinId, null, texto)
      return { outbound: encerrar(aberto, scene, 'ninguem') }
    }
    if (scene === null || pin === undefined || item === undefined || (item.estoque !== undefined && item.estoque < 1)) return semNinguem('A peça saiu da loja antes de o martelo bater.')
    const nome = pecaDe(scene.map, aberto)
    const leva = quemLeva(aberto.leilao, (quem) => {
      const token = fichaDe(quem, scene, aberto.chave)
      return token === undefined ? null : moedasDe(token) - presoDe(quem, aberto)
    })
    if (leva === null) return semNinguem(`O martelo bateu. Ninguém quis ${nome}.`)
    const depois = (): Outbound[] => encerrar(aberto, scene, { quem: leva.quem })
    const naoGravou = (): Outbound[] => {
      ctx.anotar(aberto.mapId, aberto.pinId, null, `Não deu para gravar, e ${nome} voltou à vitrine.`)
      return encerrar(aberto, scene, 'ninguem')
    }
    if (leva.quem === null) {
      return {
        outbound: [],
        applyItems: { ...ctx.backgroundSceneId(scene, world), ...levadaParaFora(scene.map, pin, ctx.dia(), item.id, leva.valor) },
        depoisDeGravar: () => {
          ctx.anotar(aberto.mapId, aberto.pinId, null, `${leva.nome} levou ${nome} no martelo por ${emMoedas(leva.valor)}.`)
          return depois()
        },
        seNaoGravar: naoGravou,
        avisoDaLoja: `${leva.nome} levou ${nome} no martelo por ${emMoedas(leva.valor)}. Loja: ${pinMasterLabel(pin)}`,
      }
    }
    const token = fichaDe(leva.quem, scene, aberto.chave)
    if (token === undefined) return semNinguem(`O martelo bateu. Ninguém quis ${nome}.`)
    return ctx.vender(leva.quem, token, scene, pin, { m: item.id, minimo: aberto.leilao.minimo, valor: leva.valor }, world, depois, naoGravou)
  }

  return {
    mudancas, presoDe, abrir, lance,
    vazio: (): boolean => abertos.size === 0,
    pecaNoMartelo: (chave: string): string | undefined => abertos.get(chave)?.leilao.m,
    /** A tela nova dela (recarregou, voltou da queda) recebe o leilão de novo. */
    esquecerATela(playerId: string): void {
      for (const aberto of abertos.values()) aberto.enviadas.delete(playerId)
    },
    /** A cena que parou, e a que voltou: o tempo do martelo acompanha. */
    acertarPausas(world: HostWorld): void {
      for (const aberto of abertos.values()) {
        const scene = ctx.cenaDoMapa(aberto.mapId, world)
        const leilao = comPausa(aberto.leilao, scene === null || ctx.inPausedScene(scene), ctx.now())
        if (leilao !== aberto.leilao) ctx.mudou()
        aberto.leilao = leilao
      }
    },
    proximaBatida: (): number | null => [...abertos.values()].reduce<number | null>((menor, { leilao }) => {
      const hora = proximaHora(leilao)
      return hora === null || (menor !== null && menor <= hora) ? menor : hora
    }, null),
    /** Os lances de quem o mestre pôs, e uma batida por vez: a gravação é uma só, e a próxima vem logo em seguida. */
    passarOTempo(world: HostWorld): (HostResult & { erro?: string }) | null {
      const agora = ctx.now()
      for (const aberto of abertos.values()) {
        const leilao = passarTempo(aberto.leilao, agora)
        if (leilao !== aberto.leilao) ctx.mudou()
        aberto.leilao = leilao
      }
      const vencido = [...abertos.values()].find(({ leilao }) => bateu(leilao, agora))
      return vencido === undefined ? null : bater(vencido, world)
    },
    baterAgora(pinId: string, world: HostWorld): HostResult & { erro?: string } {
      const aberto = noPonto(pinId)
      return aberto === undefined ? { outbound: [], erro: 'Não há peça no martelo.' } : bater(aberto, world)
    },
    cancelar(pinId: string, world: HostWorld): HostResult & { erro?: string } {
      const aberto = noPonto(pinId)
      if (aberto === undefined) return { outbound: [], erro: 'Não há peça no martelo.' }
      const scene = ctx.cenaDoMapa(aberto.mapId, world)
      ctx.anotar(aberto.mapId, pinId, null, `${scene === null ? 'A peça' : pecaDe(scene.map, aberto)} saiu do martelo.`)
      return { outbound: encerrar(aberto, scene, 'recolhida') }
    },
    /** Para o painel do mestre, com o teto de cada um que ele pôs. */
    aoVivo(chave: string, map: MapData): LeilaoAoVivo | null {
      const aberto = abertos.get(chave)
      if (aberto === undefined) return null
      const { leilao } = aberto
      const maior = maiorLance(leilao)
      return {
        coisa: pecaDe(map, aberto), naFrente: maior === null ? null : { nome: maior.nome, valor: maior.valor }, minimo: lanceMinimo(leilao),
        lances: leilao.lances.map(({ nome, valor }) => ({ nome, valor })), npcs: leilao.npcs.map(({ nome, teto }) => ({ nome, teto })), disputa: leilao.so !== undefined,
      }
    },
    esvaziar: (): void => abertos.clear(),
  }
}
export type LeilaoNaLoja = ReturnType<typeof criarLeilaoNaLoja>
