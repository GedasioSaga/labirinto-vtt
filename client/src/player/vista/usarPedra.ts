import { useEffect, useState } from 'react'
import type { FurtividadeNoFio } from '../../regras/vida/furtividade'
import type { PlayerConnection } from '../playerConnection'
import type { RespostaDaPedra } from '../conexao/pedidosDaFurtividade'

/** Quanto o recado da recusa fica na tela (ms). */
const RECADO_DA_PEDRA_MS = 4_000
/** De quanto em quanto tempo a contagem da espera é refeita (ms). */
const CONTAGEM_MS = 250

export interface PedraNaTela {
  /** Escolhendo onde a pedra cai: o próximo toque no mapa joga. */
  mirando: boolean
  /** Quantos segundos faltam para poder jogar outra; 0 = pode. */
  faltaS: number
  /** A recusa que ainda está na tela. */
  recusa: Extract<RespostaDaPedra['resposta'], { type: 'furtiva.pedraNao' }> | null
  /** O botão: abre a mira, ou desiste dela. */
  alternar: () => void
  jogarEm: (x: number, y: number) => void
}

/** Até quando a espera vai, pela resposta do mestre (0 = nenhuma). */
function fimDaEspera(pedra: RespostaDaPedra | undefined): number {
  if (pedra === undefined) return 0
  const s = pedra.resposta.type === 'furtiva.pedraFoi' ? pedra.resposta.esperaS : (pedra.resposta.faltaS ?? 0)
  return pedra.em + s * 1000
}

/**
 * A MIRA DA PEDRA (23/12/2026): tocou no botão, toca no mapa. Longe, atrás de uma parede ou fora da vista, a mira
 * continua aberta para tentar outro ponto; jogou, tem de esperar ou não dá mais, ela fecha. Esc desiste, e ligar outra
 * ferramenta do mapa (`outraFerramenta`: a régua, o laser, o sinal) também.
 */
export function usarPedra(furtividade: FurtividadeNoFio | undefined, pedra: RespostaDaPedra | undefined, connection: Pick<PlayerConnection, 'jogarPedra'>, outraFerramenta: boolean): PedraNaTela {
  const [mira, setMira] = useState(false)
  const [agora, setAgora] = useState(() => performance.now())
  const liberada = furtividade?.pd !== undefined
  const mirando = mira && liberada
  const fim = fimDaEspera(pedra)
  const recadoAte = pedra?.resposta.type === 'furtiva.pedraNao' ? pedra.em + RECADO_DA_PEDRA_MS : 0

  useEffect(() => {
    if (pedra === undefined) return undefined
    setAgora(performance.now())
    const fechou = pedra.resposta.type === 'furtiva.pedraFoi' || pedra.resposta.porque === 'espera' || pedra.resposta.porque === 'indisponivel'
    if (fechou) setMira(false)
    const acaba = Math.max(fimDaEspera(pedra), pedra.em + RECADO_DA_PEDRA_MS)
    const relogio = window.setInterval(() => {
      setAgora(performance.now())
      if (performance.now() >= acaba) window.clearInterval(relogio)
    }, CONTAGEM_MS)
    return () => window.clearInterval(relogio)
  }, [pedra])

  useEffect(() => {
    // A Furtividade (ou a pedra) desligada no meio da mira: religar não a reabre sozinha.
    if (outraFerramenta || !liberada) setMira(false)
  }, [outraFerramenta, liberada])
  useEffect(() => {
    if (!mirando) return undefined
    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Só desiste da pedra: o Esc não fecha junto o cartão que estava aberto.
      event.preventDefault()
      event.stopImmediatePropagation()
      setMira(false)
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [mirando])

  return {
    mirando,
    faltaS: Math.max(0, Math.ceil((fim - agora) / 1000)),
    recusa: pedra?.resposta.type === 'furtiva.pedraNao' && agora < recadoAte ? pedra.resposta : null,
    alternar: () => setMira(!mirando),
    jogarEm: (x, y) => void connection.jogarPedra(x, y),
  }
}
