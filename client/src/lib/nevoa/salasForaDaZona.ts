/**
 * AS SALAS SEM A ZONA OCULTA: a que mora nela sai, a que só entra nela é cortada na borda, a que só passa fica inteira. Saiu de
 * `zonaComoChao.ts` em 27/12/2026: as paredes de uma Sala que saiu têm de sair com ela, na tela da jogadora e no que segura o
 * passo dela (`paredesForaDaZona.ts`), e as duas perguntam aqui.
 */
import type { Region, RegionPoint } from '../../types/map'
import { cellCenter } from '../concealBrush'
import { pointInRing, signedArea } from '../floorContour'
import { interiorSamples } from './amostras'
import { chaveDasZonas, cortesPorLista } from './cortesDaZona'
import { reguaDaZona, type ZonasAtivas } from './moraNaZona'
import { hasHiddenStretch } from './pincelNoChao'
import { regionOutsideZones, type ZoneProbe, zoneProbes, zonesRevealedByOutline } from './recorteNaZona'

/** O contorno de antes do corte, por Sala cortada na zona. Só o recorte o lê (`contornoAntesDaZona`); no pacote vai o cortado. */
const contornoInteiro = new WeakMap<Region, RegionPoint[]>()

/** O escuro e o raio de visão da Sala valem nela inteira: só até o corte, o pedaço na zona seria diferente e a desenharia. */
export function contornoAntesDaZona(sala: Region): RegionPoint[] {
  return contornoInteiro.get(sala) ?? sala.points
}

export interface ReguaDasSalas {
  /** As células que o pincel de revelar pintou e que nenhuma outra zona esconde. */
  celulasPintadas: string[]
  sondas: ZoneProbe[]
  /** As zonas em que a forma só ENTRA, com um pedaço que termina lá dentro. Com pincel, só se sobra trecho escondido. */
  entraEm: (contorno: RegionPoint[]) => ZoneProbe[]
  cortar: (lista: Region[]) => Region[]
}

export function reguaDasSalas(zonas: ZonasAtivas): ReguaDasSalas {
  const { playerConcealZones, zones, inConcealZone: escondido } = zonas
  const { pintada, mora } = reguaDaZona(zonas)
  const celulasPintadas = [
    ...new Set(
      zones.flatMap((zona) =>
        [...zona.unveiled].filter((celula) => {
          const centro = cellCenter(celula)
          return centro !== null && pointInRing(centro, zona.ring) && !escondido(centro)
        }),
      ),
    ),
  ]
  const sondas = zoneProbes(playerConcealZones.map((zona) => zona.points))
  const entraEm = (contorno: RegionPoint[]): ZoneProbe[] => {
    const entrou = zonesRevealedByOutline(contorno, sondas)
    return entrou.length > 0 && pintada && !hasHiddenStretch({ points: contorno, closed: true }, escondido) ? [] : entrou
  }
  /** A Sala que guarda o que há nela: secreta, ou sob teto. Fora do mapa, o que é dela apareceria. */
  const guardaOQueEDela = (r: Region): boolean => r.secret === true || r.room?.roof === true
  /**
   * A Sala que guarda o que há nela (secreta, ou sob teto) e tem um pedaço pintado continua no mapa: sem ela, o pincel
   * mostraria o que é dela. A secreta fechada não vai no pacote.
   */
  const guardaOPintado = (r: Region): boolean =>
    guardaOQueEDela(r) &&
    celulasPintadas.some((celula) => {
      const centro = cellCenter(celula)
      return centro !== null && pointInRing(centro, r.points)
    })
  const salaFica = (r: Region): boolean => guardaOPintado(r) || !mora(interiorSamples(r.points, r.points), () => ({ points: r.points, closed: true }))
  const cortar = (lista: Region[]): Region[] => {
    const saida = lista.flatMap((sala): Region[] => {
      if (guardaOPintado(sala)) return [sala]
      const entrou = entraEm(sala.points)
      if (entrou.length === 0) return salaFica(sala) ? [sala] : []
      const points = regionOutsideZones(sala.points, entrou)
      if (points === null) return []
      // A área manda: o nicho cheio de cantos dentro da zona não some com a cozinha que está quase toda fora dela.
      const quaseTodaFora = Math.abs(signedArea(points)) * 2 > Math.abs(signedArea(sala.points))
      // A que guarda o que há nela fica com o pedaço de fora, por menor que seja: a ficha dali apareceria (22/12/2026).
      if (!quaseTodaFora && !guardaOQueEDela(sala) && !salaFica(sala)) return []
      const cortada = { ...sala, points }
      contornoInteiro.set(cortada, sala.points)
      return [cortada]
    })
    return saida.length === lista.length && saida.every((sala, i) => sala === lista[i]) ? lista : saida
  }
  return { celulasPintadas, sondas, entraEm, cortar }
}

const salasCortadas = cortesPorLista<Region>()

/** As Salas do mapa sem as zonas ativas. A mesma lista quando nada saiu. */
export function salasSemAZona(regions: Region[], zonas: ZonasAtivas, regua: ReguaDasSalas = reguaDasSalas(zonas)): Region[] {
  return salasCortadas(regions, chaveDasZonas(zonas.playerConcealZones), regua.cortar)
}
