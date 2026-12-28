/**
 * "LEVAR PARA A POPULAÇÃO" na tela (Cidade viva, parte 6, fatia d, 20/12/2026): a área de gente de antes vira uma
 * zona da cidade com os mesmos valores (`zonaDaAreaLevada`, `regras/populacao/levar.ts`) e passa a apontar para ela.
 * São dois passos, um em cada desfazer: a zona nova é um passo da população (Ctrl+Z na aba) e o apontar é um passo do
 * mapa (Ctrl+Z no mapa). Qualquer metade desfeita deixa a sala com os mesmos valores: a zona vazia, ou a área com o id
 * de uma zona que não existe (que vale o que a área tinha). Quem chama: `GenteSemZona.tsx` e `gente/GenteDaSala.tsx`.
 */
import { desenhoDasAreas } from '../../lib/vida/gente/lugar'
import { zonaDaAreaLevada } from '../../regras/populacao/levar'
import { nomeDoLugar } from '../../regras/populacao/rua/nome'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Cidade } from '../../types/populacao'
import { levouParaAPopulacao, NAO_LEVOU } from './rotulosDaPopulacao'

/** A cidade que recebe a sala levada pelo cartão da sala: a primeira, a mesma que a aba abre sem escolha. */
export function cidadeQueRecebe(cidades: readonly Cidade[]): Cidade | undefined {
  return cidades[0]
}

/** Leva a área para a cidade; devolve o id da zona nova, ou `null` (área, cidade ou teto de zonas). Abre a zona na aba. */
export function levarParaAPopulacao(areaId: string, cidadeId: string): string | null {
  const map = useMapStore.getState().map
  const area = map.gente?.find((a) => a.id === areaId)
  const cidade = useAdventureStore.getState().adventure?.populacao?.cidades.find((c) => c.id === cidadeId)
  if (area === undefined || cidade === undefined) return null
  // Sem as zonas: o lugar que a área tem hoje, pela roupa dela e pelo mapa.
  const lugar = desenhoDasAreas(map).get(area.id)?.lugar ?? 'cidade'
  const levada = zonaDaAreaLevada(area, lugar, nomeDoLugar(map, area.sala), cidade)
  const zonaId = useAdventureStore.getState().criarZonaLevada(cidadeId, levada)
  if (zonaId === null) {
    useToastStore.getState().push('error', NAO_LEVOU)
    return null
  }
  useMapStore.getState().pintarZonaNasSalas([area.sala], zonaId)
  useToastStore.getState().push('info', levouParaAPopulacao(levada.nome, cidade.nome))
  useLivroDoMestreStore.getState().abrirZonaNaPopulacao(zonaId)
  return zonaId
}
