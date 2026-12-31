/**
 * O LADO DA JOGADORA: o recorte que a mesa faz para ela (visão, névoa e o que ela lembra da caverna e do relevo) e as contas que a página
 * dela repete com o que chegou. Uma ficha anda dentro da caverna e ao pé da montanha; o relógio mede cada passo.
 */
import { createEmptyMap } from '../../src/lib/mapFactory'
import { createHostSession } from '../../src/net/hostSession'
import { Graphics } from 'pixi.js'
import { montarAlturasNaCena } from '../../src/player/vista/alturasNaCena'
import { montarCavernaNaCena } from '../../src/player/vista/cavernaNaCena'
import { escuroDaCaverna } from '../../src/regras/caverna/escuro'
import { porNivel } from '../../src/regras/caverna/niveis'
import { cavar, encherOResto } from '../../src/regras/caverna/gestos'
import { aparenciaNova, cenaDaCaverna, gestoNoMapa } from '../../src/regras/caverna/noMapa'
import { porMontanha } from '../../src/regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../../src/regras/relevo/noMapa'
import { porVulcao, VULCAO_NOVO } from '../../src/regras/relevo/vulcao'
import type { MapData } from '../../src/types/map'

const GRADE = 64
const JEITO = { casca: 3, irregular: 1 }

function cena(n: number, partes: ReadonlySet<string>): MapData {
  const m = n / 2
  let map: MapData = { ...createEmptyMap('m', 'Terreno', n, n, GRADE), offFloor: 'free', tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: (m - 10) * GRADE, y: m * GRADE, size: 1, image: null }] }
  if (partes.has('caverna')) {
    const nascer = { grao: 1, aparencia: aparenciaNova() }
    const cheia = encherOResto(cenaDaCaverna(map, 0, JEITO))
    map = gestoNoMapa(map, 0, { cena: cavar(cheia.cena, [[m - 14, m], [m, m + 2], [m + 14, m - 2]], 4).cena, caixa: cheia.caixa }, nascer).map
    if (partes.has('niveis')) map = gestoNoMapa(map, 0, porNivel(cenaDaCaverna(map, 0, JEITO), [[m + 4, m], [m + 9, m]], 4, 3, true), nascer).map
  }
  if (partes.has('relevo')) map = comOGestoNoRelevo(map, 0, porMontanha(cenaDoRelevo(map, 0), { x: m, y: m - 22, raio: 16, semente: 7 })).map
  if (partes.has('vulcao')) map = porVulcao(map, 0, VULCAO_NOVO, { lugar: [m + 30, m - 24], semente: 3 }).map
  return map
}

interface Medidor {
  readonly rss: () => number
  readonly aoMudarDeFase: (nome: string) => void
}
interface Fase { readonly nome: string; readonly quadros: number[]; readonly tarefas: number[]; readonly bytes: number; readonly envios: number }

export async function medirJogadora(n: number, partes: ReadonlySet<string>, medidor: Medidor): Promise<{ readonly fases: Fase[]; readonly naMao: Record<string, number>; readonly memoria: number[] }> {
  Object.assign(globalThis, { Worker: class { postMessage(): void {} terminate(): void {} }, requestAnimationFrame: () => 0, cancelAnimationFrame: () => undefined })
  let map = cena(n, partes)
  let id = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: 14 * GRADE, now: () => performance.now(), randomId: () => `id-${(id += 1)}` })
  const entrou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'Ana' }, map).outbound.map((o) => o.msg).at(0)
  if (entrou?.type !== 'welcome') throw new Error('ela não entrou')
  s.assignToken(entrou.playerId, 'ana')
  const [caverna, alturas] = [montarCavernaNaCena(document.createElement('div'), new Graphics(), () => undefined), montarAlturasNaCena(document.createElement('div'), { conhecido: new Graphics(), visao: new Graphics() }, () => undefined)]
  const vista = { minX: (n / 2 - 24) * GRADE, minY: (n / 2 - 14) * GRADE, maxX: (n / 2 + 24) * GRADE, maxY: (n / 2 + 14) * GRADE }
  caverna.caverna.ajustarAVista(vista)
  alturas.alturas.ajustarAVista(vista)
  const fases = new Map<string, Fase>()
  const medir = <T>(nome: string, f: () => T): T => {
    const fase = fases.get(nome) ?? { nome, quadros: [], tarefas: [], bytes: 0, envios: 0 }
    fases.set(nome, fase)
    const t = performance.now()
    const r = f()
    fase.tarefas.push(performance.now() - t)
    fase.quadros.push(performance.now() - t)
    return r
  }
  const memoria = [medidor.rss()]
  const passo = (nome: string): void => {
    const recebe = medir(`mesa, ${nome}`, () => s.broadcast(map)).outbound.flatMap((o) => (o.msg.type === 'snapshot' ? [o.msg.map] : [])).at(-1)
    if (recebe === undefined) return
    // Pelo fio ela recebe tudo novo, e não os objetos da mesa.
    const dela = JSON.parse(JSON.stringify(recebe)) as MapData
    medir(`página dela, ${nome}`, () => {
      caverna.caverna.atualizar(dela)
      alturas.alturas.atualizar(dela)
      escuroDaCaverna(dela, 0)
    })
  }
  medidor.aoMudarDeFase('mesa, abrir')
  passo('abrir')
  medidor.aoMudarDeFase('mesa, andar')
  for (let k = 1; k <= 20; k += 1) {
    map = { ...map, tokens: map.tokens.map((t) => ({ ...t, x: t.x + GRADE })) }
    passo('andar')
    // Um passo por tarefa, como na tela: o que ninguém mais usa só se solta entre uma e outra.
    await new Promise((r) => setTimeout(r, 0))
  }
  medidor.aoMudarDeFase('fim')
  memoria.push(medidor.rss())
  return { fases: [...fases.values()], naMao: {}, memoria }
}
