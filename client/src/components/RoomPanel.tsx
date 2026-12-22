import { Fragment, useId, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import {
  MAX_SCENE_MEMORIES_PER_PLAYER,
  ownTokenIdsOf,
  VISION_RADIUS_MAX,
  VISION_RADIUS_MIN,
  VISION_RADIUS_STEP,
} from '../servicos/sessao'
import type {
  GiveMapOutcome,
  HostWorld,
  LoanTerms,
  PlayerInfo,
  RoomInfo,
  TunnelState,
  FichaParaTeste,
  VisaoDeJogadorNoPainel,
} from '../tipos/rede'
import { normalizeForSearch } from '../lib/mapObjects'
import { VISION_FACTOR_MAX, VISION_FACTOR_MIN, VISION_FACTOR_STEP, formatVisionFactor } from '../lib/sceneVision'
import { CluesSection, type CluesSectionProps } from './CluesSection'
import type { SecretCheckSectionProps } from './SecretCheckSection'
import type { PartySectionProps } from './PartySection'
import { GrupoCompacto } from './GrupoCompacto'
import type { NevoaDaMesaProps } from './nevoa/NevoaDaMesa'
import type { CenaNaOrdem } from '../lib/grupoPorCena'
import { PeriodoDaSessaoSection, type PeriodoDaSessaoSectionProps } from './PeriodoDaSessaoSection'
import { CorpoNaTelaSection, type CorpoNaTelaSectionProps } from './CorpoNaTelaSection'
import type { TableScreenSectionProps } from './TableScreenSection'
import type { TravelLogSectionProps } from './TravelLogSection'
import { FEATURES, type FeatureFlags } from '../lib/features'
import { EscolherFichaDeTeste, RetratoDaFicha, type AberturaDaEscolha } from './EscolherFichaDeTeste'
import { tokenFillColor } from '../lib/tokenColor'
import { CloseIcon, EyeIcon } from './icons'
import { GIVE_MAP_HINT, sceneCellsLabel, VISAO_DE_JOGADOR_AJUDA } from './painelDaSala/textos'
import { type RoomPanelToken, loanBadge, tokenName } from './painelDaSala/fichas'
import { type GiftScene, giftRoomsOf } from './painelDaSala/mapasDados'
import type { NoiseControlProps } from './painelDaSala/ControleDoRuido'
import { HandOverControls } from './painelDaSala/EmprestarEPassar'
export { NOISE_BUTTON_LABEL, PLAN_HINT, GROUP_VIEW_LABEL, GROUP_VIEW_FEEDBACK_MS, groupViewFeedbackText, SHARE_MAP_HINT, LASER_HINT, FIREWALL_HINT, TUNNEL_WARNING, EMPTY_GROUP_HINT, qrDataUrl, downloadLabel, sceneCellsLabel, groupCountLabel, VISAO_DE_JOGADOR_AJUDA } from './painelDaSala/textos'
export { tokenDotColor, assignOptionLabel } from './painelDaSala/fichas'
export type { RoomPanelToken } from './painelDaSala/fichas'
export type { GiftScene } from './painelDaSala/mapasDados'
export { NoiseControl, FirewallHint } from './painelDaSala/ControleDoRuido'
export { AssignControls } from './painelDaSala/AtribuirFichas'
export { ShareMapControls } from './painelDaSala/PassarMapa'
export { HelperLoanControls } from './painelDaSala/EmprestarEPassar'
export { OpenRoom, TunnelSection } from './painelDaSala/AbrirSala'

export interface RoomPanelProps {
  room: RoomInfo | null
  players: PlayerInfo[]
  /**
   * Fichas de TODAS as cenas da aventura (`roomPanelTokensOf`): é daqui que
   * saem os botões de atribuir, a lista e o nome do "Remover …" — o jogador
   * que viajou tem a ficha numa cena de fundo.
   */
  tokens: RoomPanelToken[]
  /**
   * O que o Grupo sabe de cada jogador (cor da ficha, cena) e as ações de
   * mesa ("Ir lá", "Seguir", "Mandar para…"). Ausente = as linhas só com o
   * que é da sala (fichas, raio, planta, Expulsar).
   */
  party?: PartySectionProps
  /**
   * Seção "Pistas" (quem recebeu e quem leu cada pino "!"/"?"), com a sala aberta
   * e alguém nela. Obrigatória de propósito: esquecer de ligá-la no App vira erro
   * de tipo, e não um painel que some da tela em silêncio.
   */
  clues: CluesSectionProps
  /** Seção "Teste secreto" (pedir a escolhidos e ler as respostas). Ausente = sem a seção. */
  secretCheck?: SecretCheckSectionProps
  /** Seção "Período" (Dia/Tarde/Noite da sessão e cena externa). Ausente = sem a seção. Aparece com a sala aberta ou fechada. */
  periodo?: PeriodoDaSessaoSectionProps
  /** Seção "O corpo na tela" (vida baixa, veneno, bêbado na tela de quem joga). Ausente = sem a seção. Logo abaixo do Período. */
  corpoNaTela?: CorpoNaTelaSectionProps
  /** "Diário de viagens" (G15), logo abaixo do Grupo. Ausente = sem a seção (mapa solto: não há viagem). */
  travelLog?: TravelLogSectionProps
  tunnel: TunnelState
  /**
   * Retomar a mesa: quem tem ficha guardada ("Ana e Bruno"). Com isto, "Abrir
   * sala" pergunta "Retomar a mesa?" antes de abrir. Ausente ou `null` = abre direto.
   */
  savedTableNames?: string | null
  /** `resume`: "Retomar a mesa" (`true`) ou a sala de hoje (`false`). */
  onStart(resume: boolean): void
  onStop(): void
  onStartTunnel(): void
  onStopTunnel(): void
  onAssign(playerId: string, tokenId: string): void
  onUnassign(playerId: string, tokenId: string): void
  /** AJUDANTE CONTRATADO: "Emprestar como ajudante…" no card. Ausente = sem o botão. */
  onLend?(playerId: string, tokenId: string, terms: LoanTerms): void
  onKick(clientId: string): void
  /** "Guardar ficha" de quem está fora: a ficha sai do mapa até ele voltar. Ausente = sem o botão. */
  onStoreTokens?(playerId: string): void
  /** "Dispensar" quem está fora: o card sai. Ausente = sem o botão. */
  onDismiss?(playerId: string): void
  /**
   * "Passar fichas e mapa a" de quem está fora: o card sai e as fichas e o
   * explorado dele passam a `heirId`. Ausente = sem a lista.
   */
  onHandOver?(playerId: string, heirId: string): void
  /**
   * "Emprestar ficha a" de quem está fora: as fichas dele passam a ser jogadas
   * por `borrowerId` até ele voltar. Ausente (ou sem `onEndLoans`) = sem a lista.
   */
  onLendTokens?(ownerId: string, borrowerId: string): void
  /** "Tomar de volta" da ficha emprestada: ela sai de quem a jogava e fica só com o dono. */
  onEndLoans?(ownerId: string): void
  onVisionRadiusChange(playerId: string, radius: number): void
  /** "Fator de visão" do jogador, que multiplica o alcance de toda cena. */
  onVisionFactorChange(playerId: string, factor: number): void
  onRevealPlan(playerId: string): void
  onHidePlan(playerId: string): void
  /**
   * "Dar o que o grupo viu": o jogador ganha o que os colegas viram na cena
   * onde ele está. Devolve quantos colegas (0 = ninguém mais explorou), ou
   * `null` se não deu. Ausente = o card fica sem o botão.
   */
  onGiveGroupView?(playerId: string): number | null
  /**
   * "Passar o mapa de Ana a…": o que `fromPlayerId` explorou na cena onde está
   * passa a `toPlayerId`, e só a ele. `false` = nada passou (ele ainda não
   * explorou a cena, ou a sala fechou). Ausente = o painel não oferece.
   */
  onShareMap?(fromPlayerId: string, toPlayerId: string): boolean
  /** MAPA DE PAPEL: as cenas com Salas que podem ir num mapa (`giftScenesOf`). Vazio ou ausente = o card não oferece. */
  giftScenes?: GiftScene[]
  /**
   * "Dar um mapa a…": grava as Salas `roomIds` da cena `sceneId` na memória de
   * `playerId`. Devolve quantas entraram (0 = nada foi) ou `memoria-cheia`.
   */
  onGiveMap?(playerId: string, sceneId: string | null, roomIds: string[]): GiveMapOutcome
  /** Botão "Laser" ligado: arma o laser (independe de segurar L); o traço sai clicando no mapa. */
  laserOn?: boolean
  onToggleLaser?(): void
  /** "Ruído": arma o ruído (o próximo clique no mapa o dispara) e escolhe o alcance. Ausente = sem o controle. */
  noise?: NoiseControlProps
  /** Default `FEATURES`: as Pistas só aparecem com a flag ligada. */
  flags?: Readonly<FeatureFlags>
  /** Seção "Tela da mesa" (link da TV e a cena que ela mostra). Ausente = sem a seção. */
  table?: TableScreenSectionProps
  /** GRUPO POR CENA: a cena aberta no editor, que vem primeiro. `null` ou ausente = mapa solto. */
  cenaAberta?: string | null
  /** As cenas na ordem da lista Cenas: a ordem dos grupos e o nome de cada um. Vazio no mapa solto. */
  ordemDasCenas?: readonly CenaNaOrdem[]
  /** Nome do mapa solto: o título do grupo único quando não há aventura. */
  mapName?: string
  /** "Ir à cena" no título do grupo: o editor abre a cena. Ausente = sem o botão. */
  onIrACena?(sceneId: string): void
  /** "Congelar a cena"/"Descongelar a cena": as fichas dos jogadores dela. Ausente = sem o botão. */
  onCongelarCena?(tokenIds: string[], congelar: boolean): void
  /** As cenas pausadas agora (a mesma pausa da lista Cenas). */
  pausedScenes?: ReadonlySet<string>
  /** "Pausar a cena" no título do grupo. Ausente (sala fechada) = sem o botão. */
  onPausarCena?(sceneId: string, pause: boolean): void
  /** Responde o pedido de passagem pela ficha do jogador no Grupo. */
  onAnswerTravel?(requestId: string, allow: boolean): void
  /** NÉVOA POR JOGADOR (22/12/2026, item 25): quem faltou e o reiniciar. Ausente = o "Esconder de novo" de sempre. */
  nevoa?: NevoaDaMesaProps
  /**
   * VISÃO DE JOGADOR: o botão que abre a janela de teste com a tela de uma
   * ficha (com a sala fechada ou aberta). Ausente = sem o botão.
   */
  visaoDeJogador?: VisaoDeJogadorNoPainel
  /**
   * "Personagens" e "Contas dos jogadores" (`PersonagensDaAventura`), no fim da
   * página Grupo, com a sala fechada ou aberta. Ausente = sem a seção.
   */
  rpg?: ReactNode
}

export function playerStatusLabel(player: PlayerInfo): string {
  const status = player.status === 'playing' ? 'jogando' : 'aguardando'
  // Volto já: o mestre lê que ele saiu de propósito, conectado ou não.
  if (player.away === true) return `${status} · volto já`
  return `${status} · ${player.connected ? 'conectado' : 'desconectado'}`
}

/**
 * As fichas do painel, de todas as cenas: a cena aberta primeiro (sem nome de
 * cena, é a que o mestre está vendo), depois as de fundo na ordem da aventura.
 */
export function roomPanelTokensOf(world: HostWorld): RoomPanelToken[] {
  return [world.open, ...world.background].flatMap((scene) =>
    scene.map.tokens.map((token) => ({
      id: token.id,
      name: token.name,
      ...(scene === world.open ? {} : { sceneName: scene.name }),
      ...(token.npc === true ? { npc: true } : {}),
      cor: `#${tokenFillColor(token).toString(16).padStart(6, '0')}`,
      ...(typeof token.imageData === 'string' && token.imageData !== '' ? { retrato: token.imageData } : {}),
    })),
  )
}

/**
 * MAPA DE PAPEL: cada cena do mundo com as Salas que o jogador pode ver
 * (`giftableRoomsOf`), a aberta primeiro. Cena sem nenhuma fica de fora.
 * Nome e id vêm da cena a cada chamada: só as Salas saem do cache.
 */
export function giftScenesOf(world: HostWorld): GiftScene[] {
  return [world.open, ...world.background].flatMap((scene) => {
    const rooms = giftRoomsOf(scene.map)
    return rooms.length === 0 ? [] : [{ sceneId: scene.sceneId, name: scene.name, rooms }]
  })
}

/** Tokens que ainda não pertencem a este jogador (candidatos a atribuir). */
export function assignableTokens(tokens: RoomPanelToken[], player: PlayerInfo): RoomPanelToken[] {
  return tokens.filter((token) => !player.tokenIds.includes(token.id))
}

/** Dono de cada ficha que já tem dono: id da ficha → nome do jogador. */
export function tokenOwners(players: PlayerInfo[]): Map<string, string> {
  const owners = new Map<string, string>()
  for (const player of players) for (const tokenId of player.tokenIds) owners.set(tokenId, player.name)
  return owners
}

export interface AssignControlsProps {
  player: PlayerInfo
  tokens: RoomPanelToken[]
  owners: ReadonlyMap<string, string>
  onAssign(playerId: string, tokenId: string): void
}

/**
 * O retrato da ficha olhada, no botão "Janela aberta". O painel só sabe o
 * nome dela: a cor vem da lista quando o nome é de uma ficha só; com duas de
 * mesmo nome, o disco fica neutro em vez de chutar a cor de uma delas.
 */
function retratoDaFichaAberta(nome: string, fichas: readonly FichaParaTeste[]): Pick<FichaParaTeste, 'nome' | 'retrato' | 'cor'> {
  const iguais = fichas.filter((ficha) => ficha.nome === nome)
  return iguais.length === 1 ? iguais[0] : { nome, retrato: null, cor: '' }
}

interface VisaoDeJogadorBotaoProps {
  visao: VisaoDeJogadorNoPainel
  /** `topo`: o botão pequeno do topo da Sala (sala fechada). `ficha`: a linha toda, com a ajuda embaixo (página Mesa). */
  variante: 'topo' | 'ficha'
}

/**
 * VISÃO DE JOGADOR no livro da mesa: o botão que abre a lista de fichas
 * colada a ele; escolher abre a janela de teste. Com a janela aberta, o botão
 * fica em latão-suave com a ficha à direita e clicar traz a janela para a
 * frente — uma janela de cada vez: trocar de ficha é na própria janela. O ×
 * ao lado fecha a janela.
 */
export function VisaoDeJogadorBotao({ visao, variante }: VisaoDeJogadorBotaoProps) {
  const comAjuda = variante === 'ficha'
  const [escolha, setEscolha] = useState<{ ancora: HTMLElement; abertura: AberturaDaEscolha } | null>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const ajudaId = useId()
  const escolhaId = useId()
  const aberta = visao.aberta
  const nomeAberto = visao.fichaAberta
  // A janela abriu por outro caminho com a lista aberta: a lista não vale mais, e
  // não pode voltar sozinha quando a janela fechar (estado derivado, no próprio render).
  if (aberta && escolha !== null) setEscolha(null)
  const listaAberta = escolha !== null && !aberta

  function clicar(evento: MouseEvent<HTMLButtonElement>): void {
    if (aberta) {
      visao.onMostrar()
      return
    }
    if (escolha !== null) {
      setEscolha(null)
      return
    }
    // `detail` 0 é Enter ou Espaço: pelo teclado a lista aparece parada.
    setEscolha({ ancora: evento.currentTarget, abertura: evento.detail === 0 ? 'teclado' : 'ponteiro' })
  }

  const classes = ['gr-bt', variante === 'topo' ? 'gr-bt--p' : 'gr-bt--largo', 'lb-room__visao-botao']
  if (aberta) classes.push('lb-room__visao-botao--aberta')

  return (
    <div className={variante === 'topo' ? 'lb-room__visao lb-room__visao--topo' : 'lb-room__visao'}>
      {/* Com a janela aberta, o botão e o × dividem a mesma pílula: o nome da ficha não perde lugar para um botão ao lado. */}
      <div className={aberta ? 'lb-room__visao-linha lb-room__visao-linha--aberta' : 'lb-room__visao-linha'}>
        <button
          ref={botaoRef}
          type="button"
          className={classes.join(' ')}
          aria-haspopup={aberta ? undefined : 'dialog'}
          aria-expanded={aberta ? undefined : listaAberta}
          aria-controls={listaAberta ? escolhaId : undefined}
          aria-describedby={comAjuda ? ajudaId : undefined}
          aria-label={aberta ? `Visão de jogador: mostrar a janela de ${nomeAberto ?? 'teste'}` : undefined}
          title={aberta ? 'Traz a janela de teste para a frente' : undefined}
          onClick={clicar}
        >
          <EyeIcon size={16} />
          <span className="lb-room__visao-rotulo">Visão de jogador</span>
          {aberta && nomeAberto !== null && (
            <span className="lb-room__visao-ficha">
              <RetratoDaFicha ficha={retratoDaFichaAberta(nomeAberto, visao.fichas)} tamanho={18} />
              <span className="lb-room__visao-nome">{nomeAberto}</span>
            </span>
          )}
        </button>
        {aberta && (
          <button
            type="button"
            className="lb-room__visao-fechar"
            aria-label="Fechar a janela de teste"
            title="Fechar a janela de teste"
            onClick={() => {
              visao.onFechar()
              // O × some com a janela: o foco fica no botão, que volta a abrir a lista.
              botaoRef.current?.focus()
            }}
          >
            <CloseIcon size={14} />
          </button>
        )}
      </div>
      {comAjuda && (
        <p id={ajudaId} className="lb-room__visao-ajuda">
          {VISAO_DE_JOGADOR_AJUDA}
        </p>
      )}
      {listaAberta && (
        <EscolherFichaDeTeste
          id={escolhaId}
          fichas={visao.fichas}
          fichaSelecionadaId={visao.fichaSelecionadaId}
          ancora={escolha.ancora}
          abertura={escolha.abertura}
          acaoDoEnter="abrir"
          onEscolher={(tokenId) => visao.onAbrir(tokenId)}
          onFechar={() => setEscolha(null)}
        />
      )}
    </div>
  )
}

export interface ShareMapControlsProps {
  player: PlayerInfo
  players: PlayerInfo[]
  onShareMap(fromPlayerId: string, toPlayerId: string): boolean
}

interface GiveMapControlsProps {
  player: PlayerInfo
  scenes: GiftScene[]
  onGiveMap(playerId: string, sceneId: string | null, roomIds: string[]): GiveMapOutcome
}

/** `<select>` só leva texto: a cena do mapa solto (`null`) vira ''. */
const sceneValue = (sceneId: string | null): string => sceneId ?? ''

const roomsLabel = (count: number): string => (count === 1 ? '1 sala' : `${count} salas`)

/** Linha de status do "Entregar": o que entrou, ou por que nada entrou. */
function giveMapStatus(playerName: string, outcome: GiveMapOutcome): string {
  if (outcome === 'memoria-cheia') {
    return `Nada foi: a memória de ${playerName} já guarda ${MAX_SCENE_MEMORIES_PER_PLAYER} cenas, e o mapa de uma cena nova apagaria a mais antiga explorada.`
  }
  return outcome > 0
    ? `Mapa entregue a ${playerName}: ${roomsLabel(outcome)}.`
    : 'Nada foi: essas salas estão ocultas para jogadores agora, ou a mesa online fechou.'
}

/**
 * MAPA DE PAPEL — "Dar um mapa a…" no card do jogador: o mestre escolhe a
 * cena (a do jogador vem escolhida), marca as Salas — com filtro por nome,
 * sem acento nem maiúscula, porque uma cena grande tem centenas — e entrega.
 * Só quem recebe passa a conhecer; a linha de status conta quantas foram.
 * Esc fecha e devolve o foco ao botão que abre.
 */
export function GiveMapControls({ player, scenes, onGiveMap }: GiveMapControlsProps) {
  const [open, setOpen] = useState(false)
  const [chosenScene, setChosenScene] = useState<string | null>(null)
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const openButtonRef = useRef<HTMLButtonElement | null>(null)
  const baseId = `lb-room-give-${player.playerId}`

  // A cena escolhida, a do jogador ou a primeira; cena que sumiu do mundo cai na primeira.
  const wanted = chosenScene ?? sceneValue(player.sceneId ?? null)
  const scene = scenes.find((s) => sceneValue(s.sceneId) === wanted) ?? scenes[0]
  if (scene === undefined) return null
  const needle = normalizeForSearch(filter.trim())
  const shown = needle === '' ? scene.rooms : scene.rooms.filter((room) => normalizeForSearch(room.name).includes(needle))
  // Só conta o que é desta cena: marcado noutra não vai junto.
  const picked = scene.rooms.filter((room) => checked.has(room.id)).map((room) => room.id)

  const close = () => {
    setOpen(false)
    openButtonRef.current?.focus()
  }

  const toggle = (roomId: string, on: boolean) => {
    setChecked((current) => {
      const next = new Set(current)
      if (on) next.add(roomId)
      else next.delete(roomId)
      return next
    })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (picked.length === 0) return
    const given = onGiveMap(player.playerId, scene.sceneId, picked)
    setStatus(giveMapStatus(player.name, given))
    if (typeof given === 'number' && given > 0) setChecked(new Set())
  }

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Escape') return
    // Esc fecha sem entregar; não pode chegar ao canvas (Esc lá troca a ferramenta).
    event.preventDefault()
    event.stopPropagation()
    close()
  }

  return (
    <>
      <button
        ref={openButtonRef}
        type="button"
        className="lb-btn lb-btn--compact"
        aria-expanded={open}
        aria-controls={open ? `${baseId}-form` : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        Dar um mapa a {player.name}
      </button>
      {open && (
        <form id={`${baseId}-form`} className="lb-party__send" aria-label={`Mapa de papel para ${player.name}`} onSubmit={submit} onKeyDown={onKeyDown}>
          <label className="lb-label" htmlFor={`${baseId}-scene`}>
            Cena do mapa
          </label>
          <select
            id={`${baseId}-scene`}
            className="lb-input"
            value={sceneValue(scene.sceneId)}
            onChange={(event) => {
              setChosenScene(event.target.value)
              setChecked(new Set())
              setStatus(null)
            }}
          >
            {scenes.map((s) => (
              <option key={sceneValue(s.sceneId)} value={sceneValue(s.sceneId)}>
                {s.name}
              </option>
            ))}
          </select>
          <label className="lb-label" htmlFor={`${baseId}-filter`}>
            Filtrar salas
          </label>
          <input id={`${baseId}-filter`} className="lb-input" type="search" value={filter} onChange={(event) => setFilter(event.target.value)} />
          {shown.length === 0 ? (
            <p className="lb-label">Nenhuma sala com esse nome.</p>
          ) : (
            <ul className="lb-gather__list lb-papel__list" aria-label="Salas do mapa">
              {shown.map((room) => {
                const checkId = `${baseId}-room-${room.id}`
                return (
                  <li key={room.id}>
                    <label className="lb-gather__item" htmlFor={checkId}>
                      <input
                        id={checkId}
                        type="checkbox"
                        className="lb-gather__check"
                        checked={checked.has(room.id)}
                        onChange={(event) => toggle(room.id, event.target.checked)}
                      />
                      <span className="lb-party__name">{room.name}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
          <button type="submit" className="lb-btn lb-btn--primary" disabled={picked.length === 0} aria-describedby={picked.length === 0 ? `${baseId}-hint` : undefined}>
            {picked.length === 0 ? 'Entregar' : `Entregar ${roomsLabel(picked.length)}`}
          </button>
          {picked.length === 0 && (
            <p className="lb-label" id={`${baseId}-hint`}>
              Marque ao menos uma sala.
            </p>
          )}
          {status !== null && (
            <p className="lb-label" role="status">
              {status}
            </p>
          )}
          <p className="lb-label">{GIVE_MAP_HINT}</p>
        </form>
      )}
    </>
  )
}

export interface HelperLoanControlsProps {
  player: PlayerInfo
  tokens: RoomPanelToken[]
  owners: ReadonlyMap<string, string>
  onLend(playerId: string, tokenId: string, terms: LoanTerms): void
  /**
   * Botão discreto (ghost): no card de quem espera, fica abaixo dos "Atribuir",
   * que são a ação do momento. Na aba Ficha ele é uma ação entre pares e vai sólido:
   * ghost ali parecia texto solto.
   */
  quiet?: boolean
}

/** O que um cartão de jogador precisa da sala para agir nele. */
export interface PlayerAdminProps {
  tokens: RoomPanelToken[]
  owners: ReadonlyMap<string, string>
  onAssign(playerId: string, tokenId: string): void
  onUnassign(playerId: string, tokenId: string): void
  /** AJUDANTE CONTRATADO: "Emprestar como ajudante…". Ausente = sem o botão. */
  onLend?(playerId: string, tokenId: string, terms: LoanTerms): void
  onKick(clientId: string): void
  onVisionRadiusChange(playerId: string, radius: number): void
  /** "Fator de visão" do jogador, que multiplica o alcance de toda cena. */
  onVisionFactorChange(playerId: string, factor: number): void
  onRevealPlan(playerId: string): void
  onHidePlan(playerId: string): void
  /** "Guardar ficha" de quem está fora. Ausente = sem o botão. */
  onStoreTokens?(playerId: string): void
  /** "Dispensar" quem está fora. Ausente = sem o botão. */
  onDismiss?(playerId: string): void
  /** "Passar fichas e mapa a" de quem está fora. Ausente = sem a lista. */
  onHandOver?(playerId: string, heirId: string): void
  /** "Emprestar ficha a" de quem está fora. Ausente (ou sem `onEndLoans`) = sem a lista. */
  onLendTokens?(ownerId: string, borrowerId: string): void
  /** "Tomar de volta" da ficha emprestada. */
  onEndLoans?(ownerId: string): void
  /** A mesa inteira: o "Passar o mapa de … a" oferece quem joga na mesma cena. */
  roster: PlayerInfo[]
  /** "Passar o mapa de … a". Ausente = sem a lista. */
  onShareMap?(fromPlayerId: string, toPlayerId: string): boolean
  /** MAPA DE PAPEL: as cenas que podem ir num mapa. Vazio ou ausente = sem o "Dar um mapa a". */
  giftScenes?: GiftScene[]
  /** "Dar um mapa a…". Ausente = sem o botão. */
  onGiveMap?(playerId: string, sceneId: string | null, roomIds: string[]): GiveMapOutcome
}

interface LoanControlsProps {
  /** Quem está fora: o dono da ficha. */
  player: PlayerInfo
  players: PlayerInfo[]
  onLendTokens(ownerId: string, borrowerId: string): void
  onEndLoans(ownerId: string): void
}

/**
 * EMPRESTAR A FICHA de quem saiu: a lista "Emprestar ficha a" (só quem está
 * conectado pode jogar por ele) ou, já emprestada, com quem ela está e o
 * "Tomar de volta".
 */
function LoanControls({ player, players, onLendTokens, onEndLoans }: LoanControlsProps) {
  if (player.lentTo !== undefined) {
    return (
      <>
        <p className="lb-player__note">
          Ficha emprestada a {player.lentTo.join(', ')}. Volta sozinha quando {player.name} voltar.
        </p>
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => onEndLoans(player.playerId)}>
          Tomar de volta
        </button>
      </>
    )
  }
  const borrowers = players.filter((other) => other.connected && other.playerId !== player.playerId)
  // Só a ficha DELE se empresta: a que ele joga emprestada é do dono, e a sessão recusaria reemprestá-la.
  if (ownTokenIdsOf(player).length === 0 || borrowers.length === 0) return null
  const selectId = `lb-room-lend-${player.playerId}`
  return (
    <>
      <label className="lb-label" htmlFor={selectId}>
        Emprestar ficha a
      </label>
      <select
        id={selectId}
        className="lb-input"
        value=""
        onChange={(event) => {
          if (event.target.value !== '') onLendTokens(player.playerId, event.target.value)
        }}
      >
        <option value="">Escolher…</option>
        {borrowers.map((borrower) => (
          <option key={borrower.playerId} value={borrower.playerId}>
            {borrower.name}
          </option>
        ))}
      </select>
    </>
  )
}

export interface HandOverControlsProps {
  /** Quem está fora: sai da mesa. */
  player: PlayerInfo
  players: PlayerInfo[]
  onHandOver(playerId: string, heirId: string): void
}

/**
 * Quem foi embora: a ficha dele não pode ficar no corredor para sempre, nem a
 * linha na lista. "Ficha guardada" diz o que volta com ele; "Guardar ficha"
 * tira a ficha do mapa até ele voltar; "Emprestar ficha a" põe outro jogador
 * para jogá-la até ele voltar; "Passar fichas e mapa a" entrega tudo a outro
 * e tira a linha; "Dispensar" tira a linha. Conectado não tem nada disso: o
 * "Expulsar" dele fica no fim da aba Ficha.
 */
export function AwayControls({
  player,
  players,
  onStoreTokens,
  onDismiss,
  onHandOver,
  onLendTokens,
  onEndLoans,
}: { player: PlayerInfo; players: PlayerInfo[] } & Pick<PlayerAdminProps, 'onStoreTokens' | 'onDismiss' | 'onHandOver' | 'onLendTokens' | 'onEndLoans'>) {
  if (player.clientId !== null) return null
  const stored = player.storedTokenNames ?? []
  // Emprestada, a ficha está em jogo com outro: guardar a tiraria do mapa debaixo dele.
  // E a que ele joga emprestada é do dono: só conta a dele.
  const canStore = onStoreTokens !== undefined && ownTokenIdsOf(player).length > 0 && player.lentTo === undefined
  const canLend = onLendTokens !== undefined && onEndLoans !== undefined
  if (stored.length === 0 && !canStore && !canLend && onDismiss === undefined && onHandOver === undefined) return null
  return (
    <div className="lb-player__line lb-player__line--acoes">
      {stored.length > 0 && (
        <p className="lb-player__note">
          Ficha guardada: {stored.join(', ')}. Volta ao mapa quando {player.name} voltar.
        </p>
      )}
      {canLend && <LoanControls player={player} players={players} onLendTokens={onLendTokens} onEndLoans={onEndLoans} />}
      {canStore && (
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => onStoreTokens(player.playerId)}>
          Guardar ficha
        </button>
      )}
      {onHandOver !== undefined && <HandOverControls player={player} players={players} onHandOver={onHandOver} />}
      {onDismiss !== undefined && (
        <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" onClick={() => onDismiss(player.playerId)}>
          Dispensar
        </button>
      )}
    </div>
  )
}

/**
 * O nome à vista e, para o leitor de tela, o status inteiro ("Ana — jogando
 * · conectado"). A vista mostra só o que foge do normal ("aguardando",
 * "fora"), com `aria-hidden` para o leitor não ouvir duas vezes. É também
 * por "<nome> —" que as jornadas acham o cartão.
 */
export function PlayerName({ player }: { player: PlayerInfo }) {
  return (
    <>
      <strong className="lb-player__name" title={player.name}>
        {player.name}
      </strong>
      <span className="lb-sr-only">{` — ${playerStatusLabel(player)}`}</span>{' '}
    </>
  )
}

/**
 * As fichas do jogador, numa linha própria: cada uma num chip com o nome
 * inteiro (quebra em vez de cortar, porque é pelo nome que o mestre acha o
 * personagem) e um "×" pequeno no canto que tira a ficha. É o chip de cargo do
 * menu de membro do Discord: remover fica à mão, mas longe das ações de mesa
 * (pedido 13). O nome acessível continua "Remover …", pelo qual o mestre e o
 * teste acham a ficha certa. Emprestada como AJUDANTE CONTRATADO, o prazo vem
 * logo antes.
 */
export function TokenChips({ player, tokens, onUnassign }: { player: PlayerInfo } & Pick<PlayerAdminProps, 'tokens' | 'onUnassign'>) {
  if (player.tokenIds.length === 0) return null
  return (
    <div className="lb-player__line lb-player__line--fichas">
      <span className="lb-player__tokens">
        {player.tokenIds.map((tokenId) => {
          const name = tokenName(tokens, tokenId)
          const contrato = player.loans?.[tokenId]
          const remover = `Remover ${name}`
          return (
            <Fragment key={tokenId}>
              {contrato !== undefined && <span className="lb-player__note">{loanBadge(name, contrato)}</span>}
              <span className="lb-chip">
                <span className="lb-chip__label">{name}</span>
                <button type="button" className="lb-chip__remove" aria-label={remover} title={remover} onClick={() => onUnassign(player.playerId, tokenId)}>
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 12 12">
                    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  </svg>
                  <span className="lb-sr-only">{remover}</span>
                </button>
              </span>
            </Fragment>
          )
        })}
      </span>
    </div>
  )
}

function VisionRadiusField({ player, onVisionRadiusChange }: { player: PlayerInfo } & Pick<PlayerAdminProps, 'onVisionRadiusChange'>) {
  const radiusId = `lb-room-vision-${player.playerId}`
  return (
    <div className="lb-player__radius">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={radiusId}>
          Raio de visão
        </label>
        <span className="lb-num">{player.visionRadius} px</span>
      </div>
      <input
        id={radiusId}
        className="lb-range"
        type="range"
        min={VISION_RADIUS_MIN}
        max={VISION_RADIUS_MAX}
        step={VISION_RADIUS_STEP}
        value={player.visionRadius}
        onChange={(event) => onVisionRadiusChange(player.playerId, Number(event.target.value))}
      />
    </div>
  )
}

/**
 * "Fator de visão" (vale em toda cena) e, embaixo, o que depende da cena: com
 * "Visão nesta cena" ativa, quantos quadrados este jogador enxerga ali (o raio
 * em px não conta nessa cena); sem valor, o raio de sempre continua.
 */
export function VisionFields({
  player,
  onVisionRadiusChange,
  onVisionFactorChange,
}: { player: PlayerInfo } & Pick<PlayerAdminProps, 'onVisionRadiusChange' | 'onVisionFactorChange'>) {
  const factorId = `lb-room-vision-factor-${player.playerId}`
  return (
    <div className="lb-player__radius">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={factorId}>
          Fator de visão
        </label>
        <span className="lb-num">{formatVisionFactor(player.visionFactor)}</span>
      </div>
      <input
        id={factorId}
        className="lb-range"
        type="range"
        min={VISION_FACTOR_MIN}
        max={VISION_FACTOR_MAX}
        step={VISION_FACTOR_STEP}
        value={player.visionFactor}
        onChange={(event) => onVisionFactorChange(player.playerId, Number(event.target.value))}
      />
      {player.sceneVisionCells !== undefined ? (
        // A cena diz o alcance: o raio em px não conta aqui, e sai da frente.
        <p className="lb-field__hint">Nesta cena: {sceneCellsLabel(player.sceneVisionCells, player.visionFactor)}</p>
      ) : (
        <VisionRadiusField player={player} onVisionRadiusChange={onVisionRadiusChange} />
      )}
    </div>
  )
}

/**
 * PÁGINA GRUPO do livro da mesa (fatia 4 do design consolidado): quem está na
 * mesa e onde. Com a sala aberta, o Grupo (`GrupoCompacto`, restilo na fatia
 * 5); fechada, o aviso da mesa vazia e o Livro de regras. Personagens e Contas
 * dos jogadores (`rpg`) vêm no fim, nas duas. O que monta a mesa (Abrir sala,
 * código, Laser, Som, Convidar, Fechar sala) mora no topo do livro
 * (`livro/TopoDaSala.tsx`); as ferramentas da sessão, na página Mesa
 * (`livro/PaginaMesa.tsx`). As três leem as mesmas `RoomPanelProps`.
 */
export function RoomPanel({
  room,
  players,
  tokens,
  party,
  periodo,
  corpoNaTela,
  onAssign,
  onUnassign,
  onLend,
  onKick,
  onStoreTokens,
  onDismiss,
  onHandOver,
  onLendTokens,
  onEndLoans,
  onVisionRadiusChange,
  onVisionFactorChange,
  onRevealPlan,
  onHidePlan,
  onGiveGroupView,
  onShareMap,
  giftScenes = [],
  onGiveMap,
  clues,
  flags = FEATURES,
  cenaAberta = null,
  ordemDasCenas,
  mapName,
  onIrACena,
  onCongelarCena,
  pausedScenes,
  onPausarCena,
  onAnswerTravel,
  nevoa,
  rpg,
}: RoomPanelProps) {
  if (room === null) {
    return (
      <section className="lb-section lb-room">
        <div className="gr-vazio">
          <p className="gr-vazio__tit">A mesa está vazia</p>
          <p>Abra a mesa online e passe o código para os jogadores entrarem pelo celular.</p>
        </div>
        {/* Ficha e regra também valem sem sala: o mestre prepara antes de abrir a mesa. */}
        {rpg}
        {/* DIA/TARDE/NOITE também sem sala: o mestre escolhe o período antes de abrir a mesa. */}
        {periodo !== undefined && <PeriodoDaSessaoSection {...periodo} />}
        {corpoNaTela !== undefined && <CorpoNaTelaSection {...corpoNaTela} />}
      </section>
    )
  }
  return (
    <section className="lb-section lb-room">
      <GrupoCompacto
        cenaAberta={cenaAberta}
        ordemDasCenas={ordemDasCenas}
        mapName={mapName}
        onIrACena={onIrACena}
        onCongelarCena={onCongelarCena}
        pausedScenes={pausedScenes}
        onPausarCena={onPausarCena}
        onAnswerTravel={onAnswerTravel}
        players={players}
        party={party}
        tokens={tokens}
        onAssign={onAssign}
        onUnassign={onUnassign}
        onLend={onLend}
        onKick={onKick}
        onVisionRadiusChange={onVisionRadiusChange}
        onVisionFactorChange={onVisionFactorChange}
        onRevealPlan={onRevealPlan}
        onHidePlan={onHidePlan}
        onStoreTokens={onStoreTokens}
        onDismiss={onDismiss}
        onHandOver={onHandOver}
        onLendTokens={onLendTokens}
        onEndLoans={onEndLoans}
        onGiveGroupView={onGiveGroupView}
        onShareMap={onShareMap}
        giftScenes={giftScenes}
        onGiveMap={onGiveMap}
        nevoa={nevoa}
      />

      {/* Pistas logo depois do Grupo: as bolinhas são as mesmas pessoas, na mesma ordem e cor. */}
      {flags.painelPistas && players.length > 0 && <CluesSection {...clues} />}

      {/* O período depois do Grupo e das Pistas: muda entre as cenas. */}
      {periodo !== undefined && <PeriodoDaSessaoSection {...periodo} />}
      {corpoNaTela !== undefined && <CorpoNaTelaSection {...corpoNaTela} />}

      {/* Personagens e Contas no fim: o Grupo é o que o mestre consulta a cada cena. */}
      {rpg}
    </section>
  )
}
