import { describe, expect, it } from 'vitest'
import { grupoInativo, type ToolVariantBindings } from '../components/ToolVariantMenu'
import { TOOL_VARIANTS } from '../lib/toolVariants'
import { buildWallFromDraft } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Wall } from '../types/map'
import { propsDaParedeNoPainel, type ContextoDaParedeNoPainel } from './propsDaParede'

/** "Parede interna" e "Ponta e canto" somem só quando a parede sai de pedra: `pixi/paredesDesenhadas.ts` não lê nenhum dos dois. */

const parede = (extra: Partial<Wall> = {}): Wall => ({ ...buildWallFromDraft('w', { x: 0, y: 0 }, { x: 64, y: 0 }), ...extra })

function emPedra(estiloVisual: MapData['estiloVisual'], selectedWall: Wall | null, extra: Partial<ContextoDaParedeNoPainel> = {}) {
  const map: MapData = { ...createEmptyMap('m', 'Mapa', 10, 10, 64), estiloVisual }
  return propsDaParedeNoPainel({
    map, selectedWall, doorKind: 'normal', doorMode: 'porta', wallKind: undefined, wallThickness: undefined, wallLineStyle: undefined,
    wallMaterial: 'castelo', wallAcabamento: 'linhas', wallFeitio: 'pedra', ...extra,
  }).wallStyle.emPedra
}

describe('emPedra', () => {
  it('a parede selecionada: pedra no Desenhado, e nunca em Linha, com textura ou noutro estilo', () => {
    expect(emPedra('desenhado', parede())).toBe(true)
    expect(emPedra('desenhado', parede({ feitio: 'linha' }))).toBe(false)
    expect(emPedra('desenhado', parede({ material: 'castelo' }))).toBe(false)
    expect(emPedra(undefined, parede())).toBe(false)
  })

  it('a próxima parede segue a escolha da ferramenta', () => {
    expect(emPedra('desenhado', null)).toBe(true)
    expect(emPedra('desenhado', null, { wallFeitio: 'linha' })).toBe(false)
    expect(emPedra('desenhado', null, { wallAcabamento: 'textura' })).toBe(false)
  })

  it('no cantinho da ferramenta Parede, o Tipo fica apagado com o motivo só com a pedra', () => {
    const entrada = TOOL_VARIANTS.wall
    const regra = entrada?.available === true ? entrada.groups.find((g) => g.storeKey === 'wallKind')?.inativoQuando : undefined
    if (regra === undefined) throw new Error('o Tipo de parede não diz quando não vale')
    const com = (feitio: string) =>
      ({ estiloDoMapa: { value: 'desenhado' }, wallFeitio: { value: feitio }, wallAcabamento: { value: 'linhas' } }) as unknown as ToolVariantBindings
    expect(grupoInativo(regra, com('pedra'))).toBe(true)
    expect(grupoInativo(regra, com('linha'))).toBe(false)
  })
})
