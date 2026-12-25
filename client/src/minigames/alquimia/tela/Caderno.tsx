import type { JSX } from 'react'
import { misturaEscrita, NOME_DA_SECAO, SECOES_DO_CADERNO, type CadernoNaTela, type PaginaNaTela } from '../../../regras/alquimia/bancadaLivre'
import type { CarriedItem } from '../../../types/map'
import { nomeDoIngrediente } from './motor'
import { Icone } from './pecas'
import './caderno.css'

/**
 * O CADERNO DO GRUPO, no lugar do livro quando a mesa é Livre: o que já se achou, com quem achou, e uma silhueta igual para cada
 * página que falta. A página só sabe quantas faltam (`CadernoNaTela`): não há nada escondido aqui para se achar.
 */

interface CadernoProps {
  caderno: CadernoNaTela
  tem: Readonly<Record<string, number>>
  /** Os pergaminhos da mochila dela: receita escrita, que ainda não é página. */
  pergaminhos: readonly CarriedItem[]
  aoEscolher(pagina: PaginaNaTela): void
}

export function Caderno({ caderno: { paginas, faltam }, tem, pergaminhos, aoEscolher }: CadernoProps): JSX.Element {
  const comConta = paginas.filter(({ secao }) => secao !== 'tres').length
  const total = comConta + Object.values(faltam).reduce((soma, quantas) => soma + quantas, 0)
  return (
    <section className="alq-livro" aria-label="Caderno do grupo">
      <h2>Caderno do grupo</h2>
      <div className="alq-folha" tabIndex={0}>
        <p className="alq-conta"><strong>{comConta}</strong> de {total} páginas</p>
        {pergaminhos.length > 0 && <h3>Pergaminhos na mochila</h3>}
        {pergaminhos.map(({ id, nome, descricao }) => (
          <div key={id} className="alq-linha pronto">
            <Icone nome="Pergaminho" />
            <span>
              <strong>{nome}</strong>
              <span className="ef">{descricao}</span>
            </span>
          </div>
        ))}
        {SECOES_DO_CADERNO.map((secao) => {
          const daqui = paginas.filter((pagina) => pagina.secao === secao)
          const emBranco = faltam[secao] ?? 0
          if (daqui.length === 0 && emBranco === 0) return null
          return (
            <section key={secao} aria-label={NOME_DA_SECAO[secao]}>
              <h3>{NOME_DA_SECAO[secao]}</h3>
              {daqui.map((pagina) => <Pagina key={`${pagina.nome}${misturaEscrita(pagina.receita)}`} pagina={pagina} tem={tem} aoEscolher={aoEscolher} />)}
              {emBranco > 0 && (
                <div className="alq-silhuetas" role="img" aria-label={emBranco === 1 ? '1 página por descobrir' : `${emBranco} páginas por descobrir`}>
                  {Array.from({ length: emBranco }, (_, i) => <Icone key={i} nome="Frasco vazio" />)}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </section>
  )
}

function Pagina({ pagina, tem, aoEscolher }: { pagina: PaginaNaTela; tem: CadernoProps['tem']; aoEscolher: CadernoProps['aoEscolher'] }): JSX.Element {
  const { nome, faz, forma, cor, receita, quem, forte } = pagina
  const falta = receita.filter(({ id }) => (tem[id] ?? 0) === 0).map(({ id }) => nomeDoIngrediente(id))
  return (
    <button type="button" className="alq-linha" data-falta={falta.length > 0} onClick={() => aoEscolher(pagina)}>
      <Icone nome={forma} cor={cor} />
      <span>
        <strong>{nome}</strong>
        <span className="com">{misturaEscrita(receita)}{falta.length > 0 && `. Falta ${falta.join(' e ')}`}</span>
        <span className="ef">{faz}</span>
        {forte !== undefined && <span className="ef">Com a Flor Branca: {forte}</span>}
        <span className="quem">{quem === '' ? 'O mestre mostrou' : `Achada por ${quem}`}</span>
      </span>
    </button>
  )
}
