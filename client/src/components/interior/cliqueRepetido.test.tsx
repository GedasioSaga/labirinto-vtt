import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ehMovelDoChao, ficaEmCima } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { AJUSTES_PADRAO } from '../../regras/interior/meusArranjos'
import { retangulo, salaDeProva } from '../../regras/interior/salasDeProva.fixture'
import { useMapStore } from '../../stores/mapStore'
import { lembrarEscolha } from './escolhaLembrada'
import { EscolhaDoInterior } from './EscolhaDoInterior'
import { QUANTIDADES } from './rotulosDoInterior'

// CLICAR DE NOVO (24/12/2026, conferência do item 17): o cartão do modelo aberto repetia a mesma sala a cada clique. As
// quatro versões desta cozinha dão a mesma sala na mesma vez, e a cela só tem uma versão: são os dois piores casos.

const PROVA = salaDeProva({ nome: 'prova', pontos: retangulo(5, 9), portas: [{ aresta: 0, casa: 2 }] })

/** Os móveis de pé da sala: o tipo, o lugar e o giro de cada um. */
const salaDeAgora = (): string =>
  useMapStore
    .getState()
    .map.props.filter((p) => !ehMovelDoChao(p.mobilia) && !ficaEmCima(p))
    .map((p) => `${p.mobilia}@${Math.round(p.x)},${Math.round(p.y)}:${p.rotation ?? 0}`)
    .sort()
    .join('|')

describe('Mobiliar: clicar de novo no mesmo cartão', () => {
  let raiz: Root | null = null
  // O jsdom não rola a tela, e a lista de versões rola até a marcada.
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => undefined
  })
  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.replaceChildren()
  })

  it('dá outra sala a cada clique, na Pouca, na Média e na Muita', () => {
    for (const quantidade of QUANTIDADES)
      for (const nome of ['Cozinha', 'Cela']) {
        lembrarEscolha({ epoca: 'medieval', padrao: 'medio', ajustes: { ...AJUSTES_PADRAO, quantidade } })
        act(() => useMapStore.getState().loadMap({ ...createEmptyMap('m-prova', 'Prova', 20, 20, 64), ...PROVA.mapa }))
        const caixa = document.body.appendChild(document.createElement('div'))
        raiz = createRoot(caixa)
        act(() => raiz?.render(<EscolhaDoInterior salaId={PROVA.salaId} onFechar={() => undefined} />))
        const salas = ['']
        for (let clique = 1; clique <= 6; clique += 1) {
          act(() => caixa.querySelector<HTMLButtonElement>(`[role="radio"][aria-label="${nome}"]`)?.click())
          expect(salaDeAgora(), `${nome} ${quantidade}, clique ${clique}`).not.toBe(salas[salas.length - 1])
          salas.push(salaDeAgora())
        }
        act(() => raiz?.unmount())
      }
    // 36 salas montadas: na máquina cheia passa dos 5 s do padrão.
  }, 60_000)
})
