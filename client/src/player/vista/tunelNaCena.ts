/**
 * DENTRO DO TÚNEL (28/12/2026), na tela da passageira: pedra em volta do vagão, no lugar do capim que está por cima do morro. O mestre diz
 * quando (`tunel`, em `net/protocoloDoTrem.ts`); a máscara da visão diz até onde. Por baixo dos carros e por cima da planta, das copas, do
 * perigo e do gás; o que mora acima da névoa sai de onde ela está (`porCimaDoTunel.ts`).
 *
 * Ela aparece aos poucos, com a visão já curta, para quem viu o trem entrar. Quem já chega lá dentro (abriu a página, voltou de outra cena)
 * a vê inteira no primeiro quadro, lisa até o ladrilho ficar pronto: o capim que aparecesse antes contaria o que há em cima do túnel.
 * Na saída some na hora: a visão abre de uma vez, e a pedra que demorasse taparia a tela toda.
 */
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js'
import { abrirPinturasDoTrem, type PinturasDoTrem } from '../../pixi/ferrovia/pinturasDoTrem'
import { CASAS_DA_PEDRA, PEDRA } from '../../texturas/meioTermo/trem/paredeDoTunel'
import { prefersReducedMotion } from './constantes'

const SURGE_MS = 300
/** Ladrilhos para cada lado do vagão: muito além do que se enxerga lá dentro. */
const EM_VOLTA = 2

export interface TunelNaCena {
  /** A cada quadro com ela no túnel: onde está o vagão, em casas. `aosPoucos`: ela estava fora até agora. */
  mostrar: (vagao: { readonly x: number; readonly y: number }, casa: number, dt: number, aosPoucos: boolean) => void
  surgindo: () => boolean
  soltar: () => void
}

export function criarTunelNaCena(camada: Container, aoPintar: () => void): TunelNaCena {
  let pinturas: PinturasDoTrem | null = null
  let pedra: Container | null = null
  let ladrilho: TilingSprite | null = null
  let quanto = 0

  /** Uma de cada vez: a cor lisa cede o lugar ao ladrilho pintado. */
  function forrar(camadaDaPedra: Container, textura: Texture | null, lado: number): void {
    if (textura !== null && ladrilho === null) {
      for (const lisa of camadaDaPedra.removeChildren()) lisa.destroy()
      ladrilho = camadaDaPedra.addChild(new TilingSprite({ texture: textura }))
    }
    if (textura === null && camadaDaPedra.children.length === 0) camadaDaPedra.addChild(new Sprite({ texture: Texture.WHITE, tint: PEDRA }))
    for (const forro of camadaDaPedra.children) forro.setSize(lado * (2 * EM_VOLTA + 1))
    if (textura !== null) ladrilho?.tileScale.set(lado / textura.width)
  }

  return {
    surgindo: () => pedra !== null && quanto < 1,
    mostrar(vagao, casa, dt, aosPoucos) {
      pinturas ??= abrirPinturasDoTrem(aoPintar)
      const lado = CASAS_DA_PEDRA * casa
      if (pedra === null) {
        pedra = new Container({ label: 'pedraDoTunel' })
        camada.addChildAt(pedra, 0)
        quanto = aosPoucos ? 0 : 1
      }
      forrar(pedra, pinturas.pedraDoTunel(), lado)
      // De ladrilho em ladrilho: a pedra fica presa ao mapa, e é o trem que passa por ela.
      pedra.position.set((Math.floor(vagao.x / CASAS_DA_PEDRA) - EM_VOLTA) * lado, (Math.floor(vagao.y / CASAS_DA_PEDRA) - EM_VOLTA) * lado)
      quanto = prefersReducedMotion() ? 1 : Math.min(1, quanto + (dt * 1000) / SURGE_MS)
      pedra.alpha = 1 - (1 - quanto) ** 3
    },
    soltar() {
      if (pedra !== null && !pedra.destroyed) pedra.destroy({ children: true })
      pedra = null
      ladrilho = null
      pinturas?.largar()
      pinturas = null
      quanto = 0
    },
  }
}
