/**
 * A FUMAÇA DO QUE QUEIMA (30/12/2026): o gráfico do movimento, amostrado a cada 0,1 s sem pintar nada. É uma coluna que nasce no rasgo, vai para
 * onde o vento da ficha manda, cresce e se desfaz; com "menos movimento", a mesma coluna parada. A chaminé continua com o fio claro dela.
 */
import { describe, expect, it } from 'vitest'
import { comAparenciaDoMovel } from '../../lib/doMobilia/mudancasDoMovel'
import { criarMovel } from '../../lib/mobilia'
import type { MudancaDosEfeitos } from '../../lib/mobilia/efeitosDaPeca'
import { movelQueMexe, vaporDoMovel } from '../../texturas/meioTermo/moveis/pecasQueMexem'
import type { TipoMobilia } from '../../types/map'
import type { ModuloDoRaster } from '../drawPropSilhouettes'
import { aplicarPoseDoMovel, criarMovelQueMexe, montarPecas, type MovelQueMexeNoPalco } from '../pecasQueMexem'

const SEM_IMAGENS = {
  movelQueMexe,
  vaporDoMovel,
  desvioDaSombraDaPeca: () => null,
  subidaDoVaporNaTresQuartos: () => 0,
  rasterDosMoveis: () => ({ abrirPassada: () => {}, fecharPassada: () => {}, imagemParaDesenhar: () => null, soltarDono: () => {}, marcarColada: () => {} }),
} as unknown as ModuloDoRaster

function noPalco(tipo: TipoMobilia, versao: string | undefined, efeitos: MudancaDosEfeitos = {}): MovelQueMexeNoPalco {
  const peca = { ...criarMovel(tipo, { x: 0, y: 0 }, 50, tipo), ...(versao === undefined ? {} : { mobiliaVersao: versao }) }
  const movel = criarMovelQueMexe(comAparenciaDoMovel(peca, { efeitos }), { cameraScale: 1 }, 0)
  montarPecas(movel, SEM_IMAGENS)
  return movel
}

/** Os bafos à vista no instante `t`, do mais perto ao mais longe do rasgo. */
function bafos(movel: MovelQueMexeNoPalco, t: number, parada = false) {
  aplicarPoseDoMovel(movel, t, parada)
  return (movel.vapor?.nuvens ?? [])
    .map(({ x, y, alpha, scale, tint }) => ({ x, y, alpha, tamanho: scale.x, claro: Number(tint) & 0xff, longe: Math.hypot(x, y) }))
    .filter(({ alpha }) => alpha > 0.03)
    .sort((a, b) => a.longe - b.longe)
}
const media = (n: readonly number[]): number => n.reduce((a, b) => a + b, 0) / n.length

describe('a fumaça dos destroços', () => {
  it('é uma coluna de vários bafos que cresce, clareia e vai para onde a ficha manda; parada, continua inteira', () => {
    const [norte, oeste] = (['N', 'O'] as const).map((vento) => noPalco('dirigivelDeGuerra', 'destruido', { fumaca: { vento } }))
    for (let t = 0; t < 9000; t += 100) {
      const coluna = bafos(norte, t)
      expect(coluna.length, `bafos à vista aos ${t} ms`).toBeGreaterThanOrEqual(6)
      const [perto, longe] = [coluna.slice(0, 3), coluna.slice(-3)]
      expect(media(longe.map((b) => b.tamanho)), `cresce, aos ${t} ms`).toBeGreaterThan(1.25 * media(perto.map((b) => b.tamanho)))
      expect(media(longe.map((b) => b.claro)), `clareia, aos ${t} ms`).toBeGreaterThan(media(perto.map((b) => b.claro)))
      expect(Math.abs(media(longe.map((b) => b.x))), `norte, aos ${t} ms`).toBeLessThan(-media(longe.map((b) => b.y)))
      expect(media(bafos(oeste, t).slice(-3).map((b) => b.x)), `oeste, aos ${t} ms`).toBeLessThan(0)
    }
    const quieta = bafos(norte, 0, true)
    expect(quieta.length).toBeGreaterThanOrEqual(6)
    expect(bafos(norte, 3300, true)).toEqual(quieta)
    // A chaminé de sempre: dois bafos claros.
    expect(noPalco('caldeiraAVapor', undefined).vapor?.nuvens).toHaveLength(2)
  })
})
