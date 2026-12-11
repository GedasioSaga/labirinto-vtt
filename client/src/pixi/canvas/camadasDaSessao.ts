import { personagensCegos } from '../../lib/cegueira/fichasCegas'
import { mapaDoPiso } from '../../lib/pisos'
import { aneisDaVisao, type AnelDaVisao } from '../../lib/visaoDosJogadores'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useDestinationStore } from '../../stores/destinationStore'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { useLaserStore } from '../../stores/laserStore'
import { useMapStore } from '../../stores/mapStore'
import { useMedidasDosJogadoresStore } from '../../stores/medidasDosJogadoresStore'
import { usePlayerLaserStore } from '../../stores/playerLaserStore'
import { useSignalStore } from '../../stores/signalStore'
import { type RaiosDaSessao, useVisaoDosJogadoresStore } from '../../stores/visaoDosJogadoresStore'
import type { MapData, TokenContract } from '../../types/map'
import { createLaserPool, createLaserRenderer } from '../drawLaser'
import { createMedidasDosJogadoresRenderer } from '../drawMedidasDosJogadores'
import { createDestinationsRenderer, createSignalsRenderer } from '../drawSignals'
import { vistaDaCamera } from '../drawTexturas'
import { criarCamadaDaVisaoDosJogadores } from '../drawVisaoDosJogadores'
import type { Camera } from '../world'
import { prefersReducedMotion } from './apoioDoCanvas'
import { type Application, Container } from 'pixi.js'

/**
 * AS CAMADAS DA SESSÃO no palco do editor (`PixiCanvas.tsx`, Fase 3 da
 * arrumação): os sinais e os destinos, o laser do mestre e o dos jogadores, as
 * medidas ao vivo dos jogadores e a visão dos jogadores, cada uma com o tique
 * dela no `app.ticker`. São a sessão de agora, não o mapa. Saiu do `useEffect`
 * gigante sem mudar o comportamento: `criarCamadasDaSessao` roda no mesmo lugar,
 * põe as camadas e os tiques na mesma ordem e devolve o que o canvas usa depois.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasCamadasDaSessao {
  readonly signalsLayer: Container
  readonly camera: Camera
  readonly app: Application
  readonly el: HTMLDivElement
  readonly world: Container
}

export function criarCamadasDaSessao(ctx: ContextoDasCamadasDaSessao) {
  // B1 — ondas animadas precisam de quadro a quadro; a store só diz quais sinais estão vivos.
  const signalsRenderer = createSignalsRenderer()
  let signalsDrawn = 0
  const tickSignals = () => {
    const { signals } = useSignalStore.getState()
    if (signals.length === 0 && signalsDrawn === 0) return
    const drawn = signalsRenderer.draw(ctx.signalsLayer, signals, ctx.camera, { width: ctx.app.screen.width, height: ctx.app.screen.height }, Date.now())
    if (drawn !== signalsDrawn) ctx.el.dataset.signalsCount = String(drawn)
    signalsDrawn = drawn
  }
  ctx.app.ticker.add(tickSignals)

  // Marcas "vamos para cá" dos jogadores da cena aberta: sem animação, mas
  // presas à tela (tamanho fixo e seta na borda), então seguem a câmera a
  // cada quadro. Abaixo dos sinais: a camada nasce antes das ondas.
  const destinationsLayer = new Container()
  ctx.signalsLayer.addChild(destinationsLayer)
  const destinationsRenderer = createDestinationsRenderer()
  let destinationsDrawn = 0
  const tickDestinations = () => {
    const { marks } = useDestinationStore.getState()
    if (marks.length === 0 && destinationsDrawn === 0) return
    const drawn = destinationsRenderer.draw(destinationsLayer, marks, ctx.camera, { width: ctx.app.screen.width, height: ctx.app.screen.height })
    if (drawn !== destinationsDrawn) ctx.el.dataset.destinationsCount = String(drawn)
    destinationsDrawn = drawn
  }
  ctx.app.ticker.add(tickDestinations)

  // B2 — laser do mestre: o próprio rastro em espaço de tela, acima dos sinais.
  const laserLayer = new Container()
  laserLayer.eventMode = 'none'
  ctx.app.stage.addChild(laserLayer)
  const laserRenderer = createLaserRenderer()
  let laserDrawn = 0
  ctx.el.dataset.laserDrawn = '0'
  const tickLaser = () => {
    const state = useLaserStore.getState()
    if (state.trail.length === 0 && laserDrawn === 0) return
    // A ponta fica acesa só durante o traço (botão pressionado), não com o laser só armado.
    const drawn = laserRenderer.draw(laserLayer, { points: state.trail, on: state.drawing }, ctx.camera, Date.now())
    if (drawn !== laserDrawn) ctx.el.dataset.laserDrawn = String(drawn)
    laserDrawn = drawn
    // Rastro todo apagado e sem traço: esvazia para o ticker voltar a pular o quadro.
    if (drawn === 0 && !state.drawing) useLaserStore.setState({ trail: [] })
  }
  ctx.app.ticker.add(tickLaser)

  // Laser dos JOGADORES da cena aberta: um rastro por jogador, na cor da ficha dele.
  const playerLaserPool = createLaserPool()
  let playerLasersDrawn = 0
  ctx.el.dataset.playerLasersDrawn = '0'
  const tickPlayerLasers = () => {
    const { lasers, prune } = usePlayerLaserStore.getState()
    if (lasers.length === 0 && playerLasersDrawn === 0) return
    const now = Date.now()
    const drawn = playerLaserPool.draw(laserLayer, lasers, ctx.camera, now)
    if (drawn !== playerLasersDrawn) ctx.el.dataset.playerLasersDrawn = String(drawn)
    playerLasersDrawn = drawn
    if (drawn === 0) prune(now)
  }
  ctx.app.ticker.add(tickPlayerLasers)

  // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo dos jogadores, abaixo dos
  // lasers e sem receber toque. Só a do mapa aberto; o renderer não redesenha sem mudança.
  const medidasLayer = new Container()
  medidasLayer.eventMode = 'none'
  ctx.app.stage.addChildAt(medidasLayer, ctx.app.stage.getChildIndex(laserLayer))
  const medidasRenderer = createMedidasDosJogadoresRenderer()
  let medidasDrawn = 0
  ctx.el.dataset.medidasDosJogadores = '0'
  const tickMedidasDosJogadores = () => {
    const { medidas } = useMedidasDosJogadoresStore.getState()
    if (medidas.length === 0 && medidasDrawn === 0) return
    const drawn = medidasRenderer.draw(medidasLayer, medidas, useMapStore.getState().map, ctx.camera)
    if (drawn !== medidasDrawn) ctx.el.dataset.medidasDosJogadores = String(drawn)
    medidasDrawn = drawn
  }
  ctx.app.ticker.add(tickMedidasDosJogadores)

  // VISÃO DOS JOGADORES (pedido do mestre de 25/11/2026): o anel do alcance de
  // visão de cada ficha de jogador, abaixo das medidas e sem receber toque. O
  // anel lê a posição da store, que o arrasto da ficha já atualiza no mesmo
  // pointermove (`moveTokenLive`): acompanha sem um quadro de atraso. A conta
  // refaz quando muda o mapa, o piso, a posse, os acordos ou os personagens,
  // e de meio em meio segundo (hora da sessão, fator e raio do jogador mudam
  // sem mexer no mapa); o desenho só refaz o que mudou
  // (`drawVisaoDosJogadores.ts`). Desligada e apagada, o tique sai na hora.
  const visaoDosJogadores = criarCamadaDaVisaoDosJogadores(ctx.app.stage, ctx.app.stage.getChildIndex(medidasLayer))
  const RECONTA_DA_VISAO_MS = 500
  let aneisDosJogadores: AnelDaVisao[] = []
  let contaDaVisao: {
    mapa: MapData
    piso: number
    posse: Readonly<Record<string, readonly string[]>>
    acordos: ReadonlyMap<string, TokenContract>
    personagens: ReturnType<typeof personagensAtivos>
    raiosDaSessao: RaiosDaSessao
    em: number
  } | null = null
  let visaoLigadaAntes: boolean | null = null
  ctx.el.dataset.visaoDosJogadores = '0'
  const tickVisaoDosJogadores = () => {
    const agora = performance.now()
    const visao = useVisaoDosJogadoresStore.getState()
    if (visao.ligada !== visaoLigadaAntes) {
      // A primeira vez (abertura do editor) e com movimento reduzido: sem fade.
      visaoDosJogadores.ligar(visao.ligada, agora, visaoLigadaAntes === null || prefersReducedMotion())
      visaoLigadaAntes = visao.ligada
    }
    if (!visaoDosJogadores.passo(agora)) return
    const { map, pisoAtivo } = useMapStore.getState()
    const posse = useDonosDasFichasStore.getState().posse
    const personagens = personagensAtivos(useAdventureStore.getState())
    const conta = contaDaVisao
    if (
      conta === null ||
      conta.mapa !== map ||
      conta.piso !== pisoAtivo ||
      conta.posse !== posse ||
      conta.acordos !== visao.acordos ||
      conta.personagens !== personagens ||
      conta.raiosDaSessao !== visao.raiosDaSessao ||
      agora - conta.em >= RECONTA_DA_VISAO_MS
    ) {
      contaDaVisao = { mapa: map, piso: pisoAtivo, posse, acordos: visao.acordos, personagens, raiosDaSessao: visao.raiosDaSessao, em: agora }
      aneisDosJogadores = aneisDaVisao({
        mapa: map,
        mapaDoPiso: mapaDoPiso(map, pisoAtivo),
        posse,
        acordos: visao.acordos,
        raios: visao.raiosDaSessao(map),
        cegos: personagensCegos(personagens),
      })
    }
    visaoDosJogadores.acompanhar(ctx.world)
    const aparecem = visaoDosJogadores.desenhar(aneisDosJogadores, map.grid, vistaDaCamera(ctx.camera, ctx.app.screen), ctx.camera.scale)
    if (ctx.el.dataset.visaoDosJogadores !== String(aparecem)) ctx.el.dataset.visaoDosJogadores = String(aparecem)
  }
  ctx.app.ticker.add(tickVisaoDosJogadores)
  return { tickSignals, tickDestinations, laserLayer, tickLaser, tickPlayerLasers, tickMedidasDosJogadores, visaoDosJogadores }
}
