import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { GritoNaTela } from '../../../net/protocoloDoBingo'
import type { MesaDoBingo } from '../../../player/estadoDoBingo'
import { festaDoBingo } from '../../../regras/cassino/bingo/festa'
import { vaoMs, vooMs } from '../../../regras/cassino/bingo/ritmo'
import { pausaDaFestaMs } from '../../../regras/cassino/festa'
import type { SomDaMaquina } from '../tela/audio'
import type { ForcasDaFesta, MaoNaFesta } from '../tela/useFestaEmCena'

/** A RODADA EM CENA: quando a bola chega à frente, o grito que acabou de acontecer, e a festa de quem ganhou. */

/** Da bola cantada até ela estar grande na tela. */
export const vooDaVez = (mesa: Pick<MesaDoBingo, 'premio' | 'sairam' | 'ritmo'>): number => vooMs(vaoMs(mesa.premio, mesa.sairam.length, mesa.ritmo ?? 'normal'))

/** A bola que chegou há mais que isto já estava na mesa quando a tela abriu, ou voltou: não toca. */
const AINDA_TOCA_MS = 700

/** As bolas que ela já pode ler. A que está a caminho não conta: nem no painel, nem na marca automática. */
export function useBolasNaFrente(mesa: MesaDoBingo | undefined, som: () => SomDaMaquina | null): readonly number[] {
  const quantas = mesa?.sairam.length ?? 0
  const chave = `${mesa?.rodada ?? ''} ${quantas}`
  const chegaEm = mesa === undefined || quantas === 0 ? 0 : (mesa.bolaEm ?? 0) + vooDaVez(mesa)
  const [lida, setLida] = useState(chave)
  useEffect(() => {
    if (lida === chave) return undefined
    const chegou = setTimeout(() => {
      setLida(chave)
      const numero = mesa?.sairam.at(-1)
      if (numero !== undefined && performance.now() - chegaEm < AINDA_TOCA_MS) som()?.bolaDoBingo(numero)
    }, Math.max(0, chegaEm - performance.now()))
    return () => clearTimeout(chegou)
  }, [chave, chegaEm, lida, mesa, som])
  const naFrente = quantas === 0 || lida === chave ? quantas : quantas - 1
  const [bolas, setBolas] = useState<readonly number[]>([])
  const agora = mesa?.sairam.slice(0, naFrente) ?? []
  // A mesma lista enquanto nada chegou: as cartelas e o painel não se desenham de novo a cada mensagem.
  if (bolas.length === agora.length && bolas.every((numero, i) => numero === agora[i])) return bolas
  setBolas(agora)
  return agora
}

/** Quanto a cena de um grito à toa fica na tela. */
const ALARME_MS = 2_600

/** O alarme falso que está em cena. O grito que já estava na mesa quando a tela abriu não se repete. */
export function useAlarmeFalso(mesa: MesaDoBingo | undefined, som: () => SomDaMaquina | null): GritoNaTela | null {
  const grito = mesa?.grito
  const agora = mesa === undefined ? null : `${mesa.rodada} ${grito?.n ?? 0}`
  const [visto, setVisto] = useState<string | null>(null)
  if (visto === null && agora !== null) setVisto(agora)
  const novo = visto !== null && agora !== null && agora !== visto
  const [deu, premio] = [grito?.deu, grito?.premio]
  useEffect(() => {
    if (!novo) return undefined
    if (deu === 'toa') som()?.gritoAToa()
    else if (deu === 'certo') som()?.gritoCerto(premio === 'bingo')
    const passou = setTimeout(() => setVisto(agora), ALARME_MS)
    return () => clearTimeout(passou)
  }, [agora, deu, novo, premio, som])
  return novo && grito?.deu === 'toa' ? grito : null
}

export const [FESTA_DA_LINHA, FESTA_DO_FIM] = [1, 2] as const

/** Ela ganhou agora, e não antes de a tela abrir: a linha festeja pequeno, para não tapar a bola seguinte; o fim, do tamanho que foi. */
export function useFestaDaRodada(mesa: MesaDoBingo | undefined, mao: MaoNaFesta, forcas: ForcasDaFesta): void {
  const antes = useRef<{ rodada: string; linha: boolean; fim: boolean } | null>(null)
  const pausa = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Antes de a tela se pintar: o saldo não pode mostrar o prêmio um quadro antes da festa.
  useLayoutEffect(() => {
    if (mesa === undefined) return
    const { rodada, meu, fase } = mesa
    const [linha, fim] = [meu?.linha !== undefined, fase === 'fim']
    const era = antes.current
    antes.current = { rodada, linha, fim }
    if (era === null) return
    if (era.rodada !== rodada) {
      mao.limpar()
      return
    }
    if (fim && !era.fim && meu?.bingo !== undefined) {
      const pausaMs = pausaDaFestaMs(meu.relampago === undefined ? {} : { grande: true }, forcas.pausa)
      const comecar = (): void => mao.comecar(FESTA_DO_FIM, festaDoBingo(meu))
      if (pausaMs === 0) {
        comecar()
        return
      }
      mao.segurar(FESTA_DO_FIM, pausaMs)
      pausa.current = setTimeout(comecar, pausaMs)
    } else if (linha && !era.linha) mao.comecar(FESTA_DA_LINHA, 'bom')
  }, [forcas.pausa, mao, mesa])
  useEffect(() => () => clearTimeout(pausa.current), [])
}
