/**
 * DAS SALAS AO DESENHO, igual nas duas telas: o que o desenhista dos prédios recebe e em que camada cada telhado pousa. Quem chama
 * só diz quais salas aparecem e em que nó cada uma mora.
 */
import type { Container } from 'pixi.js'
import { corPadraoDoModelo } from '../../lib/telhado/paletas'
import { prediosDoMapa } from '../../regras/predio'
import { fachadaDeHoje, materialDoPredio, textoDaPlaca } from '../../regras/predioNaCena'
import { COR_DO_MATERIAL } from '../../texturas/fachada/pintarFachada'
import type { MapData, Region } from '../../types/map'
import { telhadoParaDesenhar, type TelhadoParaDesenhar } from '../telhadosRenderer'
import type { PredioParaDesenhar, PrediosRenderer } from './prediosRenderer'

export function prediosParaDesenhar(mapa: Pick<MapData, 'walls' | 'grid' | 'predios' | 'epoca'>, salas: readonly Region[], camadaDe: (sala: Region) => Container): PredioParaDesenhar[] {
  const porId = new Map(salas.map((s) => [s.id, s]))
  return prediosDoMapa({ ...mapa, regions: [...salas] }).flatMap((predio) => {
    const sala = porId.get(predio.salaId)
    const dado = sala?.room?.predio
    if (sala === undefined || dado === undefined) return []
    const material = materialDoPredio(dado, mapa.epoca)
    return [
      {
        predio,
        material,
        ...(fachadaDeHoje(dado, mapa.epoca) ? { moderna: true as const } : {}),
        corDaParede: dado.corDaParede ?? COR_DO_MATERIAL[material],
        placa: textoDaPlaca(sala),
        camada: camadaDe(sala),
      },
    ]
  })
}

/** O telhado da torre do templo tem o id da sala com isto no fim. */
const DA_TORRE = ':torre'

/** Os telhados da sala: o do prédio sobe para a camada dele (e o da torre junto); o da casa comum fica na `camadaComum`. */
export function telhadosDaSala(sala: Region, predios: Pick<PrediosRenderer, 'camadaDoTelhado' | 'camadaDaTorre'>, desenhados: readonly PredioParaDesenhar[], camadaComum: Container, grade: number): TelhadoParaDesenhar[] {
  const corpo = telhadoParaDesenhar(sala, predios.camadaDoTelhado(sala.id) ?? camadaComum)
  const camadaDaTorre = predios.camadaDaTorre(sala.id)
  const torre = desenhados.find((d) => d.predio.salaId === sala.id)?.predio.pecas.find((p) => p.tipo === 'torre')
  if (camadaDaTorre === null || torre === undefined) return [corpo]
  const [x0, y0, x1, y1] = [torre.x0 * grade, torre.y0 * grade, torre.x1 * grade, torre.y1 * grade]
  const points = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  return [corpo, { id: `${sala.id}${DA_TORRE}`, points, modelo: 'ardosia', cor: corPadraoDoModelo('ardosia'), camada: camadaDaTorre }]
}
