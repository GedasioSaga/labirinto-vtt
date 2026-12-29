import { useMemo, useState } from 'react'
import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { compararTitulos, ROTULO_DO_TIPO } from '../../lib/preparo/enciclopedia'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { podeIrAoJogador } from '../../lib/preparo/pacoteDoJogador'
import type { Verbete } from '../../lib/preparo/tipos'
import { CampoTexto } from '../grimorio/CampoTexto'

/** Mais que isto na lista, é melhor escrever mais uma letra. */
const NA_LISTA_MAX = 40

interface EscolhaDoCartaoProps {
  /** `null` = o Prelúdio ainda está sendo lido. */
  verbetes: ReadonlyMap<string, Verbete> | null
  /** Os que já estão no quadro. */
  presos: ReadonlySet<string>
  aoEscolher: (verbete: Verbete) => void
}

/** A busca do "Cartão do Prelúdio": pessoas, lugares, itens e pistas que podem chegar a um jogador, fora da Lixeira. */
export function EscolhaDoCartao({ verbetes, presos, aoEscolher }: EscolhaDoCartaoProps) {
  const [busca, setBusca] = useState('')
  const todos = useMemo(
    () => [...(verbetes?.values() ?? [])].filter((um) => podeIrAoJogador(um) && !estaNaLixeira(um) && um.titulo.trim() !== '').sort((a, b) => compararTitulos(a.titulo, b.titulo)),
    [verbetes],
  )
  const procurado = normalizarParaBusca(busca)
  const achados = todos.filter(({ titulo }) => normalizarParaBusca(titulo).includes(procurado))
  if (verbetes === null) return <p className="gr-nota">Lendo o Prelúdio…</p>
  if (todos.length === 0) return <p className="gr-nota">O Prelúdio ainda não tem cartões. Escreva uma pessoa, um lugar ou uma pista lá, e ela aparece aqui.</p>
  return (
    <>
      <CampoTexto rotulo="Procurar no Prelúdio" valor={busca} onChange={setBusca} maxLength={80} />
      {achados.length === 0 ? (
        <p className="gr-nota">Nenhum cartão com esse nome.</p>
      ) : (
        <ul className="qi-achados">
          {achados.slice(0, NA_LISTA_MAX).map((verbete) => (
            <li key={verbete.id}>
              <button type="button" disabled={presos.has(verbete.id)} onClick={() => aoEscolher(verbete)}>
                <span>{verbete.titulo}</span>
                <small>{presos.has(verbete.id) ? 'Já está no quadro' : ROTULO_DO_TIPO[verbete.tipo].um}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {achados.length > NA_LISTA_MAX && <p className="gr-nota">Há mais {(achados.length - NA_LISTA_MAX).toLocaleString('pt-BR')}. Escreva o nome para achar.</p>}
    </>
  )
}
