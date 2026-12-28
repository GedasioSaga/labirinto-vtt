import type { JSX } from 'react'
import { MARCA_MAX, TABELA } from '../../../regras/cassino/keno/cartela'
import { numero } from '../tela/partesDaTela'

/** QUANTO PAGA, em fichas da aposta de agora: só a linha de quem marcou esta quantidade. A chance não aparece aqui: é só do mestre. */

interface TabelaProps {
  marcados: number
  aposta: number
  /** Quantas vezes o prêmio a última bola paga. */
  dourada: number
  /** Quantos já caíram. `null` = nenhum sorteio na tela. */
  acertos: number | null
  /** O item do Acervo que sai com o prêmio grande. */
  premio?: string
}

const QUANTIDADES = Array.from({ length: MARCA_MAX }, (_, i) => i + 1)

export function Tabela({ marcados, aposta, dourada, acertos, premio }: TabelaProps): JSX.Element {
  const paga = Object.entries(TABELA[marcados] ?? {}).map(([quantos, vezes]) => ({ quantos: Number(quantos), vezes })).reverse()
  return (
    <section className="kn-tabela" aria-label="Quanto paga">
      {marcados === 0 ? (
        <table>
          <thead><tr><th scope="col">Marcando</th><th scope="col">Acertar tudo paga</th></tr></thead>
          <tbody>
            {QUANTIDADES.map((n) => <tr key={n}><th scope="row">{n === 1 ? '1 número' : `${n} números`}</th><td>{numero((TABELA[n]?.[n] ?? 0) * aposta)}</td></tr>)}
          </tbody>
        </table>
      ) : (
        <table>
          <thead><tr><th scope="col">Acertou</th><th scope="col">Paga</th>{dourada > 1 && <th scope="col">Com a dourada</th>}</tr></thead>
          <tbody>
            {paga.map(({ quantos, vezes }) => (
              <tr key={quantos} data-aqui={acertos === quantos || undefined}>
                <th scope="row">{quantos} de {marcados}</th>
                <td>{numero(vezes * aposta)}</td>
                {/* A aposta que só volta não multiplica. */}
                {dourada > 1 && <td>{vezes > 1 ? numero(vezes * dourada * aposta) : ''}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        {dourada > 1 && <>A última bola é a dourada: se ela for sua, o prêmio vale {numero(dourada)} vezes. </>}
        {premio !== undefined && <>Acertar tudo com 7 números ou mais também leva <b>{premio}</b>.</>}
      </p>
    </section>
  )
}
