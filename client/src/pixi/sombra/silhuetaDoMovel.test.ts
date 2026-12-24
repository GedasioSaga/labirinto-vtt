import { expect, it } from 'vitest'
import { criarMovel, ROTULO_MOBILIA } from '../../lib/mobilia'
import { ehMovelDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { VERSOES_DO_MOVEL } from '../../lib/mobilia/versoes'
import type { Prop, TipoMobilia } from '../../types/map'
import { silhuetaDoMovel } from './silhuetaDoMovel'

/** Quanto a silhueta pode passar da pegada: a lápide em pé, a maior delas, tem 1,36 vez a altura da dela. */
const FOLGA = 1.4
const CASA = 64

/** Quantas vezes o lado da pegada a silhueta tem, no pior dos dois lados. */
function tamanhoDaSilhueta(prop: Prop): number {
  const silhueta = silhuetaDoMovel(prop)
  if (silhueta === null || silhueta === 'esperando') return 0
  const pontos = silhueta.flat()
  const lado = (v: readonly number[]): number => Math.max(...v) - Math.min(...v)
  return Math.max(lado(pontos.map((p) => p.x)) / prop.width, lado(pontos.map((p) => p.y)) / prop.height)
}

/**
 * O brilho do lampião mora na textura (10% de força, 5 vezes a largura dele), e era lido como corpo: todo lampião fazia uma
 * mancha escura de 2 casas, de dia (24/12/2026). A sombra que o desenho pinta no chão entrava do mesmo jeito.
 */
it('o brilho e a sombra pintados em volta do móvel não fazem sombra, em nenhum tipo do catálogo', () => {
  const tipos = (Object.keys(ROTULO_MOBILIA) as TipoMobilia[]).filter((tipo) => !ehMovelDeImagem(tipo)) // as: as chaves da tabela são os tipos
  const doLampiao = VERSOES_DO_MOVEL.lampiao?.opcoes.map((o) => o.id) ?? []
  const moveis = [...tipos.map((tipo) => criarMovel(tipo, { x: 0, y: 0 }, CASA, tipo)), ...doLampiao.map((versao): Prop => ({ ...criarMovel('lampiao', { x: 0, y: 0 }, CASA, versao), mobiliaVersao: versao }))]
  const grandes = moveis.filter((m) => tamanhoDaSilhueta(m) > FOLGA).map((m) => `${m.mobilia} ${m.mobiliaVersao ?? ''}`.trim())
  expect(moveis.length).toBeGreaterThan(500)
  expect(grandes).toEqual([])
  // E o corpo continua lá.
  expect(tamanhoDaSilhueta(criarMovel('lampiao', { x: 0, y: 0 }, CASA, 'a'))).toBeGreaterThan(0.8)
}, 60_000)
