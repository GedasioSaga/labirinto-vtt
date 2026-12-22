/**
 * AS AÇÕES DO VISUAL NOVO (goal de 22/12/2026): cada uma é um passo do Ctrl+Z, repetir o mesmo valor não gasta passo, o arrasto
 * com a mesma chave é um passo só, e o que passa do limite não entra.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { COBERTURAS_DO_MAPA_NOVO } from '../regras/coberturas'
import type { MapData } from '../types/map'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

const { useMapStore } = await import('./mapStore')
const loja = () => useMapStore.getState()

const RETA = { door: null, blocksLight: true, blocksMove: true }
function mapaDeProva(): MapData {
  return {
    ...createEmptyMap('m1', 'Prova', 20, 20, 64),
    tokens: [{ id: 't1', characterId: null, name: 'Vigia', color: '#336699', x: 96, y: 96, size: 1, image: null }],
    props: [
      { id: 'p1', src: 'media/a.png', x: 200, y: 200, width: 64, height: 64, linkedMapPath: null, video: { midia: `midia:${'e'.repeat(64)}.webm` } },
      { id: 'p2', src: '', x: 400, y: 200, width: 64, height: 64, linkedMapPath: null, mobilia: 'mesa', locked: true },
    ],
    carimbos: [{ id: 'c1', tipo: 'pedras', x: 300, y: 300, tamanho: 64, giro: 0 }],
    walls: [
      { id: 'w1', ...RETA, x1: 0, y1: 0, x2: 128, y2: 0 },
      { id: 'porta', ...RETA, x1: 128, y1: 0, x2: 192, y2: 0, door: { kind: 'normal', open: false, locked: false, secret: false } },
      { id: 'w2', ...RETA, x1: 192, y1: 0, x2: 320, y2: 0 },
      { id: 'janela', ...RETA, x1: 0, y1: 640, x2: 128, y2: 640, janela: true },
    ],
    lights: [{ id: 'l1', x: 320, y: 320, radius: 200, color: '#ffcc88', intensity: 1 }],
  }
}

function comArea(map: MapData): MapData {
  const [canto, borda] = [512, 704]
  const points = [{ x: canto, y: canto }, { x: borda, y: canto }, { x: borda, y: borda }, { x: canto, y: borda }]
  return { ...map, regions: ['r1', 'r2'].map((id) => ({ id, points, tag: '', fillColor: '#445566', fillPattern: 'solid', data: {} })) }
}

describe('as ações do visual novo', () => {
  beforeEach(() => {
    useMapStore.setState({ map: comArea(mapaDeProva()), past: [], future: [], selection: [] })
  })

  it('cada ação é um passo que o Ctrl+Z desfaz inteiro, e repetir não gasta passo', () => {
    const acoes: Record<string, () => void> = {
      sombras: () => loja().mudarSombras({ pe: { largura: 0.8 } }),
      'altura do objeto': () => loja().definirAlturaDaSombra({ tipo: 'objeto', id: 'p1' }, 2.5),
      'altura do carimbo': () => loja().definirAlturaDaSombra({ tipo: 'carimbo', id: 'c1' }, 0),
      'altura da parede': () => loja().definirAlturaDaSombra({ tipo: 'parede', id: 'w1' }, 1.25),
      'luz viva': () => loja().setLuzViva({ realce: { ligado: true, valor: 40 } }),
      'janela de perto': () => loja().setJanelaDePerto('janela', 3.5),
      bordas: () => loja().definirBordas({ beira: { ligado: true, valor: 70, folhas: false } }),
      'borda da textura': () => loja().definirBordaDaTextura('grama', 'quebrada'),
      coberturas: () => loja().mudarCoberturas({ telhado: { ligado: true, forca: 85 } }),
      video: () => loja().mudarVideoDoObjeto('p1', { opacidade: 0.5 }),
      'fundo do jogador': () => loja().definirFundoDoJogador(true),
      movimento: () => loja().mudarMovimentoDaFicha('t1', { jeito: 'voar', altura: 3 }),
      custo: () => loja().mudarCustoDaArea('r1', 2.5),
      'efeitos nas fichas': () => loja().mudarEfeitosNasFichas({ visao: true, luz: false }),
      'visual das fichas': () => loja().mudarVisualDasFichas({ ligado: true, moldura: 'ferro', grossura: 120 }),
      moldura: () => loja().setTokenMoldura('t1', { id: 'ouro' }),
      golpes: () => loja().mudarGolpesDaCena({ quais: 'todos', tamanho: 3 }),
    }
    const erradas: string[] = []
    for (const [nome, agir] of Object.entries(acoes)) {
      const antes = loja().map
      const passos = loja().past.length
      agir()
      const depois = loja().map
      if (depois === antes || loja().past.length !== passos + 1) erradas.push(`${nome}: não é um passo`)
      agir()
      if (loja().past.length !== passos + 1) erradas.push(`${nome}: repetir gastou passo`)
      loja().undo()
      if (JSON.stringify(loja().map) !== JSON.stringify(antes)) erradas.push(`${nome}: o Ctrl+Z não voltou`)
      loja().redo()
    }
    expect(erradas).toEqual([])
    const { map } = loja()
    // A parede partida pela porta muda inteira, e o primeiro custo liga o terreno no mesmo passo.
    expect(map.walls.map((w) => w.alturaDaSombra)).toEqual([1.25, 1.25, 1.25, undefined])
    expect([map.regions[0]?.custoDeAndar, map.movement?.terreno, map.efeitosNasFichas]).toEqual([2.5, {}, { visao: true }])
  })

  it('o arrasto com a mesma chave é um passo só; os limites seguram; a peça travada e a 4ª área não entram', () => {
    for (const valor of [10, 20, 30]) loja().setLuzViva({ brilho: { ligado: true, valor } }, 'brilho')
    expect([loja().past.length, loja().map.luzViva?.brilho?.valor]).toEqual([1, 30])
    loja().setLuzVivaLive({ brilho: { ligado: true, valor: 45 } })
    loja().updateLightFormaLive('l1', { cone: 60, giro: 90 })
    expect([loja().past.length, loja().map.lights[0]?.forma], 'as Live não gravam passo').toEqual([1, { cone: 60, giro: 90 }])
    loja().updateLightFormaLive('l1', {})
    expect(loja().map.lights[0]).not.toHaveProperty('forma')

    loja().mudarCustoDaArea('r1', 99)
    expect(loja().map.regions[0]?.custoDeAndar).toBe(5)
    loja().setMovementRules({})
    loja().mudarCustoDaArea('r2', 2)
    expect(loja().map.movement?.terreno, 'quem desligou o terreno não o vê voltar').toBeUndefined()

    const nuvem = loja().porAreaNaFicha('t1', { nome: 'Nuvem' })
    if (nuvem === null) throw new Error('a área nasceu')
    loja().ligarAreaDaFicha('t1', nuvem, false)
    expect(loja().map.tokens[0]?.areas).toMatchObject([{ id: nuvem, nome: 'Nuvem', desligada: true }])
    loja().porAreaNaFicha('t1')
    loja().porAreaNaFicha('t1')
    const passos = loja().past.length
    expect(loja().porAreaNaFicha('t1')).toBeNull()
    loja().mudarAreaDaFicha('t1', nuvem, { cor: 'azul' })
    loja().definirAlturaDaSombra({ tipo: 'objeto', id: 'p2' }, 3)
    loja().setJanelaDePerto('w1', 3)
    loja().definirBordaDaTextura('grama', null)
    expect(loja().past.length, 'nada disso muda o mapa').toBe(passos)
    for (const area of loja().map.tokens[0]?.areas ?? []) loja().tirarAreaDaFicha('t1', area.id)
    expect(loja().map.tokens[0]).not.toHaveProperty('areas')
  })

  it('"Ligar o visual novo" é um passo só, e repetir não gasta outro; o que ainda é das frentes não muda nada', () => {
    const { map } = loja()
    const pedido = { salaId: 'r1', estado: 'queimada', forca: 1, vez: 1, sujeira: true, sumir: true } as const // as const: 'queimada' é `NomeDoEstado`
    expect(loja().mudarEstadoDaSala(pedido, 'estado:r1:1')).toBe('nada')
    expect(loja().arrumarDeNovo('r1')).toBe(false)
    expect(loja().porConjunto({ id: 'k', nome: 'K', criadoEm: '', largura: 1, altura: 1, pecas: [] }, [{ x: 0, y: 0 }], { giro: 0, variar: false })).toBe(0)
    expect([loja().map === map, loja().past.length]).toEqual([true, 0])
    useMapStore.setState({ map: { ...map, lockedLayers: ['objetos'] } })
    expect(loja().mudarEstadoDaSala(pedido, 'estado:r1:2')).toBe('recusado')

    loja().ligarVisualNovo()
    loja().ligarVisualNovo()
    expect([loja().map.coberturas, loja().past.length]).toEqual([COBERTURAS_DO_MAPA_NOVO, 1])
  })
})
