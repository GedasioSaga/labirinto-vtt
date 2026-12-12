import { useCallback, useEffect, useMemo } from 'react'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { fotosComAFormaVisivel, fotosDaFormaDBT, fotosDaFormaDoMestre, selosNasFichasDoMestre, useFotosEstaveis, useSelosEstaveis } from '../components/batalha/marcasNoMapa'
import { useMiraDoMestre } from '../components/batalha/miraDoMestre'
import { useJudgeDBT } from '../components/dbt/batalha/judgeDBT'
import { useMiraDBT } from '../components/dbt/batalha/miraDBT'
import { gravarJudgeLembrado, judgeInicial, lerJudgeLembrado } from '../lib/batalha/judge'
import { MOTOR_DRAGON_BALL, motorDoSistema } from '../lib/motores'
import { formasVisiveisDoMapa } from '../lib/mudarFicha'
import { ultimoGestoDoJudge } from '../pixi/judgeDoMapa'
import { sistemaAtivo, useAdventureStore, type personagensAtivos } from '../stores/adventureStore'
import { esperandoOMestreDBT, useBatalhaDBTStore, vezTokenIdDaCenaDBT } from '../stores/batalhaDBTStore'
import { efeitosDaCena, esperandoOMestre, judgeDaCena, useBatalhaStore, vezTokenIdDaCena } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { sistemaPorId, useRpgStore } from '../stores/rpgStore'
import type { MapData } from '../types/map'
import { armazemDoJudge } from './ajudantesDoEditor'

/** O que a batalha da cena aberta lê do App. */
export interface ContextoDaBatalhaNaCena {
  /** A cena aberta da aventura (`null` no mapa solto). */
  activeSceneId: string | null
  map: MapData
  /** A aventura aberta: o Judge fica lembrado por aventura. */
  adventure: { id: string } | null
  personagensEmUso: ReturnType<typeof personagensAtivos>
}

/** A batalha da cena aberta (One Piece e Dragon Ball), como o canvas, as faixas e o livro da mesa a leem. */
export type BatalhaNaCenaAberta = ReturnType<typeof useBatalhaNaCenaAberta>

/**
 * A BATALHA NA CENA ABERTA: a chave da cena, se ela está numa batalha (One
 * Piece ou DBT), a vez, quem espera o mestre, o Judge (e a reserva dele quando
 * a batalha ligou sem ele), as fotos das formas e os selos nas fichas, e a
 * mira do mestre. Os hooks na mesma ordem em que o App os chamava.
 */
export function useBatalhaNaCenaAberta(ctx: ContextoDaBatalhaNaCena) {
  const { activeSceneId, map, adventure, personagensEmUso } = ctx
  // MODO BATALHA (B5): a chave da cena aberta, a mesma de `tableSceneKey(world.open)` (o id da cena, senão o do mapa).
  const chaveDaCenaAberta = activeSceneId ?? map.id
  const batalhaNaCenaAberta = useBatalhaStore((state) => Object.hasOwn(state.cenas, chaveDaCenaAberta))
  // BATALHA DBT: flag própria. A de cima liga montagens do One Piece (faixa, efeitos, mira, Judge) e não muda.
  const batalhaDBTNaCenaAberta = useBatalhaDBTStore((state) => Object.hasOwn(state.cenas, chaveDaCenaAberta))
  const vezTokenIdDBT = useBatalhaDBTStore((state) => vezTokenIdDaCenaDBT(state, chaveDaCenaAberta))
  const esperandoNaBatalhaDBT = useBatalhaDBTStore((state) => esperandoOMestreDBT(state, chaveDaCenaAberta))
  // BATALHA F1 (S4): a ficha da vez ganha o anel com o pulso de chegada no mapa do mestre (One Piece ou DBT).
  const vezTokenId = useBatalhaStore((state) => vezTokenIdDaCena(state, chaveDaCenaAberta)) ?? vezTokenIdDBT
  const esperandoNaBatalha = useBatalhaStore((state) => esperandoOMestre(state, chaveDaCenaAberta)) + esperandoNaBatalhaDBT
  // BATALHA F3 (fatia J): o Judge da cena aberta e o último gesto dele na fila (o desfazer do mestre ergue a carta).
  const judgeNaCenaAberta = useBatalhaStore((state) => judgeDaCena(state, chaveDaCenaAberta))
  const gestoDoJudge = useBatalhaStore((state) => ultimoGestoDoJudge(efeitosDaCena(state, chaveDaCenaAberta)))
  // BATALHA F3 (fatia T): a imagem da forma e os selos nas fichas do mapa; o mesmo objeto enquanto nada muda.
  const turnosDaCenaAberta = useBatalhaStore((state) => (Object.hasOwn(state.cenas, chaveDaCenaAberta) ? state.cenas[chaveDaCenaAberta].turnos : undefined))
  const resolverDaMesa = useImagemDaMesa()
  // Dragon Ball (análise 18/11/2026, 2.3): a forma ativa com imagem troca a foto do token, como no One Piece.
  const combatentesDBTDaCena = useBatalhaDBTStore((state) => (Object.hasOwn(state.cenas, chaveDaCenaAberta) ? state.cenas[chaveDaCenaAberta].combatentes : undefined))
  const fotosDaBatalha = useMemo(
    () =>
      fotosDaFormaDoMestre(turnosDaCenaAberta, personagensEmUso, resolverDaMesa) ??
      (combatentesDBTDaCena === undefined
        ? null
        : fotosDaFormaDBT(
            Object.values(combatentesDBTDaCena).map((c) => ({ tokenId: c.id, imagem: c.transformacao?.imagem })),
            resolverDaMesa,
          )),
    [turnosDaCenaAberta, combatentesDBTDaCena, personagensEmUso, resolverDaMesa],
  )
  const selosNasFichas = useSelosEstaveis(useMemo(() => selosNasFichasDoMestre(turnosDaCenaAberta), [turnosDaCenaAberta]))
  const aventuraDoJudge = adventure?.id ?? null
  // A batalha ligou sem Judge. O Iniciar já o põe perto do grupo (`judgeNoMapaDaBatalha` no `ControleDaBatalha`); isto é a
  // reserva (hex, ninguém no mapa, nenhuma casa livre, batalha retomada sem Judge): o lugar onde o mestre o deixou neste
  // mapa se está a até 6 blocos da primeira ficha da ordem, senão 2 casas ao norte dela, senão o centro (`judgeInicial`).
  useEffect(() => {
    if (!batalhaNaCenaAberta || judgeNaCenaAberta !== null) return
    const cena = useBatalhaStore.getState().cenas[chaveDaCenaAberta]
    if (cena === undefined) return
    const aberto = useMapStore.getState().map
    const primeiroId = cena.turnos.cartas[0]?.tokenId
    const primeira = primeiroId === undefined ? undefined : aberto.tokens.find((token) => token.id === primeiroId)
    const largura = aberto.width * aberto.grid
    const altura = aberto.height * aberto.grid
    // O centro da casa do meio (os pés numa casa, como a ficha).
    const centro = { x: (Math.floor(aberto.width / 2) + 0.5) * aberto.grid, y: (Math.floor(aberto.height / 2) + 0.5) * aberto.grid }
    const inicial = judgeInicial(
      lerJudgeLembrado(armazemDoJudge(), aventuraDoJudge, chaveDaCenaAberta),
      primeira === undefined ? null : { x: primeira.x, y: primeira.y },
      centro,
      aberto.grid,
      { largura, altura },
    )
    useBatalhaStore.getState().moverJudge(chaveDaCenaAberta, inicial.x, inicial.y)
  }, [batalhaNaCenaAberta, judgeNaCenaAberta, chaveDaCenaAberta, aventuraDoJudge])
  /** O mestre soltou o Judge numa casa: vai à sessão (e aos jogadores) e fica lembrado neste mapa. */
  const soltarJudge = useCallback(
    (x: number, y: number) => {
      if (!useBatalhaStore.getState().moverJudge(chaveDaCenaAberta, x, y)) return
      gravarJudgeLembrado(armazemDoJudge(), aventuraDoJudge, chaveDaCenaAberta, { x, y })
    },
    [chaveDaCenaAberta, aventuraDoJudge],
  )
  /** BATALHA F2 (S4): "Escolher no mapa" ligado no painel da vez do NPC. */
  const miraDoMestreLigada = useMiraDoMestre((state) => state.mirando)
  /** BATALHA DBT: o "Escolher no mapa" do painel Dragon Ball; mira separada, uma batalha não acende a da outra. */
  const miraDBTLigada = useMiraDBT((state) => state.mirando)
  /**
   * BATALHA DBT: a mesa (aventura ou pasta) roda no motor Dragon Ball Tales.
   * Escolhe a página Batalha do livro; sem sistema ou em outro motor, é a do One Piece de sempre.
   */
  const idDoSistemaDaMesa = useAdventureStore(sistemaAtivo)
  // MUDAR FICHA: fora da batalha, o token mostra a imagem do cartão `formaVisivel` da ficha ligada (a da batalha vence).
  const sistemaDaMesa = useRpgStore((state) => sistemaPorId(state.biblioteca, idDoSistemaDaMesa))
  const fotoDaForma = useFotosEstaveis(
    useMemo(
      () => fotosComAFormaVisivel(fotosDaBatalha, formasVisiveisDoMapa(map.tokens, personagensEmUso, sistemaDaMesa), resolverDaMesa),
      [fotosDaBatalha, map.tokens, personagensEmUso, sistemaDaMesa, resolverDaMesa],
    ),
  )
  const mesaDragonBall = useRpgStore((state) => motorDoSistema(sistemaPorId(state.biblioteca, idDoSistemaDaMesa)) === MOTOR_DRAGON_BALL)
  /**
   * BATALHA DBT: as peças Dragon Ball do mapa (faixa, efeitos, Judge) só com a
   * mesa no motor Dragon Ball e a cena aberta na batalha DBT. A cena nunca fica
   * nas duas batalhas; a última condição garante que as peças do One Piece e
   * as DBT nunca aparecem juntas mesmo assim.
   */
  const batalhaDBTNaTela = mesaDragonBall && batalhaDBTNaCenaAberta && !batalhaNaCenaAberta
  /**
   * BATALHA DBT: a página Batalha do livro. Dragon Ball quando a cena está numa
   * batalha DBT, ou quando a mesa é Dragon Ball e a cena não está numa One
   * Piece; senão, a do One Piece. A batalha ligada vence o sistema da mesa:
   * nenhuma fica sem a página que a encerra.
   */
  const paginaDaBatalhaDBT = batalhaDBTNaCenaAberta || (mesaDragonBall && !batalhaNaCenaAberta)
  /** BATALHA DBT: o Judge da cena e o soltar dele (nasce sozinho na batalha que ligou sem ele). */
  const judgeDBT = useJudgeDBT(chaveDaCenaAberta, aventuraDoJudge)
  return {
    chaveDaCenaAberta,
    batalhaNaCenaAberta,
    batalhaDBTNaCenaAberta,
    vezTokenId,
    esperandoNaBatalha,
    judgeNaCenaAberta,
    gestoDoJudge,
    fotoDaForma,
    selosNasFichas,
    soltarJudge,
    miraDoMestreLigada,
    miraDBTLigada,
    batalhaDBTNaTela,
    paginaDaBatalhaDBT,
    judgeDBT,
  }
}
