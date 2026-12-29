import { DOOR_VISION_PROBE, doorSamples, propSamplePoints } from '../../lib/nevoa/amostras'
import { escondidoDela } from '../../lib/nevoa/escondidoDela'
import { comPassagensPorAchar, type OQueElaConhece, passagensPorAchar } from '../../lib/nevoa/passagemPorAchar'
import { zonaAbertaA } from '../../lib/nevoa/salaSecreta'
import type { CoisaPesada } from '../../regras/ecoDoMecanismo'
import type { MapData, RegionPoint } from '../../types/map'
import type { PlayerMemory } from '../memoriaNoHost'
import { inAnyRing } from './utilidadesDaSessao'
import { semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

/**
 * O QUE ELA SABE DO QUE SE MEXEU (27/12/2026): a porta ou o objeto que a alavanca ou o estado do mundo moveu já estava no mapa
 * dela? Está no de agora? Está na luz? As perguntas do eco do mecanismo (`ecoNaSessao.ts`) e do recado do mundo que muda
 * (`recadosDoMundoNaSessao.ts`), num lugar só: o que o recorte não entrega não faz som nem recado. Saiu do eco sem mudar.
 */
export interface ContextoDoQueElaSabe {
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona, a quem o mestre a abriu. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
}

/** A porta ou o objeto do mapa que se mexeu. */
export type CoisaQueSeMexeu = Pick<CoisaPesada, 'tipo' | 'id'>

/** O que ela pode saber das coisas daquele mapa: a mesma resposta do recorte. */
export interface OQueElaSabe {
  fichas: MapData['tokens']
  /** Já estava no mapa dela antes de se mexer. */
  conhecia: (coisa: CoisaQueSeMexeu) => boolean
  /** O recorte de agora entrega a coisa a ela. */
  aparece: (coisa: CoisaQueSeMexeu) => boolean
  naLuz: (coisa: CoisaQueSeMexeu) => boolean
}

/**
 * O mapa como o recorte o entrega a ela: a passagem que já se abriu e ela ainda não achou segue parede, e a sala que ela liga
 * segue oculta com tudo o que tem dentro. A que se abre agora na luz dela (`aVistaAgora`) está achada.
 */
export function comoElaConheceAsPassagens(map: MapData, memoria: PlayerMemory | undefined, tokenIds: readonly string[], piso: number, aVistaAgora: readonly string[]): MapData {
  const conhece: OQueElaConhece = {
    lembranca: memoria?.plan,
    portasVistas: memoria?.doors,
    aVistaAgora,
    quemOlha: [{ tokenIds, visionRadius: 0 }],
    piso,
    explorado: undefined,
    recorte: { walls: [], regions: [] },
  }
  const porAchar = passagensPorAchar(map, conhece)
  return porAchar.length === 0 ? map : comPassagensPorAchar(map, porAchar, conhece)
}

export function oQueElaSabe({ existingMemory, ownership, secretReveals }: ContextoDoQueElaSabe, playerId: string, antes: MapData, agora: MapData, piso: number, moveram: readonly CoisaQueSeMexeu[]): OQueElaSabe {
  const memoria = existingMemory(playerId, antes)
  const fichas = semQuemVaiNoTunel(agora).tokens.filter((t) => (ownership[playerId] ?? []).includes(t.id) && (t.piso ?? 0) === piso)
  const abriu = { salasDescobertas: memoria?.secretRooms, reveladoAEla: zonaAbertaA(playerId, secretReveals) }
  /** Uma parede ou um objeto do mapa que o recorte guardou dela. */
  const naoVai = (map: MapData): ((coisa: CoisaQueSeMexeu) => boolean) => {
    const escondido = escondidoDela(map, piso, abriu)
    return ({ tipo, id }) => {
      if (tipo === 'porta') return !map.walls.some((w) => w.id === id && !escondido.porta(w))
      return !map.props.some((p) => p.id === id && !escondido.objeto(p))
    }
  }
  const amostras = ({ tipo, id }: CoisaQueSeMexeu): RegionPoint[] => {
    if (tipo === 'porta') return agora.walls.filter((w) => w.id === id).flatMap((w) => doorSamples(w, DOOR_VISION_PROBE))
    return agora.props.filter((p) => p.id === id).flatMap(propSamplePoints)
  }
  const naLuz = (coisa: CoisaQueSeMexeu): boolean => memoria !== undefined && amostras(coisa).some((p) => inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p))
  const comoElaConhece = (map: MapData, aVistaAgora: readonly string[]): MapData => comoElaConheceAsPassagens(map, memoria, fichas.map((t) => t.id), piso, aVistaAgora)
  const portasNaLuz = moveram.filter((coisa) => coisa.tipo === 'porta' && naLuz(coisa)).map(({ id }) => id)
  const naoIaAntes = naoVai(comoElaConhece(antes, []))
  const naoVaiAgora = naoVai(comoElaConhece(agora, portasNaLuz))
  return { fichas, conhecia: (coisa) => !naoIaAntes(coisa), aparece: (coisa) => !naoVaiAgora(coisa), naLuz }
}
