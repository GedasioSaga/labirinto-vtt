/**
 * UMA LINHA DA LISTA "AO ACIONAR" (automação dos acionáveis, fatia d1; plano §4, "Mudar com 1 clique, na linha do
 * evento"): o interruptor desliga sem apagar, o verbo é um botão que alterna (Fechar ↔ Abrir), o número tem − e +, e
 * o "⋯" abre o raro: depois de N s, só se, uma vez só e tirar. Cada mudança é um passo do Ctrl+Z (`fatiaDaAutomacao`).
 */
import { useId, useState } from 'react'
import { ATE_DA_ENCHENTE, ATRASO_S, RODADAS_DA_ESTEIRA, SEGUNDOS_DO_RELOGIO } from '../../regras/automacao/limites'
import { comMaiuscula, tempoNaFrase, verboSeguinte } from '../../regras/automacao/frases'
import { limitarNaFaixa, type Faixa } from '../../regras/faixa'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { EfeitoDaAutomacao } from '../../types/map'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import { IconeDoLivro } from '../livro/icones'
import { Toggle } from '../Toggle'
import { CamposDeFora } from './CamposDeFora'
import type { NomesDaFicha } from './nomesDeFora'
import * as R from './rotulosDoAoAcionar'

/** Quanto o − e o + andam em cada número. */
const PASSO_DO_RELOGIO_S = 60
const PASSO_DO_ATE = 10
const PASSO_DO_ATRASO_S = 5

interface NumeroProps {
  rotulo: string
  valor: number
  faixa: Faixa
  passo: number
  mostrar: (valor: number) => string
  onChange: (valor: number) => void
}

/** Um número com − e +, preso à faixa da regra. */
export function NumeroComPassos({ rotulo, valor, faixa, passo, mostrar, onChange }: NumeroProps) {
  const ir = (delta: number) => onChange(limitarNaFaixa(valor + delta, faixa))
  return (
    <span className="lb-ao-acionar__numero" role="group" aria-label={rotulo}>
      <button type="button" className="gr-bt" aria-label={`${R.MENOS}: ${rotulo}`} disabled={valor <= faixa.minimo} onClick={() => ir(-passo)}>
        −
      </button>
      <output aria-live="polite">{mostrar(valor)}</output>
      <button type="button" className="gr-bt" aria-label={`${R.MAIS}: ${rotulo}`} disabled={valor >= faixa.maximo} onClick={() => ir(passo)}>
        +
      </button>
    </span>
  )
}

/** O número que a linha mostra, quando o tipo tem um (o tempo do relógio, o "até onde" da cheia, as rodadas da esteira). */
function NumeroDoEfeito({ efeito, trocar }: { efeito: EfeitoDaAutomacao; trocar: (novo: EfeitoDaAutomacao, juntar?: string) => void }) {
  if (efeito.tipo === 'relogio' && efeito.valor === 'somar') {
    return <NumeroComPassos rotulo="Tempo" valor={efeito.segundos ?? SEGUNDOS_DO_RELOGIO.padrao} faixa={SEGUNDOS_DO_RELOGIO} passo={PASSO_DO_RELOGIO_S} mostrar={(s) => `${s < 0 ? '−' : '+'}${tempoNaFrase(s)}`} onChange={(segundos) => trocar({ ...efeito, segundos })} />
  }
  if (efeito.tipo === 'enchente' && efeito.valor === 'comecar') {
    return <NumeroComPassos rotulo="Até onde" valor={efeito.ate ?? ATE_DA_ENCHENTE.padrao} faixa={ATE_DA_ENCHENTE} passo={PASSO_DO_ATE} mostrar={(n) => `${n}%`} onChange={(ate) => trocar({ ...efeito, ate })} />
  }
  if (efeito.tipo === 'esteira') {
    return <NumeroComPassos rotulo="Rodadas" valor={efeito.rodadas} faixa={RODADAS_DA_ESTEIRA} passo={1} mostrar={(n) => `${n}×`} onChange={(rodadas) => trocar({ ...efeito, rodadas })} />
  }
  return null
}

export interface LinhaDoEfeitoProps {
  acionavel: AcionavelDoMapa
  indice: number
  efeito: EfeitoDaAutomacao
  /** O verbo e o resto da frase, já com o nome do alvo. */
  verbo: string
  resto: string
  /** O verbo que o botão põe no lugar, como se fala deste alvo; vazio = o evento não troca de verbo. */
  proximo: string
  estados: readonly EstadoDoMundo[]
  /** Fatia d2: os estados e os relógios pelo nome, para os campos dos eventos de fora do mapa. */
  nomes: NomesDaFicha
}

/** Os eventos que não se apontam no mapa ganham campos embaixo da linha (fatia d2). */
const TIPOS_DE_FORA: ReadonlySet<EfeitoDaAutomacao['tipo']> = new Set(['estado', 'relogio', 'avisar'])

export function LinhaDoEfeito({ acionavel, indice, efeito, verbo, resto, proximo, estados, nomes }: LinhaDoEfeitoProps) {
  const ids = useId()
  const [aberta, setAberta] = useState(false)
  const store = useMapStore.getState
  const trocar = (novo: EfeitoDaAutomacao, juntar?: string) => store().trocarEfeito(acionavel, indice, novo, juntar)
  const seguinte = verboSeguinte(efeito)
  const proximoVerbo = comMaiuscula(proximo)
  const Verbo = comMaiuscula(verbo)
  const frase = `${Verbo} ${resto}`
  const estadoDoSoSe = efeito.soSe === undefined ? undefined : estados.find((e) => e.id === efeito.soSe?.estadoId)
  return (
    <li className="lb-ao-acionar__efeito" data-desligado={efeito.ligado ? undefined : ''}>
      <input type="checkbox" className="lb-ao-acionar__liga" checked={efeito.ligado} aria-label={`${R.LIGADO}: ${frase}`} onChange={(e) => store().ligarEfeito(acionavel, indice, e.target.checked)} />
      <span className="lb-ao-acionar__texto">
        {seguinte === null ? (
          <b>{Verbo}</b>
        ) : (
          <button type="button" className="lb-ao-acionar__verbo" aria-label={R.nomeDoVerbo(Verbo, proximoVerbo)} title={R.nomeDoVerbo(Verbo, proximoVerbo)} onClick={() => trocar(seguinte)}>
            {Verbo}
          </button>
        )}{' '}
        {resto}
        {efeito.atrasoS !== undefined && efeito.atrasoS > 0 && <small> · {`depois de ${efeito.atrasoS} s`}</small>}
        {efeito.umaVezSo === true && <small> · {R.UMA_VEZ_SO.toLowerCase()}</small>}
      </span>
      <span className="lb-ao-acionar__lado">
        <NumeroDoEfeito efeito={efeito} trocar={(novo) => trocar(novo, `efeito:${acionavel.id}:${indice}:numero`)} />
        <button type="button" className="gr-bt gr-bt--fantasma" aria-expanded={aberta} aria-controls={`${ids}-raro`} aria-label={`${R.MAIS_DO_EVENTO}: ${frase}`} onClick={() => setAberta((a) => !a)}>
          <IconeDoLivro nome="reticencias" />
        </button>
      </span>
      {TIPOS_DE_FORA.has(efeito.tipo) && (
        <div className="lb-ao-acionar__fora">
          <CamposDeFora acionavel={acionavel} efeito={efeito} nomes={nomes} trocar={trocar} />
        </div>
      )}
      {aberta && (
        <div className="lb-ao-acionar__raro" id={`${ids}-raro`}>
          <div className="lb-ao-acionar__linha">
            <span className="lb-label">{R.DEPOIS_DE}</span>
            <NumeroComPassos
              rotulo={R.DEPOIS_DE}
              valor={efeito.atrasoS ?? 0}
              faixa={ATRASO_S}
              passo={PASSO_DO_ATRASO_S}
              mostrar={(s) => (s === 0 ? R.NA_HORA : `${s} s`)}
              onChange={(s) => {
                const { atrasoS: _antes, ...sem } = efeito
                trocar(s === 0 ? (sem as EfeitoDaAutomacao) : { ...efeito, atrasoS: s }, `efeito:${acionavel.id}:${indice}:atraso`)
              }}
            />
          </div>
          {estados.length > 0 && (
            <div className="lb-ao-acionar__linha">
              <label className="lb-label" htmlFor={`${ids}-so-se`}>
                {R.SO_SE}
              </label>
              <select
                id={`${ids}-so-se`}
                className="gr-entrada"
                value={estadoDoSoSe?.id ?? ''}
                onChange={(e) => {
                  const escolhido = estados.find((s) => s.id === e.target.value)
                  const { soSe: _antes, ...sem } = efeito
                  trocar(escolhido === undefined ? (sem as EfeitoDaAutomacao) : { ...efeito, soSe: { estadoId: escolhido.id, valor: escolhido.valores[0] ?? escolhido.atual } })
                }}
              >
                <option value="">{R.SEMPRE}</option>
                {estados.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
              {estadoDoSoSe !== undefined && efeito.soSe !== undefined && (
                <select className="gr-entrada" aria-label={`${R.VALOR}: ${estadoDoSoSe.nome}`} value={efeito.soSe.valor} onChange={(e) => trocar({ ...efeito, soSe: { estadoId: estadoDoSoSe.id, valor: e.target.value } })}>
                  {estadoDoSoSe.valores.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          <Toggle
            label={R.UMA_VEZ_SO}
            checked={efeito.umaVezSo === true}
            onChange={(liga) => {
              const { umaVezSo: _antes, ...sem } = efeito
              trocar(liga ? { ...efeito, umaVezSo: true } : (sem as EfeitoDaAutomacao))
            }}
          />
          <button type="button" className="gr-bt gr-bt--fantasma" onClick={() => store().tirarEfeito(acionavel, indice)}>
            <IconeDoLivro nome="lixo" /> {R.TIRAR}
          </button>
        </div>
      )}
    </li>
  )
}
