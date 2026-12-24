import { useState } from 'react'
import type { PorqueDaSessao } from '../../lib/preparo/sessaoDoMapa'
import type { Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'

/**
 * A SESSÃO DESTE MAPA, no alto da página Roteiro: a lista grava a escolha com o
 * mapa aberto, e ela volta sempre com ele até o mestre trocar. O rótulo diz por
 * que é esta que aparece (a do mapa, a em jogo, a mais recente), e a linha de
 * baixo, quando a sessão ainda não é a do mapa ou há outra em jogo, traz o
 * botão que resolve.
 */

const ROTULO: Record<PorqueDaSessao, string> = {
  'do-mapa': 'A sessão deste mapa',
  'em-jogo': 'Sessão em jogo',
  'mais-recente': 'Sessão, a mais recente',
}

interface EscolhaDaSessaoDoMapaProps {
  sessoes: readonly Verbete[]
  sessao: Verbete
  porque: PorqueDaSessao
  /** O mapa tinha uma sessão que não existe mais. */
  sumiu: boolean
  emJogo: string | null
  /** `null` = o mapa não tem pasta no disco: não há onde guardar. */
  chaveDoMapa: string | null
  rotuloDe: (sessao: Verbete) => string
  /** A escolhida enquanto grava (e se não gravar); `null` = vale a do índice. */
  aoEscolher: (sessaoId: string | null) => void
}

interface NotaProps {
  texto: string
  alerta?: boolean
  acao?: { rotulo: string; aoClicar: () => void }
}

function Nota({ texto, alerta, acao }: NotaProps) {
  return (
    <div className={alerta === true ? 'pr-roteiro__nota pr-roteiro__nota--alerta' : 'pr-roteiro__nota'} role={alerta === true ? 'alert' : undefined}>
      <span>{texto}</span>
      {acao !== undefined && (
        <button type="button" className="gr-bt gr-bt--p" onClick={acao.aoClicar}>
          {acao.rotulo}
        </button>
      )}
    </div>
  )
}

export function EscolhaDaSessaoDoMapa({ sessoes, sessao, porque, sumiu, emJogo, chaveDoMapa, rotuloDe, aoEscolher }: EscolhaDaSessaoDoMapaProps) {
  const [falha, setFalha] = useState<{ sessaoId: string; motivo: string } | null>(null)

  const guardar = async (sessaoId: string) => {
    aoEscolher(sessaoId)
    if (chaveDoMapa === null) return
    const motivo = await usePreludio.getState().ligarSessaoAoMapa(chaveDoMapa, sessaoId)
    setFalha(motivo === null ? null : { sessaoId, motivo })
    // Gravou: quem manda volta a ser o índice (a outra janela também pode trocar a sessão deste mapa).
    if (motivo === null) aoEscolher(null)
  }

  const outraEmJogo = porque === 'do-mapa' && emJogo !== null && emJogo !== sessao.id ? sessoes.find((uma) => uma.id === emJogo) : undefined
  const rotulo = `${ROTULO[porque]}${porque === 'do-mapa' && emJogo === sessao.id ? ', em jogo' : ''}`

  const nota = (): NotaProps | null => {
    if (falha !== null) return { texto: `${falha.motivo} A escolha vale só enquanto este mapa está aberto.`, alerta: true, acao: { rotulo: 'Tentar de novo', aoClicar: () => void guardar(falha.sessaoId) } }
    if (chaveDoMapa === null) return null
    const usarEsta = { rotulo: 'Guardar com este mapa', aoClicar: () => void guardar(sessao.id) }
    if (sumiu) return { texto: 'A sessão que este mapa usava não existe mais. Escolha outra na lista, ou fique com esta.', alerta: true, acao: usarEsta }
    if (porque !== 'do-mapa') return { texto: 'Este mapa ainda não tem a sua sessão. A que você escolher fica guardada com ele.', acao: usarEsta }
    if (outraEmJogo !== undefined) return { texto: `Em jogo agora: ${rotuloDe(outraEmJogo)}.`, acao: { rotulo: 'Usar neste mapa', aoClicar: () => void guardar(outraEmJogo.id) } }
    return null
  }
  const daVez = nota()

  return (
    <div className="pr-roteiro__escolha-do-mapa">
      {sessoes.length > 1 ? (
        <label className="pr-roteiro__escolha">
          <span className="pr-roteiro__rotulo">{rotulo}</span>
          <select className="pr-revelar__escolha" value={sessao.id} onChange={(evento) => void guardar(evento.target.value)}>
            {sessoes.map((uma) => (
              <option key={uma.id} value={uma.id}>
                {rotuloDe(uma)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <span className="pr-roteiro__rotulo">{rotulo}</span>
          <h3 className="pr-roteiro__nome">{rotuloDe(sessao)}</h3>
        </>
      )}
      {daVez !== null && <Nota {...daVez} />}
    </div>
  )
}
