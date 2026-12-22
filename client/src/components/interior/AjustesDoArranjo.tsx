import { useId } from 'react'
import { TETO_DE_PECAS, type QuantidadeDoInterior } from '../../regras/interior/arranjo'
import { FAIXA_DA_PORTA } from '../../regras/interior/faixaLivre'
import { COISAS_EM_CIMA } from '../../regras/interior/limites'
import { SALA_GRANDE } from '../../regras/interior/salaGrande'
import { Toggle } from '../Toggle'
import { ajustesDeFabrica, type AjustesDoArranjo as Ajustes } from './escolhaLembrada'
import * as R from './rotulosDoInterior'

interface Props {
  ajustes: Ajustes
  onMudar: (mudanca: Partial<Ajustes>) => void
}

/**
 * OS AJUSTES DO ARRANJO (PARTE-4, "Efeitos e opções"): a faixa livre da porta, a quantidade, os enfeites, as
 * coisas em cima dos móveis e o teto de peças. Cada efeito liga e desliga e tem valor; mudar um refaz o modelo aberto e as miniaturas. Fechada, a seção diz
 * em uma linha como está (o mestre sabe sem abrir).
 */
export function AjustesDoArranjo({ ajustes, onMudar }: Props) {
  const idDaFaixa = useId()
  const idDaFaixaDica = useId()
  const idDaQuantidade = useId()
  const idDaQuantidadeDica = useId()
  const idDosEnfeites = useId()
  const idDeCima = useId()
  const idDeCimaDica = useId()
  const idDoTeto = useId()
  const idDoTetoDica = useId()
  const idDaSalaGrande = useId()
  const idDaSalaGrandeDica = useId()
  return (
    <details className="lb-interior__ajustes">
      <summary>
        <span className="lb-label">{R.AJUSTES}</span>
        <span className="lb-interior__resumo">
          {R.SEPARADOR} {ajustesDeFabrica(ajustes) ? R.AJUSTES_DE_FABRICA : R.resumoDosAjustes(ajustes)}
        </span>
      </summary>
      <div className="lb-interior__ajustes-corpo">
        <div className="lb-field">
          <Toggle label={R.FAIXA_LIVRE} checked={ajustes.faixaLigada} describedBy={idDaFaixaDica} onChange={(faixaLigada) => onMudar({ faixaLigada })} />
          <p id={idDaFaixaDica} className="lb-field__hint">
            {R.DICA_DA_FAIXA}
          </p>
          <div className="lb-regua-da-chave" data-apagada={ajustes.faixaLigada ? undefined : ''}>
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={idDaFaixa}>
                {R.LARGURA_DA_FAIXA}
              </label>
              <span className="lb-num">{R.casas(ajustes.faixaCasas)}</span>
            </div>
            <input
              id={idDaFaixa}
              className="lb-range"
              type="range"
              min={FAIXA_DA_PORTA.minimo}
              max={FAIXA_DA_PORTA.maximo}
              step={1}
              value={ajustes.faixaCasas}
              disabled={!ajustes.faixaLigada}
              onChange={(e) => onMudar({ faixaCasas: Number(e.target.value) })}
            />
          </div>
        </div>
        <div className="lb-field">
          <span id={idDaQuantidade} className="lb-label">
            {R.ROTULO_DA_QUANTIDADE}
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby={idDaQuantidade} aria-describedby={idDaQuantidadeDica}>
            {R.QUANTIDADES.map((q: QuantidadeDoInterior) => (
              <button key={q} type="button" role="radio" aria-checked={ajustes.quantidade === q} className="lb-seg__option" onClick={() => onMudar({ quantidade: q })}>
                {R.NOME_DA_QUANTIDADE[q]}
              </button>
            ))}
          </div>
          {/* A quantidade e o limite ficam à vista, não em balão: um é o quanto tenta pôr, o outro é o corte. */}
          <p id={idDaQuantidadeDica} className="lb-field__hint lb-field__hint--fixa">
            {R.DICA_DA_QUANTIDADE}
          </p>
        </div>
        <div className="lb-field">
          <Toggle label={R.ENFEITES} checked={ajustes.enfeites} describedBy={idDosEnfeites} onChange={(enfeites) => onMudar({ enfeites })} />
          <p id={idDosEnfeites} className="lb-field__hint">
            {R.DICA_DOS_ENFEITES}
          </p>
        </div>
        <div className="lb-field">
          <Toggle label={R.COISAS_EM_CIMA} checked={ajustes.acabamento.emCima} describedBy={idDeCimaDica} onChange={(emCima) => onMudar({ acabamento: { ...ajustes.acabamento, emCima } })} />
          <p id={idDeCimaDica} className="lb-field__hint">
            {R.DICA_DAS_COISAS_EM_CIMA}
          </p>
          <div className="lb-regua-da-chave" data-apagada={ajustes.acabamento.emCima ? undefined : ''}>
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={idDeCima}>
                {R.QUANTAS_EM_CIMA}
              </label>
              <span className="lb-num">{ajustes.acabamento.emCimaQuantos}</span>
            </div>
            <input
              id={idDeCima}
              className="lb-range"
              type="range"
              min={COISAS_EM_CIMA.minimo}
              max={COISAS_EM_CIMA.maximo}
              step={1}
              value={ajustes.acabamento.emCimaQuantos}
              disabled={!ajustes.acabamento.emCima}
              onChange={(e) => onMudar({ acabamento: { ...ajustes.acabamento, emCimaQuantos: Number(e.target.value) } })}
            />
          </div>
        </div>
        <div className="lb-field">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={idDoTeto}>
              {R.TETO}
            </label>
            <span className="lb-num">{ajustes.teto}</span>
          </div>
          <input
            id={idDoTeto}
            className="lb-range"
            type="range"
            min={TETO_DE_PECAS.minimo}
            max={TETO_DE_PECAS.maximo}
            step={1}
            value={ajustes.teto}
            aria-describedby={idDoTetoDica}
            onChange={(e) => onMudar({ teto: Number(e.target.value) })}
          />
          <p id={idDoTetoDica} className="lb-field__hint lb-field__hint--fixa">
            {R.dicaDoTeto(ajustes.teto)}
          </p>
        </div>
        <div className="lb-field">
          <Toggle label={R.SALA_GRANDE} checked={ajustes.salaGrande} describedBy={idDaSalaGrandeDica} onChange={(salaGrande) => onMudar({ salaGrande })} />
          <p id={idDaSalaGrandeDica} className="lb-field__hint">
            {R.DICA_DA_SALA_GRANDE}
          </p>
          <div className="lb-regua-da-chave" data-apagada={ajustes.salaGrande ? undefined : ''}>
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={idDaSalaGrande}>
                {R.VEZES_DA_SALA_GRANDE}
              </label>
              <span className="lb-num">{R.vezes(ajustes.salaGrandeVezes)}</span>
            </div>
            <input
              id={idDaSalaGrande}
              className="lb-range"
              type="range"
              min={SALA_GRANDE.minimo}
              max={SALA_GRANDE.maximo}
              step={1}
              value={ajustes.salaGrandeVezes}
              disabled={!ajustes.salaGrande}
              onChange={(e) => onMudar({ salaGrandeVezes: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>
    </details>
  )
}
