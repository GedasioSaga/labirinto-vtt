import { useCallback, useEffect, useState } from 'react'
import type { ActiveAlarmView } from '../components/SceneAlarmControls'
import { ligarDevolucaoDasPecas } from '../components/puzzles/editorDoPuzzleStore'
import type { TravelLogEntry } from '../lib/travelLog'
import type { AlavancaAoVivo } from '../net/alavancaNoHost'
import type { BolhaAoVivo } from '../net/bolhaNoHost'
import type { DancaAoVivo } from '../net/dancaNoHost'
import type { FogoAoVivo } from '../net/fogoNoHost'
import type { RoomInfo, TunnelState } from '../net/hostBridge'
import type { MasterChatState, PinClueState, PlayerInfo, SecretCheckState } from '../net/hostSession'
import type { PescaAoVivo } from '../net/pescaNoHost'
import type { PuzzleAoVivo } from '../net/puzzleNoHost'
import type { TiroAoVivo } from '../net/tiroNoHost'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { useRevelacoesDaMesaStore } from '../stores/revelacoesDaMesaStore'
import type { MapData } from '../types/map'
import { NO_MASTER_CHAT } from './ajudantesDoEditor'
import { devolverPecasAQuemPos } from './pedidosDoJogador'

/**
 * O ESTADO DA MESA ONLINE no editor: a sala, os jogadores, o menu do token
 * de jogador e o espelho do que a sessão do host guarda (pistas, revelações,
 * testes secretos, minigames, puzzles, chat e túnel). A sessão é a dona; isto
 * é só o que os painéis desenham. Saiu do App com os hooks na mesma ordem.
 */
export function useEstadoDaSalaNoEditor(map: MapData) {
  // Multiplayer em LAN: ponte do mestre criada sob demanda (só dentro do Tauri, ver RoomPanel abaixo).
  const [room, setRoom] = useState<RoomInfo | null>(null)
  const [roomPlayers, setRoomPlayers] = useState<PlayerInfo[]>([])
  /** Clique direito num token de jogador: o menu dele (Congelar, Enviar mensagem…), em px da caixa do canvas. */
  const [tokenMenu, setTokenMenu] = useState<{ tokenId: string; x: number; y: number } | null>(null)
  const closeTokenMenu = useCallback(() => setTokenMenu(null), [])
  // O token sumiu (Ctrl+Z, outra cena) ou ninguém o controla mais: o menu não tem sobre o que agir.
  const tokenDoMenu = tokenMenu === null ? undefined : map.tokens.find((token) => token.id === tokenMenu.tokenId)
  const jogadoresDoMenu = tokenMenu === null ? [] : roomPlayers.filter((player) => player.tokenIds.includes(tokenMenu.tokenId)).map(({ playerId, name }) => ({ playerId, name }))
  const menuDoTokenVazio = tokenMenu !== null && (tokenDoMenu === undefined || jogadoresDoMenu.length === 0)
  // Fecha de vez: voltar à cena do token não pode reabrir sozinho um menu antigo.
  useEffect(() => {
    if (menuDoTokenVazio) setTokenMenu(null)
  }, [menuDoTokenVazio])
  // "Quem vê" de cada pino com lista. O dono é a sessão do host; isto é só o que o painel desenha.
  const [pinAudiences, setPinAudiences] = useState<Record<string, string[]>>({})
  // Tela da mesa: a cena que a TV mostra (`tableSceneKey`) e quantas TVs estão conectadas.
  const [tableScene, setTableScene] = useState<string | null>(null)
  const [tableScreens, setTableScreens] = useState(0)
  // A chave do link da TV, gerada pela sala: sem ela o código sozinho não vira tela.
  const [tableKey, setTableKey] = useState<string | null>(null)
  // ALARME PARA VÁRIAS CENAS: o que está soando, para a seção Cenas mostrar e encerrar.
  const [sceneAlarm, setSceneAlarm] = useState<ActiveAlarmView | null>(null)
  // Cenas pausadas (G12): espelho do que a sessão da sala guarda; fechar a sala zera as duas.
  const [pausedScenes, setPausedScenes] = useState<ReadonlySet<string>>(() => new Set())
  // G15 — diário de viagens da sala (só do mestre; a ponte avisa a cada viagem e "Desfazer").
  const [travelLog, setTravelLog] = useState<TravelLogEntry[]>([])
  // Painel Pistas: quem recebeu e quem leu cada pino. O dono também é a sessão do host.
  const [pinClues, setPinClues] = useState<Record<string, PinClueState>>({})
  // "Revelar para…" de ficha/escada/zona secreta. Mesma regra: o dono é a sessão do host.
  const [secretReveals, setSecretReveals] = useState<Record<string, string[]>>({})
  // Os painéis do som leem por fora do App: a zona aberta só à Ana deixa o som sair para ela.
  useEffect(() => useRevelacoesDaMesaStore.setState({ porItem: secretReveals }), [secretReveals])
  // PRELÚDIO: com a sala aberta, o que ele revelou vai à mesa mesmo sem pino ligado no mapa.
  const salaAberta = room !== null
  useEffect(() => usePreludioNaMesa.setState({ sala: salaAberta }), [salaAberta])
  // Testes secretos e as respostas: só o mestre vê. O dono é a sessão do host.
  const [secretChecks, setSecretChecks] = useState<SecretCheckState[]>([])
  // MINIGAME DE DANÇA: a dança como o painel do pino a lê (convite, prontos, placar, desfecho). O dono é a sessão do host.
  const [danca, setDanca] = useState<DancaAoVivo | null>(null)
  // MINIGAME DE PESCA: cada pino com pesca (quem pesca, o vivo, os cestos), como o painel lê. O dono é a sessão do host.
  const [pescas, setPescas] = useState<PescaAoVivo[]>([])
  // MINIGAME DE TIRO: cada pino com barraca de tiro (quem atira, o vivo, as rodadas), como o painel lê. O dono é a sessão do host.
  const [tiros, setTiros] = useState<TiroAoVivo[]>([])
  const [fogo, setFogo] = useState<FogoAoVivo | null>(null)
  const [bolha, setBolha] = useState<BolhaAoVivo | null>(null)
  const [alavanca, setAlavanca] = useState<AlavancaAoVivo | null>(null)
  // PUZZLES: quem está dentro de cada puzzle (a seção Ao vivo da página Jogos). O dono é a sessão do host.
  const [puzzles, setPuzzles] = useState<PuzzleAoVivo[]>([])
  // PUZZLES: salvar a cópia de um lugar ou "Zerar progresso" devolve cada peça posta a quem a pôs (P7),
  // em vez de recusar com SEM_DEVOLUCAO. Vale com ou sem sala aberta: as fichas e o mapa são do mestre.
  useEffect(() => {
    ligarDevolucaoDasPecas(devolverPecasAQuemPos)
    return () => ligarDevolucaoDasPecas(null)
  }, [])
  // CHAT DOS JOGADORES: o que o mestre lê (Global e cenas), relido a cada linha nova.
  const [masterChat, setMasterChat] = useState<MasterChatState>(NO_MASTER_CHAT)
  const [tunnel, setTunnel] = useState<TunnelState>({ kind: 'idle' })
  return {
    room, setRoom, roomPlayers, setRoomPlayers, tokenMenu, setTokenMenu, closeTokenMenu, tokenDoMenu, jogadoresDoMenu, pinAudiences, setPinAudiences, tableScene,
    setTableScene, tableScreens, setTableScreens, tableKey, setTableKey, sceneAlarm, setSceneAlarm, pausedScenes, setPausedScenes, travelLog, setTravelLog, pinClues,
    setPinClues, secretReveals, setSecretReveals, secretChecks, setSecretChecks, danca, setDanca, pescas, setPescas, tiros, setTiros, fogo, setFogo, bolha, setBolha,
    alavanca, setAlavanca, puzzles, setPuzzles, masterChat, setMasterChat, tunnel, setTunnel,
  }
}
