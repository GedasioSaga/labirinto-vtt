import { useEffect, useMemo, useState, type JSX } from 'react'
import { BOLAS, MARCA_MAX, NUMEROS } from '../../regras/cassino/keno/cartela'
import { noitesNoLucro } from '../../regras/cassino/keno/noites'
import { bolasPousadas, QUEDAS_MS } from '../../regras/cassino/keno/ritmo'
import { devolucaoExata, VEZES_DA_DOURADA } from '../../regras/cassino/keno/sorteio'
import type { NivelDoCassino } from '../../regras/cassino/niveis'
import { GIROS_DA_NOITE } from '../../regras/cassino/noites'
import type { CassinoAoVivo } from '../../tipos/rede'
import { GrupoAvancado } from '../grimorio/Nota'
import './painelDoKeno.css'

/**
 * O KENO no painel do mestre (`PainelDoCassino`): quanto a casa leva por quantidade de números marcada, e o placar das bolas,
 * que acende no mesmo instante em que elas pousam na tela de quem joga. As contas são exatas, e só o mestre as vê.
 */

const QUANTIDADES = Array.from({ length: MARCA_MAX }, (_, i) => i + 1)
const TODOS = Array.from({ length: NUMEROS }, (_, i) => i + 1)
const numero = (n: number): string => n.toLocaleString('pt-BR')

const deAte = (valores: readonly number[]): string => {
  const [de, ate] = [Math.min(...valores), Math.max(...valores)]
  return de === ate ? String(de) : `de ${de} a ${ate}`
}

/** `fichas` = com quanto a pessoa chega. */
export function CasaDoKeno({ nivel, apostaMinima, fichas }: { nivel: NivelDoCassino; apostaMinima: number; fichas: number }): JSX.Element {
  const linhas = useMemo(
    () => QUANTIDADES.map((marcados) => ({ marcados, casa: Math.round((1 - devolucaoExata(marcados, nivel)) * 100), lucro: Math.round(noitesNoLucro(marcados, nivel, apostaMinima, fichas)) })),
    [apostaMinima, fichas, nivel],
  )
  const dourada = VEZES_DA_DOURADA[nivel]
  return (
    <>
      <span className="lb-label">
        {dourada > 1 ? `A última bola é a dourada: se ela for de quem joga, o prêmio vale ${dourada} vezes. Isto aparece na tela de quem joga. ` : 'Neste nível a última bola é uma bola comum. '}
        Só você vê: de cada 100 fichas apostadas, a casa fica com {deAte(linhas.map(({ casa }) => casa))}, conforme quantos números a pessoa marca.
      </span>
      <span className="lb-label">
        Uma noite são {GIROS_DA_NOITE} rodadas de {numero(apostaMinima)}, chegando com {numero(fichas)} fichas. De cada 100 noites, acabam no lucro <b>{deAte(linhas.map(({ lucro }) => lucro))}</b>.
      </span>
      <GrupoAvancado rotulo="Por quantidade de números">
        <table className="pk-contas">
          <thead><tr><th scope="col">Marcando</th><th scope="col">Casa fica com</th><th scope="col">Noites no lucro</th></tr></thead>
          <tbody>
            {linhas.map(({ marcados, casa, lucro }) => <tr key={marcados}><th scope="row">{marcados}</th><td>{casa} de 100</td><td>{lucro} de 100</td></tr>)}
          </tbody>
        </table>
      </GrupoAvancado>
    </>
  )
}

type SorteioNoPlacar = NonNullable<NonNullable<CassinoAoVivo['keno']>['sorteio']>

/** `comecouEm` é do relógio do mestre: aqui não há atraso de rede a descontar. */
function usePousadas({ comecouEm }: SorteioNoPlacar): number {
  const [pousadas, setPousadas] = useState(() => bolasPousadas(Date.now() - comecouEm))
  useEffect(() => {
    let relogio: ReturnType<typeof setTimeout> | undefined
    const passo = (): void => {
      const ms = Date.now() - comecouEm
      const agora = bolasPousadas(ms)
      setPousadas(agora)
      if (agora < BOLAS) relogio = setTimeout(passo, QUEDAS_MS[agora] - ms)
    }
    passo()
    return () => clearTimeout(relogio)
  }, [comecouEm])
  return pousadas
}

function Placar({ sorteio }: { sorteio: SorteioNoPlacar }): JSX.Element {
  const pousadas = usePousadas(sorteio)
  const sairam = sorteio.bolas.slice(0, pousadas)
  return (
    <>
      <span className="lb-label">{pousadas < BOLAS ? `Bola ${pousadas} de ${BOLAS}` : 'As 20 bolas da última rodada'}</span>
      <div className="pk-placar" role="img" aria-label={sairam.length === 0 ? 'Nenhuma bola caiu ainda' : `Caíram ${sairam.join(', ')}`}>
        {TODOS.map((n) => <span key={n} data-saiu={sairam.includes(n) || undefined} data-ultima={(pousadas > 0 && n === sairam[pousadas - 1]) || undefined}>{n}</span>)}
      </div>
    </>
  )
}

/** As bolas da rodada deste painel. Todos ali veem as mesmas: a de um serve por todos. */
export function PlacarDoKeno({ mesas }: { mesas: readonly CassinoAoVivo[] }): JSX.Element | null {
  const sorteio = mesas.find(({ keno }) => keno?.sorteio !== undefined)?.keno?.sorteio
  if (mesas.length === 0) return null
  return (
    <fieldset className="lb-minigame__grupo">
      <legend className="lb-label">Bolas da rodada</legend>
      {sorteio === undefined ? <span className="lb-label">Elas caem aqui quando a primeira rodada fechar: 25 segundos depois da primeira cartela, ou assim que todos confirmarem.</span> : <Placar key={sorteio.rodada} sorteio={sorteio} />}
    </fieldset>
  )
}
