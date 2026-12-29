import { encostarPonta, pontasQueChegam, type PontaEncostada, type PontaQueCresce } from '../../../lib/encostarParede'
import { encostoDaMao, type EncostoDaClasse } from '../../../lib/encostoSemSegredo'
import type { RoomCorner } from '../../../lib/roomOps'
import { useMapStore } from '../../../stores/mapStore'
import type { Point } from '../../world'

/**
 * A SALA QUE MUDA DE FORMA ENCOSTA NA PAREDE (29/12/2026): puxar o vértice ou o canto dela deixava o mesmo vão que a ferramenta Parede
 * já fecha ao desenhar. Aqui, com a mesma régua (`lib/encostarParede.ts`): a ponta vai até a parede vizinha a até 1/3 de casa, e a
 * parede solta que para perto cresce até a Sala. As paredes da própria Sala ficam fora da conta: elas andam junto com a mão. O lado
 * sem parede não encosta em nada, nem chama ninguém. O Ctrl solta tudo, e quem o lê é o `mover.ts`.
 */

/** Diferença, em px, que ainda é o mesmo eixo. */
const MESMO_EIXO = 1e-6

const distancia = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

/** Um lado da Sala: as duas pontas dele e as paredes a que encosta. */
interface LadoDaSala {
  readonly de: Point
  readonly ate: Point
  readonly classe: EncostoDaClasse
}

/** Lê o mapa de agora uma vez por passo do arrasto. `null` no lado = ele não tem parede. */
function encostoDaSala(regionId: string): { casa: number; lado: (aresta: number, de: Point, ate: Point) => LadoDaSala | null } {
  const { map, pisoAtivo } = useMapStore.getState()
  const encosto = encostoDaMao(map, pisoAtivo, (w) => w.regionId === regionId)
  return {
    casa: encosto.casa,
    lado: (aresta, de, ate) => {
      const parede = map.walls.find((w) => w.regionId === regionId && w.regionEdgeIndex === aresta)
      if (parede === undefined) return null
      return { de, ate, classe: encosto.daClasse(encosto.escondida({ ...parede, x1: de.x, y1: de.y, x2: ate.x, y2: ate.y })) }
    },
  }
}

/** A mesma ponta que chega a dois lados cresce até o mais perto. */
function umaVezCada(chegam: readonly PontaQueCresce[]): PontaQueCresce[] {
  const porPonta = new Map<string, PontaQueCresce>()
  for (const chega of chegam) {
    const chave = `${chega.id}|${chega.ponta}`
    const outra = porPonta.get(chave)
    if (outra === undefined || distancia(chega.de, chega.ate) < distancia(outra.de, outra.ate)) porPonta.set(chave, chega)
  }
  return [...porPonta.values()]
}

/** O vértice puxado da Sala: vai até a parede vizinha pelo lado em que ela está mais perto. A Região sem Sala não encosta. */
export function verticeEncostado(regionId: string, indice: number, vertice: Point): PontaEncostada {
  const sala = useMapStore.getState().map.regions.find((r) => r.id === regionId)
  if (sala?.room === undefined || sala.points.length < 3) return { ate: vertice, vizinhas: [] }
  const total = sala.points.length
  const { casa, lado } = encostoDaSala(regionId)
  const anterior = (indice - 1 + total) % total
  const lados = [lado(anterior, sala.points[anterior], vertice), lado(indice, sala.points[(indice + 1) % total], vertice)].filter((l): l is LadoDaSala => l !== null)
  const encostar = (ponto: Point): PontaEncostada[] => lados.map(({ de, classe }) => encostarPonta(ponto, de, classe.paredes, casa, classe.mexe, classe.podeIr))
  const [maisPerto] = encostar(vertice)
    .map(({ ate }) => ate)
    .filter((ate) => distancia(ate, vertice) > 0 && lados.every(({ classe }) => classe.podeIr(vertice, ate)))
    .sort((a, b) => distancia(a, vertice) - distancia(b, vertice))
  const ate = maisPerto ?? vertice
  return { ate, vizinhas: umaVezCada(encostar(ate).flatMap(({ vizinhas }) => vizinhas)) }
}

/** O canto da Sala retangular reta: cada lado cresce só no eixo dele, senão ela deixaria de ser um retângulo. */
export function cantoEncostado(regionId: string, canto: RoomCorner, ponto: Point): Point {
  const sala = useMapStore.getState().map.regions.find((r) => r.id === regionId)
  if (sala === undefined || sala.points.length !== 4) return ponto
  const fixo = sala.points[(canto + 2) % 4]
  const { casa, lado } = encostoDaSala(regionId)
  // As arestas pares são deitadas (a de cima e a de baixo), as ímpares em pé: `buildRoomFromDraft`.
  const [deitada, emPe] = canto % 2 === 0 ? [canto, (canto + 3) % 4] : [(canto + 3) % 4, canto]
  const ladoDeitado = lado(deitada, { x: fixo.x, y: ponto.y }, ponto)
  const ladoEmPe = lado(emPe, { x: ponto.x, y: fixo.y }, ponto)
  const destino = (l: LadoDaSala | null): Point => (l === null ? ponto : encostarPonta(ponto, l.de, l.classe.paredes, casa, l.classe.mexe, l.classe.podeIr).ate)
  const naLargura = destino(ladoDeitado)
  const naAltura = destino(ladoEmPe)
  const ate = {
    x: Math.abs(naLargura.y - ponto.y) <= MESMO_EIXO ? naLargura.x : ponto.x,
    y: Math.abs(naAltura.x - ponto.x) <= MESMO_EIXO ? naAltura.y : ponto.y,
  }
  return [ladoDeitado, ladoEmPe].every((l) => l === null || l.classe.podeIr(ponto, ate)) ? ate : ponto
}

/** As paredes soltas que crescem até os dois lados do canto puxado, com a Sala já no lugar novo; serve também à girada. */
export function quemChegaAoCanto(regionId: string, canto: RoomCorner): PontaQueCresce[] {
  const sala = useMapStore.getState().map.regions.find((r) => r.id === regionId)
  if (sala === undefined || sala.points.length !== 4) return []
  const { casa, lado } = encostoDaSala(regionId)
  const lados = [(canto + 3) % 4, canto].flatMap((aresta) => lado(aresta, sala.points[aresta], sala.points[(aresta + 1) % 4]) ?? [])
  return umaVezCada(lados.flatMap(({ de, ate, classe }) => pontasQueChegam([[de, ate]], classe.paredes, casa, classe.mexe, classe.podeIr)))
}
