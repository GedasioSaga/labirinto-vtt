import { VISION_FACTOR_DEFAULT, playerVisionRadius } from '../../lib/sceneVision'
import { type MapData, type TokenContract, type Wall, type Pin } from '../../types/map'
import { type Outbound } from './tiposDosPedidos'
import { type HostWorld, allScenes, type HostScene, tableSceneKey, sceneKey, type RpgDoMundo } from './mundoDaSessao'
import { tokenAsSeenByPlayer } from '../../lib/tokenPublicName'
import { isContractDue } from '../../lib/tokenLoan'
import { type NoteEntry, type HostMessage } from '../protocol'
import { type Ferrolho, type Barra, type PlayerRecord } from './registrosDaSessao'
import { type TrancasDaCena, raioDoPeriodo, comCegueira } from '../../lib/fogFilter'
import { comLimiteDaVisao } from '../../lib/nevoa/raio'
import { efeitosNoMundo, limitesDaVisao } from '../../lib/condicoes/efeitosNaFicha'
import type { HoraDoSol } from '../../regras/calendario/tipos'
import { noTunelVePouco } from '../../regras/ferrovia/quemVai'
import { type LadoDaPorta } from '../../lib/ferrolho'
import { type PeriodoLido, raioNoPeriodo, periodoDaCena } from '../../lib/periodo'
import { visaoComAtmosfera } from '../../regras/atmosfera/jogo'
import { jogoDaAtmosfera } from './atmosferaNaSessao'
import { fichasCegasDoMapa } from '../../lib/cegueira/fichasCegas'
import { type HostSessionOptions } from '../contratoDaSessao'

// FICHAS, RAIOS E TRANCAS NA SESSÃO: as contas pequenas que todo o resto usa.
// O raio de visão (radiusFor, radiusIn, tokenRadiusIn, o período), a posse e o empréstimo
// de fichas (loansFor, giveToken, expireDue), os ferrolhos e as barras (trancasDe) e quem
// vê cada pino (audienceOf, jogadorVePino). Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDasFichasRaiosETrancas {
  visionOverrides: Map<string, number>
  options: HostSessionOptions
  visionFactors: Map<string, number>
  ownership: Record<string, string[]>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  avancarOwnershipRev: () => void
  waitingIfLostLast: (playerId: string, wasPlaying: boolean) => Outbound[]
  now: () => number
  players: Map<string, PlayerRecord>
  randomId: () => string
  rememberNote: (playerId: string, note: NoteEntry) => void
  noteMessage: (note: NoteEntry) => HostMessage
  ferrolhos: Map<string, Map<string, Ferrolho>>
  avancarViewEpoch: () => void
  barras: Map<string, Map<string, Barra>>
  pinAudiences: Map<string, Set<string>>
  seenPins: Map<string, { mapId: string; pins: Pin[]; caladas: ReadonlySet<string> }>
  secretReveals: Map<string, Set<string>>
  loans: Map<string, { ownerId: string; borrowerId: string }>
  lerCegosDoMundo: () => ReadonlySet<string>
  /** As fichas de personagem do último mundo recortado, para o limite da visão por condição. */
  lerRpgDoMundo: () => RpgDoMundo | undefined
}

export function criarFichasRaiosETrancasNaSessao(ctx: ContextoDasFichasRaiosETrancas) {
  const {
    visionOverrides, options, visionFactors, ownership, helperLoans, avancarOwnershipRev, waitingIfLostLast, now, players,
    randomId, rememberNote, noteMessage, ferrolhos, avancarViewEpoch, barras, pinAudiences, seenPins, secretReveals, loans,
    lerCegosDoMundo, lerRpgDoMundo,
  } = ctx

  /** Raio em px do jogador para cena SEM "Visão nesta cena": o do mestre ou o global (o de sempre). */
  const baseRadiusFor = (playerId: string): number => visionOverrides.get(playerId) ?? options.visionRadius
  const factorFor = (playerId: string): number => visionFactors.get(playerId) ?? VISION_FACTOR_DEFAULT
  /**
   * Raio do jogador: o de sempre (ou override do mestre), vezes o fator de
   * visão da cena quando há mapa para calcular ("Visão nesta cena"). Sem
   * `map` (usado pelo relógio da campanha, que aplica o próprio ajuste de
   * hora), sai só o raio de base.
   */
  const radiusFor = (playerId: string, map?: MapData): number =>
    map === undefined ? baseRadiusFor(playerId) : playerVisionRadius(map, baseRadiusFor(playerId), factorFor(playerId))

  /** Os acordos das fichas emprestadas a este jogador que ele ainda segura. */
  const loansFor = (playerId: string): Map<string, TokenContract> => {
    const owned = ownership[playerId] ?? []
    const mine = new Map<string, TokenContract>()
    for (const [tokenId, loan] of helperLoans) {
      if (loan.playerId === playerId && owned.includes(tokenId)) mine.set(tokenId, loan.contrato)
    }
    return mine
  }

  /** Tira a ficha de todo outro dono e dá a `playerId` (a regra de `assignToken`). */
  const giveToken = (playerId: string, tokenId: string): Outbound[] => {
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    avancarOwnershipRev()
    const outbound: Outbound[] = []
    // Um token tem no máximo um dono: tira de quem tinha antes.
    for (const [owner, tokens] of Object.entries(ownership)) {
      if (owner === playerId) continue
      const wasPlaying = tokens.length > 0
      ownership[owner] = tokens.filter((t) => t !== tokenId)
      outbound.push(...waitingIfLostLast(owner, wasPlaying))
    }
    const current = ownership[playerId] ?? []
    if (!current.includes(tokenId)) ownership[playerId] = [...current, tokenId]
    return outbound
  }

  /** O nome da ficha como a MESA o lê (o público), para o recado da volta. */
  const publicTokenName = (tokenId: string, world: HostWorld): string => {
    for (const scene of allScenes(world)) {
      const token = scene.map.tokens.find((t) => t.id === tokenId)
      if (token !== undefined) return tokenAsSeenByPlayer(token, false).name
    }
    return ''
  }

  /**
   * Devolve ao mestre as fichas com prazo vencido em `now()`: sai da posse,
   * sai do acordo, e quem segurava recebe (se conectado) o recado da volta —
   * guardado no caderno dele — e a espera, se era a última ficha.
   */
  const expireDue = (world: HostWorld): Outbound[] => {
    const at = now()
    const outbound: Outbound[] = []
    for (const [tokenId, loan] of [...helperLoans]) {
      if (!isContractDue(loan.contrato, at)) continue
      helperLoans.delete(tokenId)
      const current = ownership[loan.playerId]
      if (current === undefined || !current.includes(tokenId)) continue
      // Troca de posse: a tela de quem segurava não pode sair do cache (`SentView.ownershipRev`).
      avancarOwnershipRev()
      ownership[loan.playerId] = current.filter((t) => t !== tokenId)
      const clientId = players.get(loan.playerId)?.clientId ?? null
      if (clientId !== null) {
        const name = publicTokenName(tokenId, world)
        const note: NoteEntry = { id: randomId(), text: `${name === '' ? 'Seu ajudante' : name} voltou ao mestre: o acordo acabou.`, at }
        rememberNote(loan.playerId, note)
        outbound.push({ clientId, msg: noteMessage(note) })
      }
      outbound.push(...waitingIfLostLast(loan.playerId, current.length > 0))
    }
    return outbound
  }

  /**
   * MODO BATALHA (B4): a cena está em batalha na sessão do mestre e a grade é
   * quadrada (os blocos são de casa quadrada; hex e triângulo andam como fora da batalha).
   */
  const emBatalha = (scene: HostScene): boolean => scene.map.gridShape === 'square' && options.getBatalha?.(tableSceneKey(scene)) === true

  /** Jogadores do conjunto, na ordem da sala (a do painel Grupo), não na ordem em que o mestre marcou. */
  const inRoomOrder = (chosen: ReadonlySet<string>): string[] =>
    [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt).flatMap((p) => (chosen.has(p.playerId) ? [p.playerId] : []))

  /**
   * O ferrolho da porta, se ainda vale: a porta existe, está fechada e o
   * mestre não a trancou. Porta aberta (pelo mestre, pelo editor) ou trancada
   * pelo mestre desfaz o ferrolho de vez — fechar de novo não o traz de volta.
   */
  const ferrolhoAtivo = (map: MapData, wall: Wall): Ferrolho | undefined => {
    const daCena = ferrolhos.get(map.id)
    const ferrolho = daCena?.get(wall.id)
    if (daCena === undefined || ferrolho === undefined) return undefined
    if (wall.door !== null && !wall.door.open && !wall.door.locked) return ferrolho
    daCena.delete(wall.id)
    return undefined
  }

  /**
   * A tranca mudou por um gesto (não pelo mapa): o recorte de quem está na
   * cena muda sem nenhuma entrada do recálculo mudar (`ViewInputs`) — a marca
   * "do meu lado" e a barra entram no recorte de TODOS, como o "Quem vê".
   */
  const trancasMudaram = (): void => {
    avancarViewEpoch()
  }

  const tirarFerrolho = (mapId: string, wallId: string): void => {
    if (ferrolhos.get(mapId)?.delete(wallId) === true) trancasMudaram()
  }

  const correrFerrolho = (mapId: string, wallId: string, ferrolho: Ferrolho): void => {
    const daCena = ferrolhos.get(mapId) ?? new Map<string, Ferrolho>()
    daCena.set(wallId, ferrolho)
    ferrolhos.set(mapId, daCena)
    trancasMudaram()
  }

  /** Põe (`barra`) ou tira (`null`) a barra do pino `pinId` da cena `mapId`. */
  const mudarBarra = (mapId: string, pinId: string, barra: Barra | null): void => {
    const daCena = barras.get(mapId) ?? new Map<string, Barra>()
    barras.set(mapId, daCena)
    if (barra !== null) daCena.set(pinId, barra)
    else if (!daCena.delete(pinId)) return
    trancasMudaram()
  }

  /** A barra do pino, se ainda vale: o pino existe na cena e é de viagem. */
  const barraAtiva = (map: MapData, pinId: string): Barra | undefined => {
    const daCena = barras.get(map.id)
    const barra = daCena?.get(pinId)
    if (daCena === undefined || barra === undefined) return undefined
    if (map.pins.some((p) => p.id === pinId && p.kind === 'viagem')) return barra
    daCena.delete(pinId)
    return undefined
  }

  /** As trancas que valem AGORA nesta cena, só com o que o recorte precisa: lado do ferrolho e pino barrado. */
  const trancasDe = (map: MapData): TrancasDaCena => {
    const lados = new Map<string, LadoDaPorta>()
    for (const wallId of [...(ferrolhos.get(map.id)?.keys() ?? [])]) {
      const wall = map.walls.find((w) => w.id === wallId)
      const ferrolho = wall === undefined ? undefined : ferrolhoAtivo(map, wall)
      // Porta que sumiu: sai daqui sem subir a época — o mapa já mudou, e o recorte já refaz.
      if (ferrolho === undefined) ferrolhos.get(map.id)?.delete(wallId)
      else lados.set(wallId, ferrolho.lado)
    }
    const barrados = new Set<string>()
    for (const pinId of [...(barras.get(map.id)?.keys() ?? [])]) {
      if (barraAtiva(map, pinId) !== undefined) barrados.add(pinId)
    }
    return { ferrolhos: lados, pinosBarrados: barrados }
  }

  /**
   * Tira o ferrolho de toda porta que o mestre abriu, trancou ou apagou, em
   * TODA cena do mundo — com gente nela ou não. `ferrolhoAtivo` só poda quando
   * alguém pergunta pela porta, e ninguém pergunta por uma cena vazia: sem
   * esta varredura, a porta aberta e fechada de novo pelo mestre devolvia o
   * ferrolho a quem voltasse.
   */
  const podarFerrolhosDe = (world: HostWorld): void => {
    for (const scene of allScenes(world)) {
      const daCena = ferrolhos.get(sceneKey(scene))
      if (daCena === undefined) continue
      for (const wallId of [...daCena.keys()]) {
        const wall = scene.map.walls.find((w) => w.id === wallId)
        if (wall === undefined) daCena.delete(wallId)
        else ferrolhoAtivo(scene.map, wall)
      }
    }
  }

  /** "Quem vê" do pino na ordem da sala. `null` = Todos. */
  const audienceOf = (pinId: string): string[] | null => {
    const chosen = pinAudiences.get(pinId)
    if (chosen === undefined) return null
    return inRoomOrder(chosen)
  }

  /**
   * QUEM VÊ O PINO, para o "Ler para todos" e o "Dizer agora" a todos
   * (auditoria de 16/11/2026): o pino saiu no último recorte dele, deste mapa
   * — ali o "Quem vê", a zona oculta, a sala secreta, o piso, o teto e a névoa
   * já decidiram. O "?" sem entrada para ele conta (`caladas`): é o "Dizer
   * agora" que dá a primeira. O "Quem vê" é conferido de novo aqui, para valer
   * já antes do broadcast seguinte.
   */
  const jogadorVePino = (playerId: string, mapId: string, pinId: string): boolean => {
    const chosen = pinAudiences.get(pinId)
    if (chosen !== undefined && !chosen.has(playerId)) return false
    const seen = seenPins.get(playerId)
    if (seen === undefined || seen.mapId !== mapId) return false
    return seen.caladas.has(pinId) || seen.pins.some((p) => p.id === pinId)
  }

  /**
   * "Escolher" e "Dizer a…" a quem não está no "Quem vê" do pino: ele entra
   * nele antes, como no "Mostrar agora a…" (`showPin`) — senão ficaria com o
   * texto no caderno sem o pino no mapa. Pino de todos: nada muda.
   */
  const porNoQuemVe = (pinId: string, playerId: string): void => {
    const audience = pinAudiences.get(pinId)
    if (audience === undefined || audience.has(playerId)) return
    audience.add(playerId)
    // O pino pode entrar no recorte dele agora: todos refazem no próximo broadcast.
    avancarViewEpoch()
  }

  /** "Revelar para…" do item, na ordem da sala; `[]` = ninguém. */
  const secretRevealOf = (itemId: string): string[] => {
    const chosen = secretReveals.get(itemId)
    return chosen === undefined ? [] : inRoomOrder(chosen)
  }

  /** O período da sessão agora; `null` = o mestre não tem período. */
  const sessionPeriod = (): PeriodoLido | null => options.getPeriodo?.() ?? null

  /** O sol do calendário agora; `null` = sem calendário, ou ele não manda na luz. */
  const horaDoSol = (): HoraDoSol | null => options.getHoraDoSol?.() ?? null

  /**
   * DIA/TARDE/NOITE: o raio do jogador NESTA cena, agora. À noite (cena
   * externa com a sessão à noite, ou cena fixa na noite) cai — e é este raio
   * que todo recorte usa (snapshot, porta, item, alavanca, tela da mesa),
   * então o que ficou no escuro não viaja nem pode ser tocado. O painel do
   * mestre continua mostrando o raio de base.
   */
  const radiusIn = (playerId: string, map: MapData): number => {
    const periodo = sessionPeriod()
    // "Visão nesta cena" e o fator do jogador entram antes do período (`radiusFor` com o mapa).
    const base = radiusFor(playerId, map)
    // Luz L2: as casas do período (`visaoPorPeriodo`) levam o mesmo fator do jogador.
    const naHora = periodo === null ? base : raioNoPeriodo(base, periodoDaCena(map, periodo), map, factorFor(playerId))
    // ATMOSFERA (31/12/2026): a nevasca e o escuro do mestre encurtam por cima da hora, com a mesma conta em todo recorte.
    return visaoComAtmosfera(naHora, jogoDaAtmosfera(options, map), periodoDaCena(map, periodo), map.grid)
  }
  /**
   * RAIO POR FICHA: o raio de cada ficha que `playerId` vê. A emprestada
   * enxerga com o raio do DONO (personagem sem visão no escuro continua sem
   * ela nas mãos de outro), senão a névoa em volta dela mudaria conforme quem
   * a joga e o explorado do dono gravaria um recorte que ninguém viu. O
   * período da cena vale para as duas (`radiusIn`) e vai marcado no raio
   * (`raioDoPeriodo`): à noite o recorte soma o claro das luzes na linha de
   * visão (L2), e só conta a luz acesa no período da cena (`acesaEm`, L3).
   * O CEGO POR CONDIÇÃO (22/12/2026, item 31): o raio já sai cortado no limite dela, e o limite vai marcado
   * (`comLimiteDaVisao`) para a Sala com raio próprio e o claro das luzes não o aumentarem.
   */
  const tokenRadiusIn = (playerId: string, map: MapData): ((tokenId: string) => number) => {
    const limites = noTunelVePouco(map, limitesDaVisao(efeitosNoMundo(map, lerRpgDoMundo()), map.grid))
    const raio = (tokenId: string): number => Math.min(radiusIn(loans.get(tokenId)?.ownerId ?? playerId, map), limites.get(tokenId) ?? Number.POSITIVE_INFINITY)
    const periodo = sessionPeriod()
    const escuro = jogoDaAtmosfera(options, map)?.escuro === true
    const comPeriodo = periodo === null && !escuro ? raio : raioDoPeriodo(raio, escuro ? 'noite' : periodoDaCena(map, periodo))
    // CEGUEIRA: as fichas cegas vão marcadas no raio; o recorte vê a metade e manda as ondas (`comCegueira`).
    const cegas = fichasCegasDoMapa(map, lerCegosDoMundo())
    const comAsCegas = cegas.size === 0 ? comPeriodo : comCegueira(comPeriodo, cegas)
    return limites.size === 0 ? comAsCegas : comLimiteDaVisao(comAsCegas, limites)
  }

  return {
    loansFor, tokenRadiusIn, radiusFor, factorFor, emBatalha, trancasDe, sessionPeriod, horaDoSol, inRoomOrder, mudarBarra, radiusIn,
    barraAtiva, ferrolhoAtivo, tirarFerrolho, correrFerrolho, giveToken, expireDue, audienceOf, jogadorVePino, porNoQuemVe,
    secretRevealOf, podarFerrolhosDe, baseRadiusFor,
  }
}
