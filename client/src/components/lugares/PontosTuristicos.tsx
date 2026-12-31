import { useState } from 'react'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { PONTOS_NA_CIDADE } from '../../regras/lugares/naCidade'
import { TETO_DA_SEMENTE_DO_LUGAR } from '../../stores/ferramentaDosLugares'
import { useMapStore } from '../../stores/mapStore'
import { pontosComAMaoDele, porOsPontos, usePontosDaCidade } from '../../stores/pontosDaCidade'
import { TIPOS_DE_LUGAR } from '../../types/mapa/lugares'
import { Chave, ReguaOuAutomatica } from '../cidade/Escolha'
import './lugares.css'

/** PONTOS TURÍSTICOS (P61) no cartão da cidade: quantos e quais. Desligada, a cidade nasce igual a antes. */
export function PontosTuristicos() {
  const { ligado, quantos, quais, mudar } = usePontosDaCidade()
  const temCidade = useMapStore((s) => (s.map.cidade?.casas.length ?? 0) > 0)
  const jaTem = useMapStore((s) => s.map.lugares?.some((l) => l.daCidade === true) === true)
  const [recado, setRecado] = useState('')
  const [pergunta, setPergunta] = useState(false)
  function trocar(): void {
    setPergunta(false)
    setRecado(porOsPontos(Math.floor(Math.random() * TETO_DA_SEMENTE_DO_LUGAR)))
  }
  function pedir(): void {
    setRecado('')
    if (pontosComAMaoDele(useMapStore.getState().map).length > 0) setPergunta(true)
    else trocar()
  }
  return (
    <>
      <Chave nome="Pontos turísticos" ajuda="Lugares de passeio na próxima cidade, perto das ruas. Onde não sobra terreno, os menores tomam o lugar de um quarteirão. A praia fica na beira do mar." valor={ligado} aoMudar={(novo) => mudar({ ligado: novo })} />
      {ligado && (
        <>
          <ReguaOuAutomatica id="lb-cidade-pontos" rotulo="Quantos pontos" minimo={PONTOS_NA_CIDADE.minimo} maximo={PONTOS_NA_CIDADE.maximo} valor={quantos} aoMudar={(v) => mudar({ quantos: v })} />
          <div className="lb-field" role="group" aria-label="Quais pontos">
            <p className="lb-label lb-cidade-titulo">Quais</p>
            <div className="lb-lugares__quais">
              {TIPOS_DE_LUGAR.map((tipo) => {
                const marcado = quais.includes(tipo)
                return (
                  <button key={tipo} type="button" className="lb-lugares__qual" aria-pressed={marcado} disabled={marcado && quais.length === 1} onClick={() => mudar({ quais: TIPOS_DE_LUGAR.filter((t) => (t === tipo ? !marcado : quais.includes(t))) })}>
                    {NOME_DO_TIPO[tipo]}
                  </button>
                )
              })}
            </div>
          </div>
          {temCidade && pergunta && jaTem ? (
            <div className="lb-lugares__pergunta" role="alertdialog" aria-label="Trocar os pontos turísticos">
              <p className="lb-field__hint">Você mudou algo num ponto turístico desta cidade, e trocar os pontos apaga essas mudanças.</p>
              <div className="lb-lugares__botoes">
                <button type="button" className="lb-btn" onClick={trocar}>Trocar assim mesmo</button>
                <button type="button" className="lb-btn" autoFocus onClick={() => setPergunta(false)}>Deixar</button>
              </div>
            </div>
          ) : temCidade && (
            <button type="button" className="lb-btn lb-btn--block" onClick={pedir}>
              {jaTem ? 'Trocar os pontos desta cidade' : 'Pôr nesta cidade'}
            </button>
          )}
          <p className="lb-field__hint" role="status">{recado}</p>
        </>
      )}
    </>
  )
}
