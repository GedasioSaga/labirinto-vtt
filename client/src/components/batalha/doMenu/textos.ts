/**
 * OS TEXTOS DA FICHA NA TELA: o número no jeito do Brasil, a ação, o custo, o tempo (da técnica e da arma) e o dano lido
 * em texto de tela. Saiu de `dadosDoMenu.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como
 * sempre.
 */

import type { AcaoDaTecnica, CombateDoPersonagem } from '../../../lib/batalha/combate'
import type { LeituraDoDano } from '../../../lib/batalha/formula'
import { type LeituraDoCusto, type LeituraDoTempo, vezesDeRecarga } from '../../../lib/batalha/leituraDaFicha'
import type { DanoNaTela } from './tipos'

const ROTULO_DA_ACAO: Record<AcaoDaTecnica | 'passiva', string> = {
  simples: 'Simples',
  completa: 'Completa',
  bonus: 'Bônus',
  livre: 'Livre',
  // Kit magnético (lacuna 7): a técnica de Ação de Movimento.
  movimento: 'Movimento',
  passiva: 'Passiva',
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function formatarNumero(valor: number): string {
  return numero.format(valor)
}

export function textoDaAcao(acao: AcaoDaTecnica | 'passiva' | null): string {
  return acao === null ? 'Ação ?' : ROTULO_DA_ACAO[acao]
}

/** "45 SP", "? SP", "15 SP por turno"; `null` = não custa. */
export function textoDoCusto(custo: LeituraDoCusto): string | null {
  switch (custo.tipo) {
    case 'nada':
      return null
    case 'valor':
      return `${formatarNumero(custo.valor)} ${custo.recurso.toUpperCase()}${custo.porTurno ? ' por turno' : ''}`
    case 'pergunta':
      return `? ${custo.recurso.toUpperCase()}`
  }
}

/** "Recarga 1" (o que falta, se está recarregando), "1/2 usos", "Overload"; `null` = livre. */
export function textoDoTempo(tempo: LeituraDoTempo, combate: CombateDoPersonagem | undefined, cartaoId: string): string | null {
  switch (tempo.tipo) {
    case 'livre':
      return null
    case 'recarga': {
      // P1: a recarga guarda o "+1" da vez do uso; a tela mostra as vezes que ainda ficam bloqueadas.
      const falta = vezesDeRecarga(combate?.recargas[cartaoId] ?? 0, tempo)
      return falta > 0 ? `Recarga ${falta}/${tempo.turnos}` : `Recarga ${tempo.turnos}`
    }
    case 'usos':
      return `${combate?.usos[cartaoId] ?? 0}/${tempo.vezes} usos`
    case 'overload':
      return 'Overload'
    case 'texto':
      return tempo.texto.trim() || null
  }
}

/**
 * ARMAS-FONTE-UNICA §7: na arma montada, os usos dizem o que sobra ("Restam 2 de 3"); a técnica segue
 * "1/3 usos" (gastos). O resto do tempo (recarga, Overload) é o mesmo da técnica.
 */
export function textoDoTempoDaArma(tempo: LeituraDoTempo, combate: CombateDoPersonagem | undefined, cartaoId: string): string | null {
  if (tempo.tipo !== 'usos') return textoDoTempo(tempo, combate, cartaoId)
  return `Restam ${Math.max(0, tempo.vezes - (combate?.usos[cartaoId] ?? 0))} de ${tempo.vezes}`
}

/** A leitura do dano em texto de tela. */
export function danoNaTela(leitura: LeituraDoDano): DanoNaTela {
  switch (leitura.tipo) {
    case 'semDano':
      return { valor: null, conta: 'Sem dano', semDano: true }
    case 'valor':
      return { valor: leitura.valor, conta: leitura.conta, semDano: false }
    case 'precisaArma':
      return { valor: null, conta: `Precisa de uma arma: ${leitura.conta}`, semDano: false }
    case 'precisaAlvo':
      return { valor: null, conta: 'Depende da vida do alvo: o app calcula ao lançar', semDano: false, pelaVida: true }
    case 'naoEntende':
      return { valor: null, conta: leitura.texto.trim() === '' ? 'A ficha não diz: digite o dano' : `"${leitura.texto.trim()}": digite o dano`, semDano: false }
  }
}
