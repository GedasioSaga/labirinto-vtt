/**
 * A RÉGUA DA ZONA OCULTA: o que MORA nela e o que só passa por ela. O recorte (`zonaComoChao.ts`) decide por aqui o que a jogadora
 * recebe, e o passo dela (`escondidoDosJogadores.ts`), o que a segura: a mesma régua, para a tela e a resposta do mestre nunca
 * discordarem (27/12/2026).
 */
import type { Agua, MapData, RegionPoint } from '../../types/map'
import { pointInRing } from '../floorContour'
import { caminhoMoraEm } from '../penhasco'
import { mapaDoPiso, pisoDe } from '../pisos'
import { interiorSamples, mostly } from './amostras'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { formaNoLugar, type FormaNoLugar } from './formaNoLugar'
import { hasHiddenStretch, type ShapeOutline } from './pincelNoChao'

export type ZonasAtivas = ReturnType<typeof faseDasZonasOcultas>

export interface ReguaDaZona {
  /** O pincel de revelar pintou alguma célula de alguma delas. */
  pintada: boolean
  /** O ponto cai no anel de uma zona, pintado ou não. */
  noAnel: (p: RegionPoint) => boolean
  /** A forma mora na zona: a maioria das amostras lá dentro. Com pincel, pelo anel inteiro, se ainda sobra trecho escondido. */
  mora: (amostras: readonly RegionPoint[], contorno: () => ShapeOutline) => boolean
  /** A água mora na zona. A que só passa por ela é a de fora: vai inteira para a tela, e segura o passo lá dentro também. */
  aguaMora: (agua: Agua, grid: number) => boolean
  /** O que atravessa a zona ou acaba nela, na regra única dos lugares fechados. Com o pincel de revelar, quem corta é `mora`: `null`. */
  forma: (grid: number) => FormaNoLugar | null
}

export function reguaDaZona({ playerConcealZones, zones, inConcealZone: escondido, anyInConcealZone: algumEscondido }: ZonasAtivas): ReguaDaZona {
  const pintada = zones.some((zona) => zona.unveiled.size > 0)
  const noAnel = (p: RegionPoint): boolean =>
    zones.some((zona) => p.x >= zona.minX && p.x <= zona.maxX && p.y >= zona.minY && p.y <= zona.maxY && pointInRing(p, zona.ring))
  const mora: ReguaDaZona['mora'] = (amostras, contorno) => {
    if (!pintada) return algumEscondido(amostras) && mostly(amostras, escondido)
    return mostly(amostras, noAnel) && hasHiddenStretch(contorno(), escondido)
  }
  const forma: ReguaDaZona['forma'] = (grid) => (pintada ? null : formaNoLugar(playerConcealZones, escondido, grid, 0))
  return {
    pintada,
    noAnel,
    mora,
    forma,
    aguaMora: (agua, grid) =>
      !pintada
        ? forma(grid)?.agua(agua) === null
        : agua.tipo === 'rio'
          ? caminhoMoraEm({ id: agua.id, raio: agua.largura ?? grid, pontos: agua.pontos }, escondido)
          : mora(interiorSamples(agua.pontos, agua.pontos), () => ({ points: agua.pontos, closed: true })),
  }
}

/** As águas de `map` que moram numa zona oculta ativa do piso delas. A régua de cada piso só é montada se alguém perguntar. */
export function aguaMoraNaZona(map: MapData): (agua: Agua) => boolean {
  const porPiso = new Map<number, ReguaDaZona | null>()
  return (agua) => {
    const piso = pisoDe(agua)
    let regua = porPiso.get(piso)
    if (regua === undefined) {
      const zonas = faseDasZonasOcultas({ map: mapaDoPiso(map, piso), revealedToPlayer: () => false })
      regua = zonas.zones.length === 0 ? null : reguaDaZona(zonas)
      porPiso.set(piso, regua)
    }
    return regua !== null && regua.aguaMora(agua, map.grid)
  }
}
