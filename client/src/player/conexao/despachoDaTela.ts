/** O leitor das mensagens da tela e do movimento: `snapshot`/`delta` (só `rev`, `map` e `vision` obrigatórios), `patch`, a espera, o perigo e a resposta ao passo (`token.move.*`). Saiu da closure de `createPlayerConnection`. */
import { ehNumeroFinito as isFiniteNumber, ehListaDeTextos as isStringList } from '../../lib/fio/validar'
import { lerRastrosNoFio } from '../../regras/rastrosNoFio'
import { isMapShape, isVision, isSceneName, parseFloors, isRoofPeek, lerOlhares, lerTerrenoAlto, lerOndas, lerGenteDaVida, lerAvisosDaVida } from './leitoresDaVista'
import { leitorTolerante, comoLeitor, lerSoVerdadeiro } from '../../lib/fio/leitorTolerante'
import { decodeExploration, type ExploredWire } from '../../lib/exploration'
import { lerCaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import { parsePlayerHazards, isHazardKind } from '../../lib/hazards'
import { parseSnapshotPlaces, parseElsewhere } from '../../net/protocol'
import { parsePlayerAreaTriggers } from '../../lib/areaTriggers'
import { lerLuzDoJogador } from '../../lib/periodo'
import { lerCorpoNaTela } from '../../regras/corpoNaTela'
import { lerFolegoNoFio } from '../../regras/vida/folego'
import { lerPortasPorAtravessar } from '../../lib/portasPorAtravessar'
import type { criarTelaDoMestre } from './telaDoMestre'
import type { criarNotasAcoesELaser } from './notasAcoesELaser'
import type { criarAvisosDoMapa } from './avisosDoMapa'
import type { ContextoDoMovimento, criarMovimento } from './movimento'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarDespachoDaTela usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDaTela extends Pick<VariaveisDaConexao, 'soltarMapaDaTransicao' | 'state' | 'pending'> {
  readonly setState: ContextoDoMovimento['setState']
  readonly recusarTela: ReturnType<typeof criarTelaDoMestre>['recusarTela']
  readonly applySnapshot: ReturnType<typeof criarTelaDoMestre>['applySnapshot']
  readonly handleWaitMessage: ReturnType<typeof criarNotasAcoesELaser>['handleWaitMessage']
  readonly showHazardNotice: ReturnType<typeof criarAvisosDoMapa>['showHazardNotice']
  readonly applyPatch: ReturnType<typeof criarTelaDoMestre>['applyPatch']
  readonly handleAccepted: ReturnType<typeof criarMovimento>['handleAccepted']
  readonly showEsbarrao: ReturnType<typeof criarAvisosDoMapa>['showEsbarrao']
  readonly showMoveNotice: ReturnType<typeof criarAvisosDoMapa>['showMoveNotice']
  readonly handleRejected: ReturnType<typeof criarMovimento>['handleRejected']
}

export function criarDespachoDaTela(ctx: ContextoDoDespachoDaTela) {
  /** O FÔLEGO que a ficha deste pedido já gastou, na conta do mestre. `false` = a resposta não trouxe. */
  function guardarFolego(reqId: string, valor: unknown): boolean {
    const tokenId = ctx.pending.get(reqId)?.tokenId
    const gastos = valor === undefined ? null : lerFolegoNoFio(valor, performance.now())
    if (tokenId === undefined || gastos === null) return false
    ctx.setState({ folego: { ...ctx.state.folego, [tokenId]: gastos } })
    return true
  }

  /** A tela e o movimento: a vista cheia (`snapshot`/`delta`) e o remendo, a espera, o perigo e a resposta ao passo. */
  function despacharTelaEMovimento(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'snapshot':
      case 'delta': {
        if (!isFiniteNumber(data.rev)) return ctx.recusarTela('rev')
        if (!isMapShape(data.map)) return ctx.recusarTela('map')
        if (!isVision(data.vision)) return ctx.recusarTela('vision')
        // Campos aditivos (Fase 2 da arrumação): ausente = o padrão; presente e torto sai sozinho, com aviso
        // no console, e o resto da tela vale (não vira `view.rejected`: a tela não ficou na anterior).
        const opcional = leitorTolerante(`jogador:${data.type}`)
        const explored = opcional('explored', data.explored, decodeExploration)
        const ownTokens = opcional('ownTokens', data.ownTokens, comoLeitor(isStringList)) ?? []
        const concealed = opcional('concealed', data.concealed, comoLeitor(isVision)) ?? []
        const glimpses = opcional('glimpses', data.glimpses, comoLeitor(isVision)) ?? []
        // MODO BATALHA: só `true` ou ausente.
        const batalha = opcional('batalha', data.batalha, lerSoVerdadeiro) === true
        // CAMINHO ANDADO (B6): ausente = nenhum.
        const caminhos = opcional('caminhos', data.caminhos, lerCaminhosDaBatalha)
        const partyTokens = opcional('partyTokens', data.partyTokens, comoLeitor(isStringList)) ?? []
        // ZONA DE PERIGO: ausente = nenhum perigo à vista.
        const hazards = opcional('hazards', data.hazards, parsePlayerHazards) ?? []
        // O host nunca manda nome vazio (sem nome público o campo nem vem): vazio é forma errada.
        const sceneName = opcional('sceneName', data.sceneName, comoLeitor(isSceneName))
        // Os lugares leem vários campos do pacote: torto = sem lugares, como o pacote sem eles.
        const where = opcional('places', data, () => parseSnapshotPlaces(data)) ?? {}
        // GATILHO DE ÁREA: ausente = nada revelado.
        const gatilhos = opcional('gatilhos', data.gatilhos, parsePlayerAreaTriggers) ?? []
        // MAPA POR ANDARES: ausente = sem abas.
        const andares = opcional('andares', data.andares, parseFloors)
        // DIA/TARDE/NOITE: ausente = dia. O `relogio` de mestre antigo é ignorado.
        const luz = opcional('luz', data.luz, lerLuzDoJogador)
        const peek = opcional('peek', data.peek, comoLeitor(isRoofPeek))
        const elsewhere = opcional('elsewhere', data.elsewhere, parseElsewhere) ?? []
        // Ausente = nenhuma ficha esperando (o host só manda com alguma).
        const waiting = opcional('waiting', data.waiting, comoLeitor(isStringList)) ?? []
        // PORTAS POR ATRAVESSAR: ausente = nenhuma marca.
        const porAtravessar = opcional('porAtravessar', data.porAtravessar, lerPortasPorAtravessar) ?? []
        // QUEDA DO ALCANCE: ausente ou torto = sem a queda (já era tolerante).
        const olhares = lerOlhares(data.olhares, data.vision.length)
        // TERRENO ALTO: ausente = nada de outro piso.
        const alto = opcional('alto', data.alto, lerTerrenoAlto)
        // GENTE DE FUNDO (R0.2a): ausente = ninguém à vista.
        const gente = opcional('vida', data.vida, lerGenteDaVida)
        // R0.3: os cones, as marcas e as ondas na mesma `vida`; ausente = nenhum.
        const avisosDaVida = data.vida === undefined ? undefined : opcional('vida', data.vida, lerAvisosDaVida)
        // O CORPO NA TELA: só a configuração do mestre; torto sai sozinho (tolerante) e vale "nenhum".
        const corpoNaTela = opcional('corpoNaTela', data.corpoNaTela, lerCorpoNaTela) ?? undefined
        // RASTROS: as marcas que ela vê agora, com a idade; ausente = nenhuma. A idade conta da chegada.
        const fioDosRastros = opcional('rastros', data.rastros, lerRastrosNoFio)
        const rastros = fioDosRastros === undefined ? undefined : { fio: fioDosRastros, recebidoEm: Date.now() }
        ctx.applySnapshot(data.rev, data.map, data.vision, explored, ownTokens, concealed, batalha, caminhos, partyTokens, hazards, sceneName, where, gatilhos, andares, luz, glimpses, elsewhere, peek, waiting, porAtravessar, olhares, alto, lerOndas(data.ondas), gente, avisosDaVida, corpoNaTela, rastros, explored === undefined ? undefined : (data.explored as ExploredWire)) // as: `decodeExploration` validou o fio acima (torto = `explored` undefined)
        // TRANSIÇÃO ESPECIAL: o mapa da travessia chegou (e o `sceneName` dele); a cena que esperava por ele pode tocar.
        ctx.soltarMapaDaTransicao?.(true)
        return
      }
      case 'wait.state':
      case 'wait.ended':
        // Só quem joga tem ficha esperando; a espera do lobby já apagou a dele.
        if (ctx.state.status === 'playing') ctx.handleWaitMessage(data)
        return
      case 'hazard.entered': {
        // Aviso sem mapa na tela não tem onde aparecer.
        if (ctx.state.status !== 'playing') return
        if (!isHazardKind(data.kind)) return
        ctx.showHazardNotice(data.kind)
        return
      }
      case 'patch':
        ctx.applyPatch(data)
        // TRANSIÇÃO ESPECIAL: a troca de piso da mesma cena pode vir só como remendo.
        ctx.soltarMapaDaTransicao?.(true)
        return
      case 'token.move.accepted': {
        if (typeof data.reqId !== 'string' || !isFiniteNumber(data.x) || !isFiniteNumber(data.y)) return
        // Resposta a pedido que já não está pendente (troca de cena) não mexe na ficha nem avisa.
        const known = ctx.pending.has(data.reqId)
        const previstos = ctx.pending.get(data.reqId)?.previstos
        guardarFolego(data.reqId, data.folego)
        ctx.handleAccepted(data.reqId, data.x, data.y, isFiniteNumber(data.rumo) ? data.rumo : undefined, data.parou)
        // MODO BATALHA (B6): o host parou antes da prévia (parede que ele não via). Vale o host, com aviso.
        const andou = typeof data.blocos === 'number' && Number.isInteger(data.blocos) && data.blocos >= 0 ? data.blocos : undefined
        if (known && previstos !== undefined && andou !== undefined && andou < previstos && ctx.state.status === 'playing') ctx.showEsbarrao(andou, previstos)
        // Motivo desconhecido não derruba o movimento aceito: só não inventa aviso.
        if (known && data.landing === 'nearest_floor' && ctx.state.status === 'playing') ctx.showMoveNotice(data.landing)
        return
      }
      case 'token.move.rejected':
        if (typeof data.reqId !== 'string') return
        // A ficha já voltou; o aviso do motivo sai em `handleRejected`. Motivo
        // desconhecido ou ausente ainda desfaz o movimento; só não vira aviso.
        // Sem fôlego (só logo depois de voltar de uma queda): quem conta é o mostrador, não o aviso de ficha segura.
        ctx.handleRejected(data.reqId, guardarFolego(data.reqId, data.folego) ? undefined : data.reason)
        return
    }
  }

  return { despacharTelaEMovimento }
}
