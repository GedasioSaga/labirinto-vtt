import type { Agua, DoorState, MapData, Pin, Wall } from '../types/map'
import { nomeDaAgua } from './agua/dados'
import { comPassagensReveladas } from '../regras/passagemQueAbre'
import { pisoDe } from './pisoDaEntidade'

/**
 * ALAVANCA — regras puras, compartilhadas pelo host (validar o "Puxar" do
 * jogador), pelo painel do mestre (ligar e acionar) e pelo disco. Sem DOM,
 * sem store.
 *
 * A alavanca guarda só QUAL porta ela move (`Pin.portaLigada`), nunca o estado:
 * o estado é o da própria porta, e quem aciona inverte `door.open`. Assim a
 * porta aberta à mão pelo mestre e a aberta pela alavanca são a mesma porta.
 * Porta trancada não se move pela alavanca — trancada é decisão do mestre, e
 * a colisão (`lib/collision.ts`) nem deixaria passar uma porta aberta e trancada.
 */

/** Parede com porta, com o `door` já estreitado para não nulo. */
export type DoorWall = Wall & { door: DoorState }

function hasDoor(wall: Wall): wall is DoorWall {
  return wall.door !== null
}

/**
 * A porta que a alavanca move (ou que o MINIGAME abre quando todos passam), com
 * o estado de agora. `null` = pino de outro tipo, solto ou de porta apagada.
 */
export function linkedDoorOf(map: Pick<MapData, 'walls'>, pin: Pin): DoorWall | null {
  if ((pin.kind !== 'alavanca' && pin.kind !== 'minigame') || pin.portaLigada === undefined) return null
  const wall = map.walls.find((w) => w.id === pin.portaLigada)
  return wall !== undefined && hasDoor(wall) ? wall : null
}

/**
 * ALAVANCA LIGADA A UMA ÁGUA (pedido de 08/12/2026, "vou envolver isso com
 * algumas válvulas"): a água cujo nível a alavanca troca. `null` = pino de
 * outro tipo, solto, ligado a uma porta ou a uma água apagada.
 */
export function aguaLigadaDe(map: Pick<MapData, 'aguas'>, pin: Pin): Agua | null {
  if (pin.kind !== 'alavanca' || pin.aguaLigada === undefined) return null
  return (map.aguas ?? []).find((a) => a.id === pin.aguaLigada) ?? null
}

/** O nível que a água ganha ao puxar: a Alta baixa, a Baixa sobe. */
export function nivelAoPuxar(agua: Pick<Agua, 'nivel'>): 'alta' | 'baixa' {
  return agua.nivel === 'alta' ? 'baixa' : 'alta'
}

/** O mapa com a água `aguaId` no nível pedido (a Baixa é o campo ausente). Água que não existe = o mesmo mapa. */
export function comNivelDaAgua(map: MapData, aguaId: string, nivel: 'alta' | 'baixa'): MapData {
  const agua = (map.aguas ?? []).find((a) => a.id === aguaId)
  if (agua === undefined || (agua.nivel === 'alta') === (nivel === 'alta')) return map
  const { nivel: _antes, ...semNivel } = agua
  const nova: Agua = nivel === 'alta' ? { ...semNivel, nivel: 'alta' } : semNivel
  return { ...map, aguas: (map.aguas ?? []).map((a) => (a.id === aguaId ? nova : a)) }
}

/**
 * O mestre aciona a alavanca `pinId` pelo painel: a porta ligada troca de
 * aberta para fechada (ou o contrário), e a água ligada troca de nível. Porta
 * trancada, alavanca solta ou pino inexistente devolvem o MESMO mapa — nada
 * muda, nada vai para o desfazer.
 */
export function pullLever(map: MapData, pinId: string): MapData {
  const pin = map.pins.find((p) => p.id === pinId)
  const agua = pin === undefined ? null : aguaLigadaDe(map, pin)
  if (agua !== null) return comNivelDaAgua(map, agua.id, nivelAoPuxar(agua))
  // Só a alavanca se puxa: a porta do minigame abre pela dança, nunca pelo "Acionar".
  const wall = pin === undefined || pin.kind !== 'alavanca' ? null : linkedDoorOf(map, pin)
  if (wall === null || wall.door.locked) return map
  // Sem `mapFactory.setWallDoor` de propósito: `mapFile` importa este módulo
  // e `mapFactory` importa `mapFile` — o ciclo. A normalização de lá
  // (aberta + trancada) não se aplica: porta trancada já saiu acima.
  const door: DoorState = { ...wall.door, open: !wall.door.open }
  return comPassagensReveladas(map, { ...map, walls: map.walls.map((w) => (w.id === wall.id ? { ...w, door } : w)) })
}

/**
 * Leitura do disco: só texto não vazio vale. O resto (número, objeto, texto
 * vazio de arquivo editado à mão) volta AUSENTE — a alavanca abre solta, em
 * vez de apontar para uma porta que não existe.
 */
export function readPinLeverDoor(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** Nome base de cada porta na lista "Abre a porta". */
export const LEVER_UNNAMED_DOOR = 'Porta'

export interface LeverDoorOption {
  id: string
  label: string
}

/**
 * As portas do mapa, na ordem dele, como a lista "Abre a porta" as mostra:
 * "Porta 2 · Cripta" quando a porta é da parede de uma Sala com nome, e só
 * "Porta 2" no resto. O número é a posição entre as portas: porta não tem
 * nome próprio, e a sala sozinha não separa duas portas da mesma sala.
 */
export function leverDoorOptions(map: Pick<MapData, 'walls' | 'regions'>): LeverDoorOption[] {
  const roomNames = new Map<string, string>()
  for (const region of map.regions) {
    const name = region.room?.name.trim() ?? ''
    if (name !== '') roomNames.set(region.id, name)
  }
  return map.walls.filter(hasDoor).map((wall, index) => {
    const base = `${LEVER_UNNAMED_DOOR} ${index + 1}`
    const room = wall.regionId === undefined ? undefined : roomNames.get(wall.regionId)
    return { id: wall.id, label: room === undefined ? base : `${base} · ${room}` }
  })
}

/**
 * O valor da lista "Liga a" de uma água: as portas usam o próprio id, as águas
 * ganham este prefixo (a lista é uma só, portas e depois águas).
 */
export const PREFIXO_DA_AGUA_NA_ALAVANCA = 'agua:'

/**
 * As águas do PISO DO PINO, na ordem do mapa, como a lista "Liga a" as mostra depois das portas ("Lago 1",
 * "Rio Grande"). O nome conta só as águas desse piso, como o painel da ferramenta Água (09/12/2026).
 */
export function leverWaterOptions(map: Pick<MapData, 'aguas'>, piso: number): LeverDoorOption[] {
  const aguas = (map.aguas ?? []).filter((agua) => pisoDe(agua) === piso)
  return aguas.map((agua) => ({ id: `${PREFIXO_DA_AGUA_NA_ALAVANCA}${agua.id}`, label: nomeDaAgua(agua, aguas) }))
}

/** O valor da lista "Liga a" para o pino: a porta, a água (com o prefixo) ou `null` (solta). */
export function ligacaoDaAlavanca(pin: Pick<Pin, 'portaLigada' | 'aguaLigada'>): string | null {
  if (pin.portaLigada !== undefined) return pin.portaLigada
  return pin.aguaLigada === undefined ? null : `${PREFIXO_DA_AGUA_NA_ALAVANCA}${pin.aguaLigada}`
}

/** A escolha da lista "Liga a" vira o pino: ligar a uma porta solta a água, e o contrário; `null` solta as duas. */
export function ligarAlavanca(valor: string | null): Pick<Pin, 'portaLigada' | 'aguaLigada'> {
  if (valor === null || valor === '') return { portaLigada: undefined, aguaLigada: undefined }
  if (valor.startsWith(PREFIXO_DA_AGUA_NA_ALAVANCA)) return { portaLigada: undefined, aguaLigada: valor.slice(PREFIXO_DA_AGUA_NA_ALAVANCA.length) }
  return { portaLigada: valor, aguaLigada: undefined }
}
