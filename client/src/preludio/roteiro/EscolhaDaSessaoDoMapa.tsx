import { useState } from 'react'
import { sessaoSoDaCena, type OndeNoMapa, type PorqueDaSessao } from '../../lib/preparo/sessaoDoMapa'
import type { Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'

/**
 * A SESSÃO DESTE MAPA, no alto da página Roteiro: a lista grava a escolha com o
 * mapa aberto, e ela volta sempre com ele até o mestre trocar. O rótulo diz por
 * que é esta que aparece (a do mapa, a da cena, a em jogo, a mais recente), e a
 * linha de baixo diz se ela está guardada. Os botões daqui agem sempre na sessão que está
 * na lista: guardá-la com o mapa, ou pô-la em jogo quando a em jogo é outra.
 * Nenhum troca a escolha do mestre por outra.
 */

const ROTULO: Record<PorqueDaSessao, string> = {
  'do-mapa': 'A sessão deste mapa',
  'em-jogo': 'Sessão em jogo',
  'mais-recente': 'Sessão, a mais recente',
}

const SO_ENQUANTO_ABERTO = 'A escolha vale só enquanto este mapa está aberto.'

interface EscolhaDaSessaoDoMapaProps {
  sessoes: readonly Verbete[]
  sessao: Verbete
  porque: PorqueDaSessao
  /** O mapa tinha uma sessão que não existe mais. */
  sumiu: boolean
  emJogo: string | null
  /** `null` = o mapa não tem pasta no disco: não há onde guardar. */
  onde: OndeNoMapa | null
  rotuloDe: (sessao: Verbete) => string
  /** A escolhida enquanto grava (e se não gravar); `null` = vale a do índice. */
  aoEscolher: (sessaoId: string | null) => void
}

interface Falha {
  ao: 'guardar' | 'jogar'
  sessaoId: string
  motivo: string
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

export function EscolhaDaSessaoDoMapa({ sessoes, sessao, porque, sumiu, emJogo, onde, rotuloDe, aoEscolher }: EscolhaDaSessaoDoMapaProps) {
  const [falha, setFalha] = useState<Falha | null>(null)
  /** A cena tem uma sessão só dela: trocar aqui não mexe nas outras cenas, e a tela diz. */
  const soDaCena = usePreludio((estado) => onde !== null && onde.cena !== null && sessaoSoDaCena(estado.sessoesDasCenas, onde) !== undefined)

  const guardar = async (sessaoId: string) => {
    aoEscolher(sessaoId)
    if (onde === null) return
    const motivo = await usePreludio.getState().ligarSessaoAoMapa(onde.chave, sessaoId, onde)
    setFalha(motivo === null ? null : { ao: 'guardar', sessaoId, motivo })
    // Gravou: quem manda volta a ser o índice (a outra janela também pode trocar a sessão deste mapa).
    if (motivo === null) aoEscolher(null)
  }
  /** A mesma marca do "Jogar esta sessão" do Prelúdio, sem abrir mapa: o mestre já está no que quer. */
  const porEmJogo = async () => {
    const motivo = await usePreludio.getState().jogarSessao(sessao.id)
    setFalha(motivo === null ? null : { ao: 'jogar', sessaoId: sessao.id, motivo })
  }

  const outraEmJogo = porque === 'do-mapa' && emJogo !== null && emJogo !== sessao.id ? sessoes.find((uma) => uma.id === emJogo) : undefined
  const rotulo = `${porque === 'do-mapa' && soDaCena ? 'A sessão desta cena' : ROTULO[porque]}${porque === 'do-mapa' && emJogo === sessao.id ? ', em jogo' : ''}`

  const nota = (): NotaProps | null => {
    if (falha?.ao === 'guardar') return { texto: `${falha.motivo} ${SO_ENQUANTO_ABERTO}`, alerta: true, acao: { rotulo: 'Tentar de novo', aoClicar: () => void guardar(falha.sessaoId) } }
    if (porque !== 'do-mapa') {
      if (onde === null) return null
      const acao = { rotulo: 'Guardar esta sessão', aoClicar: () => void guardar(sessao.id) }
      // Com uma sessão só não há lista na tela.
      const temLista = sessoes.length > 1
      return sumiu
        ? { texto: `A sessão que este mapa usava não existe mais.${temLista ? ' Escolha outra na lista, ou fique com esta.' : ''}`, alerta: true, acao }
        : { texto: `Este mapa ainda não tem uma sessão guardada.${temLista ? ' A que você escolher na lista fica guardada com ele.' : ''}`, acao }
    }
    const guardada = onde === null ? SO_ENQUANTO_ABERTO : soDaCena ? 'Guardada com esta cena.' : 'Guardada com este mapa.'
    if (outraEmJogo === undefined) return { texto: guardada }
    const qual = `A sessão em jogo agora é outra: ${rotuloDe(outraEmJogo)}.`
    const aoClicar = () => void porEmJogo()
    return falha?.sessaoId === sessao.id
      ? { texto: `${falha.motivo} ${qual}`, alerta: true, acao: { rotulo: 'Tentar de novo', aoClicar } }
      : { texto: `${guardada} ${qual}`, acao: { rotulo: 'Pôr esta sessão em jogo', aoClicar } }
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
