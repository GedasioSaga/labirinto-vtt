import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { Camera } from '../pixi/world'
import type { TelaPuxada } from './conexao/despachoDaMesaAoVivo'
import type { EspelhoDaCamera } from './espelhoDaCamera'
import type { FocarNoPonto } from './pagina/usarMenusNotasECaminho'
import type { ZoomLimits } from './playerZoom'
import './avisoDaPuxada.css'

export interface AvisoDaPuxadaProps {
  puxada: TelaPuxada | undefined
  /** A cena à vista: trocou, a volta guardada era de outro mapa. */
  mapId: string
  grid: number
  /** De onde sai a câmera de antes da puxada, para o "Voltar". */
  espelho: EspelhoDaCamera
  /**
   * O andar que ele olha de memória, no lugar do mapa ao vivo (`null` = o mapa ao vivo, mesmo com a aba do próprio andar
   * escolhida): a puxada é do mapa ao vivo, então a memória fecha, e o "Voltar" a reabre.
   */
  andarDeMemoria: string | null
  onAndar: (andar: string | null) => void
  /**
   * Os limites do zoom que a tela do mapa ao vivo entrega: ela manda um objeto novo sempre que termina de montar
   * (`PlayerView`, fim do `setup`). Antes disso não há câmera para mover, e o pedido se perderia.
   */
  telaMontada: ZoomLimits
  onIr: FocarNoPonto
}

/** Quanto o "Voltar" fica à mão, contado só enquanto ela pode vê-lo e clicar nele. */
const PRAZO_DO_AVISO_MS = 30_000
/** De quanto em quanto se confere isso: nenhum evento avisa que outra tela cobriu ou descobriu o canto. */
const CONFERIR_A_VISTA_MS = 500

/**
 * O clique no meio do botão chega nele? Com a aba escondida, a gaveta do painel aberta ou outra tela por cima (a ficha, um
 * documento, um puzzle, um vídeo), não. Pergunta à tela, e não ao estado de cada janela: tela nova já nasce contada.
 */
function aoAlcance(botao: HTMLElement | null): boolean {
  if (botao === null || document.visibilityState !== 'visible') return false
  const { left, top, width, height } = botao.getBoundingClientRect()
  return botao.contains(document.elementFromPoint(left + width / 2, top + height / 2))
}

/** Onde ele estava antes da primeira puxada ainda aberta. `camera` só existe depois que a puxada de fato moveu a tela. */
interface Volta {
  andar: string | null
  camera: Camera | null
}

type PedidoDeCamera = { tipo: 'puxar'; puxada: TelaPuxada } | { tipo: 'voltar'; camera: Camera; suave: boolean }

/**
 * PUXAR A TELA (22/12/2026, item 36), o lado de quem joga: leva a câmera ao ponto que o mestre escolheu e diz isso no
 * canto, com o "Voltar". Puxado duas vezes, o "Voltar" leva ao lugar de antes da PRIMEIRA. Montado, fica à espera: a
 * puxada que já estava no estado quando a mesa montou é antiga (queda, "Volto já") e não puxa de novo.
 */
export function AvisoDaPuxada({ puxada, mapId, grid, espelho, andarDeMemoria, onAndar, telaMontada, onIr }: AvisoDaPuxadaProps) {
  /** O id da puxada com o aviso aberto; `null` = fechado. */
  const [aberta, setAberta] = useState<string | null>(null)
  const volta = useRef<Volta | null>(null)
  /** O pedido que espera a tela do mapa ao vivo ficar pronta. */
  const pedido = useRef<PedidoDeCamera | null>(null)
  const atendida = useRef(puxada)
  const cena = useRef(mapId)
  /** O aviso de montagem que valia quando a tela do mapa ao vivo saiu (ou ainda não tinha montado): só um novo a dá por pronta. */
  const montagemVelha = useRef(telaMontada)
  const botaoVoltar = useRef<HTMLButtonElement>(null)

  function fechar(): void {
    volta.current = null
    pedido.current = null
    setAberta(null)
  }

  function atenderOPedido(): void {
    const agora = pedido.current
    if (agora === null || andarDeMemoria !== null || telaMontada === montagemVelha.current) return
    pedido.current = null
    if (agora.tipo === 'voltar') {
      // Com `camera`, o ponto não conta.
      onIr(0, 0, { ...(agora.suave ? { suave: true } : {}), camera: agora.camera })
      return
    }
    if (volta.current !== null) volta.current.camera ??= espelho.atual()
    const { x, y, casas } = agora.puxada
    onIr(x, y, { suave: true, ...(casas === undefined ? {} : { mostrarPx: casas * grid }) })
  }

  useEffect(() => {
    if (cena.current !== mapId) {
      cena.current = mapId
      fechar()
    }
    // Olhando a memória de outro andar, a tela do mapa ao vivo está desmontada; escolher o andar larga o que esperava.
    if (andarDeMemoria !== null) {
      montagemVelha.current = telaMontada
      pedido.current = null
    }
    if (puxada !== undefined && puxada !== atendida.current) {
      atendida.current = puxada
      volta.current ??= { andar: andarDeMemoria, camera: null }
      pedido.current = { tipo: 'puxar', puxada }
      setAberta(puxada.id)
      if (andarDeMemoria !== null) onAndar(null)
    }
    atenderOPedido()
  }, [puxada, mapId, andarDeMemoria, telaMontada])

  useEffect(() => {
    if (aberta === null) return
    let relogio: ReturnType<typeof setTimeout> | undefined
    const parar = () => {
      clearTimeout(relogio)
      relogio = undefined
    }
    const vencer = () => {
      parar()
      // Coberto entre uma conferida e outra: o prazo recomeça quando ele voltar à vista.
      if (aoAlcance(botaoVoltar.current)) fechar()
    }
    // Quem estava noutra aba ou lendo a ficha volta, acha o mapa em outro lugar e ainda tem o prazo inteiro para desfazer.
    const conferir = () => {
      if (!aoAlcance(botaoVoltar.current)) parar()
      else relogio ??= setTimeout(vencer, PRAZO_DO_AVISO_MS)
    }
    conferir()
    const vigia = setInterval(conferir, CONFERIR_A_VISTA_MS)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      parar()
      clearInterval(vigia)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [aberta])

  function voltar(evento: MouseEvent<HTMLButtonElement>): void {
    const antes = volta.current
    fechar()
    if (antes === null) return
    if (antes.andar !== null) {
      onAndar(antes.andar)
      return
    }
    if (antes.camera === null) return
    // Pelo teclado (`detail` 0) a câmera salta, como em "Minha ficha".
    pedido.current = { tipo: 'voltar', camera: antes.camera, suave: evento.detail !== 0 }
    if (andarDeMemoria !== null) onAndar(null)
    atenderOPedido()
  }

  if (aberta === null) return null
  return (
    // MODO OLHAR da Visão de jogador: o aviso só mexe na câmera, então fica livre como o mapa e o zoom.
    <div className="pp-puxada" data-camera-livre="">
      <p className="pp-puxada__texto" role="status">
        O mestre levou sua tela
      </p>
      <button ref={botaoVoltar} type="button" className="pp-puxada__voltar" title="Voltar para onde você estava olhando" onClick={voltar}>
        Voltar
      </button>
      <button type="button" className="pp-puxada__fechar" aria-label="Fechar o aviso e ficar aqui" title="Ficar aqui" onClick={fechar}>
        ×
      </button>
    </div>
  )
}
