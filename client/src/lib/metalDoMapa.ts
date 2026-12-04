// O OBJETO METÁLICO DO MAPA (L7g, fila nº 14d (b), docs/design/laboratorio-de-mecanicas/PLANO.md §6 L7, "Ficou da L7f"): a
// etiqueta que o mestre liga na ficha do objeto ("Metálico") para o "Há metal ali?" do Passo de Tração achar metal na casa
// escolhida (a grade de ferro, o portão, a armadura de enfeite). Só o `true` é gravado; ausente = não é metal, e mapa de antes
// abre e salva igual. Fica só com o mestre: a conta do "há metal ali?" é do host, e a tela do jogador não precisa do campo.
import type { MapData, Prop } from '../types/map'

/** Uma casa da grade (coluna e linha). */
export interface CasaDeMetal {
  col: number
  row: number
}

/** Um objeto maior que isto (em casas por lado) é tratado como torto e não conta: nenhum objeto de mapa cobre tanto. */
const CASAS_POR_LADO_MAX = 200

export function objetoMetalico(prop: Pick<Prop, 'metalico'>): boolean {
  return prop.metalico === true
}

/** Liga ou desliga a etiqueta; sem mudança, o mesmo objeto. */
export function comMetalico(prop: Prop, metalico: boolean): Prop {
  if (objetoMetalico(prop) === metalico) return prop
  if (metalico) return { ...prop, metalico: true }
  const { metalico: _antes, ...resto } = prop
  return resto
}

export function comMetalicoNoMapa<M extends { props: readonly Prop[] }>(map: M, id: string, metalico: boolean): M {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined) return map
  const depois = comMetalico(antes, metalico)
  return depois === antes ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
}

/** Leitura do disco: o campo só fica quando é `true`; o resto some. Sem nada a consertar, o mesmo objeto. */
export function lerMetalico(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'metalico')) return prop
  const valor: unknown = prop.metalico
  if (valor === true) return prop
  const { metalico: _torto, ...resto } = prop
  return resto
}

/** As casas que um objeto cobre: a caixa dele (centro em x, y), girada, pela caixa reta em volta (folgada no giro torto). */
function casasDoObjeto(prop: Prop, grade: number): CasaDeMetal[] {
  const giro = ((prop.rotation ?? 0) * Math.PI) / 180
  const cos = Math.abs(Math.cos(giro))
  const sen = Math.abs(Math.sin(giro))
  const largura = prop.width * cos + prop.height * sen
  const altura = prop.width * sen + prop.height * cos
  // O meio-pixel tira o erro do seno de 90° (6e-17) que poria a borda na casa vizinha.
  const folga = 0.5
  const col0 = Math.floor((prop.x - largura / 2 + folga) / grade)
  const col1 = Math.floor((prop.x + largura / 2 - folga) / grade)
  const row0 = Math.floor((prop.y - altura / 2 + folga) / grade)
  const row1 = Math.floor((prop.y + altura / 2 - folga) / grade)
  if (col1 - col0 >= CASAS_POR_LADO_MAX || row1 - row0 >= CASAS_POR_LADO_MAX) return []
  const casas: CasaDeMetal[] = []
  for (let row = row0; row <= row1; row += 1) for (let col = col0; col <= col1; col += 1) casas.push({ col, row })
  return casas
}

/** As casas do mapa com metal: as que um objeto Metálico cobre, em ordem de objeto, linha e coluna, sem repetir. */
export function casasDeMetal(map: Pick<MapData, 'props' | 'grid'>): CasaDeMetal[] {
  if (!(map.grid > 0)) return []
  const vistas = new Set<string>()
  const casas: CasaDeMetal[] = []
  for (const prop of map.props) {
    if (!objetoMetalico(prop) || ![prop.x, prop.y, prop.width, prop.height].every(Number.isFinite)) continue
    for (const casa of casasDoObjeto(prop, map.grid)) {
      const chave = `${casa.col},${casa.row}`
      if (vistas.has(chave)) continue
      vistas.add(chave)
      casas.push(casa)
    }
  }
  return casas
}
