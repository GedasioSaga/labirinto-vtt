import { useId } from 'react'
import { ALCANCE_DO_CANHAO, alcanceMinimoDaFicha, DANO_DO_CANHAO, MODELO_DO_CANHAO, MODELOS_DO_CANHAO, resolverCanhao } from '../../regras/canhao'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../../types/mapa/objetos'
import { OpcoesDoCanhao } from './OpcoesDoCanhao'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * OS AJUSTES DE UM CANHÃO: a especialidade, o alcance, o dano de cada bala, o tremor, o lado, quem usa e as opções. Os mesmos na ficha do
 * objeto-canhão e no cartão do veículo com canhões de bordo, onde um ajuste vale para todos. `arrasto` junta os passos de um controle
 * deslizante num só desfazer.
 */
export function AjustesDoCanhao({ canhao, gravar }: { canhao: CanhaoDoObjeto; gravar: (novo: CanhaoDoObjeto, arrasto?: string) => void }) {
  const ids = useId()
  const resolvido = resolverCanhao(canhao)
  const modelo = MODELO_DO_CANHAO[canhao.modelo]
  const mudar = (troca: Partial<CanhaoDoObjeto>, arrasto?: string) => gravar({ ...canhao, ...troca }, arrasto)
  // O alcance, o dano e o tremor são do modelo; o resto (a recarga, a munição, de quem é) continua.
  const trocarModelo = (novo: ModeloDoCanhao) => {
    const { alcance: _a, dano: _b, tremor: _c, ...resto } = canhao
    gravar({ ...resto, modelo: novo })
  }
  const voltarAoPadrao = () => gravar({ modelo: canhao.modelo, lado: canhao.lado, quem: canhao.quem })
  return (
    <>
      <div className="lb-field">
        <span className="lb-label" id={`${ids}-modelo`}>
          {R.ESPECIALIDADE}
        </span>
        <div className="lb-canhao-ficha__modelos" role="radiogroup" aria-labelledby={`${ids}-modelo`}>
          {MODELOS_DO_CANHAO.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={canhao.modelo === m} className="lb-canhao-ficha__modelo" onClick={() => trocarModelo(m)}>
              {MODELO_DO_CANHAO[m].nome}
            </button>
          ))}
        </div>
        <p className="lb-field__hint">{modelo.especialidade}</p>
      </div>
      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={`${ids}-alcance`}>
            {R.ALCANCE}
          </label>
          <span className="lb-num">
            {R.casas(modelo.min)} a {R.casas(resolvido.max)}
          </span>
        </div>
        <input
          id={`${ids}-alcance`}
          className="lb-range"
          type="range"
          min={alcanceMinimoDaFicha(canhao.modelo)}
          max={ALCANCE_DO_CANHAO.max}
          step={0.5}
          value={resolvido.max}
          aria-valuetext={R.casas(resolvido.max)}
          onChange={(e) => mudar({ alcance: Number(e.target.value) }, 'alcance')}
        />
      </div>
      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={`${ids}-dano`}>
            {R.DANO_POR_BALA}
          </label>
          <input
            id={`${ids}-dano`}
            className="lb-input lb-canhao-ficha__numero"
            type="number"
            inputMode="numeric"
            min={DANO_DO_CANHAO.min}
            max={DANO_DO_CANHAO.max}
            value={resolvido.dano}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (Number.isFinite(v)) mudar({ dano: v }, 'dano')
            }}
          />
        </div>
        {modelo.balas > 1 && <p className="lb-field__hint">{`${modelo.balas} balas por tiro.`}</p>}
      </div>
      <div className="lb-field">
        <span className="lb-label" id={`${ids}-tremor`}>
          {R.TREMOR}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-tremor`}>
          {R.NIVEIS_DO_TREMOR.map((rotulo, nivel) => (
            <button key={rotulo} type="button" role="radio" aria-checked={resolvido.tremor === nivel} className="lb-seg__option" onClick={() => mudar({ tremor: nivel as 0 | 1 | 2 | 3 })}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>
      <div className="lb-field">
        <span className="lb-label" id={`${ids}-lado`}>
          {R.LADO}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-lado`}>
          <button type="button" role="radio" aria-checked={canhao.lado === 'grupo'} className="lb-seg__option" onClick={() => mudar({ lado: 'grupo' })}>
            {R.LADO_GRUPO}
          </button>
          <button type="button" role="radio" aria-checked={canhao.lado === 'inimigo'} className="lb-seg__option" onClick={() => mudar({ lado: 'inimigo' })}>
            {R.LADO_INIMIGO}
          </button>
        </div>
        {canhao.lado === 'inimigo' && <p className="lb-field__hint">{R.DICA_DO_INIMIGO}</p>}
      </div>
      {canhao.lado === 'grupo' && (
        <div className="lb-field">
          <span className="lb-label" id={`${ids}-quem`}>
            {R.QUEM_USA}
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-quem`}>
            <button type="button" role="radio" aria-checked={canhao.quem === 'todos'} className="lb-seg__option" onClick={() => mudar({ quem: 'todos' })}>
              {R.QUEM_TODOS}
            </button>
            <button type="button" role="radio" aria-checked={canhao.quem === 'mestre'} className="lb-seg__option" onClick={() => mudar({ quem: 'mestre' })}>
              {R.QUEM_MESTRE}
            </button>
          </div>
        </div>
      )}
      <OpcoesDoCanhao canhao={canhao} mudar={mudar} />
      <button type="button" className="lb-btn lb-btn--ghost" onClick={voltarAoPadrao}>
        {R.VOLTAR_AO_PADRAO}
      </button>
    </>
  )
}
