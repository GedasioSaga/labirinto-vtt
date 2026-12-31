import { useRaiosNaAreaStore } from '../stores/raiosNaAreaStore'
import { useRaioStore } from '../stores/raioStore'
import type { createNoiseGesture } from './noiseGesture'

const BOTAO_ESQUERDO = 0

/**
 * O clique do "Cai um raio aqui" (31/12/2026), na frente do ruído e com o mesmo contrato dele: armado, o botão esquerdo é do raio e a ferramenta
 * ativa não roda. Ao contrário do ruído, fica na mão: a tempestade pede mais de um. Com "Raios numa área" na mão, o mesmo aperto começa o traço
 * dela; quem o segue até soltar é `components/atmosfera/AreasDeRaiosNoMapa.tsx`.
 */
export function comORaioNaMao(ruido: ReturnType<typeof createNoiseGesture>, store = useRaioStore): ReturnType<typeof createNoiseGesture> {
  let meu = false
  return {
    pointerDown(botao, ponto) {
      const area = useRaiosNaAreaStore.getState()
      if (botao === BOTAO_ESQUERDO && area.naMao !== null) {
        meu = true
        area.comecarTraco(ponto)
        return true
      }
      const { armado, cair } = store.getState()
      if (botao !== BOTAO_ESQUERDO || !armado) return ruido.pointerDown(botao, ponto)
      meu = true
      cair(ponto)
      return true
    },
    pointerUp() {
      if (!meu) return ruido.pointerUp()
      meu = false
      return true
    },
    cancel() {
      if (meu) useRaiosNaAreaStore.getState().largarTraco()
      meu = false
      ruido.cancel()
    },
  }
}
