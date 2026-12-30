/**
 * A CAVERNA NO CAMINHO DA CIDADE PRONTA (P35): o que o mestre cavou no térreo, com a rocha em volta, segura casa, rua, muro e campo
 * como uma sala dele. Só a obra pergunta por isto: no bairro contornado à mão, foi ele que escolheu o lugar. Pura.
 */
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData } from '../../../types/map'
import { CELULAS, LADO_DO_BLOCO, SEM, lerBlocos, lugarDoBloco } from '../../caverna/malha'
import type { Ponto } from '../contas'
import { cenaDoMapa } from '../noMapa'
import type { CenaDaCidade } from '../terreno'

/** As corridas de uma linha do bloco em que há caverna: de, até. */
function corridas(celulas: Uint8Array, j: number): [number, number][] {
  const achadas: [number, number][] = []
  let de = -1
  for (let i = 0; i <= LADO_DO_BLOCO; i += 1) {
    const ha = i < LADO_DO_BLOCO && celulas[j * LADO_DO_BLOCO + i] !== SEM
    if (ha && de < 0) de = i
    if (ha || de < 0) continue
    achadas.push([de, i])
    de = -1
  }
  return achadas
}

/** A caverna do térreo em retângulos, em casas da cidade: a corrida que se repete na linha de baixo é o mesmo. */
function retangulosDaCaverna({ cavernas }: Pick<MapData, 'cavernas'>, grade: number): Ponto[][] {
  const caverna = cavernas?.find((c) => pisoDe(c) === 0)
  if (caverna === undefined) return []
  const lado = caverna.grade / CELULAS / grade
  const feitos: Ponto[][] = []
  for (const { bloco, celulas } of lerBlocos(caverna.blocos).blocos.values()) {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const fechar = ([de, ate]: readonly [number, number], j0: number, j1: number): void => {
      const [x0, x1] = [de, ate].map((i) => (coluna * LADO_DO_BLOCO + i) * lado)
      const [y0, y1] = [j0, j1].map((j) => (linha * LADO_DO_BLOCO + j) * lado)
      feitos.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
    }
    let abertos = new Map<string, { readonly corrida: readonly [number, number]; readonly desde: number }>()
    for (let j = 0; j <= LADO_DO_BLOCO; j += 1) {
      const daLinha = new Map((j < LADO_DO_BLOCO ? corridas(celulas, j) : []).map((c) => [c.join(), c]))
      for (const [chave, { corrida, desde }] of abertos) if (!daLinha.has(chave)) fechar(corrida, desde, j)
      abertos = new Map([...daLinha].map(([chave, corrida]) => [chave, abertos.get(chave) ?? { corrida, desde: j }]))
    }
  }
  return feitos
}

/** A cena em que a obra começa: a do mapa, com a caverna do mestre entre o que ela não cobre. */
export function cenaDaObra(map: MapData): CenaDaCidade {
  const cena = cenaDoMapa(map)
  const daCaverna = retangulosDaCaverna(map, cena.grade)
  return daCaverna.length === 0 ? cena : { ...cena, barrado: { ...cena.barrado, areas: [...cena.barrado.areas, ...daCaverna.map((p) => ({ p }))] } }
}
