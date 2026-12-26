/**
 * Fatia da store do mapa: QUEM MORA ONDE (População usa os cômodos, 26/12/2026). Cada botão é um passo do Ctrl+Z; a conta é
 * `regras/moradia/mudancas.ts`. Entra na store junto da gente de fundo (`fatiaDaGente.ts`), que é o mesmo assunto.
 */
import type { Periodo } from '../../types/map'
import type { LugarDaMoradia } from '../../types/mapa/moradia'
import { comCasas, comLoja, comLojaMudada, comMoradores, comMudancaDeCasa, semCasa, semLoja } from '../../regras/moradia/mudancas'
import type { Morador } from '../../regras/moradia/quemMoraOnde'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaMoradia {
  /** "Pôr moradores": uma casa, ou todas de uma vez, num passo só. */
  porMoradores: (casas: readonly { lugar: LugarDaMoradia; moradores: number }[]) => void
  /** Quantos moram na casa. Os cliques seguidos no mesmo campo são um Ctrl+Z só. */
  mudarMoradores: (casaId: string, moradores: number) => void
  tirarMoradores: (casaId: string) => void
  /** Quem está sem cama muda para a casa que tem. */
  mudarDeCasa: (de: string, para: { casa: string } | { lugar: LugarDaMoradia }, quantas: number) => void
  abrirLoja: (lugar: LugarDaMoradia) => void
  fecharLoja: (lojaId: string) => void
  mudarLoja: (lojaId: string, muda: { abre?: readonly Periodo[]; dono?: Morador | null }) => void
}

export function criarFatiaDaMoradia(ctx: ContextoDaStore): AcoesDaMoradia {
  return {
    porMoradores: (casas) => ctx.passoSeMudou((map) => comCasas(map, casas)),
    mudarMoradores: (casaId, moradores) => ctx.passoSeMudou((map) => comMoradores(map, casaId, moradores), `moradia:${casaId}`),
    tirarMoradores: (casaId) => ctx.passoSeMudou((map) => semCasa(map, casaId)),
    mudarDeCasa: (de, para, quantas) => ctx.passoSeMudou((map) => comMudancaDeCasa(map, de, para, quantas)),
    abrirLoja: (lugar) => ctx.passoSeMudou((map) => comLoja(map, lugar)),
    fecharLoja: (lojaId) => ctx.passoSeMudou((map) => semLoja(map, lojaId)),
    mudarLoja: (lojaId, muda) => ctx.passoSeMudou((map) => comLojaMudada(map, lojaId, muda)),
  }
}
