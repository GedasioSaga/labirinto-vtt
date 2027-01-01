import { useId } from 'react'
import type { GasPintado, RespostaProntaDoGas } from '../types/mapa/gas'
import { COR_PADRAO_DO_GAS, DANO_DO_GAS, PINCEL_DO_GAS, quantasCasas, respostaDoGas } from '../regras/gas'
import { limitarNaFaixa } from '../regras/faixa'
import { LISTA_DA_FABRICA } from '../lib/condicoes/fabrica'
import { CORES_DO_AMBIENTE } from '../lib/corDoAmbiente'
import { useManchaEscolhida } from '../stores/manchaEscolhida'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDoGas } from '../stores/ferramentaDoGas'
import { useFormaDasFerramentas } from '../stores/formaDasFerramentas'
import { EscolhaDeCorDoAmbiente } from './EscolhaDeCorDoAmbiente'
import { BotaoQuePergunta } from './vida/BotaoQuePergunta'
import { FazerCom } from './formaDoTraco/FazerCom'
import { BotaoEscolherMancha, DICA_DO_ESCOLHER } from './manchas/BotaoEscolherMancha'
import { TOOL_HINTS } from './labels'
import { Toggle } from './Toggle'

/** As condições negativas da lista de fábrica, na ordem dela: o que o gás pode pôr na ficha. */
const CONDICOES_NEGATIVAS = LISTA_DA_FABRICA.filter((c) => c.tipo === 'negativa')

function nomeDaCor(cor: string): string {
  if (cor === COR_PADRAO_DO_GAS) return 'Gás'
  return `Gás ${CORES_DO_AMBIENTE.find((c) => c.cor === cor)?.nome.toLowerCase() ?? cor}`
}

/** A resposta pronta de um gás: liga e desliga, e guarda o dano e a condição mesmo desligada. */
function RespostaPronta({ gas }: { gas: GasPintado }) {
  const danoId = useId()
  const condicaoId = useId()
  const mudarGas = useMapStore((s) => s.mudarGas)
  const resposta = respostaDoGas(gas.resposta)
  const mudar = (parcial: Partial<RespostaProntaDoGas>, juntar?: string) => mudarGas(gas.id, { resposta: { ...resposta, ...parcial } }, juntar)
  return (
    <div className="lb-field">
      <Toggle label="Resposta pronta (um clique na pergunta)" checked={resposta.ligada} onChange={(ligada) => mudar({ ligada })} />
      <div className="lb-seg" role="radiogroup" aria-label="O que a resposta pronta faz">
        {(['dano', 'condicao'] as const).map((tipo) => (
          <button key={tipo} type="button" role="radio" aria-checked={resposta.tipo === tipo} className="lb-seg__option" disabled={!resposta.ligada} onClick={() => mudar({ tipo })}>
            {tipo === 'dano' ? 'Dano' : 'Condição'}
          </button>
        ))}
      </div>
      {resposta.tipo === 'dano' ? (
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={danoId}>
            Pontos de dano
          </label>
          <input
            id={danoId}
            className="lb-input"
            type="number"
            min={DANO_DO_GAS.minimo}
            max={DANO_DO_GAS.maximo}
            step={1}
            value={resposta.dano}
            disabled={!resposta.ligada}
            onChange={(event) => {
              if (event.target.value !== '') mudar({ dano: limitarNaFaixa(Number(event.target.value), DANO_DO_GAS) }, `gas-dano:${gas.id}`)
            }}
          />
        </div>
      ) : (
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={condicaoId}>
            Condição
          </label>
          <select id={condicaoId} className="lb-input" value={resposta.condicao} disabled={!resposta.ligada} onChange={(event) => mudar({ condicao: event.target.value })}>
            {CONDICOES_NEGATIVAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

/**
 * Painel da ferramenta GÁS (Perigo › Gás, `pixi/gasNoEditor.ts`): pincel ou
 * Apagar, o tamanho, a cor do próximo gás e, por gás da cena, "Oculto para
 * jogadores" e a resposta pronta (desligada de fábrica: só pergunta). Embaixo,
 * "Tirar todo o gás da cena", com a confirmação de dois cliques.
 */
export function GasControls() {
  const tamanhoId = useId()
  const modo = useFerramentaDoGas((s) => s.modo)
  const tamanho = useFerramentaDoGas((s) => s.tamanho)
  const cor = useFerramentaDoGas((s) => s.cor)
  const forma = useFormaDasFerramentas((s) => s.forma.gas)
  const { escolherModo, escolherTamanho, escolherCor } = useFerramentaDoGas.getState()
  const escolhendo = useManchaEscolhida((s) => s.escolhendo)
  const pintar = (qual: 'pincel' | 'borracha'): void => {
    useManchaEscolhida.setState({ escolhendo: false })
    escolherModo(qual)
  }
  const gas = useMapStore((s) => s.map.gas)
  const piso = useMapStore((s) => s.pisoAtivo)
  const mudarGas = useMapStore((s) => s.mudarGas)
  const tirarTodoOGas = useMapStore((s) => s.tirarTodoOGas)
  const gases = gas === undefined ? [] : gas.gases.filter((g) => g.nuvem === undefined && quantasCasas(gas, g, piso) > 0)
  return (
    <div className="lb-section" data-testid="painel-do-gas">
      <p className="lb-field__hint">{escolhendo ? DICA_DO_ESCOLHER : TOOL_HINTS.gas}</p>
      <div className="lb-seg" role="radiogroup" aria-label="Pincel do gás">
        <BotaoEscolherMancha />
        <button type="button" role="radio" aria-checked={!escolhendo && modo === 'pincel'} className="lb-seg__option" onClick={() => pintar('pincel')}>
          Pintar
        </button>
        <button type="button" role="radio" aria-checked={!escolhendo && modo === 'borracha'} className="lb-seg__option" onClick={() => pintar('borracha')}>
          Apagar
        </button>
      </div>
      {!escolhendo && <FazerCom ferramenta="gas" />}
      {!escolhendo && (forma === 'pincel' || forma === 'linha') && (
        <div className="lb-field">
          <label className="lb-label" htmlFor={tamanhoId}>
            Tamanho do pincel: {tamanho === 1 ? '1 casa' : `${tamanho} casas`}
          </label>
          <input id={tamanhoId} className="lb-range" type="range" min={PINCEL_DO_GAS.minimo} max={PINCEL_DO_GAS.maximo} step={1} value={tamanho} onChange={(event) => escolherTamanho(Number(event.target.value))} />
        </div>
      )}
      <EscolhaDeCorDoAmbiente
        rotulo="Cor do gás"
        cor={cor === COR_PADRAO_DO_GAS ? null : cor}
        semCor="Padrão"
        corDeSempre={COR_PADRAO_DO_GAS}
        onChange={(nova) => escolherCor(nova ?? COR_PADRAO_DO_GAS)}
        dica="Pintar com outra cor é outro gás, com a sua resposta pronta."
      />
      {gases.length > 0 && <h2 className="lb-eyebrow">Gás nesta cena</h2>}
      {gases.map((g) => (
        <div key={g.id} className="lb-field" data-gas-id={g.id}>
          <div className="lb-section__row">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
              <circle cx="7" cy="7" r="5.5" fill={g.cor} stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
            </svg>
            <span className="lb-label">
              {nomeDaCor(g.cor)}
              {g.forca === undefined ? '' : `, com ${Math.round(g.forca * 100)}% da força`}: {gas === undefined ? 0 : quantasCasas(gas, g, piso)} casas
            </span>
          </div>
          <Toggle label="Oculto para jogadores" checked={g.secret === true} onChange={(oculto) => mudarGas(g.id, { secret: oculto })} />
          <RespostaPronta gas={g} />
        </div>
      ))}
      {gas !== undefined && <BotaoQuePergunta rotulo="Tirar todo o gás da cena" pergunta="Tirar mesmo? Clique de novo" onConfirmar={tirarTodoOGas} />}
    </div>
  )
}
