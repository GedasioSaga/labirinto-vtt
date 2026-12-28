/**
 * DENTRO DO TÚNEL (28/12/2026), na tela da passageira: pedra em volta do vagão, no lugar do capim que está por cima do morro. O mestre diz
 * quando (`tunel`, em `net/protocoloDoTrem.ts`); a máscara da visão diz até onde. Por baixo dos carros e por cima da planta; as copas, que
 * ficam por cima dos carros, somem enquanto ela dura.
 */
import { TilingSprite, type Container } from 'pixi.js'
import { abrirPinturasDoTrem, type PinturasDoTrem } from '../../pixi/ferrovia/pinturasDoTrem'
import { CASAS_DA_PEDRA } from '../../texturas/meioTermo/trem/paredeDoTunel'
import { prefersReducedMotion } from './constantes'

const SURGE_MS = 300
/** Ladrilhos para cada lado do vagão: muito além do que se enxerga lá dentro. */
const EM_VOLTA = 2

export interface TunelNaCena {
  /** A cada quadro: onde está o vagão dela, em casas, ou `null` do lado de fora. */
  passo: (vagao: { readonly x: number; readonly y: number } | null, casa: number, dt: number, tampar: (quanto: number) => void) => void
  /** Ainda aparecendo ou sumindo. */
  mudando: () => boolean
  soltar: () => void
}

export function criarTunelNaCena(camada: Container, aoPintar: () => void): TunelNaCena {
  let pinturas: PinturasDoTrem | null = null
  let pedra: TilingSprite | null = null
  let quanto = 0
  let alvo: 0 | 1 = 0

  function soltar(): void {
    if (pedra !== null && !pedra.destroyed) pedra.destroy()
    pedra = null
    pinturas?.largar()
    pinturas = null
    quanto = 0
    alvo = 0
  }

  return {
    soltar,
    mudando: () => pedra !== null && quanto !== alvo,
    passo(vagao, casa, dt, tampar) {
      alvo = vagao === null ? 0 : 1
      if (vagao !== null) {
        pinturas ??= abrirPinturasDoTrem(aoPintar)
        const textura = pinturas.pedraDoTunel()
        if (textura === null) return
        const lado = CASAS_DA_PEDRA * casa
        if (pedra === null) {
          pedra = new TilingSprite({ texture: textura, width: lado, height: lado })
          camada.addChildAt(pedra, 0)
        }
        // De ladrilho em ladrilho: a pedra fica presa ao mapa, e é o trem que passa por ela.
        pedra.setSize(lado * (2 * EM_VOLTA + 1), lado * (2 * EM_VOLTA + 1))
        pedra.tileScale.set(lado / textura.width)
        pedra.position.set((Math.floor(vagao.x / CASAS_DA_PEDRA) - EM_VOLTA) * lado, (Math.floor(vagao.y / CASAS_DA_PEDRA) - EM_VOLTA) * lado)
      }
      if (pedra === null) return
      const passo = prefersReducedMotion() ? 1 : (dt * 1000) / SURGE_MS
      quanto = alvo > quanto ? Math.min(1, quanto + passo) : Math.max(0, quanto - passo)
      // A mesma curva na ida e na volta: a entrada curta de um túnel curto vira no meio sem pulo.
      const alfa = quanto * quanto * (3 - 2 * quanto)
      pedra.alpha = alfa
      tampar(alfa)
      if (alvo === 0 && quanto === 0) soltar()
    },
  }
}
