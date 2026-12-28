import { useMemo } from 'react'
import type { Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { verbeteDoCartao } from '../quadro/cartaoSemTldraw'
import { nomeComSessao, quadrosLidos, useQuadros } from '../quadro/estadoDosQuadros'
import { abrirCitacao } from '../quadro/irAoQuadro'
import './nosQuadros.css'

/** "NOS QUADROS" na página do verbete (28/12/2026): onde o cartão dele está, em qualquer quadro, e o clique que leva a câmera até ele. */
export function NosQuadros({ verbete }: { verbete: Verbete }) {
  const lista = useQuadros((estado) => estado.lista)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const { lidos, naoAbriram } = useMemo(() => quadrosLidos(lista), [lista])
  const cartoes = useMemo(
    () =>
      lidos.flatMap((quadro) => {
        const molduras = new Map(quadro.leitura.molduras.map(({ formaId, nome }) => [formaId, nome || 'Moldura sem nome']))
        return quadro.leitura.cartoes
          .filter(({ verbeteId }) => verbeteDoCartao(verbetes, verbeteId)?.id === verbete.id)
          .map(({ formaId, molduraId }) => ({ quadroId: quadro.id, formaId, quadro: nomeComSessao(quadro, verbetes), moldura: molduraId === null ? undefined : molduras.get(molduraId) }))
      }),
    [lidos, verbetes, verbete.id],
  )
  const lendo = lista.t === 'nao-lida' || lista.t === 'lendo'
  return (
    <section className="pr-trilho__bloco" aria-labelledby="pr-nos-quadros-titulo">
      <h3 id="pr-nos-quadros-titulo" className="pr-trilho__titulo">
        Nos quadros
      </h3>
      {lendo && <p className="pr-quieto">Lendo os quadros…</p>}
      {lista.t === 'falhou' && <p className="pr-quieto">{lista.aviso}</p>}
      {lista.t === 'pronta' && cartoes.length === 0 && <p className="pr-quieto">Nenhum quadro tem o cartão de {verbete.titulo || 'este verbete'}.</p>}
      {cartoes.length > 0 && (
        <ul className="pr-ligacoes">
          {cartoes.map(({ quadroId, formaId, quadro, moldura }) => (
            <li key={`${quadroId}\n${formaId}`}>
              <button type="button" className="pr-ligacoes__item pr-nos-quadros__item" onClick={() => abrirCitacao({ quadroId, formaId })}>
                <span>{quadro}</span>
                <span className="pr-ligacoes__tipo">{moldura === undefined ? 'fora das molduras' : `na moldura ${moldura}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {naoAbriram > 0 && <p className="pr-quieto">{naoAbriram === 1 ? '1 quadro não abriu e ficou de fora.' : `${naoAbriram} quadros não abriram e ficaram de fora.`}</p>}
    </section>
  )
}
