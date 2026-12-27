import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SorteioDoKeno } from '../../../player/estadoDoKeno'
import { ASSENTAR_MS, bolasPousadas, DURACAO_DO_SORTEIO_MS, QUEDAS_MS, ULTIMA_QUEDA_MS } from '../../../regras/cassino/keno/ritmo'
import { BOLAS } from '../../../regras/cassino/keno/cartela'
import { tamanhoDaFesta } from '../../../regras/cassino/maquinas'
import type { SomDaMaquina } from '../tela/audio'
import type { MaoNaFesta } from '../tela/useFestaEmCena'
import { PRENDE_MS, SOLTA_MS } from './encenacao'

/** O QUE O SORTEIO JÁ MOSTROU: quantas bolas pousaram, a espera da última, e o fim. A cartela, o som e a festa andam por aqui; o globo lê o mesmo relógio. */
export interface SorteioNaTela {
  /** As bolas ainda caem, ou o prêmio grande ainda segura a sala: nada na tela pode dizer quanto ela ganhou. */
  correndo: boolean
  pousadas: number
  /** Só falta a última. */
  tenso: boolean
  /** Ela não quer esperar: tudo na bandeja, agora. */
  mostrarTudo(): void
}

interface NaTela {
  /** Quanto o prêmio grande espera depois da última bola. Zero = não é o prêmio grande, ou o mestre desligou a pausa. */
  pausaMs: number
  som: () => SomDaMaquina | null
  festa: MaoNaFesta
  aoVer: (rodada: string) => void
}

const HORAS: readonly number[] = [...QUEDAS_MS, PRENDE_MS].sort((a, b) => a - b)

export function useSorteioNaTela(sorteio: SorteioDoKeno | undefined, { pausaMs, som, festa, aoVer }: NaTela): SorteioNaTela {
  /** A rodada que esta tela já mostrou até o fim. */
  const [vista, setVista] = useState<string | null>(null)
  const [instante, setInstante] = useState({ rodada: '', pousadas: 0, tenso: false })
  const correndo = sorteio !== undefined && !sorteio.parado && vista !== sorteio.rodada
  const mao = useRef({ som, festa, aoVer })
  useLayoutEffect(() => {
    mao.current = { som, festa, aoVer }
  })

  const acabar = useCallback(({ rodada, vez, minha }: SorteioDoKeno) => {
    setVista(rodada)
    if (minha !== undefined) mao.current.festa.comecar(vez, tamanhoDaFesta(minha.premio, minha.valor, minha.grande === true))
    mao.current.aoVer(rodada)
  }, [])

  const parada = sorteio?.parado === true ? sorteio.rodada : null
  useEffect(() => {
    if (parada !== null) mao.current.aoVer(parada)
  }, [parada])

  useEffect(() => {
    if (!correndo) return undefined
    const deste = sorteio
    const { rodada, vez, comecouEm, bolas, dourada, minha } = deste
    const fim = pausaMs > 0 ? DURACAO_DO_SORTEIO_MS + pausaMs : DURACAO_DO_SORTEIO_MS
    const passou = (): number => performance.now() - comecouEm
    // Quem chega no meio não ouve as que já caíram.
    let antes = passou()
    let relogio: ReturnType<typeof setTimeout> | undefined
    const soar = (ms: number, pousadas: number): void => {
      const deAntes = bolasPousadas(antes)
      const prendeu = antes < PRENDE_MS && ms >= PRENDE_MS
      antes = ms
      if (prendeu) mao.current.som()?.suspense(Math.max(0.1, (SOLTA_MS - ms) / 1000))
      if (pousadas === deAntes) return
      const caiu = bolas[pousadas - 1]
      mao.current.som()?.bola(pousadas - 1)
      if (pousadas === BOLAS) {
        mao.current.som()?.ultima(dourada > 1)
        if (pausaMs > 0) mao.current.festa.segurar(vez, ASSENTAR_MS + pausaMs)
      }
      if (minha?.numeros.includes(caiu) === true) mao.current.som()?.acerto(bolas.slice(0, pousadas).filter((numero) => minha.numeros.includes(numero)).length)
    }
    const passo = (): void => {
      const ms = passou()
      const pousadas = bolasPousadas(ms)
      setInstante({ rodada, pousadas, tenso: ms >= PRENDE_MS && ms < ULTIMA_QUEDA_MS })
      soar(ms, pousadas)
      if (ms >= fim) acabar(deste)
      else relogio = setTimeout(passo, (HORAS.find((hora) => hora > ms) ?? fim) - ms)
    }
    passo()
    return () => clearTimeout(relogio)
  }, [acabar, correndo, pausaMs, sorteio])

  const mostrarTudo = useCallback(() => {
    if (sorteio !== undefined) acabar(sorteio)
  }, [acabar, sorteio])

  const deAgora = correndo && instante.rodada === sorteio.rodada ? instante : null
  return { correndo, pousadas: correndo ? (deAgora?.pousadas ?? 0) : sorteio === undefined ? 0 : BOLAS, tenso: deAgora?.tenso ?? false, mostrarTudo }
}
