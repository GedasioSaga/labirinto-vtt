import type { ResultadoDaPuxada } from '../components/puxar/puxarNoMapa'
import type { HostBridge } from '../net/hostBridge'

export interface OndePuxar {
  /** Chama a ponte da sala e a da "Visão de jogador", as que existirem agora (`useVisaoDeTesteNoEditor.ts`). */
  notificarPontes: (avisar: (ponte: HostBridge) => void) => void
  /** Qual delas é a da sala: o resultado conta os jogadores dela, e a janela de teste à parte. */
  ponteDaSala: HostBridge | null
  /** Quantas TVs ("Tela da mesa") a sala tem ligadas. */
  telasDaMesa: number
}

/**
 * PUXAR A TELA (22/12/2026, item 36) em toda ponte que serve tela de jogador. A janela "Visão de jogador" fala com uma
 * ponte só dela: pedindo só à da sala, o mestre que testa sozinho não via o recurso. A puxada não muda o mundo, só a
 * câmera de quem olha, então as duas valem juntas. `null` = nenhuma das duas está aberta.
 */
export function puxarNasPontes({ notificarPontes, ponteDaSala, telasDaMesa }: OndePuxar, x: number, y: number, casas?: number): ResultadoDaPuxada | null {
  const daSala: ResultadoDaPuxada[] = []
  const doTeste: ResultadoDaPuxada[] = []
  notificarPontes((ponte) => {
    const foi = ponte.puxarTela(x, y, casas)
    if (foi !== null) (ponte === ponteDaSala ? daSala : doTeste).push(foi)
  })
  const [sala] = daSala
  const [teste] = doTeste
  if (sala === undefined && teste === undefined) return null
  const resultado: ResultadoDaPuxada = sala === undefined ? { puxados: 0, emOutraCena: [] } : { ...sala, telasDaMesa }
  if (teste === undefined) return resultado
  if (teste.puxados > 0) return { ...resultado, visaoDeJogador: 'puxada' }
  // Sem ninguém puxado e sem nome: a janela ainda está abrindo, e o resultado não fala dela.
  return teste.emOutraCena.length > 0 ? { ...resultado, visaoDeJogador: 'emOutraCena' } : resultado
}
