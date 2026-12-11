import { useMemo } from 'react'
import { fichasComAsMochilasDosBonecos } from '../../../lib/batalha/municaoDaFicha'
import type { Personagem } from '../../../lib/personagem'
import { equipesAtivas, mochilaMoraNaFicha, personagensAtivos, sistemaAtivo, useAdventureStore } from '../../../stores/adventureStore'
import { useBatalhaStore, type BatalhaDaCena } from '../../../stores/batalhaStore'
import { useCondicoesPropriasStore } from '../../../stores/condicoesPropriasStore'
import { useMapStore } from '../../../stores/mapStore'
import { sistemaPorId, useRpgStore } from '../../../stores/rpgStore'
import type { MesaDoMestre } from '../mesaDoMestre'
import { nomesNumerados } from '../nomesNumerados'

/**
 * A MESA DO MESTRE (corte da Fase 3 de `BatalhaDoMestre.tsx`): a cena da store, as fichas, os personagens e o sistema,
 * lidos no React (`useMesa`) ou fora dele (`mesaAgora`, para a mesa da janela), e quem o mestre move.
 */

/** A mesa do mapa: a leitura comum (`MesaDoMestre`, a mesma da Arena) com a cena inteira da store. */
export interface Mesa extends MesaDoMestre {
  cena: BatalhaDaCena | undefined
}

export function useMesa(sceneKey: string): Mesa {
  const cena = useBatalhaStore((state) => (Object.hasOwn(state.cenas, sceneKey) ? state.cenas[sceneKey] : undefined))
  const fichas = useMapStore((state) => state.map.tokens)
  const tamanhoDaCasa = useMapStore((state) => state.map.grid)
  const mapa = useMapStore((state) => state.map)
  const daAventura = useAdventureStore(personagensAtivos)
  const mochilaNaFicha = useAdventureStore(mochilaMoraNaFicha)
  // MUNIÇÃO: na aventura que não migrou a mochila, a mira conta a bala na mochila do boneco, a mesma que o tiro gasta (`mochilaDoBoneco`).
  const personagens = useMemo(() => (mochilaNaFicha ? daAventura : fichasComAsMochilasDosBonecos(daAventura, fichas)), [mochilaNaFicha, daAventura, fichas])
  const equipes = useAdventureStore(equipesAtivas)
  const sistemaId = useAdventureStore(sistemaAtivo)
  const biblioteca = useRpgStore((state) => state.biblioteca)
  const sistema = useMemo(() => sistemaPorId(biblioteca, sistemaId) ?? null, [biblioteca, sistemaId])
  const rotulos = useMemo(() => nomesNumerados(fichas.map((ficha) => ({ id: ficha.id, nome: ficha.name }))), [fichas])
  // LC-3 (nº 15): o catálogo do mestre, o mesmo que a batalha lê (`mesaDaAventura.condicoesCriadas`).
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  return { cena, fichas, tamanhoDaCasa, mapa, personagens, equipes, sistema, rotulos, criadas }
}

/** A mesa da cena lida AGORA, fora do React: a mesma do `useMesa`, para a mesa da batalha (`batalhaJanela/espelhoOP.ts`). */
export type MesaDaCena = Mesa
export function mesaAgora(sceneKey: string): Mesa {
  const batalha = useBatalhaStore.getState()
  const cena = Object.hasOwn(batalha.cenas, sceneKey) ? batalha.cenas[sceneKey] : undefined
  const { map } = useMapStore.getState()
  const aventura = useAdventureStore.getState()
  const daAventura = personagensAtivos(aventura)
  const personagens = mochilaMoraNaFicha(aventura) ? daAventura : fichasComAsMochilasDosBonecos(daAventura, map.tokens)
  const sistema = sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(aventura)) ?? null
  const rotulos = nomesNumerados(map.tokens.map((ficha) => ({ id: ficha.id, nome: ficha.name })))
  return { cena, fichas: map.tokens, tamanhoDaCasa: map.grid, mapa: map, personagens, equipes: equipesAtivas(aventura), sistema, rotulos, criadas: useCondicoesPropriasStore.getState().catalogo }
}

/** Ficha que o mestre move: sem personagem, ou de personagem NPC. */
export function ehDoMestre(personagemId: string | null, personagens: readonly Personagem[]): boolean {
  if (personagemId === null) return true
  return personagens.find((personagem) => personagem.id === personagemId)?.tipo === 'npc'
}
