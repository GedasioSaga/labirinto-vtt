/**
 * DENTRO DO TÚNEL (28/12/2026), na tela da passageira: pedra em volta do vagão, no lugar do capim que está por cima do morro. O mestre diz
 * quando (`tunel`, em `net/protocoloDoTrem.ts`); a máscara da visão diz até onde. Por baixo dos carros e por cima da planta, das copas, do
 * perigo e do gás; o que mora acima da névoa sai de onde ela está (`porCimaDoTunel.ts`).
 *
 * Ela aparece aos poucos, com a visão já curta. Na saída some na hora: a visão abre de uma vez, e a pedra que demorasse taparia a tela toda.
 */
import { TilingSprite, type Container } from 'pixi.js'
import { abrirPinturasDoTrem, type PinturasDoTrem } from '../../pixi/ferrovia/pinturasDoTrem'
import { CASAS_DA_PEDRA } from '../../texturas/meioTermo/trem/paredeDoTunel'
import { prefersReducedMotion } from './constantes'

const SURGE_MS = 300
/** Ladrilhos para cada lado do vagão: muito além do que se enxerga lá dentro. */
const EM_VOLTA = 2

export interface TunelNaCena {
  /** A cada quadro com ela no túnel: onde está o vagão, em casas. `false` = a pedra ainda não está pintada. */
  mostrar: (vagao: { readonly x: number; readonly y: number }, casa: number, dt: number) => boolean
  surgindo: () => boolean
  soltar: () => void
}

export function criarTunelNaCena(camada: Container, aoPintar: () => void): TunelNaCena {
  let pinturas: PinturasDoTrem | null = null
  let pedra: TilingSprite | null = null
  let quanto = 0

  return {
    surgindo: () => pedra !== null && quanto < 1,
    mostrar(vagao, casa, dt) {
      pinturas ??= abrirPinturasDoTrem(aoPintar)
      const textura = pinturas.pedraDoTunel()
      if (textura === null) return false
      const lado = CASAS_DA_PEDRA * casa
      if (pedra === null) {
        pedra = new TilingSprite({ texture: textura, width: lado, height: lado })
        camada.addChildAt(pedra, 0)
      }
      // De ladrilho em ladrilho: a pedra fica presa ao mapa, e é o trem que passa por ela.
      pedra.setSize(lado * (2 * EM_VOLTA + 1), lado * (2 * EM_VOLTA + 1))
      pedra.tileScale.set(lado / textura.width)
      pedra.position.set((Math.floor(vagao.x / CASAS_DA_PEDRA) - EM_VOLTA) * lado, (Math.floor(vagao.y / CASAS_DA_PEDRA) - EM_VOLTA) * lado)
      quanto = prefersReducedMotion() ? 1 : Math.min(1, quanto + (dt * 1000) / SURGE_MS)
      pedra.alpha = 1 - (1 - quanto) ** 3
      return true
    },
    soltar() {
      if (pedra !== null && !pedra.destroyed) pedra.destroy()
      pedra = null
      pinturas?.largar()
      pinturas = null
      quanto = 0
    },
  }
}
