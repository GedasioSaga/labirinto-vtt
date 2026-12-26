import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { pastaDaPecaDePuzzle } from '../../lib/acervoDeItens'
import { materialDasLaminas, puzzlesDoAcervo, type CartaoDoPuzzle, type PuzzlesDoAcervo } from '../../puzzles/acervo/agrupar'
import type { FichaComMochila, MapaDosPuzzles } from '../../puzzles/acervo/ondeEsta'
import { figuraDasLaminas, type FiguraReconhecivel } from '../../puzzles/acervo/reconhecer'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useAcervoDePuzzlesStore } from '../../stores/acervoDePuzzlesStore'
import { sceneMaps } from '../../stores/aventura/seletores'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPuzzlesStore } from '../../stores/meusPuzzlesStore'
import { useImagemDaMesa } from '../ImagemDaMesa'

/** As figuras já reconhecidas nesta sessão, por conjunto de lâminas (`null` = olhou e não deu para dizer). */
const reconhecidas = new Map<string, FiguraReconhecivel | null>()

/** Os puzzles do acervo, dos mapas e de Meus puzzles, juntos. Só a aba à vista usa: escondida, nada disto é recalculado. */
export function useOsPuzzles(fichas: readonly FichaComMochila[]): PuzzlesDoAcervo {
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  const pastas = useAcervoDeItensStore((estado) => estado.pastas)
  const modelos = useMeusPuzzlesStore((estado) => estado.modelos)
  const outrosMapas = useAcervoDePuzzlesStore((estado) => estado.outrosMapas)
  // Arrastar uma ficha no mapa troca o mapa a cada quadro: a lista vem depois do gesto, sem o segurar.
  const map = useDeferredValue(useMapStore((estado) => estado.map))
  const cenas = useDeferredValue(useAdventureStore(useShallow(({ adventure, activeSceneId, cache }) => ({ adventure, activeSceneId, cache }))))
  const [figuras, setFiguras] = useState<ReadonlyMap<string, FiguraReconhecivel>>(asReconhecidas)

  useEffect(() => {
    void useMeusPuzzlesStore.getState().recarregar()
    void useAcervoDePuzzlesStore.getState().lerOutrosMapas()
  }, [])

  const mapas = useMemo((): MapaDosPuzzles[] => {
    const daMesa = [...sceneMaps(cenas, map)].map(([id, daCena]) => ({ id, nome: cenas.adventure?.scenes.find((cena) => cena.id === id)?.name ?? daCena.name, aqui: daCena === map, naMesa: true, map: daCena }))
    const abertos = new Set(daMesa.map((cena) => cena.map.id))
    return [...daMesa, ...outrosMapas.filter((outro) => !abertos.has(outro.id))]
  }, [cenas, map, outrosMapas])

  const puzzles = useMemo(
    () => puzzlesDoAcervo({ itens, pastaDasPecas: pastaDaPecaDePuzzle(pastas)?.id, mapas, fichas, modelos, figuras }),
    [itens, pastas, mapas, fichas, modelos, figuras],
  )
  useReconhecer(puzzles.orfaos, setFiguras)
  return puzzles
}

/** Também para o editor de puzzles, que dá às lâminas o mesmo nome desta aba. */
export function asReconhecidas(): ReadonlyMap<string, FiguraReconhecivel> {
  return new Map([...reconhecidas].flatMap(([conjunto, figura]) => (figura === null ? [] : [[conjunto, figura] as const])))
}

/** Olha as lâminas que não têm puzzle e diz que figura formam; o cartão troca o leque pela figura quando souber. */
function useReconhecer(orfaos: readonly CartaoDoPuzzle[], aoReconhecer: (figuras: ReadonlyMap<string, FiguraReconhecivel>) => void): void {
  const resolver = useImagemDaMesa()
  useEffect(() => {
    const aOlhar = orfaos.filter((orfao) => orfao.arte === null && orfao.id.startsWith('item_lamina_') && !reconhecidas.has(orfao.id))
    if (aOlhar.length === 0) return
    let saiu = false
    const olhar = async () => {
      for (const { id, pecas } of aOlhar) {
        const material = materialDasLaminas(pecas.flatMap(({ item }) => item ?? []))
        const urls = pecas.flatMap(({ item }) => resolver(item?.imagem ?? null) ?? [])
        // Sem a imagem (apagada da mídia) não há o que olhar: fica o leque.
        const figura = material === 'vidro' || material === 'ferro' ? await figuraDasLaminas(urls).catch(() => null) : null
        if (saiu) return
        reconhecidas.set(id, figura)
      }
      aoReconhecer(asReconhecidas())
    }
    void olhar()
    return () => {
      saiu = true
    }
  }, [orfaos, resolver, aoReconhecer])
}
