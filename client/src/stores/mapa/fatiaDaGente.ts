/**
 * Fatia da store do mapa: a GENTE DE FUNDO que o mestre monta (rotina de NPC, R1.1, R1.2 e R1.4), cada passo com
 * desfazer. A regra é `lib/vida/gente/area.ts` e `lib/vida/gente/virarFicha.ts`; os figurantes em si (e a posição de
 * cada um) moram no `vidaStore`, fora do desfazer e do arquivo.
 */
import type { NivelDaGente } from '../../types/mapa/genteDeFundo'
import { comAreaMudada, comGenteNaSala, type MudancaDaArea, semArea } from '../../lib/vida/gente/area'
import { comFichaDoFigurante, type FiguranteQueViraFicha } from '../../lib/vida/gente/virarFicha'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaGente {
  /** Pôr gente na sala (ou mudar o nível da que já tem): Pouca 12, Média 24, Cheia 40. */
  porGenteNaSala: (salaId: string, nivel: NivelDaGente) => void
  /** Mudar uma opção da área. `arrasto` junta os passos de um mesmo controle deslizante num só Ctrl+Z. */
  mudarAreaDeGente: (areaId: string, mudanca: MudancaDaArea, arrasto?: string) => void
  /** "Tirar a gente": a área sai do mapa; Ctrl+Z devolve. */
  tirarAGente: (areaId: string) => void
  /** "Falo com aquele ali": o figurante vira uma ficha no mesmo lugar. Devolve se a ficha nasceu. */
  faloComAqueleAli: (e: FiguranteQueViraFicha) => boolean
}

export function criarFatiaDaGente(ctx: ContextoDaStore) {
  return {
    porGenteNaSala: (salaId: string, nivel: NivelDaGente) => {
      ctx.passoSeMudou((map) => comGenteNaSala(map, salaId, nivel))
    },
    mudarAreaDeGente: (areaId: string, mudanca: MudancaDaArea, arrasto?: string) => {
      ctx.passoSeMudou((map) => comAreaMudada(map, areaId, mudanca), arrasto === undefined ? undefined : `gente:${areaId}:${arrasto}`)
    },
    tirarAGente: (areaId: string) => {
      ctx.passoSeMudou((map) => semArea(map, areaId))
    },
    faloComAqueleAli: (e: FiguranteQueViraFicha) => {
      const antes = ctx.get().map
      ctx.passoSeMudou((map) => comFichaDoFigurante(map, e))
      return ctx.get().map !== antes
    },
  } satisfies AcoesDaGente
}
