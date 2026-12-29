/**
 * AS CASAS DA CIDADE NA PONTE (P31): a batida na porta vira um aviso ao mestre, com o botão que cabe; e, antes de cada
 * tela sair, a casa que a mesa já viu por dentro fica marcada, para nunca mais voltar a ser telhado para ela.
 */
import type { ToastSink } from '../avisosDaPonte'
import type { HostSession } from '../hostSession'
import type { BatidaNaCasa } from '../sessao/resultadoDaSessao'

/** O que a ponte pede ao app do mestre: a cidade dela vem fechada, então quem sabe qual casa está aberta é a store. */
export interface CasasNoApp {
  /** O mestre já abriu esta casa? */
  aberta: (mapaId: string, casa: number) => boolean
  /** "Abrir esta casa": o telhado vira sala, no Ctrl+Z do mestre. */
  abrir: (mapaId: string, casa: number) => void
  /** "Abrir a porta" da casa que ele já abriu. */
  abrirPorta: (mapaId: string, casa: number) => void
  /** Marca como vistas as casas de porta aberta e as que têm uma destas fichas dentro, fora do Ctrl+Z. */
  marcarVistas: (fichasDosJogadores: () => ReadonlySet<string>) => void
}

export function criarCasasNaPonte({ casas, toastSink, lerSessao }: { readonly casas: CasasNoApp | undefined; readonly toastSink: ToastSink; readonly lerSessao: () => HostSession | null }) {
  /** Um aviso por jogadora e casa: quem bate três vezes não enche a Caixa. */
  const avisos = new Map<string, string>()

  function avisarBatida({ playerId, quem, mapaId, casa, cena }: BatidaNaCasa): void {
    if (casas === undefined) return
    const chave = `${playerId}|${mapaId}|${casa}`
    const antigo = avisos.get(chave)
    if (antigo !== undefined && toastSink.toasts().some((t) => t.id === antigo)) return
    const jaAberta = casas.aberta(mapaId, casa)
    const texto = `${quem} bateu na porta de uma casa${cena === undefined ? '' : ` em ${cena}`}. A porta está trancada.`
    const id = toastSink.push('instrucao', texto, null, {
      actions: [{ label: jaAberta ? 'Abrir a porta' : 'Abrir esta casa', run: () => (casas.aberta(mapaId, casa) ? casas.abrirPorta(mapaId, casa) : casas.abrir(mapaId, casa)) }],
      onDismiss: () => avisos.delete(chave),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    avisos.set(chave, id)
  }

  const marcarCasasVistas = (): void => casas?.marcarVistas(() => new Set((lerSessao()?.listPlayers() ?? []).flatMap((p) => p.tokenIds)))

  return { avisarBatida, marcarCasasVistas }
}
