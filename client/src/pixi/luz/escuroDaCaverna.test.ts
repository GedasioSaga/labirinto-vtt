/**
 * A LUZ DA CAVERNA A QUALQUER HORA (30/12/2026): a caverna é escura de dia, à tarde e à noite, então a tocha que nasce nela acende inteira em
 * todas. A de fora continua seguindo a hora, e o que a de dentro derrama lá fora também.
 */
import { Container, Graphics, Mesh, Sprite } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { AMBIENTE_PADRAO } from '../../lib/periodo'
import type { EscuroDaCaverna } from '../../regras/caverna/escuro'
import type { Light } from '../../types/map'
import { criarMapaDeLuz, tintaDoAmbiente, tintaDoPeriodo, type QuadroDoMapaDeLuz, type Tinta } from '../mapaDeLuz'

const CASA = 50
/** 20 x 10 casas; a caverna é a metade da esquerda. */
const [L, A] = [40, 20]
const dentro = Uint8Array.from({ length: L * A }, (_, q) => (q % L < L / 2 ? 1 : 0))
const ESCURO: EscuroDaCaverna = { celulas: { L, A, grade: CASA, dentro, valor: dentro.map((v) => v * 255) }, forca: 0.45, cor: '#141a28' }
const NA_CAVERNA = { x: 5 * CASA, y: 5 * CASA }
const LA_FORA = { x: 15 * CASA, y: 5 * CASA }

const TARDE = tintaDoPeriodo('tarde', AMBIENTE_PADRAO.tarde, 1)
/** O tema Tocha numa cena de dia, e o começo da tarde pelo calendário: a tinta quase branca e as luzes de fora quase nada. */
const TEMA_TOCHA = tintaDoAmbiente('dia', { cor: '#d9742c', forca: 0.65, fatorDaLuz: 0.3 }, 1)
const COMECO_DA_TARDE = tintaDoAmbiente('dia', { cor: '#f2c08a', forca: 0.05, fatorDaLuz: 0.015 }, 1)
const NOITE = tintaDoPeriodo('noite', AMBIENTE_PADRAO.noite, 1)

const todos = (no: Container): Container[] => [no, ...no.children.flatMap(todos)]

/** Tudo o que o mapa de luz desenhou no quadro, na ordem em que vai à placa. */
function desenhado(over: Partial<QuadroDoMapaDeLuz>): Container[] {
  const palcos: Container[] = []
  const mapa = criarMapaDeLuz({ render: ({ container }) => void palcos.push(container) })
  mapa.atualizar({
    tinta: null,
    escuro: ESCURO,
    revisao: 1,
    luzes: () => [],
    obstaculos: () => [],
    mapa: { largura: 20 * CASA, altura: 10 * CASA },
    vista: { x: 0, y: 0, escala: 1, largura: 20 * CASA, altura: 10 * CASA },
    fichas: [],
    casa: CASA,
    ...over,
  })
  return palcos.flatMap(todos)
}

/** Um lampião aceso neste lugar: a força do claro dele e, antes e depois dele na folha, quanto o apagador tira. */
function lampiao(onde: { x: number; y: number }, tinta: Tinta | null): { forca: number | null; apagaDepois: number } {
  const nos = desenhado({ tinta, fogos: [{ id: 'lampiao', ...onde, width: 40, height: 40, mobilia: 'lampiaoDeMineiro' }] })
  const claro = nos.findIndex((no) => no instanceof Graphics && no.blendMode === 'add' && no.alpha < 1)
  const apagador = nos.findIndex((no) => no instanceof Sprite && no.blendMode === 'erase' && no.visible)
  return { forca: claro < 0 ? null : nos[claro].alpha, apagaDepois: claro >= 0 && apagador > claro ? nos[apagador].alpha : 0 }
}

describe('a luz própria da caverna escura', () => {
  it('acende inteira de dia, à tarde, no tema e no começo da tarde do calendário; a de fora segue a hora, e o derrame também', () => {
    const { forca } = lampiao(NA_CAVERNA, NOITE)
    if (forca === null) throw new Error('o lampião não acendeu à noite')
    for (const [quando, tinta] of [['dia', null], ['tarde', TARDE], ['tema', TEMA_TOCHA], ['calendário', COMECO_DA_TARDE], ['noite', NOITE]] as const) {
      const fator = tinta?.fatorDaLuz ?? 0
      const deDentro = lampiao(NA_CAVERNA, tinta)
      expect.soft(deDentro.forca, quando).toBeCloseTo(forca, 5)
      expect.soft(deDentro.apagaDepois, quando).toBeCloseTo(1 - fator, 5)
      const deFora = lampiao(LA_FORA, tinta)
      if (fator === 0) expect.soft(deFora.forca, quando).toBeNull()
      else expect.soft(deFora.forca, quando).toBeCloseTo(forca * fator, 5)
      expect.soft(deFora.apagaDepois, quando).toBe(0)
    }
  })

  it('de dia, a lava perto da boca não tinge o chão de fora: a cor dela entra antes de o lado de fora voltar ao branco', () => {
    const lava: Light = { id: 'lava', ...NA_CAVERNA, radius: 7 * CASA, color: '#ff8a3c', intensity: 0.85, ritmo: { tipo: 'brasa', velocidade: 'lenta', minimo: 72 } }
    const nos = desenhado({ luzes: () => [lava] })
    const filtro = nos.findIndex((no) => no instanceof Mesh && no.blendMode === 'multiply')
    const devolve = nos.findIndex((no) => no instanceof Sprite && no.visible && no.blendMode !== 'erase' && no.tint === 0xffffff && no.alpha === 1 && no.scale.x === CASA / 2)
    expect(filtro).toBeGreaterThanOrEqual(0)
    expect(devolve).toBeGreaterThan(filtro)
  })
})
