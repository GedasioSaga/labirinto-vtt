import { pisoDoJogador } from '../../lib/fogFilter'
import { noiseDirection } from '../../lib/noise'
import { fichasQueOuviram, ondaDoRuidoDoMestre } from '../../lib/vida/ruidoDoMestre'
import { ALCANCE_DO_ECO, COISAS_NO_ECO, type CoisaPesada, O_QUE_PADRAO, oQuePesaMudou } from '../../regras/ecoDoMecanismo'
import type { MapData, RegionPoint } from '../../types/map'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import type { HostMessage } from '../protocol'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import { type ContextoDoQueElaSabe, oQueElaSabe } from './oQueElaSabe'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'

/**
 * O ECO DO MECANISMO (27/12/2026, `regras/ecoDoMecanismo.ts`): quem percebe a porta, a comporta, a grade, a jaula ou o portão
 * que a alavanca moveu. Quem tem a coisa na luz recebe o lugar (`eco.lugar`); quem não viu nenhuma pode ouvir UMA, pela mesma
 * onda do Ruído, e recebe só a direção e a frase do mestre. O que o recorte não entrega a ela não faz eco nenhum, nem de longe.
 */
export interface SessaoDoEco {
  /** Chamar ANTES de difundir: a luz de antes é a da última vista mandada. `depois` é o mundo com a cena já mexida. */
  ecoDoMecanismo(mapaDeAntes: MapData, depois: HostMapSource, eco: EcoDoMecanismo): RecadosDoEco
}

/** As mensagens e quem percebeu, por jogadora. */
export interface RecadosDoEco extends HostResult {
  viram: string[]
  ouviram: string[]
}

export interface ContextoDoEco extends ContextoDoQueElaSabe {
  byClient: ReadonlyMap<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  randomId: () => string
}

type Ficha = MapData['tokens'][number]

const distancia = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

function maisPerto(fichas: readonly Ficha[], ponto: RegionPoint): Ficha | undefined {
  return fichas.reduce<Ficha | undefined>((perto, ficha) => (perto === undefined || distancia(ficha, ponto) < distancia(perto, ponto) ? ficha : perto), undefined)
}

export function criarEcoNaSessao(ctx: ContextoDoEco) {
  const { byClient, statusOf, sceneFor, inPausedScene, ownership, randomId } = ctx

  const metodosDoEco: SessaoDoEco = {
    ecoDoMecanismo(mapaDeAntes, depois, eco) {
      const mundo = toWorld(depois)
      const agora = allScenes(mundo).find(({ map }) => map.id === mapaDeAntes.id)?.map
      const moveram = agora === undefined ? [] : oQuePesaMudou(mapaDeAntes, agora)
      if (agora === undefined || moveram.length === 0) return { outbound: [], viram: [], ouviram: [] }

      const { frase: _dela, alcance = ALCANCE_DO_ECO.padrao, oQue = O_QUE_PADRAO, poeira, tremor, som } = eco
      // O som sai pelo vão aberto: na porta que se fecha, o de antes.
      const ondas = new Map<string, ReturnType<typeof ondaDoRuidoDoMestre>>()
      const ondaDe = (coisa: CoisaPesada) => {
        const chave = `${coisa.tipo}|${coisa.id}`
        const onda = ondas.get(chave) ?? ondaDoRuidoDoMestre(coisa.abriu ? agora : mapaDeAntes, coisa.ponto, alcance, { piso: coisa.piso })
        ondas.set(chave, onda)
        return onda
      }

      const paraEla = (playerId: string): HostMessage | null => {
        const cena = sceneFor(playerId, mundo)
        if (cena === null || cena.map.id !== agora.id || inPausedScene(cena)) return null
        const piso = pisoDoJogador(agora, playerId, ownership)
        const { fichas, conhecia, aparece, naLuz } = oQueElaSabe(ctx, playerId, mapaDeAntes, agora, piso, moveram)
        const perto = (coisa: CoisaPesada): number => {
          const ficha = maisPerto(fichas, coisa.ponto)
          return ficha === undefined ? Infinity : distancia(ficha, coisa.ponto)
        }
        const noMapaDela = moveram.filter((coisa) => coisa.piso === piso && aparece(coisa)).sort((a, b) => perto(a) - perto(b))
        const vistas = noMapaDela.filter(naLuz)
        if (vistas.length > 0) {
          if (eco.semLugar === true) return null
          return {
            type: 'eco.lugar',
            id: randomId(),
            vaos: vistas.slice(0, COISAS_NO_ECO).map(({ vao }) => vao),
            ...(poeira === undefined ? {} : { poeira }),
            ...(tremor === undefined ? {} : { tremor }),
            ...(som === undefined ? {} : { som }),
          }
        }
        if (eco.semPerto === true) return null
        const donas = new Set(fichas.map((t) => t.id))
        for (const coisa of noMapaDela.filter(conhecia)) {
          const quemOuviu = maisPerto(fichasQueOuviram(agora, donas, ondaDe(coisa), piso), coisa.ponto)
          if (quemOuviu === undefined) continue
          return { type: 'noise', id: randomId(), dir: noiseDirection(quemOuviu, coisa.ponto, agora.grid), oQue, ...(som === undefined ? {} : { som }) }
        }
        return null
      }

      const mensagens = new Map<string, HostMessage | null>()
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        const jaFeita = mensagens.get(playerId)
        const msg = jaFeita === undefined ? paraEla(playerId) : jaFeita
        mensagens.set(playerId, msg)
        if (msg !== null) outbound.push({ clientId, msg })
      }
      const deTipo = (tipo: HostMessage['type']) => [...mensagens].flatMap(([playerId, msg]) => (msg?.type === tipo ? [playerId] : []))
      return { outbound, viram: deTipo('eco.lugar'), ouviram: deTipo('noise') }
    },
  }
  return { metodosDoEco }
}
