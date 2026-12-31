/**
 * O MAR DA CIDADE E O LUGAR ESCONDIDO (P46): a ilha que mora na zona oculta sai do mar, e ali o mar segue liso; a ponte e o píer de lá
 * acabam na entrada. O recorte (`zonaComoChao.ts`) e o passo (`mapaDoPasso`) cortam por aqui, para a tela e a resposta do mestre nunca
 * discordarem. Pura.
 */
import type { Agua, FloorPiece, MapData, RegionPoint } from '../../types/map'
import { distanciaAoTrecho } from '../../regras/cidade/contas'
import { LARGURA_DA_AREIA } from '../../regras/cidade/mar/aneisDoMar'
import { caixaDosAneis } from '../agua/aneis'
import { contextoDeCamadas } from '../camadas/consulta'
import { pointInRing } from '../floorContour'
import { mapaDoPiso, pisoDe } from '../pisos'
import { floorPieceSamples, mostly } from './amostras'
import { chaveDasZonas, chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { reguaDaZona, type ZonasAtivas } from './moraNaZona'
import { zonesRevealedByFloor } from './recorteNaZona'
import { ruaForaDo, ruaSemAsPontas } from './ruaEmTrechos'
import { reguaDasSalas } from './salasForaDaZona'

const pontosDoAnel = (xy: readonly number[]): RegionPoint[] => {
  const p: RegionPoint[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) p.push({ x: xy[i], y: xy[i + 1] })
  return p
}

/** Da areia à beira da ilha, em px: zero com um ponto dela na ilha, infinito além do `alcance`. */
function daAreiaAIlha(areia: readonly number[], xy: readonly number[], alcance: number): number {
  const [a, b] = [caixaDosAneis([areia]), caixaDosAneis([xy])]
  if (a === null || b === null || a.x0 > b.x1 + alcance || a.x1 < b.x0 - alcance || a.y0 > b.y1 + alcance || a.y1 < b.y0 - alcance) return Infinity
  const ilha = pontosDoAnel(xy)
  let perto = Infinity
  for (const p of pontosDoAnel(areia)) {
    if (pointInRing(p, ilha)) return 0
    ilha.forEach((q, i) => {
      const antes = ilha[(i + ilha.length - 1) % ilha.length]
      perto = Math.min(perto, distanciaAoTrecho(p.x, p.y, antes.x, antes.y, q.x, q.y))
    })
  }
  return perto <= alcance ? perto : Infinity
}

/**
 * O mar sem as ilhas que moram no escondido, com a lagoa e a areia delas. A areia é da ilha que ela beira: vai junto mesmo com a maior
 * parte dela fora da zona, ou sobraria um anel de praia no mar. `casa` = o lado da casa da cidade, em px. Nada saiu: a mesma água.
 */
export function marSemAsIlhasDe(agua: Agua, casa: number, escondido: (p: RegionPoint) => boolean): Agua {
  if (agua.ilhas === undefined) return agua
  const daZona = agua.ilhas.filter((xy) => mostly(pontosDoAnel(xy), escondido))
  if (daZona.length === 0) return agua
  const saem = daZona.map(pontosDoAnel)
  const some = (xy: readonly number[]): boolean => {
    const anel = pontosDoAnel(xy)
    return mostly(anel, escondido) || saem.some((fora) => mostly(anel, (p) => pointInRing(p, fora)))
  }
  const ilhas = agua.ilhas.filter((xy) => !some(xy))
  const alcance = LARGURA_DA_AREIA * casa
  const bancos = agua.bancos?.filter((areia) => {
    if (some(areia)) return false
    const daQueSai = Math.min(...daZona.map((ilha) => daAreiaAIlha(areia, ilha, alcance)))
    return daQueSai === Infinity || ilhas.some((ilha) => daAreiaAIlha(areia, ilha, alcance) < daQueSai)
  })
  return { ...agua, ilhas, ...(bancos === undefined ? {} : { bancos: bancos.length === 0 ? undefined : bancos }) }
}

const maresCortados = new WeakMap<Agua, { readonly chave: string; readonly cortado: Agua }>()

/** O mar que ela lembra, sem a ilha que a zona de hoje esconde. O mesmo mar com a mesma `chave` devolve o mesmo objeto. */
export function marSemAZona(mar: Agua, chaveDaZona: string, casa: number, escondido: (p: RegionPoint) => boolean): Agua {
  const chave = `${chaveDaZona}|${casa}`
  const pronto = maresCortados.get(mar)
  if (pronto !== undefined && pronto.chave === chave) return pronto.cortado
  const cortado = marSemAsIlhasDe(mar, casa, escondido)
  maresCortados.set(mar, { chave, cortado })
  return cortado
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

/** O lado da casa da cidade em px: a grade do mapa pode ter mudado depois que ela nasceu. */
export const ladoDaCasa = (map: Pick<MapData, 'cidade' | 'grid'>): number => map.cidade?.grade ?? map.grid

const aguasCortadas = cortesPorLista<Agua>()
const obrasCortadas = cortesPorLista<FloorPiece>()

const emLista = <T>(item: T | null): readonly T[] => (item === null ? [] : [item])
const iguais = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/** As águas do mapa com o mar sem as ilhas do escondido, na mesma lista quando nada saiu. `chave` = o estado do escondido; `casa` = o lado da casa da cidade. */
export const aguasSemAsIlhasDe = (aguas: Agua[], chave: string, casa: number, escondido: (p: RegionPoint) => boolean): Agua[] =>
  aguasCortadas(aguas, `${chave}|${casa}`, (lista) => {
    const nova = lista.map((agua) => marSemAsIlhasDe(agua, casa, escondido))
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
  const aguas = !temIlha || !comZona || map.aguas === undefined ? map.aguas : aguasSemAsIlhasDe(map.aguas, chave, ladoDaCasa(map), zonas.inConcealZone)
  if (!temObra) return aguas === map.aguas ? map : { ...map, aguas }
  const secretas = fechadas(doPiso).filter((sala) => sala.points.length >= 3)
  const escondidas = map.floor.filter((peca) => peca.obra !== undefined && (peca.hidden === true || !camadas.jogadorVeItem('peca', peca)))
  const floor = !comZona && secretas.length === 0 && escondidas.length === 0
    ? map.floor
    : obrasCortadas(map.floor, `${chave}|${chaveDosObjetos(secretas)}|${chaveDosObjetos(escondidas)}`, (lista) => {
        const some = new Set(escondidas)
        const naPintada = comZona && reguaDaZona(zonas).pintada ? pecaNaZona(zonas) : null
        const naSala = (p: RegionPoint): boolean => secretas.some((sala) => pointInRing(p, sala.points))
        const foraDaZona = (peca: FloorPiece): readonly FloorPiece[] => {
          if (naPintada === null) return comZona ? emLista(ruaSemAsPontas(peca, map.grid, zonas.inConcealZone)) : [peca]
          const { mora, entrou } = naPintada(peca)
          return mora || entrou.length > 0 ? ruaForaDo(peca, map.grid, zonas.inConcealZone) : [peca]
        }
        const nova = lista.flatMap((peca): readonly FloorPiece[] => {
          if (peca.obra === undefined || pisoDe(peca) !== piso) return [peca]
          if (some.has(peca)) return []
          return secretas.length === 0 ? foraDaZona(peca) : foraDaZona(peca).flatMap((parte) => emLista(ruaSemAsPontas(parte, map.grid, naSala)))
        })
        return iguais(nova, lista) ? lista : nova
      })
  return aguas === map.aguas && floor === map.floor ? map : { ...map, floor, ...(aguas === undefined ? {} : { aguas }) }
}
