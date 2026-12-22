/** Fatia da store do mapa: molduras e barras das fichas da cena (`types/mapa/visualDasFichas.ts`), com desfazer. */
import { lerVisualDasFichas } from '../../lib/doMapFile/visualDasFichasDoArquivo'
import { mapaComMoldura } from '../../lib/molduras'
import type { FichasNaCena, MolduraDaFicha } from '../../types/mapa/visualDasFichas'
import { comCampoDoMapa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoVisualDasFichas {
  /** Muda o grupo da cena. Sem o grupo, parte de desligado. `juntar` faz o arrasto do deslizante virar um passo só. */
  mudarVisualDasFichas: (mudanca: Partial<FichasNaCena>, juntar?: string) => void
  /** A moldura desta ficha; `null` = a da cena. */
  setTokenMoldura: (id: string, moldura: MolduraDaFicha | null) => void
}

export function criarFatiaDoVisualDasFichas({ passoSeMudou }: ContextoDaStore): AcoesDoVisualDasFichas {
  return {
    mudarVisualDasFichas: (mudanca, juntar) =>
      passoSeMudou((m) => comCampoDoMapa(m, 'visualDasFichas', lerVisualDasFichas({ ligado: false, ...m.visualDasFichas, ...mudanca })), juntar),
    setTokenMoldura: (id, moldura) => passoSeMudou((m) => mapaComMoldura(m, id, moldura)),
  }
}
