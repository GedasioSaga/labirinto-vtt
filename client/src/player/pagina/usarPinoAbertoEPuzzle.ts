// Sessão do jogador (`main.tsx`), 4º bloco de hooks: os ajustes, o pino e o item abertos no cartão (alcance,
// passagem, aquecimento dos minigames) e o puzzle.

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { SessionProps } from './tipos'
import { type PlayerViewSettings, savePlayerSettings } from '../PlayerPanel'
import { useMemo, useEffect, useCallback, useRef } from 'react'
import { parseTransicao } from '../../transicoes/catalogo'
import { aquecerTransicao } from '../../transicoes/aquecimento'
import { aquecerJogoDoFogo } from '../../minigames/fogo/aquecer'
import { aquecerJogoDaBolha } from '../../minigames/bolha/aquecer'
import { acharItemNoMapa, fichaAlcancaItem } from '../../lib/itemNoMapa'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { alcancaPino } from '../../regras/alcance'
import { alcancaOBalcao } from '../../regras/populacao/loja/encostar'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import { alcancaAPassagem } from '../../regras/veiculo/passagem'
import { NO_TRAVELERS } from './constantes'
import { pinTravelChoices, passagemCongelada, passagemABordo } from '../../lib/pinTravelers'
import { avisoDeCongelado } from '../congeladoNotice'
import type { Token } from '../../types/map'
import { nomeNoPuzzle, textoDoFechado } from '../puzzle/naRede'
import type { PvNaTela } from '../puzzle/tipos'
import { recursoDeVida, vidaDoPersonagem } from '../../lib/vidaDaFicha'
import type { AcaoNoPuzzle } from '../../puzzles/tipos'
import type { PuzzleFechadoMotivo } from '../../net/protocoloDoPuzzle'
import { PUZZLE_RECUSA_AVISO_MS } from '../playerConnection'

type EntradaDeUsarPinoAbertoEPuzzle = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'setSettings' | 'armazenamento' | 'openPinId' | 'openItemNoChaoId' | 'setOpenItemNoChaoId' | 'state' | 'entrouNoPuzzle' | 'personagensDoJogador' | 'sistemaDoJogador' | 'setEntrouNoPuzzle' | 'setOpenPinId' | 'setPuzzleFechado' | 'puzzleFechado'> & Pick<ReturnType<typeof usarFichasEInventario>, 'map' | 'ownTokens'> & Pick<SessionProps, 'connection'>

const NINGUEM: readonly Token[] = []

/**
 * Os hooks do `Session` do cartão do pino e do puzzle, na mesma ordem de antes.
 */
export function usarPinoAbertoEPuzzle(ctx: EntradaDeUsarPinoAbertoEPuzzle) {
  const {
    setSettings, armazenamento, openPinId, map, openItemNoChaoId, setOpenItemNoChaoId, ownTokens, state, entrouNoPuzzle, personagensDoJogador,
    sistemaDoJogador, connection, setEntrouNoPuzzle, setOpenPinId, setPuzzleFechado, puzzleFechado,
  } = ctx
  function changeSettings(next: PlayerViewSettings) {
    setSettings(next)
    savePlayerSettings(armazenamento, next)
  }

  const openPin = openPinId === null ? null : (map?.pins ?? []).find((p) => p.id === openPinId) ?? null
  // AQUECER PELA INTENÇÃO: o cartão da passagem aberto é o sinal de que o jogador vai atravessar. A
  // cena dela (a do pino, ou a da escada do pino invisível, como em `requestTravel`) é pré-compilada
  // com a página ociosa, antes do "Passar".
  const transicaoDoPinoAberto = useMemo(() => {
    if (openPin === null || openPin.kind !== 'viagem') return undefined
    const escadaDoPino = openPin.escadaId === undefined ? undefined : map?.stairs.find((s) => s.id === openPin.escadaId)
    return parseTransicao(escadaDoPino?.transicao ?? openPin.transicao)?.id
  }, [map, openPin])
  useEffect(() => {
    if (transicaoDoPinoAberto !== undefined) aquecerTransicao(transicaoDoPinoAberto)
  }, [transicaoDoPinoAberto])
  // FOGO NA FLORESTA NO MAPA: com um pino do jogo à vista, os 10 MB dele começam a baixar com a
  // página ociosa (`minigames/fogo/aquecer.ts`), antes do "Apagar o fogo" ou do convite do mestre.
  const temPinoDoFogo = map?.pins.some((p) => p.kind === 'minigame' && p.minigameVisivel?.jogo === 'fogo') ?? false
  useEffect(() => {
    if (temPinoDoFogo) aquecerJogoDoFogo()
  }, [temPinoDoFogo])
  // BOLHA D'ÁGUA NO MAPA: o mesmo para o outro jogo (`minigames/bolha/aquecer.ts`).
  const temPinoDaBolha = map?.pins.some((p) => p.kind === 'minigame' && p.minigameVisivel?.jogo === 'bolha') ?? false
  useEffect(() => {
    if (temPinoDaBolha) aquecerJogoDaBolha()
  }, [temPinoDaBolha])
  // ITEM NO MAPA: o cartão do item abre para a imagem no chão e para o PINO DE
  // ITEM (o "!" do saco); o pino "!" pegável de antes segue no cartão do pino.
  // Saiu do recorte (alguém pegou, a ficha andou): o cartão fecha sozinho.
  const itemAberto = useMemo(() => {
    if (!map) return null
    if (openItemNoChaoId !== null) return acharItemNoMapa(map, openItemNoChaoId)
    // O pino novo com item abre em papel, com o "Pegar" no meio.
    return openPin !== null && openPin.estilo === undefined && openPin.icon === 'item' ? acharItemNoMapa(map, openPin.id) : null
  }, [map, openItemNoChaoId, openPin])
  // O item no chão que saiu do recorte esquece o cartão: largado de volta mais
  // tarde (com o mesmo id), ele não pode reabrir sozinho na tela de quem olhava.
  useEffect(() => {
    if (openItemNoChaoId !== null && map !== undefined && itemAberto === null) setOpenItemNoChaoId(null)
  }, [openItemNoChaoId, map, itemAberto])
  // ALCANCE PELO OBJETO (J9): encostar no objeto que barra alcança o que está dentro dele. Do
  // recorte (o mesmo `view.map` com que o host confere), nunca dos objetos lembrados (J5).
  const pelosObjetos = useMemo(() => (map === undefined ? undefined : alcancePeloObjeto(map)), [map])
  // QUEM VOA (30/12/2026): no ar, nada do chão está ao alcance, só a porta do próprio veículo. A mesma conta do host.
  const noChao = useMemo(() => (map === undefined ? NINGUEM : map.tokens.filter((t) => ownTokens.includes(t.id) && !fichasNoAr(map).has(t.id))), [map, ownTokens])
  // A mesma régua do host (`fichaAlcancaItem`): chegando perto, o "Pegar" do cartão aberto acende sozinho.
  const itemAbertoLonge =
    map !== undefined && itemAberto !== null && !noChao.some((t) => fichaAlcancaItem(t, itemAberto, map.grid, pelosObjetos))
  // SÓ DE PERTO: a mesma conta do host (`alcancaPino`; a porta do veículo em que ela vai, de qualquer lugar dele). Recalculada a cada
  // snapshot: quando a ficha encosta, o botão do cartão aberto acende sozinho.
  const openPinFar = useMemo(() => {
    if (!map || openPin === null) return false
    const quem = openPin.doVeiculo === undefined ? noChao : map.tokens.filter((t) => ownTokens.includes(t.id))
    return !quem.some((t) => alcancaAPassagem(t, openPin, map.grid, pelosObjetos))
  }, [map, openPin, ownTokens, noChao, pelosObjetos])
  // ESCOLHER FICHAS NO PINO: as caixas do "Quem passa?", pela mesma conta que o host confere.
  const pinTravelers = useMemo(
    () => (!map || openPin === null || openPin.kind !== 'viagem' ? NO_TRAVELERS : pinTravelChoices(map.tokens, ownTokens, openPin, map.grid)),
    [map, openPin, ownTokens],
  )
  // CONGELAR FICHA: só fichas dele congeladas encostam no pino aberto — a
  // mesma conta do host. Recalculada a cada snapshot: descongelar acende o botão.
  const openPinCongelado = useMemo(
    () => map !== undefined && openPin !== null && openPin.kind === 'viagem' && passagemCongelada(map.tokens, ownTokens, openPin, map.grid, pelosObjetos),
    [map, openPin, ownTokens, pelosObjetos],
  )
  // VEÍCULO: só fichas dele a bordo sem dirigir passariam — a mesma conta do
  // host (`a_bordo`), com a marca `aBordo` que só a ficha do dono recebe.
  const openPinABordo = useMemo(
    () => map !== undefined && openPin !== null && openPin.kind === 'viagem' && passagemABordo(map.tokens, ownTokens, openPin, map.grid, pelosObjetos),
    [map, openPin, ownTokens, pelosObjetos],
  )
  // CONGELAR FICHA: o aviso fixo da tela, das fichas DELE que vieram no recorte.
  const avisoCongelado = useMemo(() => (map === undefined ? null : avisoDeCongelado(map.tokens, ownTokens)), [map, ownTokens])
  // BARRAR A PASSAGEM: só com uma ficha dele encostada no pino aberto — a mesma conta do host.
  const alcancaPinoAberto =
    openPin !== null && map !== undefined && noChao.some((t) => alcancaPino(t, openPin, map.grid, pelosObjetos))
  // LOJA: nenhuma ficha dela encostada na banca, ou em qualquer lado do balcão dela. A mesma conta do host (`pinoAoAlcance`).
  const longeDaBanca =
    openPin === null || map === undefined || pelosObjetos === undefined || !noChao.some((t) => alcancaOBalcao(t, openPin, map, pelosObjetos))
  // PUZZLE: a primeira ficha dele encostada no selo, a mesma régua do host (`fichaNoPuzzle`: `alcancaPino`, pelo objeto também).
  const fichaQueAlcancaOSelo = useCallback(
    (seloId: string): Token | null => {
      if (map === undefined) return null
      const selo = map.pins.find((p) => p.id === seloId)
      if (selo === undefined) return null
      return noChao.find((t) => alcancaPino(t, selo, map.grid, pelosObjetos)) ?? null
    },
    [map, noChao, pelosObjetos],
  )
  // PUZZLE: a ficha que está dentro — a que entrou por aqui; depois do F5, a que alcança o selo; senão a primeira dele.
  const desafioDoPuzzle = state.puzzle?.desafioId ?? null
  const fichaDoPuzzle = useMemo((): Token | null => {
    if (desafioDoPuzzle === null || map === undefined) return null
    const lembrada = entrouNoPuzzle !== null && entrouNoPuzzle.desafioId === desafioDoPuzzle ? map.tokens.find((t) => t.id === entrouNoPuzzle.tokenId) : undefined
    return lembrada ?? fichaQueAlcancaOSelo(desafioDoPuzzle) ?? map.tokens.find((t) => ownTokens.includes(t.id)) ?? null
  }, [desafioDoPuzzle, map, entrouNoPuzzle, fichaQueAlcancaOSelo, ownTokens])
  const euNoPuzzle = nomeNoPuzzle({ name: fichaDoPuzzle?.name ?? '' })
  // PUZZLE: os PV da ficha de personagem dela, para o castigo ficar à vista; sem ficha ou sem vida no sistema, sem a barra.
  const fichasDoJogador = state.personagens?.tokens
  const pvNoPuzzle = useMemo((): PvNaTela | null => {
    if (fichaDoPuzzle === null) return null
    const personagemId = fichasDoJogador?.find((ficha) => ficha.tokenId === fichaDoPuzzle.id)?.personagemId ?? null
    const personagem = personagemId === null ? undefined : personagensDoJogador?.find((p) => p.id === personagemId)
    const recurso = recursoDeVida(sistemaDoJogador)
    if (personagem === undefined || recurso === null) return null
    const vida = vidaDoPersonagem(personagem, recurso)
    return vida === null ? null : { atual: vida.atual, max: vida.maximo }
  }, [fichaDoPuzzle, fichasDoJogador, personagensDoJogador, sistemaDoJogador])
  const examinarPuzzle = useCallback(
    (seloId: string) => {
      const ficha = fichaQueAlcancaOSelo(seloId)
      // Sem ficha encostada o host recusa com "longe"; com ela, é essa que entra (e que a tela chama de "você").
      const enviado = ficha === null ? connection.entrarNoPuzzle(seloId) : connection.entrarNoPuzzle(seloId, ficha.id)
      if (!enviado) return
      setEntrouNoPuzzle(ficha === null ? null : { desafioId: seloId, tokenId: ficha.id })
      setOpenPinId(null)
    },
    [connection, fichaQueAlcancaOSelo],
  )
  const agirNoPuzzle = useCallback((acao: AcaoNoPuzzle) => void connection.acaoNoPuzzle(acao), [connection])
  const sairDoPuzzle = useCallback(() => connection.sairDoPuzzle(), [connection])
  const proximoAvisoDoPuzzle = useRef(0)
  const puzzleFoiFechado = useCallback(
    (motivo: PuzzleFechadoMotivo) => {
      connection.sairDoPuzzle()
      proximoAvisoDoPuzzle.current += 1
      setPuzzleFechado({ id: proximoAvisoDoPuzzle.current, texto: textoDoFechado(motivo) })
    },
    [connection],
  )
  const idDoPuzzleFechado = puzzleFechado?.id
  useEffect(() => {
    if (idDoPuzzleFechado === undefined) return
    const id = window.setTimeout(() => setPuzzleFechado((atual) => (atual?.id === idDoPuzzleFechado ? null : atual)), PUZZLE_RECUSA_AVISO_MS)
    return () => window.clearTimeout(id)
  }, [idDoPuzzleFechado])
  return {
    pelosObjetos, openPin, changeSettings, itemAberto, itemAbertoLonge, openPinFar, openPinCongelado, openPinABordo, pinTravelers, alcancaPinoAberto, longeDaBanca,
    examinarPuzzle, avisoCongelado, euNoPuzzle, pvNoPuzzle, agirNoPuzzle, sairDoPuzzle, puzzleFoiFechado,
  }
}
