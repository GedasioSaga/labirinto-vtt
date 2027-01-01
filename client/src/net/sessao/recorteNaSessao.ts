import type { LeitorDoPreludio } from '../../regras/reveladoNoPino'
import type { CenariosNaSessao } from '../cenariosNaSessao'
import { type CompanionMarks, type OwnTokenElsewhere, memoryVetoRings, playerEyeTokens, type PlayerMapView, filterMapForPlayer, comCabineParaJogador, marcarTrancasParaJogador, waitingTokensForPlayer, sceneNameForPlayer, type TrancasDaCena, visaoDaTela, zonaAbertaA } from '../../lib/fogFilter'
import { conheceACidade } from '../../lib/nevoa/estiloParaJogador'
import { oDoTerreno } from '../../lib/nevoa/memoriaDaPlanta'
import { semALojaDosFechados } from '../../lib/nevoa/pinoNovoParaJogador'
import { signalColor } from '../../lib/signals'
import { type FloorPiece, type MapData, type DoorState, type RegionPoint, type TokenContract, type Token } from '../../types/map'
import { type HostWorld, allScenes, travelLookup, tableSceneKey, type HostScene, sceneKey, type RpgDoMundo } from './mundoDaSessao'
import { type BarrasParaJogador, barrasParaJogador } from '../../lib/vidaDaFicha'
import { type FormasVisiveis, formasVisiveisDoMapa } from '../../lib/mudarFicha'
import { type PastilhasDasFichas, pastilhasDasFichasDoMapa } from '../../lib/condicoes/pastilhas'
import { type TipoDeAura, mapaComAsAurasDasFormas } from '../../lib/auras'
import { aurasDasFormasDoMapa } from '../../lib/batalha/transformacao'
import { aliadosDe } from '../../lib/batalha/equipes'
import { type FloorsWire, type HostMessage } from '../protocol'
import { personagensCegos } from '../../lib/cegueira/fichasCegas'
import { markAll, markRings, mesmoFio, forgetInside, ringTouchesRect, type Casas, type Exploration } from '../../lib/exploration'
import { explorationGrewSince, comParedesReveladas, planOfSent, encodeExplorationKept, esperaDoMundo, type EsperaDaTela, type SnapshotMessage, type TelaSemRev, contentOf, extrasOf, sameViewInputs, doorsKey, samePlan, type SentView, type ViewInputs } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'
import { oneWayExitsOf } from '../../lib/pinTravel'
import { gravarSemOSegredo, rememberDoor, type PlayerMemory, type SceneMemory, type VistaSemOSegredo } from '../memoriaNoHost'
import { esbarradasNoLugar } from '../../lib/nevoa/esbarraoNaSecreta'
import { strictlyInside } from '../../lib/nevoa/salaSecreta'
import { addToSet, inAnyRing, porAtravessarNoFio } from './utilidadesDaSessao'
import { caminhosParaJogador } from '../../lib/batalha/caminhoAndado'
import { centroDaCasa } from '../../lib/batalha/blocos'
import { type OlharParaBaixo, type TerrenoAlto, terrenoAltoDoJogador } from '../../lib/terrenoAlto'
import { devolverMoveis } from './plantaLembradaNaSessao'
import { devolverDaMesa, guardarOlhar, lembrancaParaORecorte, lembrancaVazia, soDaMesaGravada, trazerPortasDeBaixo } from './lembrancaDeCima'
import { comBalcaoParaJogador, temBalcao } from '../../regras/populacao/loja/balcao'
import { comVitrineNaTela } from '../../regras/loja/naTela'
import { horaDaCena, luzParaJogador, luzDoPisoDeBaixo, periodoDaCena, type PeriodoLido } from '../../lib/periodo'
import { reuseUnchanged, type LeituraDoPatch, type PlayerViewContent, diffView, isEmptyViewPatch } from '../viewPatch'
import { comExploradoDeAntes } from '../exploradoDeAntes'
import { type HostResult } from './resultadoDaSessao'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type PinosQueElaTem, type PlayerRecord } from './registrosDaSessao'
import { type PapeisDosDocumentos } from '../../documentos/recorte'
import { type VidaNoFio } from '../protocoloDaVida'
import type { RastrosNoFio } from '../../regras/rastrosNoFio'
import { corpoParaOFio } from '../../regras/corpoNaTela'
import { chaveDaAtmosfera, comAAtmosfera } from './atmosferaNaSessao'
import { ceuDaCena } from '../../regras/calendario/horaSolar'
import type { HoraDoSol } from '../../regras/calendario/tipos'
import { efeitosDasFichasDoMapa, mapaComOsEfeitos } from '../../lib/condicoes/efeitosNaFicha'
import { comSegundaBarra } from '../../lib/segundaBarra'
import { mapaComMaquinasAcesas } from '../../regras/cassino/noMapa'
import type { CassinoNoHost } from '../cassinoNoHost'
import { comParedesDaImagem } from '../../lib/importarMapa/paredesDaImagem'
import type { NevoaDoGrupoNaSessao } from './nevoaDoGrupoNaSessao'
import type { AvistamentoNaSessao } from './avistamentoNaSessao'
import { criarTelasPorCompletar, naOrdemDoPlano, pedacoDaTela, planoPertoPrimeiro } from './cidadeEmPedacos'

// RECORTE NA SESSÃO: a vista que vai a cada jogador. O snapshot (com as camadas do mapa:
// barras, formas, pastilhas, auras), a chave da tela, o patch contra a última tela mandada
// e o reenvio. Saiu de hostSession.ts (Fase 3).

export interface ContextoDoRecorte {
  /** PRELÚDIO: o que esta jogadora pode ler (`preludioNaSessao.ts`). */
  leitorPara: (playerId: string) => LeitorDoPreludio | undefined
  options: HostSessionOptions
  now: () => number
  players: Map<string, PlayerRecord>
  ownership: Record<string, string[]>
  /** O `memorySeq` do closure: é `let` e não entra por valor. */
  lerMemorySeq: () => number
  definirMemorySeq: (valor: number) => void
  papeisDaSessao: () => PapeisDosDocumentos
  peeks: Map<string, { sceneKey: string; wallId: string; until: number }>
  enteredRooms: Map<string, Map<string, Set<string>>>
  casasAtLastCut: WeakMap<PlayerMemory, Casas>
  seenPins: Map<string, PinosQueElaTem>
  pinAudiences: Map<string, Set<string>>
  secretReveals: Map<string, Set<string>>
  pinReceived: Map<string, Set<string>>
  cenarios: CenariosNaSessao
  fichasDaTela: Map<string, { mapId: string; fichas: readonly { id: string; name: string }[] }>
  telaDoJogador: Map<string, MapData>
  lastViews: Map<string, ViewInputs>
  /** AVISTAMENTO: das fichas que saem da tela, as que não viram o contorno "há 2 s" (`avistamentoNaSessao.ts`). */
  comATela: AvistamentoNaSessao['comATela']
  cassinoNoHost: Pick<CassinoNoHost, 'acesos'>
  sentViews: Map<string, SentView>
  patchClients: Map<string, LeituraDoPatch>
  patchMinSnapshotLength: number
  /** O `ownershipRev` do closure: é `let` e não entra por valor. */
  lerOwnershipRev: () => number
  /** R0.2b: o número de versão de cada conexão; o carimbo vai no `messageFor`, quando a tela sai para ela. */
  revPorConexao: RevPorConexao
  factorFor: (playerId: string) => number
  radiusFor: (playerId: string, map?: MapData) => number
  loansFor: (playerId: string) => Map<string, TokenContract>
  emBatalha: (scene: HostScene) => boolean
  trancasDe: (map: MapData) => TrancasDaCena
  sessionPeriod: () => PeriodoLido | null
  horaDoSol: () => HoraDoSol | null
  nevoaDoGrupo: Pick<NevoaDoGrupoNaSessao, 'entregarNoRecorte'>
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  /** O `cegosDoMundo = ...` do closure: é `let`. */
  definirCegosDoMundo: (valor: ReadonlySet<string>) => void
  /** O `rpgDoMundo = ...` do closure: é `let`. */
  definirRpgDoMundo: (valor: RpgDoMundo | undefined) => void
  pisoOf: (playerId: string, map: MapData) => number
  floorMapOf: (playerId: string, map: MapData) => MapData
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  rememberedPlaces: (playerId: string) => string[]
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  esquecerForaDoChao: (memory: SceneMemory, floorMap: MapData, chaoDele: () => FloorPiece[], seen?: Exploration) => void
  esquecerSalasQueAbriram: (map: MapData, memory: Pick<PlayerMemory, 'exp' | 'secretasFechadas'>, cut: PlayerMapView) => boolean
  inheritFromTokens: (playerId: string, map: MapData, memory: PlayerMemory, chaoDele: () => FloorPiece[]) => void
  recordTokenMemories: (playerId: string, map: MapData, olhos: PlayerMapView['eyes'], vista: VistaSemOSegredo, doorsById: ReadonlyMap<string, DoorState>, seq: number) => void
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  elsewhereFor: (playerId: string, world: HostWorld, here: HostScene) => OwnTokenElsewhere[]
  viewInputsFor: (playerId: string, world: HostWorld, here: HostScene) => ViewInputs
  ocupadasKey: (playerId: string, world: HostWorld) => string
  roomTextCardsFor: (playerId: string, mapId: string, view: PlayerMapView) => HostMessage[]
  floorsFor: (playerId: string, scene: HostScene, world: HostWorld) => FloorsWire | undefined
  planRevealedFor: (playerId: string, scene: HostScene) => boolean
  isOtherPlayersToken: (playerId: string, tokenId: string) => boolean
  waitingTokenIds: () => Set<string>
  settleWait: (playerId: string, mapId: string, view: PlayerMapView) => HostMessage[]
  meusPersonagensDe: (playerId: string, world: HostWorld) => Set<string>
  fichasDoPersonagem: (playerId: string, world: HostWorld) => { token: Token; scene: HostScene }[]
  ocupadasPorOutros: (playerId: string, world: HostWorld) => Set<string>
  /** GENTE DE FUNDO (R0.2a, `net/vidaNoHost.ts`): a `vida` da tela dele; `undefined` = o campo nem sai. */
  vidaDoJogador: (playerId: string, scene: HostScene, view: PlayerMapView) => VidaNoFio | undefined
  /** TREM: a tela que ela recebe agora, por onde os vagões são cortados até a próxima (`trensNaSessao.ts`). */
  guardarVista: (playerId: string, scene: HostScene, view: PlayerMapView, abaixo: OlharParaBaixo | null) => void
  /** RASTROS (`net/rastrosNoHost.ts`): as marcas no chão que a tela dele leva; `undefined` = o campo nem sai. */
  rastrosDoJogador: (playerId: string, scene: HostScene, view: PlayerMapView) => RastrosNoFio | undefined
  /** A VISTA DO JOGADOR (`net/vistaDoPredioNoHost.ts`): a `vista.predio` desta tela, só quando mudou. */
  vistaDoPredioPara: (playerId: string, scene: HostScene, world: HostWorld, view: PlayerMapView) => HostMessage[]
  /** A VIAGEM (`net/viagemNoHost.ts`): a `fundo.viagem` desta tela, só quando mudou. */
  viagemPara: (playerId: string, scene: HostScene) => HostMessage[]
}

export function criarRecorteNaSessao(ctx: ContextoDoRecorte) {
  const {
    options, now, players, ownership, lerMemorySeq, definirMemorySeq, papeisDaSessao, peeks, enteredRooms,
    casasAtLastCut, seenPins, pinAudiences, secretReveals, pinReceived, cenarios, fichasDaTela, telaDoJogador, lastViews, comATela, cassinoNoHost,
    sentViews, patchClients, patchMinSnapshotLength, lerOwnershipRev, revPorConexao, factorFor, radiusFor,
    loansFor, emBatalha, trancasDe, sessionPeriod, horaDoSol, nevoaDoGrupo, tokenRadiusIn, definirCegosDoMundo, definirRpgDoMundo, pisoOf,
    floorMapOf, existingMemory, rememberedPlaces, memoryFor, esquecerForaDoChao, esquecerSalasQueAbriram,
    inheritFromTokens, recordTokenMemories, sceneFor, elsewhereFor, viewInputsFor, ocupadasKey, roomTextCardsFor,
    floorsFor, planRevealedFor, isOtherPlayersToken, waitingTokenIds, settleWait, meusPersonagensDe,
    fichasDoPersonagem, ocupadasPorOutros, vidaDoJogador, guardarVista, rastrosDoJogador, vistaDoPredioPara, viagemPara, leitorPara,
  } = ctx

  /**
   * MARCA DE COMPANHEIRO: nome e cor de sinal de cada jogador da mesa (a mesma
   * cor do sinal dele). O recorte só a pendura em ficha que o jogador já recebe.
   */
  const companionMarks = (): CompanionMarks => new Map([...players.values()].map((p) => [p.playerId, { name: p.name, color: signalColor(p.playerId) }]))

  /**
   * BARRA DE VIDA: por token deste mapa, a proporção da ficha do sistema ligada
   * (`lib/vidaDaFicha.ts`). Só a proporção chega ao recorte; quem a vê (ficha de
   * jogador, ou a que ele controla) o recorte decide. Sem ficha no mundo, nenhuma.
   */
  const barrasDoMapa = (map: MapData, world: HostWorld, playerId?: string): BarrasParaJogador | undefined =>
    world.rpg === undefined
      ? undefined
      : comSegundaBarra(
          barrasParaJogador(map.tokens, world.rpg.personagens, world.rpg.sistema, playerId === undefined ? undefined : (personagensDaEquipe(playerId, world) ?? undefined)),
          map,
          world.rpg.personagens,
          world.rpg.sistema,
        )

  /**
   * MUDAR FICHA: por token deste mapa, a imagem da forma que ele mostra fora da
   * batalha (`Token.formaVisivel`, pela ficha de personagem ligada). O recorte
   * a pendura só em ficha que o jogador já recebe. Sem ficha no mundo, ou sem
   * token mostrando forma: nada.
   */
  const formasDoMapa = (map: MapData, world: HostWorld): FormasVisiveis | undefined =>
    world.rpg === undefined ? undefined : formasVisiveisDoMapa(map.tokens, world.rpg.personagens, world.rpg.sistema)

  /**
   * CONDIÇÕES NA FICHA (E4a): por token deste mapa, as pastilhas que a ficha de
   * personagem ligada acende (`lib/condicoes/pastilhas.ts`); a do NPC é a da
   * cópia daquele token. O recorte as pendura só em ficha que o jogador já
   * recebe. Sem ficha no mundo, ou sem ficha com condição: nada.
   */
  const pastilhasDoMapa = (map: MapData, world: HostWorld): PastilhasDasFichas | undefined =>
    world.rpg === undefined ? undefined : pastilhasDasFichasDoMapa(map.tokens, world.rpg.personagens, world.rpg.condicoesCriadas ?? [])

  /**
   * Transformações (M4, D8): por token deste mapa, a aura da forma ligada na ficha de personagem (`aurasDasFormasDoMapa`).
   * Vai no `token.aura` do recorte (`mapaComAsAurasDasFormas`), o campo que já atravessa; nada é gravado no token, e a de
   * antes volta quando a forma acaba. Sem ficha no mundo, ou sem forma de aura ligada: nada.
   */
  const aurasDoMapa = (map: MapData, world: HostWorld): ReadonlyMap<string, TipoDeAura> | undefined =>
    world.rpg === undefined ? undefined : aurasDasFormasDoMapa(map.tokens, world.rpg.personagens, world.rpg.sistema)

  /**
   * BATALHA F1 (seção 3.2): os personagens cuja barra este jogador vê em
   * qualquer ficha — os dele e os dos aliados da equipe (`aliadosDe`). `null` =
   * a mesa não tem equipe: vale a regra de antes (toda ficha de jogador), e
   * nada muda para quem não usa equipes. A tela da mesa não passa por aqui.
   */
  const personagensDaEquipe = (playerId: string, world: HostWorld): ReadonlySet<string> | null => {
    const rpg = world.rpg
    if (rpg === undefined || rpg.equipes === undefined || rpg.equipes.length === 0) return null
    const meus = meusPersonagensDe(playerId, world)
    return new Set([...meus, ...aliadosDe(meus, rpg.equipes, rpg.personagens)])
  }

  /**
   * A MEMÓRIA QUE PASSA DE MÃO EM MÃO (27/12/2026): a da ficha e o que ele viu (`seen`) vão a colegas que não descobriram
   * as salas secretas dele. Marcada pela vista dele, a sala por dentro saía como mancha e, vetada, como buraco, os dois
   * no formato dela. Então elas são marcadas pelo que as fichas dele veriam com TODAS fechadas; a ficha que está dentro de
   * uma não marca nada. O segundo recorte só roda quando a visão, ou um teto, encosta numa sala que ele descobriu.
   */
  const vistaSemOSegredo = (playerId: string, map: MapData, view: PlayerMapView, recortarSoCom: (fichas: string[]) => PlayerMapView): VistaSemOSegredo => {
    const abertas = view.openSecretRooms
    if (abertas.length === 0) return view
    const secretas = [...view.closedSecretRooms, ...abertas]
    const encosta = (anel: RegionPoint[]): boolean =>
      abertas.some(({ points }) => {
        const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)]
        return ringTouchesRect(anel, Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1)
      })
    if (!view.eyes.some((olho) => encosta(olho.vision)) && !view.roofs.some(encosta)) return { ...view, closedSecretRooms: secretas }
    const deFora = playerEyeTokens(floorMapOf(playerId, map), playerId, ownership, loansFor(playerId)).filter((t) => !abertas.some((sala) => strictlyInside(sala.points, t)))
    if (deFora.length === 0) return { vision: [], eyes: [], blocked: [], roofs: [], closedSecretRooms: secretas }
    const fechadas = recortarSoCom(deFora.map((t) => t.id))
    return { ...fechadas, vision: fechadas.eyes.map((olho) => olho.vision) }
  }

  /** O Chão que limita a visão DELE agora (`PlayerMapView.chaoDaVisao`), para conferir o que chega de outra pessoa. */
  const chaoDaVisaoDe = (playerId: string, map: MapData, memory: PlayerMemory): FloorPiece[] =>
    filterMapForPlayer(
      map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, enteredRooms.get(playerId)?.get(map.id),
      loansFor(playerId), memory.seenRooms, secretReveals, memory.secretRooms,
    ).chaoDaVisao

  /**
   * Nunca manda o mapa do host: sempre o recorte de `filterMapForPlayer`. O
   * filtro usa o explorado e as portas lembradas de antes desta visão (a visão
   * atual já entra por si); a marcação vem depois e segue junto para o jogador
   * desenhar a névoa.
   *
   * Devolve o snapshot e, DEPOIS dele, o cartão de texto de cada Sala em que o
   * jogador acabou de entrar pela primeira vez: o mapa dele já tem a Sala
   * quando o cartão abre.
   *
   * `sceneName`: o nome público da cena DELE, já recortado por
   * `sceneNameForPlayer`; `undefined` = o snapshot sai sem o campo.
   *
   * `settled`: a marcação não mudou o explorado desde o snapshot anterior desta
   * cena. Só assim refazer o recorte com o mesmo mapa sairia igual — com chão
   * novo explorado, o filtro seguinte já parte dele. Vale também para o que ela lembra do piso de baixo.
   *
   * `uso`: `'memoria'` é o recorte que só marca o explorado e nunca sai pela rede
   * (o do dono da ficha emprestada, no `broadcast`). Ele não monta a `vida`: os
   * números da gente de fundo só mudam com a tela que sai para a jogadora.
   *
   * A tela sai SEM o `rev` (R0.2b): o número é de cada conexão, e quem a manda carimba na hora do envio
   * (`revPorConexao.ts`). Montar não sobe contador nenhum.
   */
  const snapshotFor = (
    playerId: string,
    map: MapData,
    world: HostWorld,
    sceneName: string | undefined,
    andares: FloorsWire | undefined,
    elsewhere: OwnTokenElsewhere[],
    uso: 'tela' | 'memoria' = 'tela',
  ): { messages: [TelaSemRev, ...HostMessage[]]; settled: boolean } => {
    // A cena dona deste mapa (para "Revelar planta para…", o espiar de porta e a
    // cabine); sem cena correspondente no mundo (não deveria acontecer), uma sem segredos.
    const scene = allScenes(world).find((s) => s.map.id === map.id) ?? { sceneId: null, name: map.name, map }
    // CEGUEIRA: quem é cego vem da ficha DESTE mundo, antes de qualquer recorte (`tokenRadiusIn`).
    definirCegosDoMundo(personagensCegos(world.rpg?.personagens ?? []))
    definirRpgDoMundo(world.rpg)
    const memory = memoryFor(playerId, map, world)
    devolverMoveis(memory, map)
    const exp = memory.exp
    const entered = enteredRooms.get(playerId)?.get(map.id)
    // SÓ IDA: o host enxerga a outra cena e diz, por saída, se o par é a
    // chegada oculta. Ao jogador vai só o booleano (`pinForPlayer`).
    const oneWay = oneWayExitsOf(map, scene.sceneId, travelLookup(allScenes(world)))
    // MODO BATALHA: a parede invisível em que ele esbarrou é parede comum PARA ELE (regra de 27/10).
    // Transformações (M4, D8): a aura da forma ligada vai no token do recorte (a do mestre não muda).
    // O EFEITO DA CONDIÇÃO (22/12/2026, item 31): aura, tamanho e luz da pastilha acesa entram na ficha pela mesma porta.
    const pastilhas = pastilhasDoMapa(map, world)
    const mapaComEfeitos = mapaComAsAurasDasFormas(mapaComOsEfeitos(map, efeitosDasFichasDoMapa(map, pastilhas)), aurasDoMapa(map, world))
    // MAPA PRONTO (item 27): a parede que a imagem desenha não é segredo. Vai antes da revelada, que lhe tiraria a marca.
    const esbarradas = esbarradasNoLugar(map.walls, memory.paredesReveladas)
    const mapaDoRecorte = comAAtmosfera(options, comParedesReveladas(comParedesDaImagem(mapaComEfeitos), esbarradas))
    const barras = barrasDoMapa(map, world, playerId)
    const formas = formasDoMapa(map, world)
    // PEÇA DO ACERVO LIGADA AO JOGADOR: a régua do host (`fichasDoPersonagem`) decide o que não sai `emprestada`.
    const fichasDele = new Set(fichasDoPersonagem(playerId, world).map(({ token }) => token.id))
    /** `fichas`: só com estas no lugar das dele, e com toda sala secreta fechada (a memória que passa adiante). */
    const recortar = (planta: PlayerMemory['plan'] | undefined, fichas?: string[]): PlayerMapView =>
      filterMapForPlayer(
        mapaDoRecorte,
        playerId,
        fichas === undefined ? ownership : { ...ownership, [playerId]: fichas },
        tokenRadiusIn(playerId, map),
        exp,
        memory.doors,
        pinAudiences,
        entered,
        loansFor(playerId),
        memory.seenRooms,
        secretReveals,
        fichas === undefined ? memory.secretRooms : undefined,
        peekingFor(playerId, scene),
        planta,
        memory.marcas,
        oneWay,
        companionMarks(),
        barras,
        formas,
        cenarios.doJogador(playerId),
        papeisDaSessao(),
        pastilhas,
        fichasDele,
        leitorPara(playerId),
        // O esbarrão é só dela: a memória que passa adiante não o leva.
        fichas === undefined ? esbarradas : undefined,
        // O explorado que cresceu sem ele ver traz a planta de agora, e os móveis que ele viu seguem como ele os viu.
        planta === undefined ? memory.plan.construcoes : undefined,
      )
    // FORA DO CHÃO (N6): de "Livre" para "Bloqueado", o que ele lembra fora do Chão sai antes do recorte. O Chão é o da
    // visão DELE, contado por um recorte à parte, que só roda nessa troca: ele não depende do que está lembrado.
    let chaoDaVisao: FloorPiece[] | undefined
    const chaoDele = (): FloorPiece[] => (chaoDaVisao ??= recortar(undefined).chaoDaVisao)
    esquecerForaDoChao(memory, floorMapOf(playerId, map), chaoDele, memory.seen)
    // NÉVOA DO GRUPO: o que o grupo abriu enquanto ele faltou entra na memória antes do recorte.
    nevoaDoGrupo.entregarNoRecorte(playerId, map, memory, chaoDele)
    // MEMÓRIA POR FICHA: o que as fichas que são olho dele já viram entra antes do recorte.
    inheritFromTokens(playerId, map, memory, chaoDele)
    // Planta revelada (cena conhecida por todos, ou "Revelar planta para…"):
    // marcada ANTES do recorte, para a planta sair já neste snapshot. Uma vez
    // por memória: `markAll` varre o mapa inteiro e o snapshot sai a cada passo.
    // PISOS: o veto é o do piso que ele vê (a memória é deste piso).
    if (!memory.planMarked && planRevealedFor(playerId, scene)) {
      const pisoDele = floorMapOf(playerId, map)
      // SALA SECRETA (N3): a fechada entra como chão vazio (o recorte não manda nada de dentro); a aberta, não.
      markAll(exp, memoryVetoRings(pisoDele, playerEyeTokens(pisoDele, playerId, ownership, loansFor(playerId)), memory.secretRooms, zonaAbertaA(playerId, secretReveals)))
      memory.planMarked = true
    }
    // MEMÓRIA DA PLANTA (`memory.plan`): sem ela o explorado mostra o PRESENTE —
    // a parede e o texto que o mestre mudou longe do jogador. Explorado que
    // cresceu fora da visão (ver `explorationGrewSince`) ainda não tem planta
    // lembrada: esse recorte sai sem ela (o presente) e guarda o que saiu.
    const fromExplored = explorationGrewSince(exp, casasAtLastCut.get(memory))
    const planta = fromExplored ? undefined : memory.plan
    let cut = recortar(planta)
    // SALA SECRETA QUE ABRE (N3, passo 4): o lugar dela nasce PRETO, não lembrado.
    // O recorte acima já leu o explorado velho; se a memória mudou, refaz.
    if (esquecerSalasQueAbriram(map, memory, cut)) cut = recortar(planta)
    memory.secretasFechadas = new Map(cut.closedSecretRooms.map((r) => [r.id, r.points]))
    // CABINE DE TRANSPORTE: só as paradas que o recorte JÁ mandou ganham o
    // "aqui/longe" — nada da cabine além disso, nada de parada escondida.
    // O BALCÃO DA LOJA (População, fatia 2): o pino que já saiu ganha só "há quem atenda agora"; o lembrado, só o horário.
    const pinosComCabine = comCabineParaJogador(cut.map.pins, scene.sceneId, world.cabines, ocupadasPorOutros(playerId, world))
    // A LOJA (30/12/2026): e o que abre na vitrine leva a marca. O pino novo, só depois de aberto por ela.
    const aVista = new Set(cut.visiblePinIds)
    const view: PlayerMapView = { ...cut, map: { ...cut.map, pins: semALojaDosFechados(comVitrineNaTela(comBalcaoParaJogador(pinosComCabine, map, horaDaCena(map, sessionPeriod()), aVista, scene.lojasFechadas), map, aVista), pinosComCabine, map, ownership[playerId] ?? []) } }
    // DENTRO DA SALA SECRETA: a sala onde a ficha dele está fica descoberta por
    // ele — continua no mapa lembrado depois que ele sai. Só dele: é a memória
    // desta cena, deste jogador.
    const discoveredBefore = memory.secretRooms.size
    for (const id of view.occupiedSecretRooms) memory.secretRooms.add(id)
    // A zona oculta e a sala secreta fechada viram chão comum na memória, como
    // na visão (N3 e 0.6.39): quem as protege é o recorte, que não manda nada de
    // lá de dentro. Só não vira explorado o que o pincel de revelar mostra sem
    // que ele veja (`blocked`).
    markRings(exp, view.vision, view.blocked)
    // CÔMODO LEMBRADO: o cômodo conhecido levanta a névoa INTEIRO (é o que o
    // jogador vê mais apagado depois de sair), menos o que toca cômodo ainda
    // não visto — a despensa dentro da sala lembrada continua escura. Remarca
    // a cada snapshot, antes do `forgetInside` abaixo: o prédio de teto que
    // fecha apaga o de dentro, e quem volta a entrar recebe os cômodos de volta.
    // Sala dentro do cômodo também bloqueia (`roomsInside`): o prédio de teto
    // (aberto ou fechado) — o contorno do pátio guardado cobriria a casa no
    // meio dele, e o `forgetInside` abaixo só apaga célula — e a Sala comum
    // aninhada (o quarto de porta trancada), que só vira explorada pela visão.
    for (const room of view.rememberedRooms) {
      memory.seenRooms.add(room.id)
      markRings(exp, [room.points], [...view.blocked, ...view.unseenInsideRemembered, ...room.roomsInside])
    }
    // O que ele VIU, à parte: é o que "Dar o que o grupo viu" repassa.
    // Sem as salas secretas que ele descobriu: passa a colega que não as achou, e a mancha teria o formato delas.
    const semOSegredo = vistaSemOSegredo(playerId, map, view, (fichas) => recortar(planta, fichas))
    gravarSemOSegredo(memory, memory.seen, map, semOSegredo, semOSegredo.vision)
    // TETO DE CONSTRUÇÃO: o teto não entra em `view.blocked` (o contorno do
    // prédio não é segredo, e o veto de lá joga fora o anel de visão inteiro,
    // apagando a memória do jogador longe do prédio). O veto do teto é só a
    // grade de células, e é aqui: apaga o que está DENTRO do prédio, inclusive
    // o que o jogador percorreu enquanto o teto estava aberto. Sem esta linha o
    // `explored` que viaja abaixo continuaria desenhando o caminho dele lá
    // dentro depois que ele sai.
    forgetInside(exp, view.roofs)
    memory.vision = view.vision
    memory.plan = fromExplored ? { ...planOfSent(mapaDoRecorte, view.map), ...oDoTerreno(view.plan), construcoes: view.plan.construcoes } : view.plan
    casasAtLastCut.set(memory, exp.blocos)
    memory.tokens = view.map.tokens
    seenPins.set(playerId, { mapId: map.id, pins: view.map.pins, caladas: new Set(view.perguntasCaladas), aVista: new Set(view.visiblePinIds), porAchar: new Map((view.pinosPorAchar ?? []).map(({ id, aVista }) => [id, aVista])) })
    const seenNow = new Set(view.visibleDoorIds)
    definirMemorySeq(lerMemorySeq() + 1)
    const seq = lerMemorySeq()
    const doorsSeen = new Map<string, DoorState>()
    for (const w of view.map.walls) {
      if (w.door === null || !seenNow.has(w.id)) continue
      doorsSeen.set(w.id, w.door)
      rememberDoor(memory, w.id, w.door, seq)
    }
    recordTokenMemories(playerId, map, view.eyes, semOSegredo, doorsSeen, seq)
    // PAINEL PISTAS: o pino que sai aqui com o texto foi RECEBIDO. O "só de
    // perto" visto de longe (`longe`) chega vazio: ainda não conta.
    for (const pin of view.map.pins) {
      if (pin.longe !== true) addToSet(pinReceived, pin.id, playerId)
    }
    // Marca que saiu agora foi vista agora (ou já estava lembrada): passa a valer no explorado.
    for (const m of view.map.marcas ?? []) memory.marcas.add(m.id)
    const sent = new Set(view.map.tokens.map((t) => t.id))
    const ownTokens = (ownership[playerId] ?? []).filter((id) => sent.has(id))
    // JOGADOR TRANCA: a marca do ferrolho e da barra entra DEPOIS de lembrar as
    // portas (não vira memória) e só para quem está do lado da tranca.
    const trancas = trancasDe(map)
    // A barra do pino à vista vira lembrança; o pino na névoa sai com a lembrada.
    for (const pinId of view.visiblePinIds) {
      if (trancas.pinosBarrados.has(pinId)) memory.pinosBarrados.add(pinId)
      else memory.pinosBarrados.delete(pinId)
    }
    // CASSINO: a máquina em que alguém joga sai acesa. Só na tela: nem a memória da planta nem o mapa guardado sabem.
    const recorte = mapaComMaquinasAcesas(marcarTrancasParaJogador(view, new Set(ownTokens), trancas, memory.pinosBarrados), cassinoNoHost.acesos(map.id))
    // BATALHA F1: as fichas que este recorte leva são as cartas que a ordem dos turnos pode mostrar a ele.
    fichasDaTela.set(playerId, { mapId: map.id, fichas: recorte.tokens })
    // O PASSO E A TELA DELE: este recorte é o que ele passa a ver, saia pela entrada, pela troca de ficha ou pelo broadcast.
    telaDoJogador.set(playerId, recorte)
    // ENCONTRO MARCADO: a espera DESTE jogador se resolve antes da marca: a que acabou agora não sai marcada.
    const waitEnded = settleWait(playerId, map.id, view)
    const waiting = waitingTokensForPlayer(view, waitingTokenIds())
    // Só fichas que ele JÁ recebe, e com o rosto: a lista não conta quem está no
    // escuro nem de quem é o vulto ou a ficha disfarçada.
    const partyTokens = view.map.tokens.filter((t) => isOtherPlayersToken(playerId, t.id) && view.fichasSemDono?.has(t.id) !== true).map((t) => t.id)
    memory.party = partyTokens
    memory.covered = [...view.concealed, ...view.roofs]
    memory.ocultas = view.concealed
    // Sem nome público o campo nem existe: `sceneName: undefined` no JSON sumiria, mas no objeto não.
    const where = sceneName === undefined ? {} : { sceneName }
    const explored = encodeExplorationKept(exp)
    const previous = memory.sentExplored
    // Sala secreta descoberta agora também muda o recorte seguinte.
    const settled = previous !== null && mesmoFio(previous, explored) && memory.secretRooms.size === discoveredBefore
    // Objeto novo a cada recorte: é por ele que o fundo sabe que há uma tela nova a reler (`fundoNaSessao.ts`).
    memory.sentExplored = { ...explored }
    // DEBAIXO DA TERRA: só a tela soma a volta de quem vai no túnel; a memória e as contas da sessão ficam com o chão (`view.vision`).
    const naTela = visaoDaTela(view)
    // LUGARES: o id desta memória e a lista das que ele ainda tem. Nada da cena
    // vai junto — nem id, nem nome —, só o contador dele.
    // VER PELA PORTA ABERTA: sem ficha no vão o campo nem sai.
    const base: TelaSemRev = {
      type: 'snapshot',
      map: recorte,
      vision: naTela.vision,
      explored,
      ownTokens,
      concealed: view.concealed,
      ...(view.peek === null ? {} : { peek: view.peek }),
      partyTokens,
      ...where,
      place: memory.place,
      places: rememberedPlaces(playerId),
    }
    // MODO BATALHA: o "está em batalha" da cena DELE e o caminho andado que ele pode ver
    // (o dele inteiro; o do colega só de ficha do recorte e nas casas à vista agora).
    if (emBatalha(scene)) {
      base.batalha = true
      const noMestre = options.getCaminhosDaBatalha?.(tableSceneKey(scene)) ?? null
      if (noMestre !== null) {
        base.caminhos = caminhosParaJogador(noMestre, {
          minhas: new Set(ownership[playerId] ?? []),
          visiveis: new Set(recorte.tokens.map((t) => t.id)),
          aVista: (casa) => inAnyRing(view.vision, centroDaCasa(casa, map.grid)),
        })
      }
    }
    // ZONA DE PERIGO: só o que ele enxerga, e o campo só existe quando há algum.
    if (view.hazards.length > 0) base.hazards = view.hazards
    // GATILHO DE ÁREA: só o que o mestre revelou, mesma regra do campo.
    if (view.gatilhos.length > 0) base.gatilhos = view.gatilhos
    // PORTAS POR ATRAVESSAR: só porta que já foi no recorte dele; o campo só existe quando há alguma.
    const porAtravessar = porAtravessarNoFio(view)
    if (porAtravessar.length > 0) base.porAtravessar = porAtravessar
    // MAPA POR ANDARES: o campo só existe quando há outro andar conhecido.
    if (andares !== undefined) base.andares = andares
    // TERRENO ALTO: o piso de baixo visto de cima e as fichas do piso de cima vistas daqui (`lib/terrenoAlto.ts`).
    // Cena sem pisos, ou nada a mostrar: o campo nem sai, e o snapshot fica igual ao de antes.
    const pisoDele = pisoOf(playerId, map)
    // O que ela já olhou daqui fica lembrado quando ela se afasta (`net/sessao/lembrancaDeCima.ts`).
    const deCima = pisoDele > 0 ? (memory.deCima ??= lembrancaVazia(map)) : undefined
    if (deCima !== undefined) trazerPortasDeBaixo(deCima, existingMemory(playerId, map, pisoDele - 1))
    const olhar = (lembrada = deCima): { alto: TerrenoAlto | null; abaixo: OlharParaBaixo | null } => {
      let abaixo: OlharParaBaixo | null = null
      const alto = terrenoAltoDoJogador({
        mapaInteiro: mapaDoRecorte,
        playerId,
        ownership,
        raio: tokenRadiusIn(playerId, map),
        loans: loansFor(playerId),
        recorte: view,
        only: { pinAudiences, playerId, secretReveals, discoveredSecretRooms: memory.secretRooms, oneWayExits: oneWay, barras, formas, pastilhas, ownership, companions: companionMarks() },
        aoOlharParaBaixo: (olhado) => (abaixo = olhado),
        ...(lembrada === undefined ? {} : { lembranca: lembrancaParaORecorte(lembrada) }),
      })
      return { alto, abaixo }
    }
    let olhado = olhar((deCima === undefined ? null : soDaMesaGravada(deCima)) ?? deCima)
    if (deCima !== undefined && olhado.abaixo !== null && devolverDaMesa(deCima, map, olhado.abaixo.view)) olhado = olhar()
    // A SALA SECRETA QUE ABRE nasce preta também na lembrança de cima: o recorte já a leu, então sai de novo.
    if (deCima !== undefined && olhado.abaixo !== null) {
      if (esquecerSalasQueAbriram(map, deCima, olhado.abaixo.view)) olhado = olhar()
      const fechadas = olhado.abaixo?.view.closedSecretRooms ?? []
      deCima.secretasFechadas = new Map(fechadas.map((r) => [r.id, r.points]))
    }
    const { alto, abaixo: olharParaBaixo } = olhado
    const lembrado = deCima === undefined || olharParaBaixo === null ? null : guardarOlhar(deCima, olharParaBaixo, seq)
    // DIA/TARDE/NOITE: o período DESTA cena e a tinta dele. De dia (ou sem período no mestre) o campo nem sai.
    // TEMA DO AMBIENTE: a tinta é a do PISO dele (o tema do piso, senão o do mapa), até de dia.
    const sessao = sessionPeriod()
    // O SOL DO CALENDÁRIO e a troca de período em curso entram na mesma tinta (22/12/2026, itens 13 e 44).
    const ceu = ceuDaCena(map, horaDoSol())
    // A cor da hora é da cidade: antes de conhecê-la, a tinta é a de sempre. Ela fica no térreo, e quem a conheceu, de lá ou olhando do
    // andar de cima, leva a tinta para todos os andares.
    const conheceu = [memory, existingMemory(playerId, map, 0), existingMemory(playerId, map, 1)].some((m) => conheceACidade(undefined, m?.plan) || conheceACidade(undefined, m?.deCima?.plan))
    const daLuz = conheceu || conheceACidade(view.map, undefined) || conheceACidade(olharParaBaixo?.view.map, undefined) ? map : { ...map, cidade: undefined }
    const luz = luzParaJogador(daLuz, sessao, pisoDele, { passagem: options.getPassagem?.(map) ?? null, ceu })
    if (luz !== null) base.luz = luz
    // O CORPO NA TELA: só a configuração (3 chaves e números, só os ligados); nunca a vida nem a condição de outra ficha.
    const corpoNaTela = corpoParaOFio(options.getCorpoNaTela?.())
    if (corpoNaTela !== null) base.corpoNaTela = corpoNaTela
    // A vista do piso de baixo leva a tinta DELE quando é outra (cada piso no seu tema); igual, nada a mais sai.
    const luzDeBaixo = alto?.abaixo === undefined ? undefined : luzDoPisoDeBaixo(daLuz, sessao, pisoDele, ceu)
    const doQueLembra = lembrado?.explored ?? undefined
    if (alto !== null) base.alto = alto.abaixo === undefined ? alto : { ...alto, abaixo: { ...alto.abaixo, ...(luzDeBaixo === undefined ? {} : { luz: luzDeBaixo }), ...(doQueLembra === undefined ? {} : { explored: doQueLembra }) } }
    // CONE PELO VÃO: campo aditivo, só vai quando há cone.
    if (view.glimpses.length > 0) base.glimpses = view.glimpses
    // QUEDA DO ALCANCE (peça D das sombras): o olhar das fichas DELE; sem ficha com anel de olho, o campo nem sai.
    if (naTela.olhares !== undefined) base.olhares = naTela.olhares
    // CEGUEIRA: só a posição de quem o olho cego sente; sem onda, o campo nem sai.
    if (view.ondas !== undefined) base.ondas = view.ondas
    // GENTE DE FUNDO (R0.2a): o único lugar que monta a `vida` de uma tela. Só a quem lê a vida, só quem está à vista
    // dela agora e com número sorteado (`net/vidaNoHost.ts`); sem ninguém à vista, o campo nem sai.
    const vida = uso === 'tela' ? vidaDoJogador(playerId, scene, view) : undefined
    if (uso === 'tela') guardarVista(playerId, scene, view, olharParaBaixo)
    if (vida !== undefined) base.vida = vida
    // RASTROS: o único lugar que monta os `rastros` de uma tela, no molde da vida (`net/rastrosNoHost.ts`).
    const rastros = uso === 'tela' ? rastrosDoJogador(playerId, scene, view) : undefined
    if (rastros !== undefined) base.rastros = rastros
    // ENCONTRO MARCADO: sem ficha esperando, o campo nem vai: o snapshot sai idêntico ao de antes da feature.
    if (waiting.length > 0) base.waiting = waiting
    // Sem ficha em outra cena o campo nem sai: o snapshot fica igual ao de sempre.
    const snapshot: TelaSemRev = elsewhere.length > 0 ? { ...base, elsewhere } : base
    const vista = uso === 'tela' ? [...vistaDoPredioPara(playerId, scene, world, view), ...viagemPara(playerId, scene)] : []
    return { messages: [snapshot, ...waitEnded, ...roomTextCardsFor(playerId, map.id, view), ...vista], settled: settled && lembrado?.mudou !== true }
  }

  /**
   * A porta que o jogador espia AGORA nesta cena, ou nada. Prazo vencido apaga
   * o registro. Porta que o mestre marcou sem espiar (`DoorState.semEspiar`) no
   * meio da espiada também: o cone fecha no próximo recorte, e desmarcar não o
   * traz de volta — o jogador pede de novo.
   */
  const peekingFor = (playerId: string, scene: HostScene): ReadonlySet<string> | undefined => {
    const peek = peeks.get(playerId)
    if (peek === undefined) return undefined
    if (now() >= peek.until) {
      peeks.delete(playerId)
      return undefined
    }
    if (peek.sceneKey !== sceneKey(scene)) return undefined
    const wall = scene.map.walls.find((w) => w.id === peek.wallId)
    if (wall !== undefined && wall.door !== null && wall.door.semEspiar === true) {
      peeks.delete(playerId)
      return undefined
    }
    return new Set([peek.wallId])
  }

  /** As entradas da tela que não mudam o mapa (`SentView.session`), em JSON. */
  const sessionKeyFor = (playerId: string, world: HostWorld, scene: HostScene | null): string => {
    const map = scene === null ? null : scene.map
    // DIA/TARDE/NOITE: entra o período DA CENA dele, não o da sessão — a troca não mexe em quem está numa cena interior ou fixa sem loja.
    const periodoAqui = sessionPeriod()
    // MODO BATALHA: o `rev` do caminho andado entra — "Zerar caminhos" refaz o recorte de quem está na cena.
    const batalhaAqui = scene !== null && emBatalha(scene)
    const caminhosRev = batalhaAqui ? (options.getCaminhosDaBatalha?.(tableSceneKey(scene))?.rev ?? 0) : null
    // BATALHA F1: quem é da equipe dele entra — a troca de lado refaz as barras de vida sem o mapa mudar.
    const equipe = personagensDaEquipe(playerId, world)
    return JSON.stringify([
      batalhaAqui,
      caminhosRev,
      map === null || periodoAqui === null ? null : periodoDaCena(map, periodoAqui),
      // A LOJA DA CENA: abre e fecha pela hora de quem vive nela, também na cena interior.
      map === null || !temBalcao(map) ? null : horaDaCena(map, periodoAqui),
      // O SOL DO CALENDÁRIO: a hora andou o bastante para o céu DESTA cena mudar, e a tela sai de novo.
      map === null ? null : ceuDaCena(map, horaDoSol()),
      factorFor(playerId),
      equipe === null ? null : [...equipe].sort(),
      // O CORPO NA TELA: o mestre ligou ou mudou a força, e a tela sai de novo sem o mapa mudar.
      corpoParaOFio(options.getCorpoNaTela?.()),
      // A ATMOSFERA: a do grupo e a da hora mudam sem o mapa mudar.
      chaveDaAtmosfera(options, map),
    ])
  }

  const porCompletar = criarTelasPorCompletar({ aplica: (clientId) => patchClients.has(clientId), temTela: (clientId) => sentViews.has(clientId) })

  /**
   * CIDADE GRANDE (P35): só o pedaço da cidade que cabe nesta mensagem (`cidadeEmPedacos.ts`). O resto sai em `telasPorCompletar`, já na
   * ordem em que a lembrança dela fica: a de quem está perto das fichas dela. `jaTem`: o mapa da última tela desta conexão.
   */
  const emPedacos = (clientId: string, playerId: string, world: HostWorld, tela: TelaSemRev, jaTem: MapData | null): TelaSemRev => {
    const falta = pedacoDaTela(tela.map, jaTem) !== null
    porCompletar.marcar(clientId, falta)
    if (!falta) return tela
    // Mesmo com o mundo parado, o próximo envio a esta conexão refaz a tela.
    lastViews.delete(playerId)
    const scene = sceneFor(playerId, world)
    const memory = scene === null ? undefined : existingMemory(playerId, scene.map)
    if (memory === undefined) return tela
    const dela = new Set(tela.ownTokens)
    memory.plan = planoPertoPrimeiro(memory.plan, jaTem, tela.map.tokens.filter((t) => dela.has(t.id)), tela.map.gradeDasCasas ?? tela.map.grid)
    const emOrdem: MapData = { ...tela.map, casasVistas: naOrdemDoPlano(tela.map.casasVistas, memory.plan.casas), quintalVisto: naOrdemDoPlano(tela.map.quintalVisto, memory.plan.quintal) }
    return { ...tela, map: pedacoDaTela(emOrdem, jaTem) ?? emOrdem }
  }

  /**
   * A TELA DA ENTRADA vira a última tela da conexão (análise 18/11, 2.2): sem
   * isto, a primeira mudança depois de cada entrada (F5, volta, "É ela")
   * mandava outra tela inteira, com as fotos. `stable: false`: o próximo
   * broadcast recorta de novo, só que já pode mandar `patch`. A medida da tela
   * sai para toda conexão: o `view.patches` chega DEPOIS do `join`.
   */
  const seedSentView = (clientId: string, playerId: string, world: HostWorld, snapshot: SnapshotMessage): void => {
    const scene = sceneFor(playerId, world)
    if (scene === null) return
    sentViews.set(clientId, {
      playerId,
      map: scene.map,
      radius: radiusFor(playerId),
      ownershipRev: lerOwnershipRev(),
      memory: existingMemory(playerId, scene.map),
      cabines: world.cabines,
      ocupadas: ocupadasKey(playerId, world),
      view: contentOf(snapshot),
      extras: extrasOf(snapshot),
      rev: snapshot.rev,
      snapshotLength: JSON.stringify(snapshot).length,
      stable: false,
      inputs: viewInputsFor(playerId, world, scene),
      session: sessionKeyFor(playerId, world, scene),
    })
  }

  /**
   * A tela deste jogador para esta conexão, lembrando o que foi. `null` = a
   * conexão já tem exatamente esta tela: nada a mandar. Entradas iguais às do
   * último recálculo estável nem recortam de novo — é o jogador parado numa
   * cena onde nada mudou enquanto o mestre arrasta um NPC em outra.
   *
   * O que NÃO sai também protege a névoa: um snapshot de `rev` novo e tela
   * igual diria ao jogador que algo se mexeu onde ele não vê.
   *
   * Quem sabe aplicar (`patchClients`) e já tem uma tela grande
   * (`PATCH_MIN_SNAPSHOT_LENGTH`) recebe só o que mudou nela (`patch`): o
   * passo de um jogador vira as coordenadas de uma ficha, e não o mapa com a
   * foto de todas. Quem não sabe, está saindo da espera ou tem tela pequena
   * recebe o snapshot inteiro.
   *
   * `force`: manda mesmo com a tela igual — a do jogador pode não ser a que o
   * host mandou (ele aplicou algo otimista que o host recusou calado). O
   * `patch` vazio basta: o jogador volta para a última tela recebida.
   */
  const viewIfChanged = (clientId: string, playerId: string, world: HostWorld, force = false): HostMessage[] => {
    const scene = sceneFor(playerId, world)
    const map = scene === null ? null : scene.map
    const radius = radiusFor(playerId)
    const before = map === null ? undefined : existingMemory(playerId, map)
    const last = sentViews.get(clientId)
    const cabines = world.cabines
    const ocupadas = ocupadasKey(playerId, world)
    const inputs = scene === null ? null : viewInputsFor(playerId, world, scene)
    const session = sessionKeyFor(playerId, world, scene)
    const sameInputs =
      last !== undefined &&
      last.playerId === playerId &&
      last.map === map &&
      last.radius === radius &&
      last.ownershipRev === lerOwnershipRev() &&
      last.memory === before &&
      last.cabines === cabines &&
      last.ocupadas === ocupadas &&
      (last.inputs === null || inputs === null ? last.inputs === inputs : sameViewInputs(last.inputs, inputs)) &&
      last.session === session
    if (!force && sameInputs && last.stable) return []
    const planBefore = before === undefined ? null : before.plan
    const planDeBaixoAntes = before?.deCima?.plan
    const doorsBefore = before === undefined ? null : doorsKey(before.doors)
    // `snapshotFor` devolve a tela (ainda sem `rev`) e, atrás dela, os cartões.
    const [montada, ...cards]: [TelaSemRev | null, ...HostMessage[]] =
      scene === null
        ? [null]
        : snapshotFor(playerId, scene.map, world, sceneNameForPlayer(scene), floorsFor(playerId, scene, world), elsewhereFor(playerId, world, scene)).messages
    // CIDADE GRANDE (P35): a página que aplica remendo recebe um pedaço por vez; a antiga, tudo.
    const snapshot = montada === null || !patchClients.has(clientId) ? montada : emPedacos(clientId, playerId, world, montada, last?.view?.map ?? null)
    if (snapshot === montada) porCompletar.marcar(clientId, false)
    const after = map === null ? undefined : existingMemory(playerId, map)
    // O campo do mapa com os mesmos itens volta como o array da tela anterior: o patch o resolve por identidade.
    const fresh = snapshot === null ? null : contentOf(snapshot)
    const view = fresh === null || last === undefined || last.view === null ? fresh : reuseUnchanged(last.view, fresh)
    const extras = snapshot === null ? null : extrasOf(snapshot)
    const out = messageFor(clientId, last, snapshot, view, extras, force, esperaDoMundo(world))
    const memorySettled =
      after === before && (after === undefined || (planBefore !== null && samePlan(planBefore, after.plan) && doorsKey(after.doors) === doorsBefore && (after.deCima === undefined || (planDeBaixoAntes !== undefined && after.deCima.plan !== undefined && samePlan(planDeBaixoAntes, after.deCima.plan)))))
    // Nada saiu: a conexão continua com a tela (e o `rev`) de antes. Saiu: o `rev` é o que o `messageFor` carimbou.
    const sentRev = out === null && last !== undefined ? last.rev : revPorConexao.revDaConexao(clientId)
    const snapshotLength = snapshotLengthAfter(clientId, last, out)
    sentViews.set(clientId, {
      playerId,
      map,
      radius,
      ownershipRev: lerOwnershipRev(),
      memory: after,
      cabines,
      ocupadas,
      view,
      extras,
      rev: sentRev,
      snapshotLength,
      stable: sameInputs && out === null && memorySettled,
      inputs,
      session,
    })
    // O PASSO E A TELA DELE: a mesma tela, com os arrays que não mudaram reaproveitados (as contas do
    // passo guardam cache por eles). Sem cena, a tela é a espera.
    // Com a cidade em pedaços, a sessão fica com a tela inteira: o passo dela não atravessa a casa que ainda vai chegar.
    if (view === null || montada === null) telaDoJogador.delete(playerId)
    else telaDoJogador.set(playerId, snapshot === montada ? view.map : montada.map)
    return out === null ? cards : [out, ...cards]
  }

  /**
   * Tamanho da tela inteira que a conexão tem depois de `out`. Só o snapshot
   * mede (e só para quem aplica `patch`, o único que usa a medida); patch e
   * nada mantêm a medida da tela inteira de onde partiram.
   */
  const snapshotLengthAfter = (clientId: string, last: SentView | undefined, out: HostMessage | null): number => {
    if (out === null || out.type === 'patch') return last === undefined ? 0 : last.snapshotLength
    if (out.type !== 'snapshot' || !patchClients.has(clientId)) return 0
    return JSON.stringify(out).length
  }

  /**
   * O que sai para a conexão, dada a última tela dela (`last`) e a de agora. `null` = nada.
   * O CARIMBO (R0.2b): a tela e o patch levam o `rev` seguinte DESTA conexão, posto só aqui, quando saem para ela.
   * O que não sai não sobe o número: o pulo entre dois patches dela não conta o que andou fora da vista.
   */
  const messageFor = (
    clientId: string,
    last: SentView | undefined,
    snapshot: TelaSemRev | null,
    view: PlayerViewContent | null,
    extras: string | null,
    force: boolean,
    espera: EsperaDaTela,
  ): HostMessage | null => {
    const had = last === undefined ? undefined : last.view
    if (snapshot === null || view === null) return had === null ? null : espera
    const inteira = (): SnapshotMessage => revPorConexao.carimbarTela(clientId, snapshot)
    // Sem tela anterior (primeira vez, ou saindo da espera): só o snapshot serve.
    if (last === undefined || had === undefined || had === null) return inteira()
    // O que o `patch` não leva mudou (batalha, lugares…): vai inteiro.
    if (last.extras !== extras) return inteira()
    // A MEMÓRIA EM BLOCOS: o remendo sai do que a página tem (até ela avisar, o formato de antes) para o que ela lê.
    const leBlocos = revPorConexao.leBlocos(clientId)
    const patch = diffView(revPorConexao.temMemoriaDeAntes(clientId) ? comExploradoDeAntes(had) : had, leBlocos ? view : comExploradoDeAntes(view))
    // Campo que sumiu do mapa não cabe num patch: vai inteiro.
    if (patch === null) return inteira()
    if (isEmptyViewPatch(patch) && !force) return null
    // Tela pequena vai inteira mesmo para quem aplica patch (PATCH_MIN_SNAPSHOT_LENGTH).
    const le = patchClients.get(clientId)
    if (le === undefined || last.snapshotLength < patchMinSnapshotLength) return inteira()
    // GRUPO: a página que não avisou ignoraria a lista nova e ficaria com o colega que virou vulto: vai inteiro, como antes.
    if (patch.partyTokens !== undefined && !le.grupo) return inteira()
    if (leBlocos) revPorConexao.mandouBlocos(clientId)
    return { type: 'patch', rev: revPorConexao.carimbarRev(clientId), base: last.rev, ...patch }
  }

  /** `viewIfChanged` e o recado do avistamento, que vai ANTES da tela: depois dela, o id do vulto que saiu já não vale. */
  const telaDela = (clientId: string, playerId: string, world: HostWorld, force = false) => comATela(playerId, world, () => viewIfChanged(clientId, playerId, world, force))

  /**
   * Manda de novo a tela desta conexão, com `rev` novo (o `messageFor` carimba o seguinte dela): a do jogador não
   * é a que o host acha que ela é. Sem tela guardada sai o snapshot inteiro.
   */
  const resendView = (clientId: string, playerId: string, world: HostWorld): HostResult => {
    const { avistamento, tela } = telaDela(clientId, playerId, world, true)
    return { outbound: [...avistamento, ...tela].map((msg) => ({ clientId, msg })) }
  }

  /**
   * A conexão deste jogador recebeu (ou vai receber) algo que muda a tela fora
   * do broadcast — espera, troca de cena, planta apagada — ou a memória dele
   * mudou por fora do recorte. O próximo broadcast manda a tela inteira.
   */
  const forgetSentView = (playerId: string): void => {
    for (const [clientId, sent] of sentViews) if (sent.playerId === playerId) sentViews.delete(clientId)
  }

  return {
    formasDoMapa, pastilhasDoMapa, aurasDoMapa, snapshotFor, forgetSentView, barrasDoMapa, resendView, seedSentView, emPedacos,
    telasPorCompletar: porCompletar.listar, telaDela, chaoDaVisaoDe,
  }
}
