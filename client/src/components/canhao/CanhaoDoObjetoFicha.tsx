import { useId } from 'react'
import { ALCANCE_DO_CANHAO, alcanceMinimoDaFicha, canhaoLigado, canhaoPadraoDaPeca, DANO_DO_CANHAO, MODELO_DO_CANHAO, MODELOS_DO_CANHAO, resolverCanhao } from '../../regras/canhao'
import { useCanhaoStore } from '../../stores/canhaoStore'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../../types/mapa/objetos'
import { Toggle } from '../Toggle'
import { OpcoesDoCanhao } from './OpcoesDoCanhao'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * "CANHÃO QUE ATIRA" na ficha do objeto-canhão (ideia 18). Liga e desliga sem perder os números (salvo no mapa, com
 * Ctrl+Z). Ligado: a especialidade, o alcance, o dano de cada bala, o tremor, o lado e quem usa; e o "Pegar o canhão",
 * que põe a mira no mapa. O dano nunca sai sozinho: o tiro abre a carta e o mestre aplica.
 */
export function CanhaoDoObjetoFicha({ prop }: { prop: Prop }) {
  const ids = useId()
  const darCanhaoAPeca = useMapStore((s) => s.darCanhaoAPeca)
  const pegado = useCanhaoStore((s) => s.pegado === prop.id)
  const quem = useCanhaoStore((s) => s.quemUsa.find((q) => q.peca === prop.id)?.nome)
  const ligado = canhaoLigado(prop)
  const atual: CanhaoDoObjeto = prop.canhao ?? canhaoPadraoDaPeca(prop.mobilia)
  const resolvido = resolverCanhao(atual)
  const modelo = MODELO_DO_CANHAO[atual.modelo]
  const mudar = (troca: Partial<CanhaoDoObjeto>, arrasto?: string) => darCanhaoAPeca(prop.id, { ...atual, ...troca }, arrasto)
  const trocarLigado = (liga: boolean) => {
    const { desligado: _d, ...resto } = atual
    darCanhaoAPeca(prop.id, liga ? resto : { ...resto, desligado: true })
    if (!liga && pegado) useCanhaoStore.getState().largar()
  }
  // O alcance, o dano e o tremor são do modelo; o resto (a recarga, a munição, de quem é) continua.
  const trocarModelo = (novo: ModeloDoCanhao) => {
    const { alcance: _a, dano: _b, tremor: _c, ...resto } = atual
    darCanhaoAPeca(prop.id, { ...resto, modelo: novo })
  }
  const voltarAoPadrao = () => darCanhaoAPeca(prop.id, { modelo: atual.modelo, lado: atual.lado, quem: atual.quem })
  return (
    <section className="lb-section lb-canhao-ficha">
      <Toggle label={R.ESTE_ATIRA} checked={ligado} describedBy={`${ids}-dica`} onChange={trocarLigado} />
      <p className="lb-field__hint" id={`${ids}-dica`}>
        {R.DICA_DO_CANHAO}
      </p>
      {ligado && (
        <>
          {quem === undefined ? (
            <button
              type="button"
              className="lb-btn lb-btn--primary lb-canhao-ficha__pegar"
              aria-pressed={pegado}
              onClick={() => (pegado ? useCanhaoStore.getState().largar() : useCanhaoStore.getState().pegar(prop.id))}
            >
              {pegado ? R.LARGAR : R.PEGAR}
              {pegado && <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>}
            </button>
          ) : (
            <div className="lb-canhao-ficha__quem">
              <span role="status">{R.comQuem(quem)}</span>
              <button type="button" className="lb-btn lb-btn--compact" aria-label={R.TIRAR_DO_CANHAO(quem)} onClick={() => useCanhaoStore.getState().tirar(prop.id)}>
                {R.TIRAR}
              </button>
            </div>
          )}
          <div className="lb-field">
            <span className="lb-label" id={`${ids}-modelo`}>
              {R.ESPECIALIDADE}
            </span>
            <div className="lb-canhao-ficha__modelos" role="radiogroup" aria-labelledby={`${ids}-modelo`}>
              {MODELOS_DO_CANHAO.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={atual.modelo === m} className="lb-canhao-ficha__modelo" onClick={() => trocarModelo(m)}>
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
              min={alcanceMinimoDaFicha(atual.modelo)}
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
              <button type="button" role="radio" aria-checked={atual.lado === 'grupo'} className="lb-seg__option" onClick={() => mudar({ lado: 'grupo' })}>
                {R.LADO_GRUPO}
              </button>
              <button type="button" role="radio" aria-checked={atual.lado === 'inimigo'} className="lb-seg__option" onClick={() => mudar({ lado: 'inimigo' })}>
                {R.LADO_INIMIGO}
              </button>
            </div>
            {atual.lado === 'inimigo' && <p className="lb-field__hint">{R.DICA_DO_INIMIGO}</p>}
          </div>
          {atual.lado === 'grupo' && (
            <div className="lb-field">
              <span className="lb-label" id={`${ids}-quem`}>
                {R.QUEM_USA}
              </span>
              <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-quem`}>
                <button type="button" role="radio" aria-checked={atual.quem === 'todos'} className="lb-seg__option" onClick={() => mudar({ quem: 'todos' })}>
                  {R.QUEM_TODOS}
                </button>
                <button type="button" role="radio" aria-checked={atual.quem === 'mestre'} className="lb-seg__option" onClick={() => mudar({ quem: 'mestre' })}>
                  {R.QUEM_MESTRE}
                </button>
              </div>
            </div>
          )}
          <OpcoesDoCanhao canhao={atual} mudar={mudar} />
          <button type="button" className="lb-btn lb-btn--ghost" onClick={voltarAoPadrao}>
            {R.VOLTAR_AO_PADRAO}
          </button>
        </>
      )}
    </section>
  )
}
