/**
 * O TREM NA SESSÃO (28/12/2026, `net/protocoloDoTrem.ts`): quais vagões cada jogadora recebe a cada tique. O corte é pela ÚLTIMA tela
 * que foi a ela (`guardarVista`): o trem anda 5 vezes por segundo, e refazer o recorte a cada passo custaria caro à mesa inteira.
 *
 * Só sai o vagão com algum pedaço fora do túnel e à vista dela. Dos outros não vai nada, nem quantos são; sem vagão à vista não sai
 * mensagem nenhuma. Quem vai a bordo recebe também, dentro do túnel, o vagão em que está e os que a visão curta dela alcança; com todas as
 * fichas dela lá dentro, vai também `tunel`, para a tela pôr pedra em volta. Ninguém mais recebe esse aviso.
 *
 * Quem está DENTRO do metrô (`dentroDoTremNaSessao.ts`) está noutra cena: daqui recebe só se dá para sair agora.
 *
 * Quem está no ALTO recebe também, à parte (`trem.abaixo`), os vagões que passam no piso de baixo: pelas mesmas contas, com o recorte que ela
 * já tem dele (`lib/terrenoAlto.ts`) e menos o que o chão dela tapa. Sem som: é outra lista, e o apito e o subir só conhecem a primeira.
 *
 * A TELA DA MESA recebe pelas mesmas contas, cortada pela vista do GRUPO (`guardarVistaDaMesa`): sem "meu vagão" e sem `tunel`. O som e o
 * apito vão a ela só com a chave do mestre ligada (`HostWorld.somDoTremNaTv`).
 */
import { pointInRing } from '../../lib/floorContour'
import type { PlayerMapView } from '../../lib/fogFilter'
import { disembarkSpot } from '../../lib/gatherParty'
import { travaDaFichaDoJogador } from '../../lib/moveValidation'
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { lugarEscondidoDela, pontoAVistaDela } from '../../lib/nevoa/vidaParaJogador'
import { mapaDoPiso } from '../../lib/pisos'
import type { OlharParaBaixo } from '../../lib/terrenoAlto'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { FichaAvisada } from '../../regras/ferrovia/aviso'
import { PARTES_DO_CARRO, type PoseDoVagao } from '../../regras/ferrovia/composicao'
import { passaPelaPorta } from '../../regras/ferrovia/estacao'
import { lugarNoTunel, type CarroNaCena, type TremNaCena } from '../../regras/ferrovia/naCena'
import { folgaDoCarro } from '../../regras/ferrovia/naFrente'
import { naoSeguraOTrem } from '../../regras/ferrovia/plataforma'
import { lugarLivreNoVagao, lugarNoMapa } from '../../regras/ferrovia/quemVai'
import { forcaDoEfeito } from '../../regras/ferrovia/trem'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { HostMessage } from '../protocol'
import { type CaraNoFio, PARTE_DA_CASA, PARTES_DO_GIRO, type PassageiroNoFio, type RecusaDoTrem, type TremPlayerMessage, type VagaoNoFio } from '../protocoloDoTrem'
import { type ContextoDoDentroDoTrem, criarDentroDoTrem, podeSairDoTrem, tremDaCenaDeDentro } from './dentroDoTremNaSessao'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, sceneKey, toWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'

/** Quem está no trilho com este trem chegando (`stores/trensStore.ts`). `vez`: a mesma enquanto dura uma chegada. */
export interface QuemOTremAvisa {
  sceneId: string
  tremId: string
  fichas: readonly (FichaAvisada & { vez: number })[]
}

export interface SessaoDoTrem {
  /** Os trens andaram: a cada jogadora, só o que mudou dos vagões que ela vê. */
  tremAndou(source: HostMapSource): HostResult
  /** O apito. `doMestre`: quem está perto e não vê o trem ouve também, sem saber de que lado veio. */
  tremApitou(source: HostMapSource, sceneId: string, tremId: string, doMestre: boolean): HostResult
  /** O aviso a quem está no trilho: uma vez por chegada, só à dona da ficha, e só se o trilho até ela não passa por nada que ela não pode ver. */
  tremAvisou(source: HostMapSource, aviso: QuemOTremAvisa): HostResult
}

export interface ContextoDoTrem extends ContextoDoDentroDoTrem {
  byClient: ReadonlyMap<string, string>
  /** As TVs da mesa: cada uma tem os números dela. */
  tableClients: ReadonlySet<string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  emBatalha: (scene: HostScene) => boolean
  ownership: Record<string, string[]>
  awayPlayers: ReadonlySet<string>
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  floorMapOf: (playerId: string, map: MapData) => MapData
  pisoOf: (playerId: string, map: MapData) => number
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token | null) => { mapa: MapData; cortada: (de: RegionPoint, para: RegionPoint) => boolean }
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  /** O que cada conexão tem na tela e a última vista de cada jogadora: some com a queda. */
  telas: Map<string, TelaDoTrem>
  /** O mesmo para os vagões do piso de baixo, vistos do alto: outros números, para nada ligar um trem ao outro. */
  telasDeBaixo: Map<string, TelaDoTrem>
  /** O último `trem.dentro` de cada conexão que está dentro de um metrô. */
  dentros: Map<string, 0 | 1>
  vistas: Map<string, VistaDoTrem>
  /** Quando ela pediu para subir ou descer por último. */
  pedidos: Map<string, number>
  now: () => number
  sorte: () => number
}

/** O que esta conexão tem na tela: o número de cada vagão, a cara que já foi, e a última lista. */
export interface TelaDoTrem {
  numeros: ReadonlyMap<string, number>
  caras: ReadonlyMap<number, string>
  lista: string
}
export interface VistaDoTrem {
  cena: string
  view: PlayerMapView
  /** Do alto, o que ela vê do piso de baixo (`lib/terrenoAlto.ts`). */
  abaixo?: OlharParaBaixo
}

/** Por quem os vagões são cortados: uma jogadora ou, na tela da mesa, o grupo. */
interface QuemOlha {
  vista: VistaDoTrem | null | undefined
  piso: number
  /** As fichas dela: o vagão em que uma delas vai chega inteiro, mesmo no túnel. */
  minhas: ReadonlySet<string>
  mapa: (map: MapData) => MapData
  zonaReveladaAEla: (zoneId: string) => boolean
  /** O chão dela tapa este ponto: só para quem olha do alto. */
  coberto?: (p: RegionPoint) => boolean
}

interface VagaoAVista {
  chave: string
  trem: TremNaCena
  carro: CarroNaCena
  i: number
  parte: readonly [number, number]
}

const NUMEROS = 9999
const ENTRE_PEDIDOS_MS = 300
/** De quantas casas do vagão ela alcança a escada dele. */
const ALCANCE_DE_SUBIR = 1
/** O apito do mestre é ouvido até aqui; cada terço mais longe, mais fraco. */
const ALCANCE_DO_APITO = 60
const NADA: HostResult = { outbound: [] }
const INTEIRO: readonly [number, number] = [0, PARTES_DO_CARRO]
const SEM_TELA: TelaDoTrem = { numeros: new Map(), caras: new Map(), lista: '' }
const NENHUMA: ReadonlySet<string> = new Set()

/** A borda do pedaço, a cada meia casa: vagão nenhum aparece à vista sem mostrar uma borda. */
function* bordaDoCarro(carro: PoseDoVagao, [de, ate]: readonly [number, number], grid: number): Generator<RegionPoint> {
  const ponto = (frente: number, lado: number): RegionPoint => lugarNoMapa(carro, { frente, lado }, grid)
  const [tras, frente] = [de, ate].map((k) => ((k / PARTES_DO_CARRO - 0.5) * carro.comprimento) / grid)
  const meia = carro.largura / 2 / grid
  const aoLongo = Math.max(1, Math.ceil((frente - tras) * 2))
  for (let i = 0; i <= aoLongo; i += 1) {
    const f = tras + ((frente - tras) * i) / aoLongo
    yield ponto(f, -meia)
    yield ponto(f, meia)
  }
  const naPonta = Math.ceil(meia * 4)
  for (let i = 1; i < naPonta; i += 1) {
    const l = -meia + (2 * meia * i) / naPonta
    yield ponto(tras, l)
    yield ponto(frente, l)
  }
}

export function criarTrensNaSessao(ctx: ContextoDoTrem) {
  const { byClient, tableClients, statusOf, sceneFor, inPausedScene, ownership, awayPlayers, secretReveals, floorMapOf, pisoOf, telas, telasDeBaixo, dentros, vistas, pedidos, now, sorte } = ctx
  const { entrar, sair } = criarDentroDoTrem(ctx)

  /** A última tela da mesa, a mesma para todas as TVs; `null` = a TV está à espera, ou a cena dela não tem trem. */
  let vistaDaMesa: (VistaDoTrem & { piso: number }) | null = null
  /** Por jogadora, trem e ficha, a última chegada de que ela já foi avisada. Sem o trem, dois chegando juntos se desmentiriam a cada tique. */
  const avisadas = new Map<string, number>()

  const olharDela = (playerId: string, { map }: HostScene): QuemOlha => ({
    vista: vistas.get(playerId),
    piso: pisoOf(playerId, map),
    minhas: new Set(ownership[playerId] ?? []),
    mapa: (m) => floorMapOf(playerId, m),
    zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true,
  })

  /** Ela, do alto: o piso de baixo pela vista que ela tem dele, sem ficha a bordo, e o que o chão dela tapa fora. `null` = não olha para baixo. */
  function olharDelaParaBaixo(playerId: string): QuemOlha | null {
    const vista = vistas.get(playerId)
    if (vista?.abaixo === undefined) return null
    const { piso, view, cobre } = vista.abaixo
    return { vista: { cena: vista.cena, view }, piso, minhas: NENHUMA, mapa: (m) => mapaDoPiso(m, piso), zonaReveladaAEla: (zoneId) => secretReveals.get(zoneId)?.has(playerId) === true, ...(cobre === null ? {} : { coberto: cobre }) }
  }

  /** Os vagões que quem olha vê agora. Sem a tela desta cena, nenhum; com o terreno escondido dos jogadores, também: os trilhos não vão. */
  function vagoesAVista(scene: HostScene, { vista, piso, minhas, mapa, zonaReveladaAEla, coberto }: QuemOlha): VagaoAVista[] {
    if (scene.trens === undefined || vista === undefined || vista === null || vista.cena !== sceneKey(scene)) return []
    const { map } = scene
    if (!contextoDeCamadas(map).jogadorVe('terreno')) return []
    let ve: ReturnType<typeof pontoAVistaDela> | null = null
    // Lá embaixo não há teto nem zona de cima: basta a volta de quem vai no túnel (`PlayerMapView.noTunel`).
    const noTunelDela = (p: RegionPoint): boolean => vista.view.noTunel?.vision.some((volta) => pointInRing(p, volta)) === true
    const aVista = (carro: CarroNaCena, parte: readonly [number, number], daqui: boolean): boolean => {
      ve ??= pontoAVistaDela({ mapa: mapa(map), vista: vista.view, zonaReveladaAEla })
      for (const p of bordaDoCarro(carro, parte, map.grid)) if ((ve(p) && coberto?.(p) !== true) || (daqui && noTunelDela(p))) return true
      return false
    }
    return scene.trens.flatMap((trem) => {
      if (trem.trem.secret === true || trem.piso !== piso) return []
      const meu = trem.bordo.find((p) => minhas.has(p.tokenId))
      return trem.carros.flatMap((carro, i): VagaoAVista[] => {
        const parte = meu === undefined ? carro.parte : INTEIRO
        if (parte === null || (i !== meu?.vagao && !aVista(carro, parte, meu !== undefined))) return []
        return [{ chave: `${trem.trem.id}|${carro.vagao.id}`, trem, carro, i, parte }]
      })
    })
  }

  /** Todas as fichas dela que estão nesta cena vão num trem, com morro por cima. A que o mestre escondeu não é olho dela, e não conta. */
  function vaiNoTunel(playerId: string, { map, trens }: HostScene): boolean {
    const minhas = ownership[playerId] ?? []
    const piso = pisoOf(playerId, map)
    const delas = map.tokens.filter((t) => minhas.includes(t.id) && t.hidden !== true && pisoDe(t) === piso)
    return delas.length > 0 && delas.every(({ id }) => trens?.some((trem) => trem.bordo.some((p) => p.tokenId === id && lugarNoTunel(trem.carros[p.vagao], p.frente, map.grid))) === true)
  }

  function sortear(usados: ReadonlySet<number>): number {
    let n = 1 + Math.floor(sorte() * NUMEROS)
    while (usados.has(n)) n = (n % NUMEROS) + 1
    return n
  }

  /** `calado`: quem recebe não toca o trem, e a força do som e a do apito não saem. */
  const caraDe = (n: number, { trem: { trem }, carro }: VagaoAVista, grid: number, calado: boolean): CaraNoFio => {
    const { tipo, cor, carga } = carro.vagao
    const casas = (px: number): number => Math.round((px / grid) * 100) / 100
    const forca = (qual: 'fumaca' | 'balanco' | 'som' | 'apito'): number => forcaDoEfeito(trem.efeitos, qual)
    return [n, tipo, casas(carro.comprimento), casas(carro.largura), [forca('fumaca'), forca('balanco'), calado ? 0 : forca('som'), calado ? 0 : forca('apito')], cor ?? '', carga ?? '']
  }

  /** A mensagem desta conexão, ou `null` se a tela dela já está assim. `naTela`: as fichas do recorte dela; `tunel`: ela vai dentro do morro; `deBaixo`: os vistos do alto. */
  function vistaPara(clientId: string, scene: HostScene | null, aVista: readonly VagaoAVista[], naTela: ReadonlySet<string>, { tunel = false, calado = false, deBaixo = false } = {}): HostMessage | null {
    const dela = deBaixo ? telasDeBaixo : telas
    const type = deBaixo ? 'trem.abaixo' : 'trem.vista'
    const antes = dela.get(clientId) ?? SEM_TELA
    if (aVista.length === 0 || scene === null) {
      if (antes.numeros.size === 0) return null
      dela.delete(clientId)
      return { type, t: 0, v: [] }
    }
    const { grid } = scene.map
    const usados = new Set(antes.numeros.values())
    const numeros = new Map<string, number>()
    for (const { chave } of aVista) {
      const n = antes.numeros.get(chave) ?? sortear(usados)
      usados.add(n)
      numeros.set(chave, n)
    }
    const fio = (px: number): number => Math.round((px / grid) * PARTE_DA_CASA)
    const deCasas = (casas: number): number => Math.round(casas * PARTE_DA_CASA)
    const v: VagaoNoFio[] = []
    const novos: CaraNoFio[] = []
    const gente: PassageiroNoFio[] = []
    const caras = new Map<number, string>()
    for (const item of aVista) {
      const { chave, trem, carro, i, parte } = item
      const n = numeros.get(chave)
      if (n === undefined) continue
      const giro = ((Math.round((carro.ang / (2 * Math.PI)) * PARTES_DO_GIRO) % PARTES_DO_GIRO) + PARTES_DO_GIRO) % PARTES_DO_GIRO
      const pose = [n, fio(carro.x), fio(carro.y), giro, parte[0], parte[1], trem.andando ? 1 : 0] as const
      v.push(trem.portas === 0 ? pose : [...pose, trem.portas])
      const cara = caraDe(n, item, grid, calado)
      const texto = JSON.stringify(cara)
      caras.set(n, texto)
      if (antes.caras.get(n) !== texto) novos.push(cara)
      // Ficha que não está no recorte dela não é contada: o vagão parece vazio.
      for (const p of trem.bordo) if (p.vagao === i && naTela.has(p.tokenId)) gente.push([p.tokenId, n, deCasas(p.frente), deCasas(p.lado)])
    }
    // Pela ordem do número, e não da fila: a ordem diria qual vem antes entre os que ela não vê juntos.
    const porNumero = (a: readonly [number, ...unknown[]], b: readonly [number, ...unknown[]]): number => a[0] - b[0]
    v.sort(porNumero)
    novos.sort(porNumero)
    gente.sort((a, b) => (a[0] < b[0] ? -1 : 1))
    const lista = JSON.stringify([v, gente, tunel])
    dela.set(clientId, { numeros, caras, lista })
    if (lista === antes.lista && novos.length === 0) return null
    const t = Math.max(...aVista.map((item) => item.trem.quando))
    return { type, t, v, ...(novos.length === 0 ? {} : { novos }), ...(gente.length === 0 ? {} : { gente }), ...(tunel ? { tunel: 1 } : {}) }
  }

  const fichasNaTela = (vista: VistaDoTrem | null | undefined): ReadonlySet<string> => (vista === null || vista === undefined ? NENHUMA : new Set(vista.view.map.tokens.map((t) => t.id)))

  /** A tela da mesa: um corte só, pela vista do grupo, e os números de cada TV. */
  function tremParaAsTelas(world: HostWorld, so?: string): Outbound[] {
    if (tableClients.size === 0) return []
    const mesa = vistaDaMesa
    const scene = mesa === null ? null : (allScenes(world).find((s) => sceneKey(s) === mesa.cena) ?? null)
    const aVista = scene === null || mesa === null ? [] : vagoesAVista(scene, { vista: mesa, piso: mesa.piso, minhas: NENHUMA, mapa: (m) => mapaDoPiso(m, mesa.piso), zonaReveladaAEla: () => false })
    const naTela = fichasNaTela(mesa)
    return [...tableClients].flatMap((clientId): Outbound[] => {
      const msg = so !== undefined && so !== clientId ? null : vistaPara(clientId, scene, aVista, naTela, { calado: world.somDoTremNaTv !== true })
      return msg === null ? [] : [{ clientId, msg }]
    })
  }

  /** Só quando muda: se dá para sair do metrô agora ou, saindo da cena dele, que ela não está mais lá. */
  function dentroPara(clientId: string, sai: 0 | 1 | null): HostMessage | null {
    if ((dentros.get(clientId) ?? null) === sai) return null
    if (sai === null) dentros.delete(clientId)
    else dentros.set(clientId, sai)
    return sai === null ? { type: 'trem.dentro' } : { type: 'trem.dentro', pode: sai }
  }

  /** O que cada conexão (ou só uma) recebe dos trens agora. */
  function tremParaElas(world: HostWorld, so?: string): Outbound[] {
    const semTrem = allScenes(world).every((c) => c.trens === undefined)
    if (semTrem && telas.size === 0 && telasDeBaixo.size === 0 && dentros.size === 0) return []
    // A queda da TV não passa pelo registro das conexões: a tela dela sai daqui.
    for (const clientId of telas.keys()) if (!byClient.has(clientId) && !tableClients.has(clientId)) telas.delete(clientId)
    const feitas = new Map<string, { scene: HostScene | null; aVista: VagaoAVista[]; naTela: ReadonlySet<string>; tunel: boolean; abaixo: VagaoAVista[]; naTelaDeBaixo: ReadonlySet<string>; sai: 0 | 1 | null }>()
    const outbound: Outbound[] = []
    for (const [clientId, playerId] of byClient) {
      if (so !== undefined && so !== clientId) continue
      let feita = feitas.get(playerId)
      if (feita === undefined) {
        const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
        const aVista = scene === null ? [] : vagoesAVista(scene, olharDela(playerId, scene))
        const doAlto = olharDelaParaBaixo(playerId)
        const abaixo = scene === null || doAlto === null ? [] : vagoesAVista(scene, doAlto)
        feita = { scene, aVista, naTela: fichasNaTela(vistas.get(playerId)), tunel: scene !== null && aVista.length > 0 && vaiNoTunel(playerId, scene), abaixo, naTelaDeBaixo: fichasNaTela(doAlto?.vista), sai: scene === null ? null : podeSairDoTrem(ownership[playerId] ?? [], scene, world) }
        feitas.set(playerId, feita)
      }
      const daqui = vistaPara(clientId, feita.scene, feita.aVista, feita.naTela, { tunel: feita.tunel })
      const deBaixo = vistaPara(clientId, feita.scene, feita.abaixo, feita.naTelaDeBaixo, { calado: true, deBaixo: true })
      for (const msg of [daqui, deBaixo, dentroPara(clientId, feita.sai)]) if (msg !== null) outbound.push({ clientId, msg })
    }
    outbound.push(...tremParaAsTelas(world, so))
    return outbound
  }

  /** O vagão que esta conexão conhece por `n`, na cena de agora. */
  function vagaoDoNumero(clientId: string, scene: HostScene, n: number): { trem: TremNaCena; carro: CarroNaCena } | null {
    const chave = [...(telas.get(clientId)?.numeros ?? [])].find(([, num]) => num === n)?.[0]
    for (const trem of scene.trens ?? []) {
      const carro = trem.carros.find((c) => `${trem.trem.id}|${c.vagao.id}` === chave)
      if (carro !== undefined) return { trem, carro }
    }
    return null
  }

  function handleTrem(clientId: string, msg: TremPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined || statusOf(playerId) !== 'playing' || !(ownership[playerId] ?? []).includes(msg.tokenId)) return NADA
    const scene = sceneFor(playerId, world)
    const token = scene?.map.tokens.find((t) => t.id === msg.tokenId)
    if (scene === null || token === undefined) return NADA
    const at = now()
    if (at - (pedidos.get(playerId) ?? -Infinity) < ENTRE_PEDIDOS_MS) return NADA
    pedidos.set(playerId, at)
    const recusa = (reason: RecusaDoTrem): HostResult => ({ outbound: [{ clientId, msg: { type: 'trem.recusa', reason } }] })
    const resposta = (feito: HostResult | RecusaDoTrem): HostResult => (typeof feito === 'string' ? recusa(feito) : feito)
    if (inPausedScene(scene)) return recusa('paused')
    const deDentro = tremDaCenaDeDentro(scene, world)
    // Na batalha o trem está parado, e subir ou descer é andar: conta no passo dela. Na cena de dentro o trem segue, e a porta é uma passagem.
    if (deDentro === null && ctx.emBatalha(scene)) return recusa('batalha')
    if (awayPlayers.has(playerId) || travaDaFichaDoJogador(token) !== null) return recusa('locked')
    const { map } = scene
    const naTela = fichasNaTela(vistas.get(playerId))
    const vai = (lugar: RegionPoint): HostResult => ({ outbound: [], applyMove: { tokenId: token.id, x: lugar.x, y: lugar.y, ...ctx.backgroundSceneId(scene, world) } })

    if (msg.type === 'trem.subir') {
      const achado = vagaoDoNumero(clientId, scene, msg.n)
      if (achado === null || achado.trem.piso !== pisoDe(token)) return NADA
      const { trem, carro } = achado
      if (trem.andando) return recusa('andando')
      if (folgaDoCarro(carro, { x: token.x, y: token.y, raio: 0 }) > (ALCANCE_DE_SUBIR + token.size / 2) * map.grid) return recusa('longe')
      if (!passaPelaPorta(carro, token, trem.portas)) return recusa('portas')
      const porDentro = entrar({ clientId, playerId, scene, token, world }, trem, trem.carros.indexOf(carro))
      if (porDentro !== null) return resposta(porDentro)
      // Só a ficha que ela vê ocupa lugar: desviar de uma escondida contaria que há alguém ali.
      const ocupados = map.tokens.filter((t) => t.id !== token.id && naTela.has(t.id) && pisoDe(t) === trem.piso)
      return vai(lugarNoMapa(carro, lugarLivreNoVagao(carro, ocupados, token, map.grid), map.grid))
    }
    if (deDentro !== null) return resposta(sair({ clientId, playerId, scene, token, world }, deDentro))
    const trem = scene.trens?.find((t) => t.bordo.some((p) => p.tokenId === token.id))
    const lugar = trem?.bordo.find((p) => p.tokenId === token.id)
    if (trem === undefined || lugar === undefined) return NADA
    if (trem.andando) return recusa('andando')
    if (lugarNoTunel(trem.carros[lugar.vagao], lugar.frente, map.grid)) return recusa('tunel')
    const vagao = trem.carros[lugar.vagao]
    if (trem.portas === 0 && !passaPelaPorta(vagao, token, 0)) return recusa('portas')
    const { mapa, cortada } = ctx.chaoDeQuemChega(playerId, map, token)
    const andar = mapaDoPiso(mapa, pisoDe(token))
    const naoVe = new Set(map.tokens.filter((t) => !naTela.has(t.id)).map((t) => t.id))
    const raio = (token.size * map.grid) / 2
    // Do metrô, só pelo lado em que a porta abriu.
    const foraDoTrem = (casa: RegionPoint): boolean => trem.carros.every((c) => folgaDoCarro(c, { ...casa, raio }) >= 0) && passaPelaPorta(vagao, casa, trem.portas)
    // Quem está no vagão está sempre "em cima do veículo": a casa é a livre mais perto, ao lado do trem.
    // Primeiro, a casa em que ela não prende o próprio trem na partida.
    const semSegurar = (c: RegionPoint): boolean => foraDoTrem(c) && naoSeguraOTrem(map, trem, { id: token.id, x: c.x, y: c.y, size: token.size }, 'jogadora')
    for (const serve of [semSegurar, foraDoTrem]) {
      const casa = disembarkSpot(andar, { ...token, id: `trem-${token.id}` }, token, naoVe, escondidosDosJogadores(andar), (c) => serve(c) && !cortada(token, c))
      if (casa !== null && serve(casa)) return vai(casa)
    }
    return recusa('sem_saida')
  }

  /** O aviso desta jogadora, ou `null`. O que o corte calou agora não conta como avisado: saindo do esconderijo, o trem ainda avisa. */
  function avisoParaEla(playerId: string, world: HostWorld, { sceneId, tremId, fichas }: QuemOTremAvisa): HostMessage | null {
    const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
    const trem = scene === null || (scene.sceneId ?? '') !== sceneId ? undefined : scene.trens?.find((t) => t.trem.id === tremId)
    if (scene === null || trem === undefined || trem.trem.secret === true || trem.trem.aviso === undefined) return null
    const { vista, piso, minhas, mapa, zonaReveladaAEla } = olharDela(playerId, scene)
    if (vista === undefined || vista === null || vista.cena !== sceneKey(scene) || trem.piso !== piso || !contextoDeCamadas(scene.map).jogadorVe('terreno')) return null
    const naTela = fichasNaTela(vista)
    const chave = (tokenId: string): string => `${playerId}|${tremId}|${tokenId}`
    const novas = fichas.filter((f) => minhas.has(f.tokenId) && naTela.has(f.tokenId) && avisadas.get(chave(f.tokenId)) !== f.vez)
    if (novas.length === 0) return null
    // O pincel do mestre abre a zona casa a casa: ali ela vê o trem, como no corte dos vagões.
    const segredo = lugarEscondidoDela({ mapa: mapa(scene.map), vista: vista.view, zonaReveladaAEla }, true)
    // Debaixo de telhado fechado ela também não vê o trem.
    const naoVe = (p: RegionPoint): boolean => segredo(p) || vista.view.roofs.some((teto) => pointInPolygonInclusive(p, teto))
    const dela = novas.filter((f) => !f.caminho.some(naoVe))
    for (const { tokenId, vez } of dela) avisadas.set(chave(tokenId), vez)
    // Duas fichas dela no mesmo trilho são um aviso só.
    return dela.length === 0 ? null : { type: 'trem.aviso', lado: dela[0].lado, tremor: trem.trem.aviso.tremor, apito: forcaDoEfeito(trem.trem.efeitos, 'apito') }
  }

  /** O primeiro vagão deste trem que a conexão tem na tela. */
  const vagaoNaTela = (clientId: string, { trem, carros }: TremNaCena): number | undefined => {
    const numeros = telas.get(clientId)?.numeros
    return carros.flatMap((c) => numeros?.get(`${trem.id}|${c.vagao.id}`) ?? [])[0]
  }

  /** O apito na TV, com o som dela ligado: só do trem que ela mostra. Do que ela não vê, nada: ela é de todos, e contaria dele à mesa inteira. */
  function apitoNasTelas(world: HostWorld, sceneId: string, tremId: string): Outbound[] {
    const scene = allScenes(world).find((s) => sceneKey(s) === vistaDaMesa?.cena)
    if (world.somDoTremNaTv !== true || scene === undefined || (scene.sceneId ?? '') !== sceneId) return []
    const trem = scene.trens?.find((t) => t.trem.id === tremId)
    return [...tableClients].flatMap((clientId): Outbound[] => {
      const n = trem === undefined ? undefined : vagaoNaTela(clientId, trem)
      return n === undefined ? [] : [{ clientId, msg: { type: 'trem.apito', n } }]
    })
  }

  const metodosDoTrem: SessaoDoTrem = {
    tremAndou: (source) => ({ outbound: tremParaElas(toWorld(source)) }),

    tremApitou(source, sceneId, tremId, doMestre) {
      const world = toWorld(source)
      const outbound = apitoNasTelas(world, sceneId, tremId)
      for (const [clientId, playerId] of byClient) {
        const scene = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null
        const trem = scene === null || (scene.sceneId ?? '') !== sceneId ? undefined : scene.trens?.find((t) => t.trem.id === tremId)
        if (scene === null || trem === undefined || trem.trem.secret === true) continue
        const n = vagaoNaTela(clientId, trem)
        if (n !== undefined) outbound.push({ clientId, msg: { type: 'trem.apito', n } })
        if (n !== undefined || !doMestre) continue
        const minhas = new Set(ownership[playerId] ?? [])
        const longe = Math.min(...scene.map.tokens.filter((t) => minhas.has(t.id)).flatMap((t) => trem.carros.map((c) => Math.hypot(c.x - t.x, c.y - t.y) / scene.map.grid)))
        if (longe > ALCANCE_DO_APITO) continue
        outbound.push({ clientId, msg: { type: 'trem.apito', forca: longe <= ALCANCE_DO_APITO / 3 ? 3 : longe <= (2 * ALCANCE_DO_APITO) / 3 ? 2 : 1 } })
      }
      return { outbound }
    },

    tremAvisou(source, { sceneId, tremId, fichas }) {
      const world = toWorld(source)
      const recados = new Map<string, HostMessage | null>()
      return {
        outbound: [...byClient].flatMap(([clientId, playerId]): Outbound[] => {
          let msg = recados.get(playerId)
          if (msg === undefined) {
            msg = avisoParaEla(playerId, world, { sceneId, tremId, fichas })
            recados.set(playerId, msg)
          }
          return msg === null ? [] : [{ clientId, msg }]
        }),
      }
    },
  }

  /** Este passo atravessa a porta fechada de um metrô parado? O que a tela dela não mostra não barra: a recusa o contaria. Na batalha se entra e sai andando. */
  function portaNoCaminho(clientId: string, scene: HostScene, token: Token, para: RegionPoint): boolean {
    const numeros = telas.get(clientId)?.numeros
    if (scene.trens === undefined || numeros === undefined || ctx.emBatalha(scene)) return false
    return scene.trens.some((trem) => {
      if (trem.piso !== pisoDe(token)) return false
      const carroEm = ({ x, y }: RegionPoint): CarroNaCena | undefined => trem.carros.find((c) => folgaDoCarro(c, { x, y, raio: 0 }) <= 0)
      const [deste, aquele] = [carroEm(token), carroEm(para)]
      const carro = deste ?? aquele
      // De um carro a outro não há porta no meio.
      if (carro === undefined || (deste !== undefined && aquele !== undefined)) return false
      return numeros.has(`${trem.trem.id}|${carro.vagao.id}`) && !passaPelaPorta(carro, deste === undefined ? token : para, trem.portas)
    })
  }

  /**
   * O passo que termina num vagão com mapa de dentro é entrar nele, como no botão: em cima do carro, na cena da rua, ela viajaria por fora.
   * Vale também para o passo de quem o mestre pôs ali. `null` = é só um passo.
   */
  function entraPeloPasso(clientId: string, scene: HostScene, token: Token, para: RegionPoint, world: HostWorld): HostResult | 'a_bordo' | null {
    const [playerId, numeros] = [byClient.get(clientId), telas.get(clientId)?.numeros]
    if (playerId === undefined || numeros === undefined || ctx.emBatalha(scene) || portaNoCaminho(clientId, scene, token, para)) return null
    for (const trem of scene.trens ?? []) {
      if (trem.trem.dentro === undefined || trem.andando || trem.piso !== pisoDe(token)) continue
      const vagao = trem.carros.findIndex((c) => numeros.has(`${trem.trem.id}|${c.vagao.id}`) && folgaDoCarro(c, { x: para.x, y: para.y, raio: 0 }) <= 0)
      if (vagao >= 0) return entrar({ clientId, playerId, scene, token, world }, trem, vagao, para)
    }
    return null
  }

  return {
    metodosDoTrem,
    handleTrem,
    entraPeloPasso,
    tremParaElas,
    /** A tela que acabou de ser montada para ela: é por ela que os vagões são cortados. */
    guardarVista: (playerId: string, scene: HostScene, view: PlayerMapView, abaixo: OlharParaBaixo | null): void => {
      if (scene.map.trens === undefined) vistas.delete(playerId)
      else vistas.set(playerId, { cena: sceneKey(scene), view, ...(abaixo === null ? {} : { abaixo }) })
    },
    /** O mesmo para a tela da mesa, pela vista do grupo. `null`: a TV não mostra cena nenhuma. */
    guardarVistaDaMesa: (scene: HostScene | null, view: PlayerMapView | null, piso: number): void => {
      vistaDaMesa = scene === null || view === null || scene.map.trens === undefined ? null : { cena: sceneKey(scene), view, piso }
    },
    /** Conexão nova começa sem vagão nenhum na tela. */
    tremNaEntrada: (clientId: string, world: HostWorld): Outbound[] => {
      telas.delete(clientId)
      telasDeBaixo.delete(clientId)
      dentros.delete(clientId)
      return tremParaElas(world, clientId)
    },
    /**
     * Por que o trem não deixa esta ficha dar este passo: ela vai num que anda, ou parado dentro do túnel; ou há uma porta de metrô fechada
     * no caminho. O oculto não prende: a recusa o contaria.
     */
    presaNoTrem: (clientId: string, scene: HostScene, { tokenId, x, y }: { tokenId: string; x: number; y: number }): 'no_trem' | 'trem_portas' | null => {
      const preso = scene.trens?.some((trem) => trem.trem.secret !== true && trem.bordo.some((p) => p.tokenId === tokenId && (trem.andando || lugarNoTunel(trem.carros[p.vagao], p.frente, scene.map.grid)))) === true
      if (preso) return 'no_trem'
      const token = scene.trens === undefined ? undefined : scene.map.tokens.find((t) => t.id === tokenId)
      return token !== undefined && portaNoCaminho(clientId, scene, token, { x, y }) ? 'trem_portas' : null
    },
  }
}
