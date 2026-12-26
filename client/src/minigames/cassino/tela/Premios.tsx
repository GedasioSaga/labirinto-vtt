import type { JSX } from 'react'
import { FRENTE_DA_MAQUINA, GIROS_GRATIS, GRANDE_VEZES, GRATIS_PAGA, NOME_DO_SIMBOLO, ROLOS_PARA_ABRIR, TESOUROS, type MaquinaDoCassino, type SimboloDoCassino } from '../../../regras/cassino/maquinas'
import { imagemDoSimbolo } from './simbolos'

/** A TABELA DE PRÊMIOS, em fichas da aposta de agora. A chance de cada um não aparece aqui: é só do mestre. */

interface PremiosProps {
  maquina: MaquinaDoCassino
  aposta: number
  linhas: number
  /** O prêmio que cresce, em fichas. */
  pote: number
  /** O item do Acervo que sai com o prêmio grande. */
  premio?: string
}

const fichas = (n: number): string => n.toLocaleString('pt-BR')
const Figura = ({ de }: { de: SimboloDoCassino }): JSX.Element => <img src={imagemDoSimbolo(de)} alt={NOME_DO_SIMBOLO[de]} title={NOME_DO_SIMBOLO[de]} />

export function Premios({ maquina, aposta, linhas, pote, premio }: PremiosProps): JSX.Element {
  const { paga, rolos, grande, curinga, linhas: todas } = FRENTE_DA_MAQUINA[maquina]
  const quantos = [...new Set(Object.values(paga).flatMap((vezes) => Object.keys(vezes ?? {}).map(Number)))].sort((a, b) => b - a)
  const simbolos = Object.keys(paga).filter((nome): nome is SimboloDoCassino => Object.hasOwn(NOME_DO_SIMBOLO, nome))
  const maior = (simbolo: SimboloDoCassino): number => paga[simbolo]?.[rolos] ?? 0
  return (
    <section className="cas-premios" aria-label="Tabela de prêmios">
      <div className="cas-premios__grande">
        <span className="cas-premios__trio">{Array.from({ length: rolos }, (_, i) => <Figura key={i} de={grande} />)}</span>
        <strong>{fichas(GRANDE_VEZES * aposta + pote)}</strong>
        <p>
          {rolos} na linha do meio: o prêmio grande, {fichas(GRANDE_VEZES)} vezes a aposta{pote > 0 ? ` mais ${fichas(pote)} que a mesa juntou` : ' mais o que a mesa juntar'}
          {premio !== undefined && <>, e leva <b>{premio}</b></>}.
        </p>
      </div>
      <table>
        <thead>
          <tr><th scope="col">Símbolo</th>{quantos.map((n) => <th key={n} scope="col">{n}</th>)}</tr>
        </thead>
        <tbody>
          {simbolos.sort((a, b) => maior(b) - maior(a)).map((simbolo) => (
            <tr key={simbolo}>
              <th scope="row"><Figura de={simbolo} /></th>
              {quantos.map((n) => <td key={n}>{paga[simbolo]?.[n] === undefined ? '' : fichas((paga[simbolo]?.[n] ?? 0) * aposta)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="cas-premios__regras">
        {curinga !== undefined && <li><Figura de={curinga} /> Vale por qualquer um, menos pelo do prêmio grande.</li>}
        {maquina === 'pirata' && <li><Figura de="mapa" /> {ROLOS_PARA_ABRIR} em qualquer lugar: {GIROS_GRATIS} giros grátis, e tudo paga {GRATIS_PAGA} vezes.</li>}
        {maquina === 'pirata' && <li><Figura de="bau" /> {ROLOS_PARA_ABRIR} em qualquer lugar: o tesouro, de {TESOUROS[0]} a {TESOUROS[TESOUROS.length - 1]} vezes a aposta.</li>}
      </ul>
      {todas.length > 1 && (
        <figure className="cas-premios__linhas">
          <div>
            {todas.map((linha, i) => (
              <svg key={i} viewBox={`0 0 ${rolos * 10} 30`} data-vale={i < linhas || undefined} aria-hidden="true">
                <rect x="0.5" y="0.5" width={rolos * 10 - 1} height="29" rx="3" />
                <polyline points={linha.map((altura, rolo) => `${rolo * 10 + 5},${altura * 10 + 5}`).join(' ')} />
              </svg>
            ))}
          </div>
          <figcaption>Paga da esquerda para a direita. {linhas === 1 ? 'Vale 1 linha.' : `Valem ${linhas} linhas.`}</figcaption>
        </figure>
      )}
    </section>
  )
}
