import type { Container, Ticker } from 'pixi.js'
import { abrigoDoMestreNoPiso } from '../../regras/chuvaDeFogo'
import { erupcoesDoAndar } from '../../regras/erupcao'
import { useMapStore } from '../../stores/mapStore'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { criarErupcaoNoPalco, type ErupcaoNoPalco } from './erupcaoNoPalco'

export interface ErupcaoNoCanvas extends Pick<ErupcaoNoPalco, 'chao' | 'ar' | 'clarao'> {
  /** As três, para quem esconde ou mostra o terreno inteiro. */
  readonly faixas: readonly Container[]
}

/** A ERUPÇÃO NO EDITOR: a dos vulcões do andar em edição. Assina a store sozinha e se desliga com a faixa do chão. */
export function criarErupcaoNoMapa({ el, tela, relogio }: { readonly el: HTMLElement; readonly tela: HTMLElement; readonly relogio: Pick<Ticker, 'add' | 'remove'> }): ErupcaoNoCanvas {
  const palco = criarErupcaoNoPalco({ el, tela, relogio, semMovimento: prefersReducedMotion })
  const { chao, ar, clarao } = palco

  function refazer(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    const erupcoes = erupcoesDoAndar(map, pisoAtivo)
    // O abrigo das salas só interessa com pedra para cair.
    if (erupcoes.some((e) => e.pedras !== undefined)) palco.setAbrigo(abrigoDoMestreNoPiso(map, pisoAtivo))
    palco.definir(erupcoes)
  }
  refazer()
  const parar = useMapStore.subscribe(
    // Sem relevo no mapa, sala e parede que mudam não acordam nada daqui.
    ({ map, pisoAtivo }) => [map.id, map.alturas, pisoAtivo, ...(map.alturas === undefined ? [] : [map.regions, map.walls, map.width, map.height])],
    refazer,
    { equalityFn: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]) },
  )
  chao.on('destroyed', () => {
    parar()
    palco.destruir()
  })
  return { chao, ar, clarao, faixas: [chao, ar, clarao] }
}
