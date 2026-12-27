/**
 * O PALCO DO CANHÃO ANTES DO PRIMEIRO TIRO (27/12/2026): ele só é medido quando desenha. Sem lugar próprio na folha, um canvas solto
 * nasce embaixo do mapa, com os 150 px de altura de fábrica, e o editor ganhava essa sobra para rolar (a faixa preta).
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { PalcoDoCanhao } from './PalcoDoCanhao'

it('nasce no canto do mapa, e não embaixo dele', async () => {
  // O projeto não tem os tipos do Node: vem pelo `importActual`, como nos outros testes de CSS.
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const folha = document.createElement('style')
  folha.textContent = readFileSync('src/components/canhao/canhao.css', 'utf8')
  const mapa = document.createElement('canvas')
  mapa.id = 'mapa'
  const raiz = document.createElement('div')
  document.head.append(folha)
  document.body.append(mapa, raiz)
  const root = createRoot(raiz)
  act(() => root.render(<PalcoDoCanhao seletorDoMapa="#mapa" tiros={[]} grid={50} />))
  const palco = document.querySelector('.lb-canhao-palco')
  if (palco === null) throw new Error('sem o palco')
  const { position, top, left } = getComputedStyle(palco)
  expect({ position, top, left }).toEqual({ position: 'absolute', top: '0px', left: '0px' })
  act(() => root.unmount())
  for (const el of [folha, mapa, raiz]) el.remove()
})
