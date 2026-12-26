import type { MapData, Pin, PinDestination, Token } from '../../types/map'
import { comPiso, pisoDe } from '../pisos'

/**
 * OS PINOS PRESOS ATRAVESSAM COM A FICHA (veículos, V1, 26/12/2026). O pino preso (`Pin.presoA`, `lib/pinAttach.ts`) já
 * andava com ela dentro da cena; na travessia ele ficava na cena de antes, e a porta do navio levava ao porto de onde ele
 * saiu. Aqui moram as três contas, puras: quais pinos vão e onde chegam; tirar da cena de onde saem; pôr na cena aonde
 * chegam. E a quarta, que vale para a aventura inteira: todo pino que levava ao que viajou passa a levar à cena nova.
 */

/** Os pinos presos em `saem[i]`, no ponto em que chegam com `chegam[i]`: o mesmo afastamento e o piso de quem chega. */
export function pinosQueVaoJunto(map: MapData, saem: readonly Token[], chegam: readonly Token[]): Pin[] {
  if (!map.pins.some((p) => p.presoA !== undefined)) return []
  return saem.flatMap((antes, i) => {
    const depois = chegam[i]
    if (depois === undefined) return []
    return map.pins.filter((p) => p.presoA === antes.id).map((p) => comPiso({ ...p, x: p.x + depois.x - antes.x, y: p.y + depois.y - antes.y }, pisoDe(depois)))
  })
}

/**
 * A cena sem os pinos que foram. Num passo do desfazer em que OUTRO pino estava preso a quem viajou (o mestre o soltou
 * depois), ele fica onde estava, solto: tirá-lo apagaria o trabalho do mestre, e preso ele apontaria para quem não está.
 */
export function semOsPinosQueForam(map: MapData, pinIds: ReadonlySet<string>, fichas: ReadonlySet<string>): MapData {
  if (!map.pins.some((p) => pinIds.has(p.id) || (p.presoA !== undefined && fichas.has(p.presoA)))) return map
  return {
    ...map,
    pins: map.pins.flatMap((p) => {
      if (pinIds.has(p.id)) return []
      if (p.presoA === undefined || !fichas.has(p.presoA)) return [p]
      const { presoA: _solto, ...resto } = p
      return [resto]
    }),
  }
}

/** De onde e para onde os pinos foram, e o id de cada um lá (o mesmo, salvo id já ocupado no destino). */
export interface ViagemDosPinos {
  de: string
  para: string
  /** Id de antes para id na cena nova. */
  ids: ReadonlyMap<string, string>
}

/**
 * O mapa com todo destino que levava a um pino que viajou levando à cena nova: é o que mantém a saída do mapa de dentro
 * apontada para onde o veículo está. Vale para QUALQUER cena da aventura e para todo passo do desfazer dela, inclusive as
 * duas da viagem. O MESMO mapa quando nenhum pino levava a eles.
 */
export function comDestinosAcertados(map: MapData, viagem: ViagemDosPinos): MapData {
  if (viagem.ids.size === 0) return map
  const novo = (destino: PinDestination): PinDestination => {
    const id = destino.sceneId === viagem.de ? viagem.ids.get(destino.pinId) : undefined
    return id === undefined ? destino : { sceneId: viagem.para, pinId: id }
  }
  let mudou = false
  const pins = map.pins.map((pin) => {
    const destino = pin.destino ? novo(pin.destino) : pin.destino
    const saidas = pin.saidas?.map((saida) => {
      const acertado = novo(saida.destino)
      return acertado === saida.destino ? saida : { ...saida, destino: acertado }
    })
    const mesmasSaidas = saidas === undefined || saidas.every((saida, i) => saida === pin.saidas?.[i])
    if (destino === pin.destino && mesmasSaidas) return pin
    mudou = true
    return { ...pin, destino, ...(mesmasSaidas ? {} : { saidas }) }
  })
  return mudou ? { ...map, pins } : map
}
