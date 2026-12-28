import { ABERTA_MS, DE_VOLTA_MS, DURACAO_DO_SORTEIO_MS, TODOS_PRONTOS_MS } from '../regras/cassino/keno/ritmo'
import { tempoNoFio, type KenoApostarMessage, type KenoHostMessage, type KenoTirarMessage, type KenoViMessage, type MinhaCartela, type MinhaNoSorteio } from './protocoloDoKeno'
import type { ContaNaTela } from './protocoloDoCassino'

/**
 * O KENO, lado do mestre: a rodada de cada painel, com a cartela de todos que jogam nele e o relógio. Puro e síncrono como o
 * `cassinoNoHost`, que diz quem está em cada painel; quem confere o mundo, sorteia e paga é a sessão (`sessao/kenoNaSessao.ts`).
 *
 * UMA RODADA É DE TODOS: as mesmas 20 bolas para cada cartela. Confirmar não cobra; a ficha só sai no fechamento, junto do
 * prêmio. O relógio parte da primeira cartela e corre mais quando todos os que jogam já confirmaram. Se todos os donos de
 * cartela caíram, ele para e espera um voltar.
 *
 * A cartela só vale enquanto o lugar dela existe com a mesma sessão: quem saiu, trocou de peça ou reabriu não tem cartela. Tudo
 * aqui vive só na memória. O mestre que fechou o programa no meio não cobrou ninguém.
 */

export interface SaidaDoKeno {
  clientId: string
  msg: KenoHostMessage
}

/** Quem está num painel de keno agora (`CassinoNoHost.noKeno`). */
export interface LugarNoKeno {
  playerId: string
  sessao: string
  tokenId: string
  mapId: string
  pinId: string
  propId: string | null
  /** O mestre chamou: joga sem precisar encostar. */
  chamada: boolean
  /** Já entrou. A convidada só recebe a mesa, sem as bolas, e não segura ninguém. */
  jogando: boolean
  conectada: boolean
}

export interface CartelaNaMesa extends MinhaCartela, LugarNoKeno {}

/** A rodada que o relógio fechou, para a sessão conferir, sortear e cobrar. */
export interface RodadaFechada {
  mapId: string
  pinId: string
  rodada: string
  cartelas: readonly CartelaNaMesa[]
}

export interface ResultadoDaRodada {
  bolas: readonly number[]
  dourada: number
  /** Só de quem jogou, por jogador. A conta sai uma vez: depois dela vale a da peça. */
  de: ReadonlyMap<string, { minha: MinhaNoSorteio; conta: ContaNaTela }>
}

/** O que o MESTRE lê de cada pessoa no painel. Nunca vai pela rede. */
export interface KenoAoVivo {
  confirmou: boolean
  /** O sorteio desta rodada ou, com a próxima já aberta, o último. */
  sorteio?: { rodada: string; bolas: readonly number[]; comecouEm: number }
}

export interface ContextoDoKeno {
  agora(): number
  randomId(): string
  conexaoDe(playerId: string): string | null
  quemJoga(): readonly LugarNoKeno[]
}

interface Sorteio extends ResultadoDaRodada {
  rodada: string
  comecouEm: number
  /** A tela destes já mostrou tudo. */
  viram: Set<string>
}

interface Mesa {
  mapId: string
  pinId: string
  rodada: string
  cartelas: Map<string, CartelaNaMesa>
  /** Quando a rodada fecha mesmo com gente por confirmar. `null` = nenhuma cartela ainda. */
  limite: number | null
  /** Desde quando todos os que jogam já confirmaram. */
  prontosDesde: number | null
  /** Todos os donos de cartela caíram: nada corre. */
  parada: boolean
  naoAntesDe: number
  /** O que cai agora, e depois o último que caiu. */
  sorteio: Sorteio | null
  caindo: boolean
}

interface JaRecebeu {
  conexao: string
  /** A mesa como a página a tem. */
  estado: string
  /** A rodada do último sorteio que ela recebeu, e a do último que trouxe as fichas dela. */
  sorteio: string | null
  conta: string | null
}

export interface KenoNoHost {
  /** A cartela já conferida. De rodada que passou não vale nada: só repete o estado de agora. */
  apostar(playerId: string, msg: KenoApostarMessage): void
  tirar(playerId: string, msg: KenoTirarMessage): void
  vi(playerId: string, msg: KenoViMessage): void
  /** A mesa e o sorteio para quem ainda não tem o estado de agora. */
  mesasQueMudaram(): SaidaDoKeno[]
  /** Em quanto tempo há o que fazer: mandar, fechar ou acabar. `null` = nada corre. */
  espera(): number | null
  /** Uma rodada que o relógio fechou; continua fechada até `sortear` ou `anular`. */
  fechada(): RodadaFechada | null
  sortear(fechada: RodadaFechada, resultado: ResultadoDaRodada): void
  /** Ninguém podia jogar, ou o mapa não aceitou: outra rodada, sem cartela nem bola. */
  anular(fechada: Pick<RodadaFechada, 'mapId' | 'pinId'>): void
  /** `null` = ali não há painel de keno aberto. */
  aoVivo(lugar: Pick<LugarNoKeno, 'mapId' | 'pinId' | 'playerId' | 'sessao'>): KenoAoVivo | null
}

const chaveDaMesa = ({ mapId, pinId }: Pick<LugarNoKeno, 'mapId' | 'pinId'>): string => JSON.stringify([mapId, pinId])

export function criarKenoNoHost(ctx: ContextoDoKeno): KenoNoHost {
  const mesas = new Map<string, Mesa>()
  /** O que cada sessão já recebeu, e por qual conexão: conexão nova recebe tudo outra vez. */
  const enviado = new Map<string, JaRecebeu>()

  const outraRodada = (mesa: Mesa): void => {
    mesa.rodada = ctx.randomId()
    mesa.cartelas.clear()
    Object.assign(mesa, { limite: null, prontosDesde: null, parada: false, naoAntesDe: 0, caindo: false })
  }

  const fechaEm = ({ caindo, limite, prontosDesde, parada, naoAntesDe }: Mesa): number | null =>
    caindo || limite === null || parada ? null : Math.max(naoAntesDe, prontosDesde === null ? limite : Math.min(limite, prontosDesde + TODOS_PRONTOS_MS))

  /** As mesas de agora: quem sentou, quem saiu, quem caiu e o relógio que isso muda. Chamar de novo dá no mesmo. */
  const acertar = (): Map<Mesa, LugarNoKeno[]> => {
    const agora = ctx.agora()
    const porMesa = new Map<Mesa, LugarNoKeno[]>()
    for (const lugar of ctx.quemJoga()) {
      const chave = chaveDaMesa(lugar)
      let mesa = mesas.get(chave)
      if (mesa === undefined) {
        mesa = { mapId: lugar.mapId, pinId: lugar.pinId, rodada: ctx.randomId(), cartelas: new Map(), limite: null, prontosDesde: null, parada: false, naoAntesDe: 0, sorteio: null, caindo: false }
        mesas.set(chave, mesa)
      }
      porMesa.set(mesa, [...(porMesa.get(mesa) ?? []), lugar])
    }
    const sessoes = new Set([...porMesa.values()].flat().map(({ sessao }) => sessao))
    for (const sessao of enviado.keys()) if (!sessoes.has(sessao)) enviado.delete(sessao)
    for (const [chave, mesa] of mesas) {
      const lugares = porMesa.get(mesa)
      if (lugares === undefined) {
        mesas.delete(chave)
        continue
      }
      if (mesa.caindo && mesa.sorteio !== null) {
        const { comecouEm, viram } = mesa.sorteio
        const olhando = lugares.filter(({ jogando, conectada }) => jogando && conectada)
        const todosViram = olhando.length > 0 && olhando.every(({ playerId }) => viram.has(playerId))
        if (agora >= comecouEm + DURACAO_DO_SORTEIO_MS || todosViram) outraRodada(mesa)
        else continue
      }
      for (const [playerId, cartela] of mesa.cartelas) {
        const lugar = lugares.find((um) => um.playerId === playerId && um.sessao === cartela.sessao)
        if (lugar === undefined) mesa.cartelas.delete(playerId)
        else mesa.cartelas.set(playerId, { ...cartela, ...lugar })
      }
      if (mesa.cartelas.size === 0) {
        Object.assign(mesa, { limite: null, prontosDesde: null, parada: false, naoAntesDe: 0 })
        continue
      }
      mesa.limite ??= agora + ABERTA_MS
      const alguemAqui = [...mesa.cartelas.values()].some(({ conectada }) => conectada)
      if (alguemAqui && mesa.parada) {
        mesa.naoAntesDe = agora + DE_VOLTA_MS
        mesa.limite = Math.max(mesa.limite, mesa.naoAntesDe)
      }
      mesa.parada = !alguemAqui
      const prontos = lugares.every(({ playerId, jogando, conectada }) => !jogando || !conectada || mesa.cartelas.has(playerId))
      mesa.prontosDesde = prontos ? (mesa.prontosDesde ?? agora) : null
    }
    return porMesa
  }

  const mesaDe = (playerId: string, sessao: string): { mesa: Mesa; lugar: LugarNoKeno } | null => {
    for (const [mesa, lugares] of acertar()) {
      const lugar = lugares.find((um) => um.playerId === playerId && um.sessao === sessao)
      if (lugar !== undefined) return { mesa, lugar }
    }
    return null
  }
  const daRodada = (playerId: string, { sessao, rodada }: { sessao: string; rodada: string }): { mesa: Mesa; lugar: LugarNoKeno } | null => {
    const achada = mesaDe(playerId, sessao)
    if (achada !== null && achada.mesa.rodada === rodada && !achada.mesa.caindo) return achada
    // O pedido é de uma rodada que já fechou: a página ouve o estado de agora outra vez.
    const antes = enviado.get(sessao)
    if (antes !== undefined) enviado.set(sessao, { ...antes, estado: '', sorteio: null })
    return null
  }

  /** O que falta mandar a este lugar, na ordem. Não anota nada: quem manda (`mesasQueMudaram`) anota. */
  const porMandar = (mesa: Mesa, lugares: readonly LugarNoKeno[], { playerId, sessao, jogando }: LugarNoKeno, conexao: string): ({ msgs: KenoHostMessage[] } & JaRecebeu) | null => {
    const guardado = enviado.get(sessao)
    const antes = guardado?.conexao === conexao ? guardado : null
    const msgs: KenoHostMessage[] = []
    const { sorteio, caindo } = mesa
    const meu = sorteio?.de.get(playerId)
    // Quem jogou e caiu ouve o resultado mesmo depois do fim; quem só assistia, ou já o viu, não. A convidada que aceita no meio entra no meio.
    if (sorteio !== null && jogando && antes?.sorteio !== sorteio.rodada && (caindo || (meu !== undefined && !sorteio.viram.has(playerId)))) {
      msgs.push({
        type: 'keno.sorteio', sessao, rodada: sorteio.rodada, bolas: [...sorteio.bolas], dourada: sorteio.dourada, passaramMs: tempoNoFio(ctx.agora() - sorteio.comecouEm),
        ...(meu === undefined ? {} : { minha: meu.minha, ...(antes === null || antes.conta === sorteio.rodada ? {} : { conta: meu.conta }) }),
      })
    }
    const fecha = fechaEm(mesa)
    const cartela = mesa.cartelas.get(playerId)
    const naMesa = lugares.filter((lugar) => mesa.cartelas.has(lugar.playerId) || (lugar.jogando && lugar.conectada)).length
    const estado = caindo ? `cai ${mesa.rodada}` : JSON.stringify([mesa.rodada, naMesa, mesa.cartelas.size, fecha, cartela?.numeros, cartela?.valor])
    if (!caindo && antes?.estado !== estado) {
      msgs.push({
        type: 'keno.mesa', sessao, rodada: mesa.rodada, naMesa, prontos: mesa.cartelas.size,
        ...(fecha === null ? {} : { faltaMs: tempoNoFio(fecha - ctx.agora()) }),
        ...(cartela === undefined ? {} : { minha: { numeros: cartela.numeros, valor: cartela.valor } }),
      })
    }
    const rodada = sorteio?.rodada ?? null
    return msgs.length === 0 ? null : { msgs, conexao, estado, sorteio: rodada, conta: rodada }
  }

  const porMandarATodos = () =>
    [...acertar()].flatMap(([mesa, lugares]) =>
      lugares.flatMap((lugar) => {
        const conexao = ctx.conexaoDe(lugar.playerId)
        const falta = conexao === null ? null : porMandar(mesa, lugares, lugar, conexao)
        return falta === null ? [] : [{ sessao: lugar.sessao, ...falta }]
      }),
    )

  const mesaDaRodada = ({ mapId, pinId }: Pick<RodadaFechada, 'mapId' | 'pinId'>): Mesa | undefined => mesas.get(chaveDaMesa({ mapId, pinId }))

  return {
    apostar(playerId, { sessao, rodada, numeros, valor }) {
      const achada = daRodada(playerId, { sessao, rodada })
      achada?.mesa.cartelas.set(playerId, { ...achada.lugar, numeros: [...numeros], valor })
    },

    tirar(playerId, msg) {
      daRodada(playerId, msg)?.mesa.cartelas.delete(playerId)
    },

    vi(playerId, { sessao, rodada }) {
      const sorteio = mesaDe(playerId, sessao)?.mesa.sorteio
      if (sorteio?.rodada === rodada) sorteio.viram.add(playerId)
    },

    mesasQueMudaram() {
      return porMandarATodos().flatMap(({ sessao, msgs, ...recebeu }) => {
        enviado.set(sessao, recebeu)
        return msgs.map((msg) => ({ clientId: recebeu.conexao, msg }))
      })
    },

    espera() {
      if (porMandarATodos().length > 0) return 0
      const agora = ctx.agora()
      const horas = [...mesas.values()].flatMap((mesa) => {
        const hora = mesa.caindo && mesa.sorteio !== null ? mesa.sorteio.comecouEm + DURACAO_DO_SORTEIO_MS : fechaEm(mesa)
        return hora === null ? [] : [hora]
      })
      return horas.length === 0 ? null : Math.max(0, Math.min(...horas) - agora)
    },

    fechada() {
      const agora = ctx.agora()
      for (const mesa of acertar().keys()) {
        const fecha = fechaEm(mesa)
        if (fecha !== null && agora >= fecha) return { mapId: mesa.mapId, pinId: mesa.pinId, rodada: mesa.rodada, cartelas: [...mesa.cartelas.values()] }
      }
      return null
    },

    sortear(fechada, resultado) {
      const mesa = mesaDaRodada(fechada)
      if (mesa === undefined || mesa.rodada !== fechada.rodada) return
      mesa.sorteio = { ...resultado, rodada: mesa.rodada, comecouEm: ctx.agora(), viram: new Set() }
      mesa.caindo = true
      mesa.cartelas.clear()
    },

    anular(fechada) {
      const mesa = mesaDaRodada(fechada)
      if (mesa === undefined) return
      // As bolas que o mapa não aceitou nunca caíram.
      if (mesa.caindo) mesa.sorteio = null
      outraRodada(mesa)
    },

    aoVivo({ mapId, pinId, playerId, sessao }) {
      const mesa = mesas.get(chaveDaMesa({ mapId, pinId }))
      if (mesa === undefined) return null
      const { sorteio, cartelas } = mesa
      return {
        confirmou: cartelas.get(playerId)?.sessao === sessao,
        ...(sorteio === null ? {} : { sorteio: { rodada: sorteio.rodada, bolas: sorteio.bolas, comecouEm: sorteio.comecouEm } }),
      }
    },
  }
}
