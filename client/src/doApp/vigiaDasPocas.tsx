/**
 * VIGIA DAS POÇAS (`types/mapa/pocas.ts`): sempre montado na tela do editor,
 * sem desenho. Quando uma ficha ENTRA numa poça com algum efeito ligado (o
 * mestre arrastou, o jogador andou, o mestre é a fonte da verdade e a posição
 * chega aqui pela store), o aviso vai à Caixa do mestre, no grupo "Poças", com
 * os números ligados ("Ana pisou na poça de óleo: escorrega 2 casas"). O mestre
 * decide o teste: nada é aplicado sozinho. Poça sem efeito ligado não avisa.
 */
import { useEffect } from 'react'
import type { Token } from '../types/map'
import { passoNoChao } from '../regras/ferrovia/naCena'
import { avisoDaPisada, pocaPisada } from '../regras/pocas'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'

const GRUPO_DAS_POCAS = 'Poças'

const AVISO_NA_CAIXA = { grupo: GRUPO_DAS_POCAS, sempreEmCaixa: true } as const

export function VigiaDasPocas() {
  useEffect(
    () =>
      useMapStore.subscribe((estado, antes) => {
        const { map } = estado
        // Outra cena, ou nada mudou nas fichas nem há poça: nada a vigiar.
        if (map.id !== antes.map.id || map.tokens === antes.map.tokens || map.pocas === undefined) return
        const deAntes = new Map<string, Token>(antes.map.tokens.map((t) => [t.id, t]))
        for (const ficha of map.tokens) {
          const anterior = deAntes.get(ficha.id)
          if (anterior === undefined || (anterior.x === ficha.x && anterior.y === ficha.y)) continue
          const passo = passoNoChao(antes.map, map, anterior, ficha)
          const poca = passo === null ? null : pocaPisada(passo.de, ficha, map.pocas, map.grid, ficha.piso ?? 0)
          if (poca !== null) useToastStore.getState().push('info', avisoDaPisada(ficha.name, poca), null, AVISO_NA_CAIXA)
        }
      }),
    [],
  )
  return null
}
