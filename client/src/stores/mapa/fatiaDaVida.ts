/** Fatia da store do mapa: a VIDA da ficha (rotina de NPC, R2), cada passo com desfazer. A posição de quem anda, não. */
import { comVidaNaFicha, semVidaNaFicha } from '../../lib/vida/naFicha'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaVida {
  /** "Passar para o dia dele": a ficha ganha vida e sai da rotina e da ronda antigas (que ficam guardadas nela). */
  passarParaODiaDele: (tokenId: string) => void
  /** "Tirar do dia dele": a ficha volta a ser a de antes, com a rotina e a ronda que já tinha. */
  tirarDoDiaDele: (tokenId: string) => void
}

export function criarFatiaDaVida(ctx: ContextoDaStore) {
  return {
    passarParaODiaDele: (tokenId: string) => {
      ctx.passoSeMudou((map) => (map.tokens.some((t) => t.id === tokenId && t.vida !== undefined) ? map : comVidaNaFicha(map, tokenId)))
    },
    tirarDoDiaDele: (tokenId: string) => {
      ctx.passoSeMudou((map) => semVidaNaFicha(map, tokenId))
    },
  } satisfies AcoesDaVida
}
