// Sessão do jogador (`main.tsx`), 6º bloco de hooks: abrir e fechar os cartões (pino, ficha, item, escolha de
// pinos, pista) e a revelação do local por cima do cartão.

import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { SessionProps } from './tipos'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import { useCallback, useRef, useEffect, useState } from 'react'
import { type RevelacaoAberta, comOCartaoDeAgora, revelacaoDoLerAgora, cenarioQueAbreAoChegar, revelacaoAoChegar, useRelerCenario, atenderReleitura } from '../cenarioNaTela'
import { deveTocarCenario, jaViuCenario, marcarCenarioVisto } from '../../cenario/jaVisto'
import { aquecerNaFolga } from '../../cenario/lugares/aquecerNaFolga'
import { comoToca } from '../../cenario/lugares/escolhas'
import { avisarPistasNovas, guardarVerbetes, pistaAberta } from '../verbetesNaTela'
import { pinoDoVerbete } from '../../net/protocolo/verbetesRevelados'
import { useCadernoNaTela } from '../cadernoNaTela'
import { NO_NOTES, cartaoTemOQueFazer } from './constantes'
import { revelacaoDoPino } from '../../cenario/revelacao/doPino'
import { useAcontecimentosDosPinos } from '../pinos/doPinoNovo'

type EntradaDeUsarRevelacaoECartoes = Pick<ReturnType<typeof usarEstadoEFerramentas>, 'setOpenPinId' | 'revelacao' | 'setRevelacao' | 'setOpenItemNoChaoId' | 'state' | 'setPinChoiceIds' | 'pinChoiceIds' | 'openClueId' | 'setOpenClueId'> & Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'setOpenTokenId' | 'openTokenId'> & Pick<ReturnType<typeof usarFichasEInventario>, 'ownTokens' | 'map'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'openPin'>

/**
 * Os hooks do `Session` dos cartões e da revelação, na mesma ordem de antes.
 */
export function usarRevelacaoECartoes(ctx: EntradaDeUsarRevelacaoECartoes) {
  const {
    setOpenPinId, connection, revelacao, setRevelacao, setOpenTokenId, setOpenItemNoChaoId, state, openTokenId, ownTokens, map, setPinChoiceIds,
    pinChoiceIds, openPin, openClueId, setOpenClueId,
  } = ctx
  // Estável: o cartão devolve o foco ao "Fechar" sempre que `onClose` muda, e
  // um snapshot novo a cada passo do mapa tiraria o foco do "Pedir" no meio da pergunta.
  // Fechar o cartão esquece a resposta da fechadura: reabrir começa limpo.
  const closePin = useCallback(() => {
    setOpenPinId(null)
    connection.resetLockAnswer()
  }, [connection])
  // REVELAÇÃO DO LOCAL por cima do cartão: o toque nela ("Pular", "Fechar", o
  // painel) chega ao "tocar fora" do cartão, que ouve a janela na captura, e
  // fechava o cartão junto. Com a revelação aberta o cartão não fecha por ali:
  // fecha-se a revelação e o cartão continua por baixo, como no Esc. Ref, e não
  // a revelação nas dependências, pelo mesmo motivo do `closePin` estável.
  const revelacaoAbertaRef = useRef(false)
  revelacaoAbertaRef.current = revelacao !== null
  // "!" CENÁRIO (P4): fechar a revelação de um pino é ter lido — o host conta ao mestre ("leu às").
  const revelacaoPinoRef = useRef<string | undefined>(undefined)
  revelacaoPinoRef.current = revelacao?.pinId
  /** Há revelação na tela AGORA, sem esperar o render: duas mensagens podem chegar coladas. */
  const revelacaoNaTelaRef = useRef(false)
  /** O pino cujo cartão abre quando a revelação dele fechar (`openPinCard`); `null` = nenhum. */
  const cartaoDepoisDaRevelacaoRef = useRef<string | null>(null)
  /** O cartão que o mestre mostrou e que já pode aparecer: o que traz uma animação de lugar espera ela fechar. */
  const [mostradaLivre, setMostradaLivre] = useState<number | null>(null)
  const mostradaRef = useRef<number | undefined>(undefined)
  const soltarAMostrada = useCallback((proxima?: number) => {
    if (mostradaRef.current !== undefined) setMostradaLivre(mostradaRef.current)
    mostradaRef.current = proxima
  }, [])
  const fecharRevelacao = useCallback(() => {
    const pinId = revelacaoPinoRef.current
    revelacaoPinoRef.current = undefined
    revelacaoNaTelaRef.current = false
    soltarAMostrada()
    setRevelacao(null)
    if (pinId !== undefined) connection.cenarioLido(pinId)
    const cartao = cartaoDepoisDaRevelacaoRef.current
    cartaoDepoisDaRevelacaoRef.current = null
    // Só o cartão da revelação que fechou: a que foi trocada por outra (o "Ler agora" por cima) não o abre.
    if (cartao !== null && cartao === pinId) {
      setOpenTokenId(null)
      setOpenItemNoChaoId(null)
      setOpenPinId(cartao)
    }
  }, [connection])
  // Toda revelação abre por aqui. Cada abertura é uma LEITURA nova: o overlay
  // remonta pelo `key` (`chaveDaRevelacao`) e recomeça com o título e o texto
  // dela, e o "Fechar" que estava saindo da anterior morre junto.
  // REGRA DO LIDO AO TROCAR: uma revelação de pino ainda aberta quando outra
  // chega por cima (o 2º "Ler agora" com o 1º cartão na tela) conta como lida
  // — o jogador a viu — e o host ouve `cenario.lido` dela na hora da troca; a
  // nova avisa ao fechar, como sempre. Assim os dois pinos ficam lidos, mesmo
  // quando é o mesmo pino lido de novo (o host só atualiza o "leu às").
  const leituraRef = useRef(0)
  const abrirRevelacao = useCallback(
    (dados: RevelacaoAberta) => {
      const trocada = revelacaoPinoRef.current
      // Já na ref: duas aberturas antes do próximo render avisam a do meio também.
      revelacaoPinoRef.current = dados.pinId
      revelacaoNaTelaRef.current = true
      soltarAMostrada(dados.mostrada)
      pistaAberta(dados.pinId)
      leituraRef.current += 1
      setRevelacao({ ...dados, leitura: leituraRef.current })
      if (trocada !== undefined) connection.cenarioLido(trocada)
    },
    [connection],
  )
  // "LER AGORA" do mestre: a revelação abre por cima de tudo, com o texto que ele mandou.
  // UMA PISTA DO PRELÚDIO NÃO TROCA O CARTÃO ABERTO (25/12/2026): com duas reveladas em seguida, a segunda tirava a
  // primeira da frente de quem lia. Ela fica na lista e entra no aviso; a que já está aberta só ganha o texto novo
  // (`comOCartaoDeAgora`). O "Ler agora" de um pino do mapa continua trocando: ali o mestre pediu para ler já.
  const cenarioLido = state.cenarioLido
  useEffect(() => {
    if (cenarioLido === undefined) return
    const { map, verbetes: lista } = connection.getState()
    const pista = lista?.find((um) => pinoDoVerbete(um.id) === cenarioLido.pinId)
    if (pista !== undefined && revelacaoNaTelaRef.current) {
      if (revelacaoPinoRef.current !== cenarioLido.pinId) avisarPistasNovas([pista.id])
      return
    }
    abrirRevelacao(revelacaoDoLerAgora(cenarioLido, map?.pins.find((p) => p.id === cenarioLido.pinId), lista))
  }, [cenarioLido, connection, abrirRevelacao])
  // O QUE VOCÊ JÁ SABE: o Caderno lê da store; o que o mestre acabou de ocultar fecha na tela, sem contar como lido.
  const { verbetes, ocultados, cadernoDeAlquimia, pistasNovas } = state
  // A que está aberta na tela, revelada outra vez no meio de várias, ela já está lendo: não conta.
  useEffect(() => avisarPistasNovas((pistasNovas?.verbetes ?? []).filter((id) => pinoDoVerbete(id) !== revelacaoPinoRef.current)), [pistasNovas])
  useEffect(() => useCadernoNaTela.setState({ caderno: cadernoDeAlquimia ?? null }), [cadernoDeAlquimia])
  useEffect(() => {
    guardarVerbetes(verbetes ?? [])
    setRevelacao((aberta) => comOCartaoDeAgora(aberta, verbetes ?? []))
  }, [verbetes, setRevelacao])
  useEffect(() => {
    if (ocultados === undefined) return
    const saiu = (pinId: string | null | undefined): boolean => typeof pinId === 'string' && ocultados.pinIds.includes(pinId)
    if (saiu(revelacaoPinoRef.current)) {
      revelacaoPinoRef.current = undefined
      revelacaoNaTelaRef.current = false
      setRevelacao(null)
    }
    if (saiu(cartaoDepoisDaRevelacaoRef.current)) cartaoDepoisDaRevelacaoRef.current = null
    setOpenPinId((aberto) => (saiu(aberto) ? null : aberto))
    if (saiu(connection.getState().shownPin?.pin.id)) connection.dismissShownPin()
  }, [ocultados, connection, setRevelacao, setOpenPinId])
  // "AO CHEGAR": a ficha encostou num "!" que abre sozinho; uma vez por pino nesta tela (`jaVisto`).
  const pinosDoRecorte = state.map?.pins
  const mapaDoRecorte = state.map?.id
  // Toda jogadora prepara a placa, tenha ou não pino com animação: o preparo não pode contar que há um.
  useEffect(() => {
    if (mapaDoRecorte !== undefined) aquecerNaFolga()
  }, [mapaDoRecorte])
  useEffect(() => {
    if (revelacaoAbertaRef.current || mapaDoRecorte === undefined) return
    const pino = cenarioQueAbreAoChegar(pinosDoRecorte, (pinId) => !deveTocarCenario({ quando: 'primeira' }, mapaDoRecorte, pinId))
    if (pino === undefined) return
    marcarCenarioVisto(mapaDoRecorte, pino.id)
    connection.readClue(pino.id)
    abrirRevelacao(revelacaoAoChegar(pino))
  }, [pinosDoRecorte, mapaDoRecorte, connection, abrirRevelacao])
  // "LER DE NOVO" do caderno (Lugares).
  const releitura = useRelerCenario((estado) => estado.pedido)
  useEffect(() => {
    if (releitura === null) return
    const aberta = atenderReleitura()
    if (aberta !== null) abrirRevelacao(aberta)
  }, [releitura, abrirRevelacao])
  const closePinPeloCartao = useCallback(() => {
    if (revelacaoAbertaRef.current) return
    closePin()
  }, [closePin])
  // Estável pelo mesmo motivo: o cartão do recado religa o Escape quando `onClose` muda.
  const closeNote = useCallback(() => connection.dismissNote(), [connection])
  const closeRoomText = useCallback(() => connection.dismissRoomText(), [connection])
  const closeAwayNotes = useCallback(() => connection.dismissAwayNotes(), [connection])
  const awayNotes = state.awayNotes ?? NO_NOTES
  const closeActionReply = useCallback(() => connection.dismissTokenAction(), [connection])
  const closeDoorReply = useCallback(() => connection.dismissDoorReply(), [connection])
  const closeActedOn = useCallback(() => connection.dismissActedOn(), [connection])
  // Estável: o quadro do espiar religa o Escape quando `onClose` muda.
  const closePeek = useCallback(() => connection.dismissPeek(), [connection])
  // MINHAS PISTAS: abrir o cartão do pino é ler — o host guarda a pista no Caderno.
  const abrirOCartao = useCallback(
    (pinId: string) => {
      setOpenTokenId(null)
      setOpenItemNoChaoId(null)
      connection.readClue(pinId)
      // REVELAÇÃO DO LOCAL: o pino "!" com imagem toca sempre ou só da
      // primeira vez, como o mestre escolheu na animação; sem imagem, o painel
      // sozinho da primeira vez (`revelacaoDoPino`).
      // UM TOQUE, UMA CAMADA (passeio de 26/11/2026): com a revelação tocando,
      // o cartão NÃO abre junto por baixo. Desde 09/10 os dois abriam no mesmo
      // toque, com o mesmo texto (o Enter fechava o quadro e o Esc, o cartão);
      // antes da revelação o toque abria só o cartão. O cartão vem depois, ao
      // fechar a revelação, só quando tem o que ela não tem (`cartaoTemOQueFazer`);
      // senão, o próximo toque (revelação já vista) abre o cartão.
      const estado = connection.getState()
      const pino = estado.map?.pins.find((p) => p.id === pinId)
      const mapaId = estado.map?.id
      // PINO NOVO (31/12/2026): o papel dele já é o que se lê; a tela cheia só toca com a animação do lugar que o mestre pôs, e o papel vem depois.
      const novo = pino?.estilo !== undefined
      const dados = pino === undefined || (novo && pino.cenario === undefined) ? null : revelacaoDoPino(pino)
      if (pino !== undefined && dados !== null && mapaId !== undefined) {
        const { lugar } = dados
        const como = lugar !== undefined ? comoToca(lugar.cenario, jaViuCenario(mapaId, pinId)) : deveTocarCenario(dados, mapaId, pinId) ? 'inteira' : 'nada'
        if (como !== 'nada') {
          marcarCenarioVisto(mapaId, pinId)
          setOpenPinId(null)
          // A animação de lugar que não escreveu o texto deixa a leitura para o cartão.
          const faltaLer = lugar !== undefined && dados.descricao !== '' && lugar.cenario.lugar?.texto !== true
          cartaoDepoisDaRevelacaoRef.current = novo || faltaLer || cartaoTemOQueFazer(pino) ? pinId : null
          abrirRevelacao({ ...dados, pinId, ...(como === 'curta' ? { curta: true } : {}) })
          return
        }
      }
      setOpenPinId(pinId)
    },
    [connection, abrirRevelacao],
  )
  // PINO NOVO (31/12/2026): o toque pergunta ao mestre, e o cartão abre com a resposta dele. O de antes abre na hora, como sempre.
  const openPinCard = useCallback(
    (pinId: string) => {
      const novo = connection.getState().map?.pins.some(({ id, estilo }) => id === pinId && estilo !== undefined) === true
      if (novo) connection.mandarPino({ type: 'pino.tocar', pinId })
      else abrirOCartao(pinId)
    },
    [connection, abrirOCartao],
  )
  useAcontecimentosDosPinos(state.pinoAconteceu, state.map?.pins, abrirOCartao)
  // A CENA QUE O MESTRE MOSTROU de um pino que ela não tem na tela: a animação do lugar toca antes, e o cartão espera.
  const mostrou = state.pinoAconteceu?.dados.cartao?.cenario?.lugar === undefined ? undefined : state.pinoAconteceu
  useEffect(() => {
    const cartao = mostrou?.dados.cartao
    if (mostrou === undefined || cartao === undefined) return
    const { vez, dados: { pinId } } = mostrou
    const mapaId = connection.getState().map?.id
    const dados = revelacaoDoPino({ kind: 'exclamacao', ...cartao })
    const como = dados?.lugar === undefined || mapaId === undefined ? 'nada' : comoToca(dados.lugar.cenario, jaViuCenario(mapaId, pinId))
    if (dados === null || mapaId === undefined || como === 'nada') {
      setMostradaLivre(vez)
      return
    }
    marcarCenarioVisto(mapaId, pinId)
    abrirRevelacao({ ...dados, mostrada: vez, ...(como === 'curta' ? { curta: true } : {}) })
  }, [mostrou, connection, abrirRevelacao])
  // A ficha pode sumir do recorte (andou para o escuro, o mestre a escondeu)
  // ou virar do jogador com o cartão aberto: aí o cartão fecha sozinho.
  const openToken =
    openTokenId === null || ownTokens.includes(openTokenId) ? null : (map?.tokens ?? []).find((t) => t.id === openTokenId) ?? null
  // Estável pelo mesmo motivo do cartão do pino: o Escape e o "tocar fora" religam quando `onClose` muda.
  const closeTokenCard = useCallback(() => setOpenTokenId(null), [])
  const openTokenCard = useCallback((tokenId: string) => {
    // Um cartão por vez no mesmo lugar: a ficha toma o lugar do pino aberto (e da escolha entre pinos).
    setOpenPinId(null)
    setPinChoiceIds(null)
    setOpenItemNoChaoId(null)
    setOpenTokenId(tokenId)
  }, [])
  // ITEM NO MAPA: o item no chão também toma o lugar do que estiver aberto.
  const openItemNoChao = useCallback((propId: string) => {
    setOpenPinId(null)
    setPinChoiceIds(null)
    setOpenTokenId(null)
    setOpenItemNoChaoId(propId)
  }, [])
  // Estável pelo mesmo motivo do cartão do pino. Fecha os dois jeitos de abrir: o chão e o pino de item.
  const closeItemCard = useCallback(() => {
    setOpenItemNoChaoId(null)
    setOpenPinId(null)
  }, [])
  // Só os pinos que ainda estão no recorte: o que saiu (a ficha andou, o mestre
  // escondeu) some da lista; sem nenhum, a escolha fecha sozinha, como o cartão.
  const pinChoice = pinChoiceIds === null ? [] : pinChoiceIds.flatMap((id) => (map?.pins ?? []).filter((p) => p.id === id))
  const closePinChoice = useCallback(() => setPinChoiceIds(null), [])
  // A escolha entre pinos ocupa o lugar do cartão: a ficha aberta sai, um cartão por vez.
  const openPinChoice = useCallback((pinIds: string[]) => {
    setOpenTokenId(null)
    setPinChoiceIds(pinIds)
  }, [])
  const pinChoiceVazia = pinChoiceIds !== null && pinChoice.length === 0
  useEffect(() => {
    // Todos saíram do recorte: a escolha acaba de vez, e não volta sozinha se um deles reaparecer.
    if (pinChoiceVazia) setPinChoiceIds(null)
  }, [pinChoiceVazia])
  const choosePin = useCallback(
    (pinId: string) => {
      setPinChoiceIds(null)
      openPinCard(pinId)
    },
    [openPinCard],
  )
  // "MOSTRAR AGORA A…": o cartão que o mestre abriu nesta tela. Ocupa o lugar
  // do cartão do pino (e da escolha e da ficha): fechá-lo fecha também o que
  // o jogador tinha aberto, para não revelar um cartão esquecido atrás.
  const mostrado = state.shownPin ?? null
  const shownPin = mostrado !== null && mostrado.id === mostrou?.vez && mostradaLivre !== mostrado.id ? null : mostrado
  const closeShownPin = useCallback(() => {
    connection.dismissShownPin()
    closePin()
  }, [connection, closePin])
  /** Nem cartão de pino nem escolha na tela: o Escape e o lugar do cartão ficam livres para os outros. */
  const semPinoNaTela = openPin === null && pinChoice.length === 0 && shownPin === null
  const openClue = openClueId === null ? null : (state.clues ?? []).find((clue) => clue.id === openClueId) ?? null
  // Estável pelo mesmo motivo dos outros cartões: o Escape e o "tocar fora" religam quando `onClose` muda.
  const closeClue = useCallback(() => {
    setOpenClueId(null)
    connection.resetClueShare()
  }, [connection])
  const closeShownClue = useCallback(() => connection.dismissShownClue(), [connection])
  return {
    openClue, semPinoNaTela, openToken, openPinCard, openTokenCard, openItemNoChao, openPinChoice, shownPin, closeShownPin, pinChoice, choosePin,
    closePinChoice, closeItemCard, closePinPeloCartao, abrirRevelacao, closePeek, closeTokenCard, closeClue, closeShownClue, awayNotes,
    closeAwayNotes, closeNote, closeActionReply, closeDoorReply, closeActedOn, closeRoomText, fecharRevelacao,
  }
}
