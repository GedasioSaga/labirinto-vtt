/** O QUE A TELA DELA FAZ quando o mestre responde ao toque num pino novo (`pino.acontece`): o som, o recado curto e o cartão que abre. */
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { obterSaidaDeSom } from '../../lib/sons/contexto'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import { tocarReceita } from '../../lib/sons/sintetizador'
import type { Voz } from '../../lib/sons/receitas'
import type { AcontecimentoDoPino, JeitoDeMostrar } from '../../net/protocoloDosPinos'
import type { Pin } from '../../types/map'

interface DoPinoNovo {
  jeito: JeitoDeMostrar
  aviso: { vez: number; texto: string } | null
}
/** Qual jeito o cartão aberto usa, e o recado de agora. */
export const useDoPinoNovo = create<DoPinoNovo>(() => ({ jeito: 'cartao', aviso: null }))

const osc = (inicio: number, hzIni: number, duracao: number, pico: number, forma: 'sine' | 'triangle' = 'sine', hzFim?: number): Voz => ({ fonte: 'osc', forma, inicio, hzIni, duracao, pico, ataque: 0.006, ...(hzFim === undefined ? {} : { hzFim }) })
const sopro = (inicio: number, ataque: number, duracao: number, pico: number, tipo: 'lowpass' | 'bandpass', hz: number, hzFim: number): Voz => ({ fonte: 'ruido', inicio, ataque, duracao, pico, filtro: { tipo, hz, hzFim, ...(tipo === 'bandpass' ? { q: 3 } : {}) } })

/** Os seis de fábrica (`SONS_DO_PINO`), curtos e baixos. */
const RECEITAS: Readonly<Record<string, readonly Voz[]>> = {
  sino: [osc(0, 523, 1.1, 0.2), osc(0, 1046, 0.8, 0.11), osc(0, 1443, 0.5, 0.06), osc(0, 2824, 0.3, 0.03)],
  porta: [osc(0, 92, 0.75, 0.1, 'triangle', 138), sopro(0, 0.08, 0.7, 0.13, 'bandpass', 420, 760), sopro(0.68, 0.004, 0.2, 0.3, 'lowpass', 340, 120)],
  moeda: [osc(0, 2350, 0.16, 0.08), osc(0.07, 3136, 0.22, 0.09), osc(0.16, 2637, 0.26, 0.07)],
  sussurro: [sopro(0, 0.18, 0.5, 0.11, 'bandpass', 2600, 1500), sopro(0.42, 0.2, 0.6, 0.1, 'bandpass', 1900, 2900)],
  trovao: [sopro(0, 0.02, 1.2, 0.5, 'lowpass', 420, 60), osc(0.03, 58, 1.1, 0.24, 'sine', 34)],
  achou: [osc(0, 587, 0.35, 0.12), osc(0.09, 880, 0.55, 0.13), osc(0.09, 1760, 0.4, 0.04)],
}

function tocarSonsDoPino(sons: readonly string[]): void {
  const preferencia = preferenciaDoCanal('efeitos')
  const saida = obterSaidaDeSom()
  if (sons.length === 0 || estaCalado(preferencia) || saida === null || saida.ctx.state !== 'running') return
  for (const som of sons) if (Object.hasOwn(RECEITAS, som)) tocarReceita(saida, RECEITAS[som], preferencia.volume)
}

/** O recado curto. `null` = o que abriu na tela já diz tudo. */
export function recadoDoPino({ achou, trancado, ganhou, guardou, destrancou, nada }: AcontecimentoDoPino, nome: string | undefined): string | null {
  if (ganhou !== undefined && ganhou.length > 0) return `Na sua mochila: ${ganhou.join(', ')}.`
  if (trancado === 'item') return 'Está trancado. Falta alguma coisa para abrir.'
  if (destrancou === true) return 'Destrancou.'
  if (guardou === true) return 'Guardado no diário.'
  if (achou === true) return nome === undefined ? 'Você achou alguma coisa.' : `Você achou: ${nome}.`
  if (nada === true) return nome === undefined ? 'Nada acontece.' : `${nome}. Nada acontece.`
  return null
}

/** Quanto o cartão espera o texto, que vem no pacote do mapa logo atrás da resposta. */
const ESPERA_DO_TEXTO_MS = 500
const jaVeio = (pin: Pin | undefined): boolean => pin !== undefined && (pin.description !== '' || (pin.falasVisiveis ?? []).length > 0 || (pin.image !== null && pin.estilo?.fotoNaCabeca !== true) || pin.naMesa?.trancado === true)

export function useAcontecimentosDosPinos(chegou: { vez: number; dados: AcontecimentoDoPino } | undefined, pins: readonly Pin[] | undefined, abrir: (pinId: string) => void): void {
  const esperando = useRef<string | null>(null)
  const abrirRef = useRef(abrir)
  abrirRef.current = abrir
  const pinsRef = useRef(pins)
  pinsRef.current = pins
  const abrirOQueEspera = (pinId: string): void => {
    if (esperando.current !== pinId) return
    esperando.current = null
    abrirRef.current(pinId)
  }
  useEffect(() => {
    if (chegou === undefined) return
    const { dados, vez } = chegou
    const pin = pinsRef.current?.find(({ id }) => id === dados.pinId)
    tocarSonsDoPino(dados.sons ?? [])
    const texto = recadoDoPino(dados, pin?.nome)
    if (texto !== null) useDoPinoNovo.setState({ aviso: { vez, texto } })
    if (dados.cartao !== undefined || (dados.mostrar === undefined && dados.trancado !== 'palavra' && dados.leva !== true)) return
    useDoPinoNovo.setState({ jeito: dados.mostrar ?? 'cartao' })
    esperando.current = dados.pinId
    if (jaVeio(pin) || dados.mostrar === undefined) abrirOQueEspera(dados.pinId)
    else setTimeout(() => abrirOQueEspera(dados.pinId), ESPERA_DO_TEXTO_MS)
  }, [chegou])
  useEffect(() => {
    const pinId = esperando.current
    if (pinId !== null && jaVeio(pins?.find(({ id }) => id === pinId))) abrirOQueEspera(pinId)
  }, [pins])
}
