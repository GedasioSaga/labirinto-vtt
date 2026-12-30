/**
 * O MAR DA CIDADE E O LUGAR ESCONDIDO (P46): a ilha que mora na zona oculta sai do mar, e ali o mar segue liso; a ponte e o píer de lá
 * acabam na entrada. O recorte (`zonaComoChao.ts`) e o passo (`mapaDoPasso`) cortam por aqui, para a tela e a resposta do mestre nunca
 * discordarem. Pura.
 */
import type { Agua, FloorPiece, MapData, RegionPoint } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { pointInRing } from '../floorContour'
import { mapaDoPiso, pisoDe } from '../pisos'
import { floorPieceSamples, mostly } from './amostras'
import { chaveDasZonas, chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { reguaDaZona, type ZonasAtivas } from './moraNaZona'
import { zonesRevealedByFloor } from './recorteNaZona'
import { ruaForaDo } from './ruaEmTrechos'
import { reguaDasSalas } from './salasForaDaZona'

const pontosDoAnel = (xy: readonly number[]): RegionPoint[] => {
  const p: RegionPoint[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) p.push({ x: xy[i], y: xy[i + 1] })
  return p
}

/** O mar sem as ilhas que moram no escondido, com a lagoa e a areia delas. Nada saiu: a mesma água. */
export function marSemAsIlhasDe(agua: Agua, escondido: (p: RegionPoint) => boolean): Agua {
  if (agua.ilhas === undefined) return agua
  const saem = agua.ilhas.map(pontosDoAnel).filter((anel) => mostly(anel, escondido))
  if (saem.length === 0) return agua
  const some = (xy: number[]): boolean => {
    const anel = pontosDoAnel(xy)
    return mostly(anel, escondido) || saem.some((fora) => mostly(anel, (p) => pointInRing(p, fora)))
  }
  const [ilhas, bancos] = [agua.ilhas.filter((xy) => !some(xy)), agua.bancos?.filter((xy) => !some(xy))]
  return { ...agua, ilhas, ...(bancos === undefined ? {} : { bancos: bancos.length === 0 ? undefined : bancos }) }
}

export interface PecaNaZona {
  readonly mora: boolean
  /** As zonas em que ela só entra: contaria o caminho do segredo. */
  readonly entrou: ReturnType<typeof zonesRevealedByFloor>
}

/** Como cada peça de chão fica com as zonas ativas: mora nelas, entra nelas, ou não é com elas. */
export function pecaNaZona(zonas: ZonasAtivas): (peca: FloorPiece) => PecaNaZona {
  const { inConcealZone: escondido, anyInConcealZone: algumEscondido } = zonas
  const { pintada, noAnel } = reguaDaZona(zonas)
  const { sondas } = reguaDasSalas(zonas)
  return (peca) => {
    const amostras = floorPieceSamples(peca)
    const mora = pintada ? mostly(amostras, noAnel) : algumEscondido(amostras) && mostly(amostras, escondido)
    return { mora, entrou: mora ? [] : zonesRevealedByFloor(peca, sondas) }
  }
}

const aguasCortadas = cortesPorLista<Agua>()
const obrasCortadas = cortesPorLista<FloorPiece>()

const iguais = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/** As águas do mapa com o mar sem as ilhas do escondido, na mesma lista quando nada saiu. `chave` = o estado do escondido. */
export const aguasSemAsIlhasDe = (aguas: Agua[], chave: string, escondido: (p: RegionPoint) => boolean): Agua[] =>
  aguasCortadas(aguas, chave, (lista) => {
    const nova = lista.map((agua) => marSemAsIlhasDe(agua, escondido))
    return iguais(nova, lista) ? lista : nova
  })

/**
 * O mapa em que a jogadora anda no `piso`, com o mar e as pontes da tela dela. `fechadas` = as salas secretas que ela ainda não abriu;
 * `camadas` = as que os jogadores veem. A ponte que o recorte não entrega não a sustenta: ali a tela dela mostra água, e a resposta é a
 * da água. Nada saiu: o mesmo mapa.
 */
export function comOMarDela(map: MapData, piso: number, fechadas: (doPiso: MapData) => readonly { readonly points: RegionPoint[] }[], camadas: ReturnType<typeof contextoDeCamadas>, zonaAberta: (id: string) => boolean = () => false): MapData {
  const temObra = map.floor.some((peca) => peca.obra !== undefined && pisoDe(peca) === piso)
  const temIlha = map.aguas?.some((agua) => agua.ilhas !== undefined && pisoDe(agua) === piso) === true
  if (!temObra && !temIlha) return map
  const doPiso = mapaDoPiso(map, piso)
  const zonas = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: zonaAberta })
  const comZona = zonas.zones.length > 0
  const chave = chaveDasZonas(zonas.playerConcealZones)
  const aguas = !temIlha || !comZona || map.aguas === undefined ? map.aguas : aguasSemAsIlhasDe(map.aguas, chave, zonas.inConcealZone)
  if (!temObra) return aguas === map.aguas ? map : { ...map, aguas }
  const secretas = fechadas(doPiso).filter((sala) => sala.points.length >= 3)
  const escondidas = map.floor.filter((peca) => peca.obra !== undefined && (peca.hidden === true || !camadas.jogadorVeItem('peca', peca)))
  const floor = !comZona && secretas.length === 0 && escondidas.length === 0
    ? map.floor
    : obrasCortadas(map.floor, `${chave}|${chaveDosObjetos(secretas)}|${chaveDosObjetos(escondidas)}`, (lista) => {
        const some = new Set(escondidas)
        const naZona = comZona ? pecaNaZona(zonas) : null
        const nova = lista.flatMap((peca): FloorPiece[] => {
          if (peca.obra === undefined || pisoDe(peca) !== piso) return [peca]
          if (some.has(peca)) return []
          const { mora, entrou } = naZona?.(peca) ?? { mora: false, entrou: [] }
          const daZona = mora || entrou.length > 0 ? ruaForaDo(peca, map.grid, zonas.inConcealZone) : [peca]
          const naSala = (p: RegionPoint): boolean => secretas.some((sala) => pointInRing(p, sala.points))
          return secretas.length === 0 ? daZona : daZona.flatMap((parte) => (floorPieceSamples(parte).some(naSala) ? ruaForaDo(parte, map.grid, naSala) : [parte]))
        })
        return iguais(nova, lista) ? lista : nova
      })
  return aguas === map.aguas && floor === map.floor ? map : { ...map, floor, ...(aguas === undefined ? {} : { aguas }) }
}
