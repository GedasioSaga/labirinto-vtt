import { useContext, useEffect, useState } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { contarFormas } from '../../lib/preparo/quadros'
import { VERSOES_POR_QUADRO } from '../../lib/preparo/versoesDoQuadro'
import { NoPainel } from '../aoLado/noPainel'
import { motivo, resumoDaContagem } from './estadoDosQuadros'
import { versoesParaEscolher, type VersaoParaEscolher } from './voltarOQuadro'
import './versoesDoQuadro.css'

/**
 * "VOLTAR ESTE QUADRO PARA..." (28/12/2026): as últimas versões do quadro aberto,
 * com o dia, a hora e o que há em cada uma. Um clique volta, sem perguntar: o
 * quadro de agora entra na lista antes, e é por ela que o mestre desiste.
 */

const DIA_E_HORA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function quandoFoi({ quando }: Pick<VersaoParaEscolher, 'quando'>): string {
  return DIA_E_HORA.format(quando)
}

export interface VersoesDoQuadroProps {
  id: string
  /** A foto do tldraw de agora. */
  foto: () => unknown
  parado: boolean
  /** Volta o quadro. Deu certo: a tela abre de novo com ele, e este botão nasce outra vez. Não deu: devolve o motivo. */
  aoEscolher: (versao: VersaoParaEscolher) => Promise<string | null>
}

export function VersoesDoQuadro({ id, foto, parado, aoEscolher }: VersoesDoQuadroProps) {
  const noPainel = useContext(NoPainel)
  const [aberto, setAberto] = useState(false)
  /** `null` = ainda lendo. */
  const [versoes, setVersoes] = useState<readonly VersaoParaEscolher[] | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [voltando, setVoltando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    let vivo = true
    setVersoes(null)
    setAviso(null)
    versoesParaEscolher(id).then(
      (lidas) => {
        if (vivo) setVersoes(lidas)
      },
      (erro: unknown) => {
        if (vivo) setAviso(`Não deu para ler as versões: ${motivo(erro)}`)
      },
    )
    return () => {
      vivo = false
    }
  }, [aberto, id])

  const escolher = async (versao: VersaoParaEscolher) => {
    setVoltando(true)
    setAviso(null)
    const falhou = await aoEscolher(versao)
    if (falhou === null) return
    setAviso(falhou)
    setVoltando(false)
  }

  return (
    <>
      <button
        type="button"
        className="gr-bt gr-bt--p gr-bt--fantasma"
        aria-label="Voltar este quadro para..."
        aria-haspopup="dialog"
        disabled={parado}
        onClick={() => setAberto(true)}
      >
        {noPainel ? 'Voltar para...' : 'Voltar este quadro para...'}
      </button>
      <Dialogo
        aberto={aberto}
        pequeno
        titulo="Voltar este quadro para..."
        descricao="Só o desenho volta. O nome, a campanha e a sessão ficam como estão, e o quadro de agora entra nesta lista antes."
        onFechar={() => {
          // No meio da volta, o editor de trás ainda mostra o de antes: ele só reabre quando ela termina.
          if (!voltando) setAberto(false)
        }}
      >
        {aberto && <p className="pr-versoes__agora">Agora: {resumoDaContagem(contarFormas(foto()))}</p>}
        {aviso !== null && (
          <p className="pr-aviso" role="alert">
            {aviso}
          </p>
        )}
        {versoes === null ? (
          aviso === null && (
            <p className="pr-quieto" role="status">
              Lendo as versões…
            </p>
          )
        ) : versoes.length === 0 ? (
          <p className="pr-quieto">Ainda não há versão guardada. A primeira entra quando você abre este quadro e muda alguma coisa nele.</p>
        ) : (
          <>
            <ul className="pr-escolha pr-versoes" aria-label="Versões deste quadro" data-gr-foco>
              {versoes.map((versao) => (
                <li key={versao.arquivo}>
                  <button type="button" className="pr-escolha__item pr-versoes__item" disabled={voltando || versao.contagem === null} onClick={() => void escolher(versao)}>
                    <span className="pr-versoes__quando">{quandoFoi(versao)}</span>
                    <span className="pr-escolha__detalhe">{versao.contagem === null ? 'O arquivo desta versão está danificado e não abre' : resumoDaContagem(versao.contagem)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="pr-quieto pr-versoes__pe" role={voltando ? 'status' : undefined}>
              {voltando ? 'Voltando…' : `Ficam as ${VERSOES_POR_QUADRO} últimas, só neste computador.`}
            </p>
          </>
        )}
      </Dialogo>
    </>
  )
}
