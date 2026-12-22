import { useId } from 'react'
import type { Faixa } from '../../regras/faixa'
import { FAIXAS_DA_SOMBRA, SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'
import './sombrasDaCena.css'

/** Os textos das sombras moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Sombras',
  chave: 'Sombra macia no chão',
  sobre: 'As paredes e os móveis escurecem o chão em volta do pé, e o topo deles fica limpo. Os jogadores veem igual.',
  desligada: 'Desligado, cada parede e cada móvel fica com a sombra de antes.',
  pe: 'No pé da parede e do móvel',
  largura: 'Largura',
  forca: 'Força',
  semFaixa: 'sem faixa',
} as const

/** De 0,05 em 0,05 casa, e de 5 em 5%: mais fino que isto não se nota no mapa. */
const PASSO = 0.05

const emCasas = (n: number): string => (n === 0 ? TEXTOS.semFaixa : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} casa`)
const emPorCento = (n: number): string => `${Math.round(n * 100)}%`

function Regua(props: { titulo: string; mostra: string; faixa: Faixa; valor: number; aoMudar: (valor: number) => void }) {
  const id = useId()
  return (
    <div className="lb-regua-da-chave">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {props.titulo}
        </label>
        <span className="lb-num">{props.mostra}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={props.faixa.minimo}
        max={props.faixa.maximo}
        step={PASSO}
        value={props.valor}
        aria-valuetext={props.mostra}
        onChange={(event) => props.aoMudar(Number(event.target.value))}
      />
    </div>
  )
}

/**
 * AS SOMBRAS DA CENA (22/12/2026, itens 1 a 4) na página "Esta cena" do Livro: a chave de todas e, ligada, um grupo por
 * assunto. Desligar guarda os números. Cada arrasto de um deslizante é um passo só no desfazer.
 */
export function SombrasDaCena() {
  const salvas = useMapStore((s) => s.map.sombras)
  const mudarSombras = useMapStore((s) => s.mudarSombras)
  const sobreId = useId()
  const peId = useId()
  const ligado = salvas?.ligado === true
  const { pe } = salvas ?? SOMBRAS_PADRAO
  return (
    <div className="lb-field gr-sombras" data-sombras-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={ligado} describedBy={sobreId} onChange={(liga) => mudarSombras({ ligado: liga })} />
      <p id={sobreId} className="lb-field__hint">
        {ligado ? TEXTOS.sobre : TEXTOS.desligada}
      </p>
      {ligado && (
        <div className="gr-sombras__assunto" role="group" aria-labelledby={peId} data-sombra-no-pe="">
          <span id={peId} className="lb-field__title">
            {TEXTOS.pe}
          </span>
          <Regua titulo={TEXTOS.largura} mostra={emCasas(pe.largura)} faixa={FAIXAS_DA_SOMBRA.largura} valor={pe.largura} aoMudar={(largura) => mudarSombras({ pe: { largura } }, 'sombras-pe-largura')} />
          <Regua titulo={TEXTOS.forca} mostra={emPorCento(pe.forca)} faixa={FAIXAS_DA_SOMBRA.forca} valor={pe.forca} aoMudar={(forca) => mudarSombras({ pe: { forca } }, 'sombras-pe-forca')} />
        </div>
      )}
    </div>
  )
}
