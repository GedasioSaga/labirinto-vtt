import type { Graphics } from 'pixi.js'
import { avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { camadaTravada } from '../../lib/camadas/trava'
import { N, cantosDaCasa } from '../../regras/cidade/modelos'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import { muralhaNoPonto, telhadoNoPonto } from './noPonto'
import { LATAO, riscarEscolhido } from './riscos'

export interface PassadaNasCasas {
  abrir: () => void
  /** `true` = havia uma casa ou uma muralha aqui: elas estão por cima do resto, e a borracha para nelas. */
  tocar: (p: RegionPoint) => boolean
  /** `noPasso`: o passo do desfazer que a mesma passada já gastou com paredes e desenhos. */
  fechar: (noPasso?: readonly MapData[]) => void
}

/**
 * A BORRACHA NAS CASAS: a que ela toca fica marcada, e todas saem juntas ao soltar, num pedido só. Pedidas a cada toque, a
 * resposta chegaria com a passada ainda aberta, e um gesto viraria dois passos do desfazer. A muralha sai inteira.
 */
export function criarPassadaNasCasas(rascunho: Graphics): PassadaNasCasas {
  let saindo = new Set<number>()
  let muralhas = new Set<number>()
  return {
    abrir() {
      // As marcas da passada de antes, se a resposta dela ainda não chegou.
      if (saindo.size + muralhas.size > 0) rascunho.clear()
      saindo = new Set()
      muralhas = new Set()
    },
    tocar(p) {
      const { map, pisoAtivo, camera } = useMapStore.getState()
      const casa = pisoAtivo === 0 ? telhadoNoPonto(map, p) : null
      const muralha = pisoAtivo === 0 && casa === null ? muralhaNoPonto(map, p) : null
      if (map.cidade === undefined || (casa === null && muralha === null)) return false
      const travada = camadaTravada(map, 'telhados')
      if (travada !== null) avisarCamadaTravada(travada)
      else if (muralha !== null && !muralhas.has(muralha.id)) {
        muralhas.add(muralha.id)
        riscarEscolhido({ g: rascunho, z: 1 / camera.scale }, map, { tipo: 'muralha', id: muralha.id })
      } else if (casa !== null && !saindo.has(casa[N])) {
        saindo.add(casa[N])
        const { grade } = map.cidade
        rascunho.poly(cantosDaCasa(casa, 0.12).map(([x, y]) => ({ x: x * grade, y: y * grade })), true)
        rascunho.fill({ color: LATAO, alpha: 0.35 })
        rascunho.stroke({ width: 2 / camera.scale, color: LATAO, join: 'round' })
      }
      return true
    },
    fechar(noPasso) {
      if (saindo.size + muralhas.size === 0) return
      const desta = saindo
      const aoAcabar = (): void => {
        if (saindo === desta) rascunho.clear()
      }
      fazerNaCidade({ tipo: 'apagarCasas', casas: [...desta], ...(muralhas.size === 0 ? {} : { muralhas: [...muralhas] }) }, { aoAcabar, ...(noPasso === undefined ? {} : { noPasso }) })
    },
  }
}
