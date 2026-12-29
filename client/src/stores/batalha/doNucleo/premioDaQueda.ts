/**
 * O prêmio da queda que esperou (a peça "De pé", 28/12/2026): quem estava de pé caiu de verdade agora, então quem deu o
 * último golpe nele ganha o que o golpe daria (o acumulador "ao derrubar", a conta de derrubados, o gatilho "Ao
 * derrubar"), e o "Ao cair" dele dispara. A queda na hora do golpe segue em `rastro.ts`.
 */
import { acumuladoresDoPersonagem, comOEventoNosAcumuladores } from '../../../lib/batalha/acumuladorNaBatalha'
import type { MesmoLadoNaLuta } from '../../../lib/batalha/aura'
import { combateVazio } from '../../../lib/batalha/combate'
import { comDerrubado } from '../../../lib/batalha/derrubados'
import type { EventoDoGatilho } from '../../../lib/batalha/passivas'
import { contaQuemDerruba } from '../../../lib/batalha/queda'
import { comQueda } from '../../../lib/batalha/rastro'
import type { Reversao } from '../../../lib/batalha/registro'
import type { QuemDerrubaNaQueda, TurnosDaCena } from '../../../lib/batalha/turnos'
import type { FichasDaMesa } from '../cena'

export interface ContextoDoPremio {
  mesaDoRpg: () => FichasDaMesa
  empilharGatilho: (evento: EventoDoGatilho) => void
  mesmoLadoDe: (turnos: TurnosDaCena) => MesmoLadoNaLuta
}

/** O prêmio preso às fichas do núcleo e à fila dos gatilhos dele (que dispara no `avisarQuemCaiu` depois da linha). */
export function criarPremioDaQueda({ mesaDoRpg, empilharGatilho, mesmoLadoDe }: ContextoDoPremio) {
  return (turnos: TurnosDaCena, caido: { personagemId: string; tokenId: string }, porQuem: QuemDerrubaNaQueda | undefined): { turnos: TurnosDaCena; partes: Reversao[] } => {
    const partes: Reversao[] = []
    let novos = turnos
    const quem = porQuem === undefined || porQuem.personagemId === caido.personagemId ? undefined : mesaDoRpg().personagens.find((candidato) => candidato.id === porQuem.personagemId)
    if (porQuem !== undefined && quem !== undefined) {
      const comGolpe = porQuem.golpe === undefined ? {} : { golpe: porQuem.golpe }
      const antes = novos.combate?.[quem.id]
      const base = antes ?? combateVazio()
      const definicoes = acumuladoresDoPersonagem(quem)
      const comAcumulador = definicoes.length === 0 ? base : comOEventoNosAcumuladores(base, definicoes, { quando: 'derruba', ...comGolpe }, turnos.rodada)
      const conta = contaQuemDerruba(quem) && !mesmoLadoDe(turnos)(quem.id, caido.personagemId)
      const depois = conta ? comDerrubado(comAcumulador, { quem: caido.personagemId }) : comAcumulador
      if (depois !== base) {
        partes.push({ tipo: 'combate', personagemId: quem.id, antes: antes ?? null, depois })
        novos = { ...novos, combate: { ...(novos.combate ?? {}), [quem.id]: depois } }
      }
      empilharGatilho({ momento: 'aoDerrubar', personagemId: quem.id, tokenId: porQuem.tokenId, alvoTokenId: caido.tokenId, ...comGolpe })
    }
    empilharGatilho({ momento: 'aoCair', personagemId: caido.personagemId, tokenId: caido.tokenId })
    const comEla = comQueda(novos, caido.tokenId)
    if (comEla !== null) {
      novos = comEla
      partes.push({ tipo: 'caiu', tokenId: caido.tokenId })
    }
    return { turnos: novos, partes }
  }
}
