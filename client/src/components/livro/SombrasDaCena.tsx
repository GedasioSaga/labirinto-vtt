import { useId } from 'react'
import { FAIXAS_DA_SOMBRA, SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { useJanelaDoSol } from '../../stores/janelaDoSolStore'
import { useMapStore } from '../../stores/mapStore'
import { Nota } from '../grimorio/Nota'
import { resumoDoSol } from '../sol/textosDoSol'
import { Toggle } from '../Toggle'
import { ReguaDaSombra, emPorCento } from './ReguaDaSombra'
import './sombrasDaCena.css'

/** Os textos das sombras moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Sombras',
  chave: 'Sombra macia no chão',
  sobre: 'As paredes, os telhados, os móveis e os carimbos fazem sombra no chão, e o topo deles fica limpo. Os jogadores veem igual.',
  desligada: 'Desligado, cada parede, móvel e carimbo fica com a sombra de antes.',
  pe: 'No pé da parede e do móvel',
  largura: 'Largura',
  forca: 'Força',
  semFaixa: 'sem faixa',
  sol: 'Sol',
  ondeFicaOSol: 'Fica em Período, na página Grupo.',
  abrirOSol: 'Abrir o sol',
} as const

const emCasas = (n: number): string => (n === 0 ? TEXTOS.semFaixa : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} casa`)

/**
 * AS SOMBRAS DA CENA (22/12/2026, itens 1 a 4) na página "Esta cena" do Livro: a chave de todas e, ligada, a sombra no pé.
 * O sol tem a janela dele desde 24/12/2026 (`components/sol/`): aqui só a linha que o abre. Desligar guarda os números.
 * Cada arrasto de um deslizante é um passo só no desfazer.
 */
export function SombrasDaCena() {
  const salvas = useMapStore((s) => s.map.sombras)
  const mudarSombras = useMapStore((s) => s.mudarSombras)
  const sobreId = useId()
  const peId = useId()
  const solId = useId()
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
        <>
          <div className="gr-sombras__assunto" role="group" aria-labelledby={peId} data-sombra-no-pe="">
            <span id={peId} className="lb-field__title">
              {TEXTOS.pe}
            </span>
            <ReguaDaSombra titulo={TEXTOS.largura} mostra={emCasas(pe.largura)} faixa={FAIXAS_DA_SOMBRA.largura} valor={pe.largura} aoMudar={(largura) => mudarSombras({ pe: { largura } }, 'sombras-pe-largura')} />
            <ReguaDaSombra titulo={TEXTOS.forca} mostra={emPorCento(pe.forca)} faixa={FAIXAS_DA_SOMBRA.forca} valor={pe.forca} aoMudar={(forca) => mudarSombras({ pe: { forca } }, 'sombras-pe-forca')} />
          </div>
          <div className="gr-sombras__assunto" role="group" aria-labelledby={solId}>
            <span id={solId} className="lb-field__title">
              {TEXTOS.sol}
            </span>
            <Nota ir={{ rotulo: TEXTOS.abrirOSol, onClick: (evento) => useJanelaDoSol.getState().abrir(evento.detail === 0) }}>
              {resumoDoSol(salvas)}. {TEXTOS.ondeFicaOSol}
            </Nota>
          </div>
        </>
      )}
    </div>
  )
}
