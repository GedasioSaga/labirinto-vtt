// Sessão do jogador (`main.tsx`), 1º bloco de hooks: o estado da conexão, a batalha no mapa, o aquecimento das
// animações, os ajustes, as ferramentas do mapa (sinal, destino, régua, laser) e os cartões abertos.

import { type SessionProps, type FocusRequest, NO_FOCUS } from './tipos'
import type { PlayerState } from '../playerConnection'
import { useSyncExternalStore, useMemo, useEffect, useState, useCallback, useRef } from 'react'
import { usePilhaDoPe } from '../pilhaDoPe'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import { useFotosEstaveis, fotosDaFormaDoJogador, fotosDaFormaDBT, fotosComAFormaVisivel, formasDoRecorte, useSelosEstaveis, selosNasFichasDoJogador } from '../../components/batalha/marcasNoMapa'
import { campoDoJogador } from '../../lib/batalha/marcasNoCampo'
import { vezTokenIdDoJogador } from '../../components/batalha/dadosDaFaixa'
import { fontesDaSala } from '../../minigames/danca/tela/musicaImportada'
import { carregarPacoteDaPagina } from '../../lib/pacoteDeAnimacoes'
import { aquecerMotorDasCutscenes, aquecerTransicoesDoMapa, aquecerAbertura } from '../../transicoes/aquecimento'
import { localStorageOrNull } from './memoriaDaEntrada'
import { type PlayerViewSettings, loadPlayerSettings } from '../PlayerPanel'
import { loadPlaceNames, withPlaceName, savePlaceName } from '../playerPlaces'
import type { FerramentaDeMedida, MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import { lerCompartilharComMestre } from '../compartilharComMestre'
import type { RegionPoint } from '../../types/map'
import type { ConsultaDaFichaNaTela } from '../PlayerView'
import type { EnvioDaBatalhaDBT, RespostaDoEnvioDBT } from '../../components/dbt/batalha/BatalhaDoJogadorDBT'
import { PEDIDO_DBT_NAO_SAIU, useRecusaDaBatalhaDBT } from './recusaDaBatalhaDBT'
import { motorDoSistema, MOTOR_DRAGON_BALL } from '../../lib/motores'
import { useLugarDaFaixa } from '../lugarDaFaixa'
import { type FichaLida, lerFichaParaBatalha } from '../../lib/dbt/batalha/leitura'
import type { TecnicaNoMenu } from '../../components/dbt/batalha/MenuDeAcoesDBT'
import type { RevelacaoNaTela } from '../cenarioNaTela'

type EntradaDeUsarEstadoEFerramentas = Pick<SessionProps, 'connection' | 'storage'>

/**
 * Os hooks do começo do `Session`, na mesma ordem de antes. Devolve o que o resto da sessão usa.
 */
export function usarEstadoEFerramentas(ctx: EntradaDeUsarEstadoEFerramentas) {
  const { connection, storage } = ctx
  const state: PlayerState = useSyncExternalStore(connection.subscribe, connection.getState)
  // PILHA DO PÉ: avisos e a doca do caminho, embaixo no meio, sem um cobrir o botão de outro.
  usePilhaDoPe()
  // BATALHA F3 (fatia T): a imagem da forma e os selos nas fichas do mapa; o mesmo objeto enquanto nada muda.
  const resolverDaMesa = useImagemDaMesa()
  const batalhaEstado = state.batalhaEstado
  // MUDAR FICHA: fora da batalha, a imagem de forma que o recorte pendurou em cada token (`Token.fotoDaForma`); a da batalha vence.
  const tokensDoRecorte = state.map?.tokens
  // Dragon Ball (análise 18/11/2026, 2.3): a forma ativa com imagem vem na carta da vista (`fotoDaForma`).
  const cartasDBT = state.batalhaDBTEstado?.cartas
  const fotoDaForma = useFotosEstaveis(
    useMemo(() => {
      const daBatalha =
        fotosDaFormaDoJogador(batalhaEstado, resolverDaMesa) ??
        (cartasDBT === undefined ? null : fotosDaFormaDBT(cartasDBT.map((carta) => ({ tokenId: carta.tokenId, imagem: carta.fotoDaForma })), resolverDaMesa))
      return fotosComAFormaVisivel(daBatalha, formasDoRecorte(tokensDoRecorte), resolverDaMesa)
    }, [batalhaEstado, cartasDBT, tokensDoRecorte, resolverDaMesa]),
  )
  const selosNasFichas = useSelosEstaveis(useMemo(() => selosNasFichasDoJogador(batalhaEstado), [batalhaEstado]))
  // CAMPO DE BATALHA (19/11): o lado, o anel de quem age ou espera e o alvo de cada ficha que ele vê.
  const campoDaBatalha = useMemo(() => campoDoJogador(batalhaEstado), [batalhaEstado])
  // Até onde a ficha dele anda na vez dele: só na hora de andar (sem golpe esperando nem contra-ataque segurando a vez).
  const alcanceDaVez = useMemo(() => {
    const blocos = batalhaEstado?.acoes?.blocos
    if (blocos === undefined || blocos.limite === null || batalhaEstado?.esperaContra !== undefined || campoDaBatalha.fios.length > 0) return null
    const tokenId = vezTokenIdDoJogador(batalhaEstado)
    return tokenId === null ? null : { tokenId, sobra: blocos.limite - blocos.andados }
  }, [batalhaEstado, campoDaBatalha])
  // DANÇA (SONS F5d): a música importada vem da sala por `/sons/<id>`, com a chave desta conexão (lida a cada pedido).
  const musicaDaSala = useMemo(() => fontesDaSala(() => connection.chaveDaMidia()), [connection])
  // PACOTE DE ANIMAÇÕES do mestre (transição, porta, cenário), ao entrar na
  // mesa: pelo servidor da sala no navegador, pelo Rust na janela da Visão de
  // jogador. Uma vez por página; sem pacote, 404 e silêncio.
  useEffect(() => {
    void carregarPacoteDaPagina()
    // CUTSCENES CARREGADAS ANTES DE TOCAR: o motor delas começa a baixar já ao entrar na mesa
    // (quem recebia a ordem 1 s depois de entrar passava a cena inteira na tela preta).
    aquecerMotorDasCutscenes()
  }, [])
  // E o código das transições que os pinos e as escadas deste mapa usam, em vez de na hora da
  // travessia (cada transição uma vez por página).
  const mapaDasTransicoes = state.map
  useEffect(() => {
    aquecerTransicoesDoMapa(mapaDasTransicoes)
  }, [mapaDasTransicoes])
  // AQUECER PELA INTENÇÃO: a abertura que o mestre marcou é pré-compilada aqui antes de ele confirmar.
  const aberturaParaAquecer = state.aberturaParaAquecer
  useEffect(() => {
    if (aberturaParaAquecer !== undefined) aquecerAbertura(aberturaParaAquecer)
  }, [aberturaParaAquecer])
  const armazenamento = useMemo(() => storage ?? localStorageOrNull(), [storage])
  const [settings, setSettings] = useState<PlayerViewSettings>(() => loadPlayerSettings(armazenamento))
  const [focus, setFocus] = useState<FocusRequest>(NO_FOCUS)
  /** LUGARES: os nomes que o jogador deu, por lugar. Só nesta tela (nunca vão ao mestre). */
  const [placeNames, setPlaceNames] = useState<Record<string, string>>({})
  const playerId = state.playerId
  useEffect(() => {
    // Por jogador: o id de lugar é um contador do host, e outra sala recomeçaria do "l1".
    setPlaceNames(playerId === undefined ? {} : loadPlaceNames(armazenamento, playerId))
  }, [playerId, armazenamento])
  const renamePlace = useCallback(
    (placeId: string, name: string) => {
      if (playerId === undefined) return
      // O estado manda na tela; o armazenamento é só persistência. Reler dele
      // perderia o nome quando ele está cheio ou bloqueado.
      setPlaceNames((names) => withPlaceName(names, placeId, name))
      savePlaceName(armazenamento, playerId, placeId, name)
    },
    [playerId, armazenamento],
  )
  const [signalArmed, setSignalArmed] = useState(false)
  /** "Marcar destino" ligado: o próximo toque no mapa põe a marca "vamos para cá". */
  const [destinationArmed, setDestinationArmed] = useState(false)
  /** Régua do jogador ligada. Só o liga/desliga mora aqui; a medida em si é do PlayerView (local ao gesto). */
  const [measureArmed, setMeasureArmed] = useState(false)
  /** MODO BATALHA (B6): a peça de medir em batalha. Fora da batalha o PlayerView usa só a régua. */
  const [ferramenta, setFerramenta] = useState<FerramentaDeMedida>('regua')
  /** COMPARTILHAR COM O MESTRE (B6): o interruptor, lembrado no aparelho (padrão ligado). */
  const [compartilhar, setCompartilhar] = useState(lerCompartilharComMestre)
  /** A medida de agora, para o interruptor religado mandá-la na hora, sem esperar o próximo gesto. */
  const medidaAtual = useRef<MedidaCompartilhada | null>(null)
  /** A medida solta na tela (px de mundo), para o "Mostrar a…"; `null` = nenhuma. Quem avisa é o PlayerView. */
  const [measuredRoute, setMeasuredRoute] = useState<RegionPoint[] | null>(null)
  /** Laser do jogador ligado. O rastro em si é do PlayerView (local ao gesto) e do socket. */
  const [laserArmed, setLaserArmed] = useState(false)
  /**
   * BATALHA F2 (S4): a consulta da posição da ficha na tela, que o mapa
   * entrega. Num ref: é uma função, e no estado viraria atualizador.
   */
  const consultaDaFicha = useRef<ConsultaDaFichaNaTela | null>(null)
  const consultaEstavel = useCallback((tokenId: string) => consultaDaFicha.current?.(tokenId) ?? null, [])
  /** BATALHA F2 (S4): a mira do menu da vez aberta: tocar numa ficha a escolhe como alvo. */
  const [mirandoNaBatalha, setMirandoNaBatalha] = useState(false)
  const [alvoDoMapa, setAlvoDoMapa] = useState<{ tokenId: string; seq: number } | null>(null)
  const escolherNoMapa = useCallback((tokenId: string) => setAlvoDoMapa((antes) => ({ tokenId, seq: (antes?.seq ?? 0) + 1 })), [])
  /**
   * BATALHA DBT: os pedidos do jogador pela conexão. Saiu = sem resposta (a do
   * host chega depois, por `recusaDaBatalhaDBT`); não saiu = recusa na hora.
   * A vez vai pela própria vista da conexão.
   */
  const enviarNaBatalhaDBT = useMemo<EnvioDaBatalhaDBT>(() => {
    const saiu = (enviado: boolean): RespostaDoEnvioDBT => (enviado ? undefined : { ok: false, motivo: PEDIDO_DBT_NAO_SAIU })
    return {
      declarar: ({ combatenteId, transformacaoId }) => saiu(connection.declararNaBatalhaDBT(combatenteId, transformacaoId)),
      agir: ({ combatenteId, opcao, alvos, extras }) => saiu(connection.agirNaBatalhaDBT(combatenteId, opcao, alvos, extras)),
      responder: ({ pendenciaId, combatenteId, opcao, aposta, atributo }) =>
        saiu(connection.responderNaBatalhaDBT(pendenciaId, combatenteId, opcao, { ...(aposta === undefined ? {} : { aposta }), ...(atributo === undefined ? {} : { atributo }) })),
      passar: ({ combatenteId }) => saiu(connection.passarVezNaBatalhaDBT(combatenteId)),
      desfazer: (linhaId) => saiu(connection.desfazerNaBatalhaDBT(linhaId)),
    }
  }, [connection])
  const recusaDaBatalhaDBT = useRecusaDaBatalhaDBT(state.batalhaDBTRecusa, state.batalhaDBTEstado)
  /**
   * BATALHA DBT: o recorte DBT só vale numa mesa do motor Dragon Ball e sem
   * batalha One Piece na tela. As peças DBT (menu, faixa, efeitos, Judge) leem
   * só este: as do One Piece e as DBT nunca montam juntas.
   */
  const vistaDBT = state.batalhaEstado === undefined && motorDoSistema(state.sistemaDeRpg) === MOTOR_DRAGON_BALL ? state.batalhaDBTEstado : undefined
  // PAINEL DO JOGADOR (19/11/2026): a faixa da ordem One Piece no vão entre a barra e o canto, ou na linha própria.
  // A do Dragon Ball é outro componente (com o quadro da rodada) e segue no lugar de sempre.
  useLugarDaFaixa(state.batalhaEstado !== undefined)
  const personagensDoJogador = state.personagens?.personagens
  const sistemaDoJogador = state.sistemaDeRpg ?? null
  /**
   * BATALHA DBT: Básica e Acumulação de uma técnica da ficha dele, para o menu
   * anunciar básicos e a Carga por Ki. Cada ficha é lida uma vez por lista de personagens.
   */
  const tecnicaDoPersonagemDBT = useMemo(() => {
    const lidas = new Map<string, FichaLida | null>()
    return (personagemId: string, tecnicaId: string): TecnicaNoMenu | null => {
      let lida = lidas.get(personagemId)
      if (lida === undefined) {
        const personagem = personagensDoJogador?.find((candidato) => candidato.id === personagemId)
        lida = personagem === undefined ? null : lerFichaParaBatalha(personagem, sistemaDoJogador)
        lidas.set(personagemId, lida)
      }
      // Ficha sem `dbt` (lida null) ou técnica que saiu da ficha: o menu fica sem os extras.
      const tecnica = lida === null ? undefined : lida.tecnicas.find((candidata) => candidata.id === tecnicaId)
      return tecnica === undefined ? null : { basica: tecnica.basica, acumulacao: tecnica.acumulacao }
    }
  }, [personagensDoJogador, sistemaDoJogador])
  /** BATALHA F2 (S8): o invólucro do mapa, que treme 220 ms no golpe que acerta. */
  const mapaQueTreme = useRef<HTMLDivElement>(null)
  /** Pino aberto no cartão; `null` = cartão fechado. */
  const [openPinId, setOpenPinId] = useState<string | null>(null)
  /**
   * PUZZLE: a ficha que este "Examinar" mandou entrar. O host marca o que ela
   * põe com o nome dela, e a tela compara com o `por`. Depois do F5 o host
   * reabre a tela sem dizer qual: vale a mesma conta da entrada (`fichaDoPuzzle`).
   */
  const [entrouNoPuzzle, setEntrouNoPuzzle] = useState<{ desafioId: string; tokenId: string } | null>(null)
  /** PUZZLE: o mestre fechou a tela (mudou ou tirou o puzzle); o aviso some sozinho. */
  const [puzzleFechado, setPuzzleFechado] = useState<{ id: number; texto: string } | null>(null)
  /** ITEM NO MAPA: a imagem de item no chão aberta no cartão do item; `null` = nenhuma. */
  const [openItemNoChaoId, setOpenItemNoChaoId] = useState<string | null>(null)
  /** ANIMAÇÃO DO CENÁRIO tocando agora (por cima do cartão do pino "!"); `null` = nenhuma. */
  const [revelacao, setRevelacao] = useState<RevelacaoNaTela | null>(null)
  /** DOIS PINOS NO MESMO PONTO: os pinos da escolha "Aqui há N coisas"; `null` = fechada. */
  const [pinChoiceIds, setPinChoiceIds] = useState<string[] | null>(null)
  /** Pista do Caderno aberta no cartão (MINHAS PISTAS); `null` = fechado. */
  const [openClueId, setOpenClueId] = useState<string | null>(null)
  return {
    state, vistaDBT, measureArmed, laserArmed, destinationArmed, setMeasureArmed, setLaserArmed, setDestinationArmed, setFocus, personagensDoJogador,
    focus, setSettings, armazenamento, openPinId, openItemNoChaoId, setOpenItemNoChaoId, entrouNoPuzzle, sistemaDoJogador, setEntrouNoPuzzle,
    setOpenPinId, setPuzzleFechado, puzzleFechado, revelacao, setRevelacao, setPinChoiceIds, pinChoiceIds, openClueId, setOpenClueId,
    setMeasuredRoute, medidaAtual, compartilhar, setCompartilhar, mapaQueTreme, settings, campoDaBatalha, alcanceDaVez, fotoDaForma, selosNasFichas,
    signalArmed, setSignalArmed, ferramenta, consultaDaFicha, mirandoNaBatalha, escolherNoMapa, consultaEstavel, alvoDoMapa, setMirandoNaBatalha,
    enviarNaBatalhaDBT, recusaDaBatalhaDBT, tecnicaDoPersonagemDBT, placeNames, renamePlace, setFerramenta, measuredRoute, musicaDaSala,
  }
}
