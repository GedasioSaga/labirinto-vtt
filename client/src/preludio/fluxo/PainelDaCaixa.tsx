import { alternarPasso, ROTULO_DA_CAIXA, TIPOS_DE_CAIXA, type NoJogo, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import type { CaixaDoFluxo, Fluxo, Verbete } from '../../lib/preparo/tipos'
import { CabecaDoPainel } from './CabecaDoPainel'
import { IconeDaCaixa } from './icones'
import { LigacoesDaCaixa } from './LigacoesDaCaixa'
import { NoTempo } from './NoTempo'
import { SEM_NOME, type NomesDasCaixas } from './nomesDasCaixas'

export interface PainelDaCaixaProps {
  sessao: Verbete
  caixa: CaixaDoFluxo
  fluxo: Fluxo
  nomes: NomesDasCaixas
  jogo: NoJogo
  editavel: boolean
  mudar: (fazer: (fluxo: Fluxo) => Fluxo, junto?: string | null) => void
  aoFechar: () => void
  aoRenomear: () => void
  aoTrocarTipo: (tipo: TipoDeCaixa) => void
  aoEscolherSeta: (id: string) => void
  aoCriarDepois: () => void
  aoLigar: () => void
  aoApagar: () => void
}

/** UMA CAIXA ESCOLHIDA: o tipo, para onde ela leva e o que se faz com ela. O nome se escreve na própria caixa. */
export function PainelDaCaixa({ sessao, caixa, fluxo, nomes, jogo, editavel, mudar, aoFechar, aoRenomear, aoTrocarTipo, aoEscolherSeta, aoCriarDepois, aoLigar, aoApagar }: PainelDaCaixaProps) {
  const nomeDe = (id: string) => nomes.get(id)?.nome || SEM_NOME
  const passou = jogo.passos.has(caixa.id)
  const saidas = fluxo.setas.filter((seta) => seta.de === caixa.id)
  return (
    <>
      <CabecaDoPainel titulo={ROTULO_DA_CAIXA[caixa.tipo]} aoFechar={aoFechar} />
      <section className="fx-bloco">
        <p className="fx-painel__nome">{nomeDe(caixa.id)}</p>
        {editavel && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--latao" title="Enter, ou dois cliques na caixa" onClick={aoRenomear}>
            {caixa.texto === '' ? 'Escrever o nome' : 'Mudar o nome'}
          </button>
        )}
        {editavel && (
          <div className="fx-tipos" role="radiogroup" aria-label="Tipo da caixa">
            {TIPOS_DE_CAIXA.map((tipo, indice) => (
              <button key={tipo} type="button" role="radio" aria-checked={tipo === caixa.tipo} aria-label={ROTULO_DA_CAIXA[tipo]} title={`${ROTULO_DA_CAIXA[tipo]} (${indice + 1})`} className={`fx-tipos__um fx-tipo--${tipo}`} onClick={() => aoTrocarTipo(tipo)}>
                <IconeDaCaixa tipo={tipo} />
              </button>
            ))}
          </div>
        )}
        {(editavel || passou) && (
          <label className="fx-passou" title="P">
            <input type="checkbox" checked={passou} disabled={!editavel} onChange={() => mudar((atual) => alternarPasso(atual, caixa.id))} />O grupo passou por aqui
          </label>
        )}
        {passou && <NoTempo sessao={sessao} nomes={nomes} soDaCaixa={caixa.id} />}
      </section>
      <LigacoesDaCaixa sessao={sessao} caixa={caixa} editavel={editavel} mudar={mudar} />
      {caixa.tipo !== 'fim' && (
        <section className="fx-bloco" aria-labelledby="fx-daqui">
          <h3 id="fx-daqui" className="pr-trilho__titulo">
            {caixa.tipo === 'escolha' ? 'O que eles podem decidir' : 'Daqui vai para'}
          </h3>
          {saidas.length === 0 && <p className="pr-quieto">{caixa.tipo === 'escolha' ? 'Uma seta para cada resposta do grupo.' : 'Nada ainda.'}</p>}
          {saidas.length > 0 && (
            <ul className="fx-saidas">
              {saidas.map((seta) => (
                <li key={seta.id}>
                  <button type="button" className="fx-saidas__uma" title="Escrever nesta seta, ou tirá-la" onClick={() => aoEscolherSeta(seta.id)}>
                    {seta.rotulo.trim() !== '' && <small>{seta.rotulo}</small>}
                    {nomeDe(seta.para)}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {editavel && (
            <div className="fx-acoes">
              <button type="button" className="gr-bt gr-bt--p gr-bt--latao" title="N" onClick={aoCriarDepois}>
                + Próxima caixa
              </button>
              <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="L" onClick={aoLigar}>
                Ligar a outra
              </button>
            </div>
          )}
        </section>
      )}
      {editavel && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--perigo fx-apagar" title="Delete" onClick={aoApagar}>
          Apagar esta caixa
        </button>
      )}
    </>
  )
}
