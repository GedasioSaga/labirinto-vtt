import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { luzDoObjeto } from '../lib/luzDoFogo'
import { criarMovel } from '../lib/mobilia'
import { clareiaPeloEfeito, luzDosEfeitos } from '../lib/mobilia/efeitosDaPeca'
import { TIPOS_MOBILIA } from '../lib/mobilia/tipos'
import { versoesDoMovel } from '../lib/mobilia/versoes'
import { useMapStore } from '../stores/mapStore'
import type { Prop } from '../types/map'
import { MobiliaControls } from './MobiliaControls'

/**
 * UMA FORÇA SÓ NA MÁQUINA QUE CLAREIA (30/12/2026): a barra da fornalha, dos vidros ou da faísca já manda no claro da sala. A ficha não mostra
 * outra "Força da luz" ao lado dela, e a que chegar gravada não anula a da barra.
 */

const GRADE = 50
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const mapa = () => useMapStore.getState()
const noMapa = (id: string): Prop => {
  const prop = mapa().map.props.find((p) => p.id === id)
  if (prop === undefined) throw new Error(`sem ${id}`)
  return prop
}
const nada = (): void => {}
const ficha = (id: string): string[] => {
  act(() => root.render(<MobiliaControls parte="essencial" prop={noMapa(id)} onTipoChange={nada} onVistaChange={nada} onFormaChange={nada} onAparenciaChange={mapa().setAparenciaDoMovel} />))
  return [...container.querySelectorAll('label')].map((rotulo) => rotulo.textContent ?? '')
}

it('na máquina que clareia por um efeito, só a barra do efeito manda na força; a cor e o alcance continuam na ficha', () => {
  const maquinas = TIPOS_MOBILIA.filter(clareiaPeloEfeito)
  expect(maquinas).toEqual(expect.arrayContaining(['caldeiraDeFornalha', 'caldeiraAVapor', 'mesaDeComando', 'bobinaDeCobre', 'holofoteGiratorio']))
  for (const tipo of maquinas) {
    const nova = criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
    // Nenhuma versão acesa fica sem barra: escondida a da luz, tem de haver a do efeito.
    for (const versao of versoesDoMovel(tipo)?.opcoes ?? []) {
      const naVersao = { ...nova, mobiliaVersao: versao.id }
      if (luzDoObjeto(naVersao) !== null) expect.soft(luzDosEfeitos(naVersao), `${tipo}: ${versao.id}`).not.toBeNull()
    }
  }

  const caldeira = criarMovel('caldeiraDeFornalha', { x: 400, y: 400 }, GRADE, 'caldeira')
  const cheia = luzDoObjeto(caldeira)?.forca ?? 0
  useMapStore.setState({ map: { ...mapa().map, grid: GRADE, props: [caldeira] }, selection: [], past: [], future: [] })
  mapa().setAparenciaDoMovel('caldeira', { efeitos: { fornalha: { valor: 0.2 } } })
  const fraca = luzDoObjeto(noMapa('caldeira'))?.forca ?? 0
  expect(fraca).toBeLessThan(cheia)
  mapa().setAparenciaDoMovel('caldeira', { luz: { forca: 0.75, cor: '#ff8800' } })
  expect(noMapa('caldeira').luz).toEqual({ cor: '#ff8800' })
  expect(luzDoObjeto(noMapa('caldeira'))?.forca).toBeCloseTo(fraca, 6)

  const rotulos = ficha('caldeira')
  expect(rotulos.filter((r) => /Força d[ao] (luz|fogo)/.test(r))).toHaveLength(1)
  expect(rotulos.some((r) => r.includes('Alcance da luz'))).toBe(true)
})
