/**
 * OS PINOS NOVOS NA PONTE (31/12/2026): leva cada passo que a sessão decidiu (`net/sessao/pinosNaSessao.ts`) ao mapa, roda as frases pelo motor da
 * automação e entrega o resultado a quem recebe, sempre DEPOIS da tela nova. Serve à sala aberta e à ponte da Visão de jogador: o que grava é
 * `deps`, e no teste ele grava só na camada do teste.
 */
import { ehEfeitoDoPino } from '../../regras/automacao/doPino'
import { automacaoNoMapa } from '../../regras/automacao/toque'
import { gestoEmCurso } from '../../stores/mapa/gesto'
import type { ToastSink } from '../avisosDaPonte'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { RedeDosSons } from '../ponteDosSons'
import type { FraseQueRoda, PassoDosPinos, RecadoDoPino } from '../sessao/pinosNaSessao'
import { mudaram, pedidoDoSomDoAviso, type RodadaDaAutomacao } from './automacaoNaPonte'
import type { HostBridge, HostBridgeDeps } from './tiposDaPonte'

export interface ContextoDosPinosNaPonte {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
  clock: () => number
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: () => void
  /** A entrega de sempre da automação: o eco, a tela nova e os avisos. */
  entregar: (quemTocou: string | null) => (rodada: RodadaDaAutomacao) => void
  fichasDosJogadores: () => ReadonlySet<string>
  tocarSom: RedeDosSons['tocarSomAoVivo']
}

/** Pino que chama pino que chama pino: aqui a corrente para, para dois que se esperam não rodarem para sempre. */
const VOLTAS_MAX = 12
/** O mestre ainda está arrastando: o que ele move conta onde ele solta. */
const DE_NOVO_MS = 250
const AVISO_DO_PINO_MS = 12_000

export function criarPinosNaPonte(ctx: ContextoDosPinosNaPonte): { acertarPinos: () => void; rodarPinos: (passos: readonly PassoDosPinos[]) => void; metodosDosPinos: Pick<HostBridge, 'mandarNoPino'> } {
  const { deps, toastSink, lerSessao, world, clock, dispatch, broadcastNow, entregar, fichasDosJogadores, tocarSom } = ctx
  let ocupada = false
  let relogio: ReturnType<typeof setTimeout> | null = null

  const contarAoMestre = (recado: RecadoDoPino, quem: string | null): void => {
    const nome = quem === null ? undefined : lerSessao()?.listPlayers().find(({ playerId }) => playerId === quem)?.name
    const onde = `“${recado.nome}”`
    if (recado.tipo === 'aviso') {
      toastSink.push('info', nome === undefined ? `O pino ${onde} avisa você.` : `${nome} acionou o pino ${onde}.`, AVISO_DO_PINO_MS, { grupo: 'Pinos' })
      return
    }
    const abrir = deps.escolherABatalha
    toastSink.push('instrucao', `${nome === undefined ? 'O pino' : `${nome} acionou o pino`} ${onde}: hora da batalha?`, null, {
      actions: abrir === undefined ? [] : [{ label: 'Escolher a batalha', run: abrir }],
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
  }

  /** O que a rodada deixou para o pino: grava, difunde e só então conta a quem recebe. */
  const entregarAoPino = (passo: PassoDosPinos, frase: FraseQueRoda) => (rodada: RodadaDaAutomacao): void => {
    const sessao = lerSessao()
    const { pinos = [], ...resto } = rodada
    const fez = sessao === null || pinos.length === 0 ? null : sessao.pinoFez(frase, passo.quem, passo.sceneId, pinos.map(({ efeito }) => efeito), world())
    if (fez !== null) deps.applyNaPeca?.(fez.mudar, passo.sceneId)
    const gravou = (fez?.itens ?? []).map((change) => deps.applyItems !== undefined && deps.applyItems(change) !== false).every(Boolean)
    entregar(passo.quem)(resto)
    if (fez === null) return
    if (!gravou) toastSink.push('error', `O pino “${fez.nome}” não conseguiu pôr o item na mochila.`)
    void dispatch({ outbound: fez.depois(gravou) })
    for (const { som } of pinos) if (som !== undefined && fez.para.length > 0) tocarSom(pedidoDoSomDoAviso(som), { tipo: 'escolhidos', playerIds: fez.para })
    for (const recado of fez.recados) contarAoMestre(recado, passo.quem)
  }

  /** Frase que mexe no mapa (abre porta, revela área) é contada ao mestre com o Desfazer; a que só mostra não enche a tela dele. */
  const mexeNoMapa = (passo: PassoDosPinos, frase: FraseQueRoda): boolean => {
    const mundo = world()
    const cena = passo.sceneId === undefined ? mundo.open : mundo.background.find(({ sceneId }) => sceneId === passo.sceneId)
    const lista = cena === undefined ? undefined : automacaoNoMapa(cena.map, { tipo: 'pino', id: frase.pinId, frase: frase.frase })
    return lista?.efeitos.some((efeito) => efeito.ligado && !ehEfeitoDoPino(efeito)) === true
  }

  const rodarFrase = (passo: PassoDosPinos, frase: FraseQueRoda): void => {
    const nome = passo.quem === null ? undefined : lerSessao()?.listPlayers().find(({ playerId }) => playerId === passo.quem)?.name
    const mexe = mexeNoMapa(passo, frase)
    const feita = deps.rodarAutomacao?.(
      { origem: { tipo: 'pino', id: frase.pinId, frase: frase.frase }, aprovar: false, playerId: passo.quem ?? '', playerName: nome ?? '', ...(passo.sceneId === undefined ? {} : { sceneId: passo.sceneId }) },
      fichasDosJogadores(),
      entregarAoPino(passo, frase),
    ) ?? null
    if (feita === null || !mexe) return
    const desfazer = (): void => {
      feita.desfazer()
      broadcastNow()
    }
    toastSink.push('info', `${nome === undefined ? 'O pino' : `${nome} acionou`} “${feita.nome}”: ${mudaram(feita.quantas)} na hora.`, AVISO_DO_PINO_MS, { actions: [{ label: 'Desfazer', run: desfazer }] })
  }

  const rodarPassos = (passos: readonly PassoDosPinos[]): void => {
    let fila = [...passos]
    for (let volta = 0; volta < VOLTAS_MAX && fila.length > 0; volta += 1) {
      const seguintes: PassoDosPinos[] = []
      for (const passo of fila) {
        if (passo.mudar !== undefined) {
          deps.applyNaPeca?.(passo.mudar, passo.sceneId)
          broadcastNow()
        }
        if (passo.depois.length > 0) void dispatch({ outbound: passo.depois })
        for (const frase of passo.frases) rodarFrase(passo, frase)
        const gastos = passo.frases.filter(({ gasta }) => gasta).map(({ pinId }) => pinId)
        if (gastos.length > 0) seguintes.push(...(lerSessao()?.pinosGastos(gastos, passo.sceneId, passo.quem, world()) ?? []))
      }
      fila = seguintes
    }
  }

  const parar = (): void => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
  }
  const daqui = (ms: number): void => {
    parar()
    relogio = setTimeout(() => {
      relogio = null
      acertarPinos()
    }, ms)
  }

  /** Tudo o que roda aqui dentro difunde a tela, e cada difusão chama isto de novo: a de dentro não faz nada, e a de fora confere outra vez. */
  function ocupar(fazer: () => void): void {
    if (ocupada) return
    ocupada = true
    try {
      fazer()
    } finally {
      ocupada = false
    }
  }

  function acertarPinos(): void {
    if (ocupada || lerSessao() === null) return
    if (gestoEmCurso()) {
      daqui(DE_NOVO_MS)
      return
    }
    ocupar(() => {
      for (let volta = 0; volta < VOLTAS_MAX; volta += 1) {
        const passos = lerSessao()?.conferirPinos(world()) ?? []
        if (passos.length === 0) break
        rodarPassos(passos)
      }
    })
    const vence = lerSessao()?.proximaHoraDosPinos(world()) ?? null
    if (vence === null) parar()
    else daqui(Math.max(DE_NOVO_MS, vence - clock()))
  }

  const rodarPinos = (passos: readonly PassoDosPinos[]): void => {
    ocupar(() => rodarPassos(passos))
    acertarPinos()
  }

  return {
    acertarPinos,
    rodarPinos,
    metodosDosPinos: {
      mandarNoPino(pinId, frase) {
        const { passos, porque } = lerSessao()?.mandarNoPino(pinId, world(), frase) ?? { passos: [], porque: 'ninguem' }
        if (passos.length === 0) return porque
        rodarPinos(passos)
        return 'feito'
      },
    },
  }
}
