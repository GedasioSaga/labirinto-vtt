import { useRaioStore } from '../stores/raioStore'
import type { createNoiseGesture } from './noiseGesture'

const BOTAO_ESQUERDO = 0

/**
 * O clique do "Cai um raio aqui" (31/12/2026), na frente do ruído e com o mesmo contrato dele: armado, o botão esquerdo é do raio e a ferramenta
 * ativa não roda. Ao contrário do ruído, fica na mão: a tempestade pede mais de um.
 */
export function comORaioNaMao(ruido: ReturnType<typeof createNoiseGesture>, store = useRaioStore): ReturnType<typeof createNoiseGesture> {
  let meu = false
  return {
    pointerDown(botao, ponto) {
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
      meu = false
      ruido.cancel()
    },
  }
}
