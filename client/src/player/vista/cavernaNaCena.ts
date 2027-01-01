/**
 * A CAVERNA NA TELA DA JOGADORA: só as células que o recorte trouxe, sob a máscara do que ela conhece. O que ela não conhece é
 * pintado com o valor da célula vista mais perto (`celulasDoPedaco`): a pedra continua até sumir na névoa, sem dizer onde a parede
 * acaba nem o que há do outro lado.
 *
 * A face da pedra que a névoa descobre mora em `facesDaRocha.ts`.
 */
import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { criarCavernaNoPalco, type CavernaNoPalco } from '../../pixi/caverna/cavernaNoPalco'
import { criarMargemMolhada } from '../../pixi/caverna/margemMolhada'
import { DESCONHECIDA, medidaDaMalha } from '../../regras/caverna/malha'
import { salasDaCaverna } from '../../regras/caverna/salas'
import { DEGRAU_DE_FABRICA } from '../../regras/relevo/comACaverna'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import type { MapData } from '../../types/map'
import { prefersReducedMotion } from './constantes'
import { SEM_FAIXAS, type FaixaDaRocha } from './facesDaRocha'

export interface CavernaNaCena {
  atualizar: (map: MapData) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** As faixas da pedra que a última névoa descobriu. */
  naNevoa: readonly FaixaDaRocha[]
  /** As da caverna do piso de baixo, vistas de cima. */
  deBaixoNaNevoa?: readonly FaixaDaRocha[]
}

const SEM_PASSAGENS: CavernaParaPintar['passagens'] = []

/** A caverna do recorte, pronta para pintar; `null` = ela não conhece nenhuma. */
function cavernaDoRecorte(map: MapData): CavernaParaPintar | null {
  const { cavernaVista, caraDaCaverna } = map
  if (cavernaVista === undefined || cavernaVista.length === 0 || caraDaCaverna === undefined) return null
  const { grade, grao, aparencia, enfeites, degrau = DEGRAU_DE_FABRICA, passagens = SEM_PASSAGENS } = caraDaCaverna
  return { ...medidaDaMalha(map, grade), grade, grao, aparencia, ...(enfeites === undefined ? {} : { enfeites }), blocos: cavernaVista, falta: DESCONHECIDA, salas: salasDaCaverna(map.regions, null, grade), degrau, passagens }
}

/** Uma faixa da cena dela sob uma máscara. O relevo com altura (`alturasNaCena.ts`) usa a mesma. */
export function faixaDaCaverna(nome: string, conhecido: Graphics): { readonly mascara: Graphics; readonly no: Container } {
  const mascara = new Graphics(conhecido.context)
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.visible = false
  no.mask = mascara
  return { mascara, no }
}

/** O pintor só nasce na primeira célula: a cena sem caverna não paga. */
export function montarCavernaNaCena(
  el: HTMLElement,
  conhecido: Graphics,
  pedir: () => void,
): { readonly cavernaChaoMask: Graphics; readonly cavernaChao: Container; readonly cavernaRochaMask: Graphics; readonly cavernaRocha: Container; readonly caverna: CavernaNaCena } {
  const chao = faixaDaCaverna('cavernaChao', conhecido)
  const rocha = faixaDaCaverna('cavernaRocha', conhecido)
  const margem = criarMargemMolhada()
  chao.no.addChild(margem.no)
  let palco: CavernaNoPalco | null = null
  let vista: Caixa | null = null
  let temCaverna = false
  let desenhado: readonly unknown[] = []
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.azulejosDaCaverna = String(conta?.naVista ?? 0)
    el.dataset.cavernaFaltam = String(conta?.faltam ?? 0)
  }
  rocha.no.on('destroyed', () => palco?.destruir())
  return {
    cavernaChaoMask: chao.mascara,
    cavernaChao: chao.no,
    cavernaRochaMask: rocha.mascara,
    cavernaRocha: rocha.no,
    caverna: {
      atualizar(map) {
        const temMargem = margem.atualizar(map.aguas ?? [], map.grid)
        chao.no.visible = temCaverna || temMargem
        const agora = [map.id, map.cavernaVista, map.caraDaCaverna, map.regions, map.width, map.height, map.grid]
        if (agora.every((v, i) => v === desenhado[i])) return
        desenhado = agora
        const caverna = cavernaDoRecorte(map)
        if (caverna !== null && palco === null) {
          palco = criarCavernaNoPalco({
            semMovimento: prefersReducedMotion,
            aoMudar: () => {
              contar()
              pedir()
            },
          })
          palco.ajustarAVista(vista)
          chao.no.addChildAt(palco.chao, 0)
          rocha.no.addChild(palco.rocha)
        }
        temCaverna = caverna !== null
        chao.no.visible = temCaverna || temMargem
        rocha.no.visible = temCaverna
        palco?.atualizar(caverna, map.id)
        contar()
      },
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
      },
      naNevoa: SEM_FAIXAS,
    },
  }
}
