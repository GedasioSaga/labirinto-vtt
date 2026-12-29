import { useEffect, useMemo, useRef, useState } from 'react'
import type { IdDoJogo } from '../../lib/jogosDeMesa/index'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import type { TempoDaVez } from './AnelDoTempo'
import { juntarNomes, NOME_DO_JOGO, nomeDoLugar, plural, textoDoConfronto } from './comum'
import { MesaDeBlackjack } from './MesaDeBlackjack'
import { MesaDeBuraco } from './MesaDeBuraco'
import { MesaDeDomino } from './MesaDeDomino'
import { MesaDePoquer } from './MesaDePoquer'
import { MesaDeTruco } from './MesaDeTruco'
import { MesaDeUno } from './MesaDeUno'
import { TabuleiroDamas } from './TabuleiroDamas'
import { TabuleiroXadrez } from './TabuleiroXadrez'
import { classes } from '../../lib/primitivosDaTela'
import { textoDaColocacao } from './relatoDoPoquer'
import { maosDoBuraco, maosDoPoquer, maosDoTruco, maosDoUno, propsDoTabuleiro, type TabuleiroNoFio } from './visaoNoFio'
import './mesa.css'
import './seloDoChat.css'

/**
 * Moldura da partida de jogo de mesa, a mesma no jogador (F6) e no mestre
 * (F7). Recebe o `jogoDeMesa.estado` cru da rede, confere a visão e os lances
 * por jogo (visaoNoFio.ts) e monta o tabuleiro certo; payload fora do formato
 * mostra "Partida indisponível" em vez de quebrar. Título com o jogo e quem
 * joga; Desistir com confirmação dentro da janela; Minimizar vira uma pílula
 * com a vez, que reabre; Fechar para quem assiste ou com a partida acabada.
 * Quando a cena para (pausa ou batalha), a janela do jogo com relógio vai
 * sozinha para a pílula, sai da frente do mapa e volta com a mesa. Na página,
 * a caixa REAÇÃO de um golpe faz o mesmo (`guardarEnquanto`).
 *
 * O mestre que assiste a um jogo de cartas ganha a chave "Ver as mãos"; com
 * ela ligada, a mesa inteira lê o aviso aqui em cima.
 */

/** O lance escolhido, com a `versao` do estado que estava na tela (a rede manda os três). */
export interface LanceDaJanela {
  partida: string
  versao: number
  indice: number
}

export interface PropsDaJanela {
  estado: JogoDeMesaEstadoMessage
  onLance: (lance: LanceDaJanela) => void
  onDesistir: () => void
  /** Fechar a janela: quem assiste, partida acabada ou indisponível. */
  onFechar: () => void
  /** Só o mestre que assiste a um jogo de mão escondida. */
  verAsMaos?: { ligado: boolean; maos: string[][] | undefined; onMudar: (ligado: boolean) => void }
  /** Só o mestre, e só nos jogos que seguem sem quem saiu: tira da partida quem caiu e não volta. */
  onTirar?: (lugar: number) => void
  /** Na página, a janela cobre a aba Chat: o botão conta as falas novas, guarda a janela e abre a conversa. */
  chat?: { novas: number; onAbrir: () => void }
  onMinimizar?: (minimizada: boolean) => void
  /** Na página: cada número novo guarda a janela, para o que ela pediu para ver não abrir atrás dela. */
  guardarNoPedido?: number
  /** Na página: `true` guarda a janela, e a volta a `false` reabre só a que ele guardou. Aberta já com ele, nasce guardada. */
  guardarEnquanto?: boolean
}

/** Os jogos de cartas usam a janela larga: a mão precisa de espaço. */
const DE_CARTAS: ReadonlySet<IdDoJogo> = new Set<IdDoJogo>(['uno', 'truco', 'blackjack', 'buraco', 'poquer'])

/** Nestes, mais de um pode ter o que fazer ao mesmo tempo, e a vez aponta só um. */
const VARIOS_AO_MESMO_TEMPO: ReadonlySet<IdDoJogo> = new Set<IdDoJogo>(['truco', 'blackjack', 'buraco'])

const COMO_TIRAR: Partial<Record<IdDoJogo, string>> = {
  blackjack: 'O que apostou fica com a banca, e os outros continuam',
  buraco: 'Um robô assume o lugar, com as cartas dele, e os outros continuam',
  poquer: 'As fichas dele saem do jogo, e os outros continuam',
}

/** Espera-se algo desta tela? No Truco a dupla inteira responde ao pedido; no Blackjack todos apostam juntos; no Buraco, entre as mãos, qualquer um dá as cartas. No Pôquer, só enquanto se aposta: entre as mãos ninguém precisa fazer nada. */
function ehComigo(estado: JogoDeMesaEstadoMessage, tabuleiro: TabuleiroNoFio | null): boolean {
  if (estado.vez === null || estado.lugar === null) return false
  if (tabuleiro?.jogo === 'poquer') return tabuleiro.visao.fase === 'apostando' && tabuleiro.lances.length > 0
  return estado.vez === estado.lugar || (VARIOS_AO_MESMO_TEMPO.has(estado.jogo) && (estado.lances?.length ?? 0) > 0)
}

function textoDaVez(estado: JogoDeMesaEstadoMessage, tabuleiro: TabuleiroNoFio | null): string {
  if (estado.vez === null) return 'Partida encerrada'
  if (estado.parada === true) return 'Mesa parada'
  if (tabuleiro?.jogo === 'uno' && tabuleiro.visao.fimDaRodada !== null) return 'Fim da rodada'
  if ((tabuleiro?.jogo === 'truco' || tabuleiro?.jogo === 'buraco') && tabuleiro.visao.fimDaMao !== null) return 'Fim da mão'
  if (tabuleiro?.jogo === 'poquer') {
    if (tabuleiro.visao.fase === 'fimDaMao') return 'Fim da mão'
    if (tabuleiro.visao.fase === 'virando') return 'Virando as cartas'
  }
  if (tabuleiro?.jogo === 'blackjack' && tabuleiro.visao.fase === 'apostas') return ehComigo(estado, tabuleiro) ? 'Faça a sua aposta' : 'Hora das apostas'
  if (ehComigo(estado, tabuleiro)) return tabuleiro?.jogo === 'truco' && tabuleiro.visao.pedido !== null ? 'Responda ao pedido' : 'Sua vez'
  return `Vez de ${nomeDoLugar(estado.nomes, estado.vez)}`
}

/** A partida guardada: o jogo, a vez (com o ponto aceso na minha) e o clique que a reabre. */
export function PilulaDaPartida({ estado, onReabrir }: { estado: JogoDeMesaEstadoMessage; onReabrir: () => void }) {
  const tabuleiro = useMemo(() => propsDoTabuleiro(estado.jogo, estado.visao, estado.lances), [estado])
  const nomeDoJogo = NOME_DO_JOGO[estado.jogo]
  const vez = textoDaVez(estado, tabuleiro)
  return (
    <button type="button" className="jm-pilula" aria-label={`Reabrir ${nomeDoJogo}, ${textoDoConfronto(estado.jogo, estado.nomes)}: ${vez}`} onClick={onReabrir}>
      <span className={classes('jm-pilula-ponto', estado.parada !== true && ehComigo(estado, tabuleiro) && 'jm-pilula-ponto--minha')} aria-hidden="true" />
      <span className="jm-pilula-jogo">{nomeDoJogo}</span>
      <span className="jm-pilula-vez">{vez}</span>
    </button>
  )
}

function BotaoDoChat({ novas, onAbrir }: { novas: number; onAbrir: () => void }) {
  return (
    <button type="button" className="jm-btn jm-chat" aria-label={novas === 0 ? 'Abrir o chat' : `Abrir o chat: ${plural(novas, 'fala nova', 'falas novas')}`} onClick={onAbrir}>
      Chat
      {novas > 0 && (
        <span key={novas} className="jm-chat-selo">
          {novas > 99 ? '99+' : novas}
        </span>
      )}
    </button>
  )
}

function Tabuleiro(props: { tabuleiro: TabuleiroNoFio; estado: JogoDeMesaEstadoMessage; maos: string[][] | undefined; tempo: TempoDaVez | undefined; onLance: (indice: number) => void; onFechar: () => void }) {
  const { tabuleiro, estado, maos, tempo, onLance, onFechar } = props
  const comuns = { nomes: estado.nomes, lugar: estado.lugar, encerrada: estado.vez === null && estado.resultado === undefined, onLance, onFechar }
  if (tabuleiro.jogo === 'xadrez') return <TabuleiroXadrez visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
  if (tabuleiro.jogo === 'damas') return <TabuleiroDamas visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
  if (tabuleiro.jogo === 'uno') {
    return <MesaDeUno visao={tabuleiro.visao} lances={tabuleiro.lances} conectados={estado.conectados} maosAbertas={maosDoUno(maos, tabuleiro.visao.lugares)} {...comuns} />
  }
  if (tabuleiro.jogo === 'truco') {
    return <MesaDeTruco visao={tabuleiro.visao} lances={tabuleiro.lances} conectados={estado.conectados} maosAbertas={maosDoTruco(maos, tabuleiro.visao.lugares)} {...comuns} />
  }
  if (tabuleiro.jogo === 'blackjack') return <MesaDeBlackjack visao={tabuleiro.visao} lances={tabuleiro.lances} conectados={estado.conectados} {...comuns} />
  if (tabuleiro.jogo === 'buraco') {
    return <MesaDeBuraco visao={tabuleiro.visao} lances={tabuleiro.lances} conectados={estado.conectados} maosAbertas={maosDoBuraco(maos, tabuleiro.visao.lugares)} {...comuns} />
  }
  if (tabuleiro.jogo === 'poquer') {
    return (
      <MesaDePoquer
        visao={tabuleiro.visao}
        lances={tabuleiro.lances}
        conectados={estado.conectados}
        robos={estado.robos}
        maosAbertas={maosDoPoquer(maos, tabuleiro.visao.lugares)}
        tempo={tempo}
        parada={estado.parada}
        {...comuns}
      />
    )
  }
  return <MesaDeDomino visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
}

function IconeMinimizar() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 14h10" />
    </svg>
  )
}

function IconeFechar() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  )
}

/** Quem sai agora: a partida segue sem esta tela, e o que se perde. */
function saida(tabuleiro: TabuleiroNoFio | null, robos: readonly number[]): { segue: boolean; aviso: string } {
  if (tabuleiro?.jogo === 'uno') return { segue: tabuleiro.visao.sairam.filter((saiu) => !saiu).length > 2, aviso: 'Sair da partida? Você perde o lugar e os pontos, e os outros continuam.' }
  if (tabuleiro?.jogo === 'buraco') {
    const { lugar, lugares } = tabuleiro.visao
    const temOutraPessoa = Array.from({ length: lugares }, (_, l) => l).some((l) => l !== lugar && !robos.includes(l))
    return { segue: lugares > 2, aviso: temOutraPessoa ? 'Sair da partida? Um robô assume o seu lugar, com as suas cartas, e os outros continuam.' : 'Sair da partida? Ela acaba agora: só sobram robôs na mesa.' }
  }
  if (tabuleiro?.jogo === 'poquer') {
    const { meuLugar, jogadores } = tabuleiro.visao
    const posto = meuLugar === null ? null : (jogadores[meuLugar]?.colocacao ?? null)
    const ficam = jogadores.flatMap((j, l) => (l !== meuLugar && j.colocacao === null ? [l] : []))
    // Sempre "Sair da partida": "Desistir", aqui, é largar a mão, na barra de baixo.
    if (posto !== null) return { segue: true, aviso: `Sair da partida? Você já ficou em ${textoDaColocacao(posto)}, e os outros continuam.` }
    if (ficam.every((l) => robos.includes(l))) return { segue: true, aviso: 'Sair da partida? Ela acaba agora: só sobram robôs na mesa.' }
    return { segue: true, aviso: ficam.length === 1 ? 'Sair da partida? Ela acaba agora, e quem ficou vence.' : 'Sair da partida? A sua pilha sai do jogo, e os outros continuam.' }
  }
  if (tabuleiro?.jogo !== 'blackjack') return { segue: false, aviso: '' }
  const { lugar, lugarDaBanca, jogadores } = tabuleiro.visao
  // Mesa só com robôs o host encerra: não há "outros" para continuar.
  const sobraGente = jogadores.some((j, l) => l !== lugar && !j.saiu && !robos.includes(l))
  if (lugar !== null && lugar === lugarDaBanca) return { segue: true, aviso: sobraGente ? 'Sair da banca? O programa passa a dar as cartas, e os outros continuam.' : 'Sair da banca? A partida acaba agora: só sobram robôs na mesa.' }
  return {
    segue: jogadores.filter((j, l) => l !== lugarDaBanca && !j.saiu).length > 1,
    aviso: sobraGente ? 'Sair da partida? Você perde o lugar e o que apostou, e os outros continuam.' : 'Sair da partida? Ela acaba agora: só sobram robôs na mesa.',
  }
}

export function JanelaDoJogoDeMesa({ estado, onLance, onDesistir, onFechar, verAsMaos, onTirar, chat, onMinimizar, guardarNoPedido, guardarEnquanto = false }: PropsDaJanela) {
  const [minimizada, setMinimizada] = useState(guardarEnquanto)
  const [confirmando, setConfirmando] = useState(false)
  const tabuleiro = useMemo(() => propsDoTabuleiro(estado.jogo, estado.visao, estado.lances), [estado])
  // Aqui, e não na mesa: a janela guardada na pílula desmonta a mesa, e o tempo continua correndo.
  const tempo = useMemo<TempoDaVez | undefined>(() => (estado.restaMs === undefined ? undefined : { restaMs: estado.restaMs, acabaEm: performance.now() + estado.restaMs }), [estado])

  const acabou = estado.vez === null || estado.resultado !== undefined
  const sentado = estado.lugar !== null
  const podeDesistir = tabuleiro !== null && sentado && !acabou
  const podeFechar = tabuleiro === null || !sentado || acabou
  // Com três ou mais nas cartas, quem sai deixa o lugar vazio e os outros continuam.
  const { segue: seguemSemMim, aviso: avisoDeSair } = saida(tabuleiro, estado.robos ?? [])
  const derrota = tabuleiro?.jogo === 'blackjack' ? 'a banca vence' : estado.jogo === 'truco' && estado.nomes.length > 2 ? 'conta como derrota da sua dupla' : 'conta como derrota'
  const sair = seguemSemMim ? 'Sair da partida' : 'Desistir'
  // F8: quem caiu no meio da partida. O host segura o lugar; aqui só avisa.
  const lugaresCaidos = acabou ? [] : estado.nomes.flatMap((_, i) => (estado.conectados?.[i] === false ? [i] : []))
  const caidos = lugaresCaidos.map((i) => nomeDoLugar(estado.nomes, i))
  const nomeDoJogo = NOME_DO_JOGO[estado.jogo]
  const parada = estado.parada === true && !acabou
  /** Quem guardou a janela sozinho: ela reabre quando ele passa. Quem mexeu nela no meio decide (`null`). */
  const guardadaPor = useRef<'parada' | 'espera' | null>(guardarEnquanto ? 'espera' : null)
  const guardar = (sim: boolean): void => {
    guardadaPor.current = null
    setMinimizada(sim)
    onMinimizar?.(sim)
  }
  const abrirChat = (): void => {
    guardar(true)
    chat?.onAbrir()
  }
  const pedidoAtendido = useRef(guardarNoPedido)
  useEffect(() => {
    if (pedidoAtendido.current === guardarNoPedido) return
    pedidoAtendido.current = guardarNoPedido
    guardadaPor.current = null
    setMinimizada(true)
    onMinimizar?.(true)
  }, [guardarNoPedido, onMinimizar])
  // Aberta com a mesa já parada, ela fica: quem abriu quis ver.
  const vistos = useRef({ parada, guardarEnquanto })
  useEffect(() => {
    const antes = vistos.current
    if (antes.parada === parada && antes.guardarEnquanto === guardarEnquanto) return
    vistos.current = { parada, guardarEnquanto }
    const mudar = (sim: boolean): void => {
      setMinimizada(sim)
      onMinimizar?.(sim)
    }
    const chegou = guardarEnquanto && !antes.guardarEnquanto ? 'espera' : parada && !antes.parada ? 'parada' : null
    if (chegou !== null) {
      // Já na pílula: continua de quem a guardou primeiro, e a que ela mesma guardou não reabre.
      if (minimizada) return
      guardadaPor.current = chegou
      mudar(true)
      return
    }
    if (parada || guardarEnquanto || guardadaPor.current === null) return
    // A partida que acabou enquanto a mesa estava parada fica na pílula; a que esperou o golpe volta, também com o resultado.
    const reabre = guardadaPor.current === 'espera' || !acabou
    guardadaPor.current = null
    if (reabre) mudar(false)
  }, [parada, guardarEnquanto, acabou, minimizada, onMinimizar])

  if (minimizada) {
    return (
      <div className="jm-raiz jm-janela-mini">
        {chat !== undefined && chat.novas > 0 && <BotaoDoChat novas={chat.novas} onAbrir={abrirChat} />}
        <PilulaDaPartida estado={estado} onReabrir={() => guardar(false)} />
      </div>
    )
  }

  return (
    <section className={classes('jm-raiz jm-janela', DE_CARTAS.has(estado.jogo) && 'jm-janela--cartas', estado.jogo === 'buraco' && 'jm-janela--buraco')} aria-label={`${nomeDoJogo}: ${textoDoConfronto(estado.jogo, estado.nomes)}`}>
      <header className="jm-janela-topo">
        <div className="jm-janela-titulos">
          <h2 className="jm-janela-titulo">{nomeDoJogo}</h2>
          <p className="jm-confronto">{textoDoConfronto(estado.jogo, estado.nomes)}</p>
        </div>
        <div className="jm-janela-acoes">
          {chat !== undefined && <BotaoDoChat novas={chat.novas} onAbrir={abrirChat} />}
          {verAsMaos !== undefined && !acabou && (
            <label className="jm-opcao">
              <input type="checkbox" checked={verAsMaos.ligado} onChange={(ev) => verAsMaos.onMudar(ev.target.checked)} />
              Ver as mãos
            </label>
          )}
          {/* Com a pergunta aberta ele fica no lugar, apagado: se saísse, o Chat andaria para baixo do segundo clique. */}
          {podeDesistir && (
            <button type="button" className="jm-btn jm-btn--perigo jm-desistir" disabled={confirmando} onClick={() => setConfirmando(true)}>
              {sair}
            </button>
          )}
          <button type="button" className="jm-btn-icone" aria-label="Minimizar" title="Minimizar (a partida continua)" onClick={() => guardar(true)}>
            <IconeMinimizar />
          </button>
          {podeFechar && (
            <button type="button" className="jm-btn-icone" aria-label="Fechar" title="Fechar" onClick={onFechar}>
              <IconeFechar />
            </button>
          )}
        </div>
      </header>
      {caidos.length > 0 && (
        <p className="jm-aviso jm-caiu" role="status" aria-live="polite">
          {juntarNomes(caidos)} {caidos.length === 1 ? 'caiu' : 'caíram'}, esperando
          {onTirar !== undefined &&
            lugaresCaidos.map((l) => (
              <button key={l} type="button" className="jm-btn jm-tirar" title={COMO_TIRAR[estado.jogo] ?? 'A mão volta ao monte e os outros continuam'} onClick={() => onTirar(l)}>
                Tirar {nomeDoLugar(estado.nomes, l)} da partida
              </button>
            ))}
        </p>
      )}
      {estado.mestreVe === true && (
        <p className="jm-aviso jm-mestre-ve" role="status">
          {verAsMaos === undefined ? 'O mestre está vendo as mãos.' : 'Você está vendo as mãos, e a mesa sabe disso.'}
        </p>
      )}
      {parada && (
        <p className="jm-aviso jm-mestre-ve" role="status">
          Mesa parada: a cena está em pausa ou em batalha.
        </p>
      )}
      {confirmando && podeDesistir && (
        <div className="jm-confirmar" role="alertdialog" aria-label={seguemSemMim ? 'Sair da partida' : 'Desistir da partida'}>
          <p>{seguemSemMim ? avisoDeSair : `Desistir da partida? Ela acaba agora e ${derrota}.`}</p>
          <div className="jm-acoes">
            <button
              type="button"
              className="jm-btn jm-btn--perigo-cheio"
              onClick={() => {
                setConfirmando(false)
                onDesistir()
                // A partida segue sem esta tela: não há fim para esperar aqui.
                if (seguemSemMim) onFechar()
              }}
            >
              {seguemSemMim ? 'Sim, sair' : 'Sim, desistir'}
            </button>
            <button type="button" className="jm-btn" autoFocus onClick={() => setConfirmando(false)}>
              Continuar jogando
            </button>
          </div>
        </div>
      )}
      <div className="jm-janela-corpo">
        {tabuleiro === null ? (
          <p className="jm-indisponivel" role="status">
            Partida indisponível. Feche a janela e toque na mesa de novo.
          </p>
        ) : (
          <Tabuleiro
            tabuleiro={tabuleiro}
            estado={estado}
            maos={verAsMaos?.ligado === true ? verAsMaos.maos : undefined}
            tempo={tempo}
            onLance={(indice) => onLance({ partida: estado.partida, versao: estado.versao, indice })}
            onFechar={onFechar}
          />
        )}
      </div>
    </section>
  )
}
