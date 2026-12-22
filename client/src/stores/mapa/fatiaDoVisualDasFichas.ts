/** Fatia da store do mapa: molduras e barras das fichas da cena (`types/mapa/visualDasFichas.ts`), com desfazer. */
import { lerVisualDasFichas } from '../../lib/doMapFile/visualDasFichasDoArquivo'
import { mapaComMoldura } from '../../lib/molduras'
import { visualNovoDasFichas } from '../../lib/visualDasFichas'
import type { MapData } from '../../types/map'
import type { FichasNaCena, MolduraDaFicha } from '../../types/mapa/visualDasFichas'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoVisualDasFichas {
  /** Muda o grupo da cena. Sem o grupo, parte de desligado. `juntar` faz o arrasto do deslizante virar um passo só. */
  mudarVisualDasFichas: (mudanca: Partial<FichasNaCena>, juntar?: string) => void
  /** A moldura desta ficha; `null` = a da cena. Na cena que nunca teve molduras, liga as molduras só para ela. */
  setTokenMoldura: (id: string, moldura: MolduraDaFicha | null) => void
}

/** O mapa de antes não desenha moldura nenhuma: a escolha de uma ficha liga a cena, sem moldura para as outras. */
function comACenaLigada(map: MapData, moldura: MolduraDaFicha | null): MapData {
  if (map.visualDasFichas !== undefined || moldura?.id === undefined || moldura.id === 'nenhuma') return map
  return { ...map, visualDasFichas: { ligado: true, sai: visualNovoDasFichas().sai } }
}

export function criarFatiaDoVisualDasFichas({ passoSeMudou }: ContextoDaStore): AcoesDoVisualDasFichas {
  return {
    mudarVisualDasFichas: (mudanca, juntar) =>
      passoSeMudou((m) => comCampoDoMapa(m, 'visualDasFichas', lerVisualDasFichas({ ligado: false, ...m.visualDasFichas, ...mudanca })), juntar),
    setTokenMoldura: (id, moldura) => passoSeMudou((m) => comACenaLigada(mapaComMoldura(m, id, moldura), moldura)),
  }
}
