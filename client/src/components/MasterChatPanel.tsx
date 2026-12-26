import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { OndeFalar } from '../lib/cenasDoChat'
import { chatSpeakerLabel, mentionsMaster, type OpcoesDaFalaDoMestre } from '../lib/chat'
import type { MasterChatState, ChatEntry } from '../tipos/rede'
import { formatNoteTime } from '../player/PlayerNotebook'
import { ATRIBUTO_DO_CHAT, useAnexosDeImagem, useAreaQueRecebeImagem } from './chat/anexosDeImagem'
import { ComposerDoMestre, SEM_RASCUNHO, type ImagemNoCampoDoMestre, type RascunhoDoMestre } from './chat/ComposerDoMestre'
import { ImagemNaConversa } from './chat/ImagemNaConversa'
import { ImagensDosJogadores } from './chat/ImagensDosJogadores'
import { SubiuNaTela, type FraseNaTela } from './chat/narracaoDoMestre'
import type { ComNarracao } from '../regras/narracao'
import { SussurrosDoMestre, type JogadorNaSala, type SussurroLido } from './chat/SussurrosDoMestre'
import { ImagemOuIniciais } from './FichaPecas'
import { ATRIBUTO_COLA_IMAGEM } from './PinImageDrop'
import './MasterChatPanel.css'

/**
 * CHAT DOS JOGADORES na tela do mestre (fatia D de docs/plano-chat.md): o
 * página Chat do livro da mesa (`livro/LivroDaMesa.tsx`). O mestre lê e
 * escreve no Global e em qualquer cena da aventura, aberta no mapa ou não
 * (pedido do dono, 23/12/2026), como ele mesmo ou como um personagem
 * (`chat/ComposerDoMestre.tsx`). O canal aberto é onde ele fala: não há um
 * "onde" à parte para discordar do que está na tela. Têm pastilha as cenas com
 * gente, com conversa ou com texto começado; as outras esperam no "Outra cena…".
 * O texto começado fica no canal em que nasceu: trocar de canal com ele junto
 * mandaria à mesa inteira o que era de uma cena só.
 * A aba Sussurros (`chat/SussurrosDoMestre.tsx`) tem o que se disse a dois.
 * Cada linha é texto do React — nunca HTML, nunca link automático.
 * O que chegou com o canal fora da vista conta como não lido; a menção ao
 * mestre (`@mestre`) acende forte, no canal, na aba e no botão que reabre a
 * coluna. O mestre apaga qualquer linha (com confirmação): ela some para todos.
 */
export interface MasterChatPanelProps {
  chat: MasterChatState
  /** O painel está à vista (aba Chat escolhida, coluna aberta): só assim o canal aberto conta como lido. */
  active: boolean
  /** O total não lido e se há `@mestre` esperando, a cada mudança — a aba e o botão de reabrir mostram. */
  onUnreadChange?: (unread: ChatUnread) => void
  /** Manda no canal aberto: sem opção, no Global e como mestre. `false` = não saiu (sala fechada, texto vazio ou longo demais). */
  onSend: (text: string, opcoes?: OpcoesDaFalaDoMestre) => boolean
  /** Onde ele fala: quem lê o Global, as cenas e os personagens de cada uma. Ausente (teste) = só o Global, sem "Falar como". */
  onde?: OndeFalar
  /** SUSSURRO: quem está na sala e como mandar. Ausente (teste) = sem a aba. */
  sussurro?: { jogadores: readonly JogadorNaSala[]; onSussurro: (playerId: string, text: string, narracao?: ComNarracao) => boolean; onApagar?: (id: string) => void }
  /** IMAGEM (23/12/2026): como ela sai, num canal ou por sussurro. Ausente (teste) = sem imagem. */
  imagens?: { onMandar: ImagemNoCampoDoMestre<OpcoesDaFalaDoMestre | (ComNarracao & { sussurroA: string })>['onMandar'] }
  /** A foto da ficha de cada jogador, pelo nome na sala (`chatFacesByName`). Sem ela, a linha mostra as iniciais. */
  faces?: ReadonlyMap<string, string>
  /** Apaga a linha `id` para todos: do Global (`sceneKey` `null`) ou da cena. */
  onDelete: (sceneKey: string | null, id: string) => void
}

/** O que o mestre ainda não leu, somando os canais. */
export interface ChatUnread {
  count: number
  /** Alguma das não lidas chama `@mestre`. */
  mention: boolean
}

export const NO_CHAT_UNREAD: ChatUnread = { count: 0, mention: false }

/** `global`, ou `cena:<chave>`: o prefixo impede uma chave de cena de se passar pelo Global. */
type ChannelId = string

const GLOBAL: ChannelId = 'global'
const SUSSURROS: ChannelId = 'sussurros'

/** Nome da cena que saiu da aventura (a conversa dela continua guardada na sala). */
const SCENE_GONE = 'Cena fora da aventura'

/** Até esta distância do fim, em px, o log acompanha a mensagem nova; mais acima, quem lê não é empurrado. */
const STICK_DISTANCE_PX = 48

interface Channel {
  id: ChannelId
  /** `null` = o Global. */
  sceneKey: string | null
  name: string
  messages: readonly ChatEntry[]
}

const sceneChannelId = (key: string): ChannelId => `cena:${key}`

/** O Global, todas as cenas da aventura, na ordem dela, e as que saíram dela e ainda têm conversa. */
function channelsOf(chat: MasterChatState, onde: OndeFalar | undefined): Channel[] {
  const conversa = new Map(chat.scenes.map((scene) => [scene.key, scene.messages]))
  const daAventura = onde?.cenas ?? []
  const chaves = new Set(daAventura.map((cena) => cena.key))
  return [
    { id: GLOBAL, sceneKey: null, name: 'Global', messages: chat.global },
    ...daAventura.map(({ key, name }) => ({ id: sceneChannelId(key), sceneKey: key, name, messages: conversa.get(key) ?? [] })),
    ...chat.scenes
      .filter((scene) => !chaves.has(scene.key))
      .map((scene) => ({ id: sceneChannelId(scene.key), sceneKey: scene.key, name: scene.name ?? SCENE_GONE, messages: scene.messages })),
  ]
}

/** O que um canal tem de novo, para a pastilha e para a aba. */
interface Novidade {
  count: number
  mention: boolean
}

/** As linhas que o mestre ainda não viu: as dele e as que voltaram do disco (`restoredIds`) nunca contam. */
function unreadOf(channel: Channel, seen: ReadonlySet<string> | undefined, restored: ReadonlySet<string> | undefined): ChatEntry[] {
  return channel.messages.filter((entry) => entry.fromMaster !== true && seen?.has(entry.id) !== true && restored?.has(entry.id) !== true)
}

/** Os sussurros dos jogadores que o mestre ainda não viu; o que é para ele chama como uma menção. */
function novidadeDosSussurros(sussurros: readonly SussurroLido[], seen: ReadonlySet<string> | undefined): Novidade {
  const novos = sussurros.filter((linha) => linha.dePlayerId !== null && seen?.has(linha.id) !== true)
  return { count: novos.length, mention: novos.some((linha) => linha.paraPlayerId === null) }
}

export function unreadLabel(count: number, mention: boolean): string {
  const novas = count === 1 ? '1 nova' : `${count} novas`
  return mention ? `${novas}, menciona você` : novas
}

/** Nome de quem leva o contador ("Chat", "Chat (3 novas, menciona você)"): a aba e o botão de reabrir a coluna. */
export function chatUnreadLabel(base: string, unread: ChatUnread): string {
  return unread.count === 0 ? base : `${base} (${unreadLabel(unread.count, unread.mention)})`
}

export function MasterChatPanel({ chat, active, onUnreadChange, onSend, onDelete, faces = NO_FACES, onde, sussurro, imagens }: MasterChatPanelProps) {
  const [channelId, setChannelId] = useState<ChannelId>(GLOBAL)
  // Por canal: os ids já vistos (com o painel aberto nele).
  const [seen, setSeen] = useState<ReadonlyMap<ChannelId, ReadonlySet<string>>>(() => new Map())
  // O texto começado e a voz de "Falar como", por canal: o segredo de uma cena nunca aparece no campo de outra, nem no do Global.
  const [rascunhos, setRascunhos] = useState<ReadonlyMap<ChannelId, RascunhoDoMestre>>(() => new Map())
  // A linha que espera o "Apagar" de confirmação (apagar some para todos: dois cliques, nunca um).
  const [confirmId, setConfirmId] = useState<string | null>(null)
  // A imagem que espera o Enter, por canal (e por jogador, no sussurro), como o texto começado.
  const anexos = useAnexosDeImagem()
  const logRef = useRef<HTMLDivElement | null>(null)
  const stickRef = useRef(true)

  const channels = channelsOf(chat, onde)
  const sussurros = chat.sussurros ?? NENHUM_SUSSURRO
  const noSussurro = channelId === SUSSURROS && sussurro !== undefined
  // O canal escolhido sumiu (a sala reabriu): volta ao Global.
  const current = channels.find((channel) => channel.id === channelId) ?? channels[0]
  const cenaDoCanal = onde?.cenas.find((cena) => cena.key === current.sceneKey)
  const writable = current.id === GLOBAL || cenaDoCanal !== undefined
  const lastId = current.messages.at(-1)?.id ?? ''
  const anexarAqui = (arquivo: Blob): void => anexos.anexar(current.id, arquivo)
  const area = useAreaQueRecebeImagem(active && !noSussurro && writable && imagens !== undefined ? anexarAqui : undefined)
  const novidadeDe = new Map<ChannelId, Novidade>(
    channels.map((channel) => {
      const list = unreadOf(channel, seen.get(channel.id), chat.restoredIds)
      return [channel.id, { count: list.length, mention: list.some((entry) => mentionsMaster(entry.mentions)) }]
    }),
  )
  if (sussurro !== undefined) novidadeDe.set(SUSSURROS, novidadeDosSussurros(sussurros, seen.get(SUSSURROS)))
  const unreadTotal = [...novidadeDe.values()].reduce((sum, { count }) => sum + count, 0)
  const mentionWaiting = [...novidadeDe.values()].some(({ mention }) => mention)
  const aberto = noSussurro ? SUSSURROS : current.id
  const naTela: readonly { id: string }[] = noSussurro ? sussurros : current.messages
  const currentUnread = novidadeDe.get(aberto)?.count ?? 0

  // Painel à vista num canal: o que está nele foi visto.
  useEffect(() => {
    if (!active || currentUnread === 0) return
    setSeen((before) => {
      const next = new Map(before)
      next.set(aberto, new Set(naTela.map((entry) => entry.id)))
      return next
    })
  }, [active, aberto, naTela, currentUnread])

  // A aba e o botão de reabrir a coluna leem o contador daqui. Ref, não
  // dependência: o pai passa uma função nova a cada render.
  const onUnreadChangeRef = useRef(onUnreadChange)
  onUnreadChangeRef.current = onUnreadChange
  useEffect(() => {
    onUnreadChangeRef.current?.({ count: unreadTotal, mention: mentionWaiting })
  }, [unreadTotal, mentionWaiting])
  // Painel desmontado (a sala fechou): nada mais esperando leitura.
  useEffect(() => () => onUnreadChangeRef.current?.(NO_CHAT_UNREAD), [])

  // Mensagem nova, canal trocado ou painel à vista: desce até o fim, a menos que o mestre tenha subido para ler.
  useLayoutEffect(() => {
    const box = logRef.current
    if (box !== null && stickRef.current) box.scrollTop = box.scrollHeight
  }, [lastId, current.id, active, noSussurro])

  function trackScroll(): void {
    const box = logRef.current
    if (box === null) return
    stickRef.current = box.scrollHeight - box.scrollTop - box.clientHeight <= STICK_DISTANCE_PX
  }

  function chooseChannel(id: ChannelId): void {
    setChannelId(id)
    setConfirmId(null)
    stickRef.current = true
  }

  // Os canais fixos primeiro: a lista de cenas cresce no meio da sessão, e o Sussurros não pode andar debaixo do ponteiro.
  const [oGlobal, ...todasAsCenas] = channels
  const comGente = new Set(onde?.cenas.filter((cena) => cena.quem.length > 0).map((cena) => cena.key))
  const temPastilha = (channel: Channel): boolean =>
    channel.id === current.id || channel.messages.length > 0 || anexos.de(channel.id) !== undefined || (channel.sceneKey !== null && comGente.has(channel.sceneKey)) || (rascunhos.get(channel.id)?.texto ?? '') !== ''
  const asCenas = todasAsCenas.filter(temPastilha)
  const outrasCenas = todasAsCenas.filter((channel) => !temPastilha(channel))
  const pastilhas: { id: ChannelId; name: string }[] = [oGlobal, ...(sussurro === undefined ? [] : [{ id: SUSSURROS, name: 'Sussurros' }]), ...asCenas]

  return (
    // A moldura é dele, como a do RoomPanel na aba Jogo. O Esc passa direto:
    // largar a seleção continua sendo do editor.
    <section className="lb-panel lb-mchat" aria-label="Chat dos jogadores" {...{ [ATRIBUTO_DO_CHAT]: '' }}>
      <div className="lb-mchat__channels" role="group" aria-label="Canal">
        {pastilhas.map(({ id, name }) => {
          const { count, mention } = novidadeDe.get(id) ?? { count: 0, mention: false }
          return (
            <button key={id} type="button" className="lb-mchat__channel" aria-pressed={id === aberto} onClick={() => chooseChannel(id)}>
              <span className="lb-mchat__channel-name">{name}</span>
              {count > 0 && (
                <span className={mention ? 'lb-mchat__badge lb-mchat__badge--mention' : 'lb-mchat__badge'}>
                  {mention ? `@${count}` : count}
                  <span className="lb-sr-only"> ({unreadLabel(count, mention)})</span>
                </span>
              )}
            </button>
          )
        })}
        {outrasCenas.length > 0 && (
          <select className="lb-input lb-mchat__outra" aria-label="Falar em outra cena" value="" onChange={(event) => chooseChannel(event.target.value)}>
            <option value="" disabled>
              Outra cena…
            </option>
            {outrasCenas.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Montada mesmo escondida: o sussurro começado não se perde ao olhar outro canal. */}
      {sussurro !== undefined && (
        <div className="lb-mchat__pagina" hidden={!noSussurro}>
          <SussurrosDoMestre sussurros={sussurros} jogadores={sussurro.jogadores} faces={faces} visivel={active && noSussurro} onSussurro={sussurro.onSussurro} naTela={chat.naTela} onApagar={sussurro.onApagar} imagem={imagens === undefined ? undefined : { anexos, onMandar: imagens.onMandar }} />
        </div>
      )}
      <div className={area.soltando ? 'lb-mchat__pagina ic-soltando' : 'lb-mchat__pagina'} hidden={noSussurro} {...area.alvo}>
        {/* Um log por canal: trocar de canal começa do fim do outro, não da rolagem deste. */}
        <div key={current.id} ref={logRef} className="lb-mchat__log lb-scroll" role="log" aria-label={`Mensagens: ${current.name}`} tabIndex={0} onScroll={trackScroll} {...{ [ATRIBUTO_COLA_IMAGEM]: '' }}>
          {current.messages.length === 0 ? (
            <p className="lb-mchat__empty">{current.id === GLOBAL ? 'Ninguém falou no Global ainda.' : 'Ninguém falou nesta cena ainda.'}</p>
          ) : (
            <ul className="lb-mchat__list">
              {current.messages.map((entry) => (
                <MasterChatLine
                  key={entry.id}
                  entry={entry}
                  naTela={chat.naTela?.get(entry.id)}
                  face={entry.fromMaster === true ? null : (faces.get(entry.from) ?? null)}
                  confirming={confirmId === entry.id}
                  onAsk={() => setConfirmId(entry.id)}
                  onCancel={() => setConfirmId(null)}
                  onConfirm={() => {
                    setConfirmId(null)
                    onDelete(current.sceneKey, entry.id)
                  }}
                />
              ))}
            </ul>
          )}
        </div>

        {writable ? (
          <ComposerDoMestre
            // Um campo por canal: o aviso e o cursor de um não passam para o outro. O prefixo separa da `key` do log, seu irmão.
            key={`campo:${current.id}`}
            cena={cenaDoCanal === undefined ? null : { key: cenaDoCanal.key, name: cenaDoCanal.name }}
            quemLe={cenaDoCanal?.quem ?? onde?.todos}
            rascunho={rascunhos.get(current.id) ?? SEM_RASCUNHO}
            onRascunho={(rascunho) => setRascunhos((antes) => new Map(antes).set(current.id, rascunho))}
            nomes={onde?.nomes(current.sceneKey)}
            onSend={onSend}
            imagem={imagens === undefined ? undefined : { anexo: anexos.de(current.id), onAnexar: anexarAqui, onTirar: () => anexos.tirar(current.id), onMandar: imagens.onMandar }}
            onMandou={() => {
              stickRef.current = true
            }}
          />
        ) : (
          <p className="lb-mchat__readonly">Só leitura: esta cena não está mais na aventura.</p>
        )}
      </div>
      {imagens !== undefined && <ImagensDosJogadores />}
    </section>
  )
}

/** Sem fotos (teste, sala sem ninguém): o mesmo mapa vazio a cada render. */
const NO_FACES: ReadonlyMap<string, string> = new Map()
const NENHUM_SUSSURRO: readonly SussurroLido[] = []

interface MasterChatLineProps {
  entry: ChatEntry
  /** A NARRAÇÃO NA TELA: em quantas telas esta fala subiu. Ausente = ficou no chat. */
  naTela: FraseNaTela | undefined
  /** A foto da ficha de quem falou; `null` = as iniciais. */
  face: string | null
  confirming: boolean
  onAsk: () => void
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Uma fala: a miniatura de quem falou (a foto da ficha, ou as iniciais), quem
 * (o mestre pela marca do host, com o nome do personagem e a etiqueta "NPC"
 * se falou como um; o jogador chamado "Mestre" com " (jogador)"),
 * a hora e o texto, este só como texto do React. A que menciona o mestre se
 * destaca. "Apagar" pede confirmação na própria linha.
 */
function MasterChatLine({ entry, naTela, face, confirming, onAsk, onCancel, onConfirm }: MasterChatLineProps) {
  const master = entry.fromMaster === true
  const quem = chatSpeakerLabel(entry.from, master, entry.npc, entry.narrador)
  const mention = mentionsMaster(entry.mentions)
  const className = ['lb-mchat__msg', master ? 'lb-mchat__msg--master' : '', entry.narrador === true ? 'lb-mchat__msg--narrador' : '', mention ? 'lb-mchat__msg--mention' : ''].filter((name) => name !== '').join(' ')
  return (
    <li className={className}>
      <p className="lb-mchat__meta">
        <span className="lb-mchat__face" aria-hidden="true">
          <ImagemOuIniciais imagem={face} nome={quem} />
        </span>
        <span className="lb-mchat__from">{quem}</span>
        {master && entry.npc !== undefined && <span className="lb-mchat__npc">NPC</span>}
        <time className="lb-mchat__time">{formatNoteTime(entry.at)}</time>
        {mention && (
          <span className="lb-mchat__tag">
            <span className="lb-sr-only">(</span>menciona você<span className="lb-sr-only">)</span>
          </span>
        )}
        {!confirming && (
          <button type="button" className="lb-mchat__delete" aria-label={`Apagar a mensagem de ${quem} das ${formatNoteTime(entry.at)}`} onClick={onAsk}>
            Apagar
          </button>
        )}
      </p>
      {entry.imagem !== undefined && <ImagemNaConversa imagem={entry.imagem} legenda={entry.imagem.semLegenda === true ? null : entry.text} de={quem} />}
      {entry.imagem?.semLegenda !== true && <p className="lb-mchat__text">{entry.text}</p>}
      <SubiuNaTela frase={naTela} />
      {confirming && (
        <div className="lb-mchat__confirm" role="group" aria-label="Apagar para todos?">
          <span>Apagar para todos?</span>
          <button type="button" className="lb-btn lb-mchat__confirm-yes" onClick={onConfirm}>
            Apagar
          </button>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      )}
    </li>
  )
}
