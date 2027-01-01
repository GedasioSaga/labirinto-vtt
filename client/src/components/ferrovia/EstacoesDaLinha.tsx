import { useEffect, useRef } from 'react'
import { longeDaPonta } from '../../lib/estacoesNosTrilhos'
import { ESPERA_NA_ESTACAO, TETO_DO_NOME_DA_ESTACAO } from '../../regras/ferrovia/estacao'
import { PLATAFORMA, pecasDaEstacao } from '../../regras/ferrovia/plataforma'
import { useFerramentaDosTrilhos } from '../../stores/ferramentaDosTrilhos'
import { useMapStore } from '../../stores/mapStore'
import type { Trilho } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'
import { Toggle } from '../Toggle'
import { Regua } from '../TrilhosControls'
import { armarMudancaDaEstacao, armarNovaEstacao, ondeOTremPara } from './porEstacao'
import './estacoes.css'

/** AS ESTAÇÕES DESTA LINHA (28/12/2026), na ficha dela: pôr uma, o nome da placa, a espera, o lado e a plataforma. */

const nomeNaLista = ({ nome }: Estacao): string => (nome.trim() === '' ? 'Estação sem nome' : nome)

function FichaDaEstacao({ estacao, escondida, naPonta }: { estacao: Estacao; escondida: boolean; naPonta: boolean }) {
  const { mudarEstacao, apagarEstacao } = useMapStore.getState()
  const { id, nome, esperaS, plataforma = PLATAFORMA.fabrica, secret } = estacao
  const ficha = useRef<HTMLDivElement>(null)
  // Aberta pela placa no mapa, ela nasce abaixo da ficha do trem, fora da vista. Com chaves: o navegador novo devolve uma promessa
  // ao rolar, e o React a chamaria como limpeza do efeito, derrubando o editor.
  useEffect(() => {
    ficha.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])
  const comPlataforma = (casas: number): void => {
    const maior = casas > plataforma
    const mudada = { ...estacao, plataforma: casas }
    const nova = maior ? ondeOTremPara(mudada) : mudada
    mudarEstacao(id, () => nova, 'plataforma')
  }
  return (
    <div ref={ficha} className="lb-estacao">
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-estacao-nome">
          Nome
        </label>
        <input id="lb-estacao-nome" className="lb-input" type="text" maxLength={TETO_DO_NOME_DA_ESTACAO} value={nome} placeholder="Central" aria-describedby="lb-estacao-nome-dica" onChange={(e) => mudarEstacao(id, (de) => ({ ...de, nome: e.target.value }), 'nome')} />
        <p className="lb-field__hint" id="lb-estacao-nome-dica">
          Os jogadores leem na placa.
        </p>
      </div>
      <Regua id="lb-estacao-espera" rotulo="Tempo parado" valor={esperaS} min={ESPERA_NA_ESTACAO.minima} max={ESPERA_NA_ESTACAO.maxima} passo={1} texto={`${esperaS} s`} onChange={(valor) => mudarEstacao(id, (de) => ({ ...de, esperaS: valor }), 'espera')} />
      <Toggle label="Desenhar a plataforma" checked={plataforma > 0} onChange={(liga) => mudarEstacao(id, ({ plataforma: _antes, ...resto }) => (liga ? resto : { ...resto, plataforma: 0 }))} />
      {plataforma > 0 && (
        <Regua id="lb-estacao-plataforma" rotulo="Comprimento" valor={plataforma} min={PLATAFORMA.minima} max={PLATAFORMA.maxima} passo={1} texto={`${plataforma} casas`} onChange={comPlataforma} />
      )}
      {naPonta && <p className="lb-field__hint">Perto demais da ponta: a plataforma ou o trem não cabe inteiro aqui. Use Mudar de lugar.</p>}
      <Toggle label="Oculta para jogadores" checked={secret === true} describedBy="lb-estacao-oculta-dica" onChange={(liga) => mudarEstacao(id, ({ secret: _antes, ...resto }) => (liga ? { ...resto, secret: true } : resto))} />
      <p className="lb-field__hint" id="lb-estacao-oculta-dica">
        {secret === true ? 'O trem para nela do mesmo jeito, e isso eles veem.' : 'Os jogadores só conhecem a placa e a plataforma que já viram.'}
      </p>
      {escondida && secret !== true && <p className="lb-field__hint">Ela fica num túnel ou numa linha oculta: os jogadores não a veem, nem entram no trem ali.</p>}
      <div className="lb-estacao__botoes">
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => mudarEstacao(id, (de) => ({ ...de, lado: de.lado === 1 ? -1 : 1 }))}>
          Trocar de lado
        </button>
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => armarMudancaDaEstacao(estacao)}>
          Mudar de lugar
        </button>
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => apagarEstacao(id)}>
          Apagar
        </button>
      </div>
    </div>
  )
}

export function EstacoesDaLinha({ trilho }: { trilho: Trilho }) {
  const map = useMapStore((s) => s.map)
  const { estacoes = [], trilhos, grid } = map
  const aberta = useFerramentaDosTrilhos((s) => s.estacao)
  const setAberta = useFerramentaDosTrilhos((s) => s.abrirEstacao)
  const delas = estacoes.filter((e) => e.trilho === trilho.id).sort((a, b) => a.pos - b.pos)
  if (trilho.tipo === 'mina') {
    return delas.length === 0 ? null : <p className="lb-field__hint">As estações desta linha estão guardadas: na de mina elas não aparecem. Volte o tipo e elas voltam.</p>
  }
  return (
    <div className="lb-field">
      <span className="lb-label">Estações nesta linha</span>
      {delas.map((estacao) => (
        <div key={estacao.id} className="lb-estacoes__item">
          <button type="button" className="lb-btn" aria-expanded={aberta === estacao.id} onClick={() => setAberta(aberta === estacao.id ? null : estacao.id)}>
            {nomeNaLista(estacao)}
          </button>
          {aberta === estacao.id && <FichaDaEstacao estacao={estacao} escondida={pecasDaEstacao(estacao, trilhos, grid)?.escondida === true} naPonta={longeDaPonta(estacao, map) !== null} />}
        </div>
      ))}
      <button type="button" className="lb-btn" onClick={() => armarNovaEstacao(trilho.id, setAberta)}>
        Pôr uma estação
      </button>
      {delas.length > 0 && <p className="lb-field__hint">No mapa, com o Selecionar, arraste a placa ou a plataforma: a estação anda pela linha.</p>}
      {delas.length === 0 && <p className="lb-field__hint">O trem para nela sozinho, espera e segue. No metrô, as portas abrem do lado da plataforma.</p>}
    </div>
  )
}
