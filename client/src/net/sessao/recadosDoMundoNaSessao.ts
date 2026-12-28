import { pisoDoJogador } from '../../lib/fogFilter'
import { escondidoDela } from '../../lib/nevoa/escondidoDela'
import { zonaAbertaA } from '../../lib/nevoa/salaSecreta'
import type { MapData } from '../../types/map'
import { type CoisaQueMudou, coisasQueMudaram, PERCEBEM_PADRAO, recadosDaFicha, type PercebemDoMundo } from '../../regras/mundoQueMuda'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import { type CoisaQueSeMexeu, oQueElaSabe } from './oQueElaSabe'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

/**
 * O MUNDO QUE MUDA (ideia 8, volta 2 do conselho): os RECADOS de quem viu ou ouviu a mudança. Cada jogadora em jogo
 * recebe só o que as fichas dela perceberam (`recadosDaFicha` em `regras/mundoQueMuda.ts`): "Uma porta trancou" se a
 * porta estava na luz dela antes da troca (`PlayerMemory.vision` menos os tetos, como o canhão) e está no mapa dela, "A luz
 * apagou" se a luz está no mapa dela e fora de teto fechado, "Você ouve uma tranca" se só ouviu uma porta que ela já
 * conhecia. A da zona oculta, a da sala secreta e a da passagem por achar não estão no mapa dela (`oQueElaSabe.ts`, a mesma
 * conta do eco do mecanismo). Vai como o `scene.note` de sempre, com um id da mudança; o Desfazer do mestre recolhe o recado
 * da tela de quem o recebeu (`notes.recolher`). Não muda o mapa nem a memória, e não entra no caderno guardado no host: é um instante, como o abalo.
 */
export interface ContextoDosRecadosDoMundo {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  randomId: () => string
  now: () => number
  /** "Revelar para…": por zona, a quem o mestre a abriu. Ausente = escondida de todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
}

/** Os recados de uma mudança e o id para o Desfazer recolher; `null` = ninguém percebeu nada. */
export interface RecadosDoMundo extends HostResult {
  idDosRecados: string | null
}

/** Quantas mudanças o host lembra para recolher: o Desfazer dura 12 s, então só as últimas importam. */
const MUDANCAS_LEMBRADAS = 32
const NINGUEM: ReadonlySet<string> = new Set()

const comoPorta = ({ id }: CoisaQueMudou): CoisaQueSeMexeu => ({ tipo: 'porta', id })

export function criarRecadosDoMundoNaSessao(ctx: ContextoDosRecadosDoMundo) {
  /** id da mudança → quem recebeu recado dela. */
  const quemRecebeu = new Map<string, Set<string>>()

  /** O texto da jogadora: as linhas de todas as fichas dela, sem repetir. `''` = não percebeu nada. */
  const textoDaJogadora = (playerId: string, antes: HostWorld, depois: HostWorld, percebem: PercebemDoMundo): string => {
    const scene = ctx.sceneFor(playerId, depois)
    if (scene === null) return ''
    const mapaDeAntes = allScenes(antes).find((s) => s.map.id === scene.map.id)?.map
    if (mapaDeAntes === undefined) return ''
    const mudaram = coisasQueMudaram(mapaDeAntes, scene.map)
    if (mudaram.length === 0) return ''
    const memoria = ctx.existingMemory(playerId, mapaDeAntes)
    const piso = pisoDoJogador(mapaDeAntes, playerId, ctx.ownership)
    const escondido = escondidoDela(mapaDeAntes, piso, { salasDescobertas: memoria?.secretRooms, reveladoAEla: zonaAbertaA(playerId, ctx.secretReveals) })
    const { conhecia, aparece } = oQueElaSabe(ctx, playerId, mapaDeAntes, scene.map, piso, mudaram.filter((coisa) => coisa.tipo === 'porta').map(comoPorta))
    /** A luz se percebe pelo raio, e não por ser vista: a que o recorte esconde dela tem de sair antes da conta. */
    const luzNoMapaDela = (coisa: CoisaQueMudou): boolean => {
      const luz = mapaDeAntes.lights.find((l) => l.id === coisa.id)
      return luz !== undefined && !escondido.luz(luz) && (memoria === undefined || !inAnyRing(memoria.covered, luz))
    }
    // A porta que não está no mapa dela sai antes da conta: nem é vista, nem abafa o som da que está.
    const coisas = mudaram.filter((coisa) => (coisa.tipo !== 'luz' || luzNoMapaDela(coisa)) && (coisa.tipo !== 'porta' || aparece(comoPorta(coisa))))
    const ve = (p: { x: number; y: number }) => memoria !== undefined && inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p)
    const minhas = new Set(ctx.ownership[playerId] ?? [])
    const linhas = scene.map.tokens
      .filter((t) => minhas.has(t.id))
      .flatMap((t) => recadosDaFicha(coisas, { x: t.x, y: t.y, piso: t.piso ?? 0 }, scene.map.grid, ve, percebem, (coisa) => conhecia(comoPorta(coisa))))
    return [...new Set(linhas)].join(' ')
  }

  const metodosDosRecadosDoMundo = {
    /**
     * Chamar ANTES de difundir o mundo novo: a luz de antes é a da última vista mandada. Sem `percebem`, o padrão. `comEco`:
     * quem já percebeu a coisa pesada pelo eco do mecanismo não lê também "Você ouve uma porta abrir".
     */
    recadosDoMundo(antes: HostMapSource, depois: HostMapSource, percebem: PercebemDoMundo = PERCEBEM_PADRAO, comEco: ReadonlySet<string> = NINGUEM): RecadosDoMundo {
      const mundoAntes = toWorld(antes)
      const mundoDepois = toWorld(depois)
      const id = `mundo-${ctx.randomId()}`
      const outbound: Outbound[] = []
      const jogadoras = new Set<string>()
      const textos = new Map<string, string>()
      const at = ctx.now()
      for (const [clientId, playerId] of ctx.byClient) {
        if (ctx.statusOf(playerId) !== 'playing') continue
        const text = textos.get(playerId) ?? textoDaJogadora(playerId, mundoAntes, mundoDepois, comEco.has(playerId) ? { ...percebem, ouvirCasas: 0 } : percebem)
        textos.set(playerId, text)
        if (text === '') continue
        const msg: HostMessage = { type: 'scene.note', id, text, at }
        outbound.push({ clientId, msg })
        jogadoras.add(playerId)
      }
      if (jogadoras.size === 0) return { outbound, idDosRecados: null }
      quemRecebeu.set(id, jogadoras)
      for (const velho of quemRecebeu.keys()) {
        if (quemRecebeu.size <= MUDANCAS_LEMBRADAS) break
        quemRecebeu.delete(velho)
      }
      return { outbound, idDosRecados: id }
    },

    /** O Desfazer: tira o recado daquela mudança da tela de cada jogadora que o recebeu (todas as conexões dela). */
    recolherRecadosDoMundo(id: string): HostResult {
      const jogadoras = quemRecebeu.get(id)
      quemRecebeu.delete(id)
      if (jogadoras === undefined) return { outbound: [] }
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of ctx.byClient) {
        if (!jogadoras.has(playerId)) continue
        const msg: HostMessage = { type: 'notes.recolher', ids: [id] }
        outbound.push({ clientId, msg })
      }
      return { outbound }
    },
  }
  return { metodosDosRecadosDoMundo }
}
