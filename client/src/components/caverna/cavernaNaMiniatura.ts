import { CELULAS, SEM, celulaEm, ehDaCaverna, lerBlocos, medidaDaMalha } from '../../regras/caverna/malha'
import { naSala, salasDaCaverna } from '../../regras/caverna/salas'
import { coresPorCodigo, tintaDaCaverna } from '../../texturas/caverna/cores'
import type { MapData } from '../../types/map'
import { emHex } from './corDaCaverna'

/** Mais que isto de colunas não se lê numa caixa de 200 px. */
const COLUNAS_NA_MINIATURA = 160
/** Na ordem dos códigos da malha. */
const CHAVES = ['caverna-abismo', 'caverna-fundo', 'caverna-chao', 'caverna-alto', 'caverna-mais-alto', 'caverna-rocha']

/** A caverna do mapa (já de um piso só) em manchas de cor para a miniatura da cena: cada fileira vira poucos retângulos. */
export function cavernaNaMiniatura(map: MapData): { readonly key: string; readonly d: string; readonly color: string }[] {
  const caverna = map.cavernas?.[0]
  if (caverna === undefined) return []
  const { grade, blocos, aparencia } = caverna
  const { L, A } = medidaDaMalha(map, grade)
  const leitura = lerBlocos(blocos)
  const salas = salasDaCaverna(map.regions, null, grade)
  const passo = Math.max(1, Math.ceil(L / COLUNAS_NA_MINIATURA))
  const lado = (grade / CELULAS) * passo
  const caminhos = CHAVES.map(() => '')
  for (let j = 0; j < A; j += passo) {
    let [de, atual] = [0, SEM]
    for (let i = 0; i <= L; i += passo) {
      const celula = i >= L || naSala(salas, i, j) ? SEM : celulaEm(leitura, i, j)
      if (celula === atual) continue
      if (ehDaCaverna(atual)) {
        const [x, y, w] = [(de / passo) * lado, (j / passo) * lado, ((i - de) / passo) * lado]
        caminhos[atual] += `M${x} ${y}h${w}v${lado}h${-w}z`
      }
      de = i
      atual = celula
    }
  }
  const cores = coresPorCodigo(tintaDaCaverna(aparencia))
  return CHAVES.map((key, codigo) => ({ key, d: caminhos[codigo], color: emHex(cores[codigo]) })).filter(({ d }) => d !== '')
}
