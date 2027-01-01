/**
 * O FAROL DA PONTA DO QUEBRA-MAR: a cidade o pôs ali, e ele vai com a ponta quando o mestre a puxa. O objeto é do mapa que o worker lê; a luz
 * não é, e por isso se acerta depois, na página (`comALuzDoFarol`). O farol que o mestre pôs à mão não se mexe. Puro.
 */
import type { MapData, Prop } from '../../types/map'
import { comprimento, type Ponto } from '../cidade/contas'
import { idDaLuz, marcosDoMapa } from '../cidade/pronta/marDaObra'
import { linhaDaRua } from './lugares'
import type { Obra } from './tipos'

/** Até onde da ponta o farol ainda é dela, em casas. */
const NA_PONTA = 4

/** As duas pontas da obra e para onde cada uma aponta. */
function pontasDa(obra: Obra): readonly { readonly em: Ponto; readonly rumo: number }[] {
  const linha = linhaDaRua(obra)
  const ponta = ([x, y]: Ponto, [ax, ay]: Ponto): { readonly em: Ponto; readonly rumo: number } => ({ em: [x, y], rumo: Math.atan2(y - ay, x - ax) })
  return [ponta(linha[0], linha[1]), ponta(linha[linha.length - 1], linha[linha.length - 2])]
}

/** `mudadas` = o antes e o depois de cada obra que o gesto mudou; sem depois, ela saiu, e o farol vai embora com ela. */
export function comOsFaroisNaPonta(map: MapData, mudadas: readonly { readonly antes: Obra; readonly depois?: Obra }[]): MapData {
  const grade = map.cidade?.grade ?? map.grid
  const farois = mudadas.length === 0 ? [] : marcosDoMapa(map, grade).filter(({ marco }) => marco.tipo === 'farol')
  if (farois.length === 0) return map
  const novo = new Map<string, Ponto | null>()
  for (const { antes, depois } of mudadas) {
    if (antes.feitio !== 'quebramar') continue
    const [eram, sao] = [pontasDa(antes), depois === undefined ? null : pontasDa(depois)]
    for (const { id, marco } of farois) {
      const k = eram.findIndex(({ em }) => comprimento(em[0] - marco.x, em[1] - marco.y) <= NA_PONTA)
      if (k < 0) continue
      if (sao === null) novo.set(id, null)
      else {
        // O farol guarda o lugar que tinha em volta da ponta, virado com ela.
        const { em: [x, y], rumo } = eram[k]
        const giro = sao[k].rumo - rumo
        const [dx, dy] = [marco.x - x, marco.y - y]
        novo.set(id, [sao[k].em[0] + dx * Math.cos(giro) - dy * Math.sin(giro), sao[k].em[1] + dx * Math.sin(giro) + dy * Math.cos(giro)])
      }
    }
  }
  const noLugar = (prop: Prop): Prop[] => {
    const para = novo.get(prop.id)
    return para === undefined ? [prop] : para === null ? [] : [{ ...prop, x: Math.round(para[0] * grade * 10) / 10, y: Math.round(para[1] * grade * 10) / 10 }]
  }
  return novo.size === 0 ? map : { ...map, props: map.props.flatMap(noLugar) }
}

/** A luz de cada farol da cidade que andou ou saiu entre estes dois mapas. */
export function comALuzDoFarol(antes: MapData, depois: MapData): MapData {
  if (antes.props === depois.props) return depois
  const agora = new Map(depois.props.map((p) => [p.id, p]))
  const mudaram = new Map(marcosDoMapa(antes, antes.grid).flatMap(({ id, marco }) => {
    const [era, e] = [antes.props.find((p) => p.id === id), agora.get(id)]
    return marco.tipo !== 'farol' || era === undefined || (e !== undefined && e.x === era.x && e.y === era.y) ? [] : [[idDaLuz(id), e ?? null] as const] // as const: o par vira entrada do Map
  }))
  if (mudaram.size === 0) return depois
  return { ...depois, lights: depois.lights.flatMap((luz) => {
    const farol = mudaram.get(luz.id)
    return farol === undefined ? [luz] : farol === null ? [] : [{ ...luz, x: farol.x, y: farol.y }]
  }) }
}
