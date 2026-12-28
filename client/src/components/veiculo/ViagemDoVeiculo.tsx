import { useId, useRef } from 'react'
import { ehFundoDaCena, type FamiliaDoFundo, familiaDoFundo } from '../../regras/fundoDaCena'
import { type EscolhasDaViagem, type FrenteDaViagem, type ModoEscolhido, type RitmoDoVeiculo, VIAGEM_DE_FABRICA, viagemDe } from '../../regras/veiculo/viagem'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { useViagemStore } from '../../stores/viagemStore'
import type { Token } from '../../types/map'
import type { LadoDeFora } from '../../types/mapa/vista'
import { writeStoredOpen } from '../CollapsibleSection'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import './viagemDoVeiculo.css'

const MODOS: readonly OpcaoDoSeg<ModoEscolhido>[] = [
  { valor: 'automatico', rotulo: 'Automático' },
  { valor: 'parado', rotulo: 'Parado' },
  { valor: 'devagar', rotulo: 'Devagar' },
  { valor: 'rapido', rotulo: 'Rápido' },
]
const DICA_DO_MODO: Readonly<Record<ModoEscolhido, string>> = {
  automatico: 'Quem está dentro sente quando o veículo anda no mapa de fora. Sem andar por uns segundos, ele para.',
  parado: 'Quem está dentro não sente nada, mesmo com o veículo andando.',
  devagar: 'Vale até você mudar, mesmo com o veículo parado no mapa de fora.',
  rapido: 'Vale até você mudar, mesmo com o veículo parado no mapa de fora.',
}
const FRENTES: readonly OpcaoDoSeg<FrenteDaViagem>[] = [
  { valor: 'direita', rotulo: 'Direita' },
  { valor: 'esquerda', rotulo: 'Esquerda' },
  { valor: 'cima', rotulo: 'Cima' },
  { valor: 'baixo', rotulo: 'Baixo' },
]
const AGORA: Readonly<Record<RitmoDoVeiculo, string>> = { 0: 'parado', 1: 'andando devagar', 2: 'andando rápido' }

type Forca = 'fundo' | 'balanco' | 'som'
const PASSO_DA_FORCA = 5
/** O balanço por jeito de fundo, como se sente; o som, pelo que se ouve. */
const JEITO: Readonly<Record<FamiliaDoFundo, { readonly balanco: string; readonly som: string }>> = {
  agua: { balanco: 'longo e lento, como no mar', som: 'as ondas, o casco e o motor' },
  ar: { balanco: 'longo e lento, como no voo', som: 'o vento e a turbina' },
  trilhos: { balanco: 'curto, como no trilho', som: 'as rodas e a batida do trilho' },
  tunel: { balanco: 'curto, como no trilho', som: 'as rodas, abafadas pelo túnel' },
  terra: { balanco: 'curto, como na estrada', som: 'o motor baixo e o chão passando' },
}

/** Uma força que se liga e se desliga. Desligada, a barra sai; religada, volta onde estava. */
function ForcaDaViagem({ rotulo, dica, valor, deFabrica, onChange }: { rotulo: string; dica: string; valor: number; deFabrica: number; onChange: (valor: number, juntar: boolean) => void }) {
  const dicaId = useId()
  const ultima = useRef(deFabrica)
  const ligar = (liga: boolean) => {
    if (!liga) ultima.current = valor
    onChange(liga ? ultima.current : 0, false)
  }
  return (
    <div className="lb-viagem__forca">
      <Toggle label={rotulo} checked={valor > 0} describedBy={dicaId} onChange={ligar} />
      {valor > 0 && (
        <div className="lb-viagem__barra">
          <input className="lb-range" type="range" min={PASSO_DA_FORCA} max={100} step={PASSO_DA_FORCA} value={valor} aria-label={`Força: ${rotulo}`} onChange={(e) => onChange(Number(e.target.value), true)} />
          <output>{valor}%</output>
        </div>
      )}
      <p className="lb-viagem__dica" id={dicaId}>{dica}</p>
    </div>
  )
}

interface ViagemDoVeiculoProps {
  token: Token
  /** O fundo escolhido na cena de dentro. */
  fundo: LadoDeFora | undefined
  irParaDentro: () => void
}

/**
 * A VIAGEM (27/12/2026, `regras/veiculo/viagem.ts`): o que quem está dentro sente quando o veículo anda. No automático segue
 * os passos dele no mapa de fora; o mestre também pode mandar. Os jogadores não recebem nada daqui antes de ele andar.
 */
export function ViagemDoVeiculo({ token, fundo, irParaDentro }: ViagemDoVeiculoProps) {
  const agora = useViagemStore((s) => s.ritmos.get(token.id) ?? 0)
  const { modo, frente, ...forcas } = viagemDe(token.veiculo?.viagem)
  const mudar = (mudanca: Partial<EscolhasDaViagem>, juntar?: string) => useMapStore.getState().mudarViagem(token.id, mudanca, juntar)
  const doFundo = fundo !== undefined && fundo.desligado !== true ? fundo.paisagem : undefined
  const corre = doFundo !== undefined && ehFundoDaCena(doFundo)
  const jeito = JEITO[familiaDoFundo(doFundo)]
  const emPe = frente === 'cima' || frente === 'baixo'
  const forca = (qual: Forca, rotulo: string, dica: string) => (
    <ForcaDaViagem rotulo={rotulo} dica={dica} valor={forcas[qual]} deFabrica={VIAGEM_DE_FABRICA[qual]} onChange={(valor, juntar) => mudar({ [qual]: valor }, juntar ? `viagem:${qual}:${token.id}` : undefined)} />
  )
  const escolherOFundo = () => {
    irParaDentro()
    writeStoredOpen('fundo-da-cena', true)
    useLivroDoMestreStore.getState().abrirPagina('cena')
  }
  return (
    <div className="lb-viagem">
      <CampoSeg rotulo="Viagem" opcoes={MODOS} valor={modo} onChange={(novo) => mudar({ modo: novo })} />
      <p className="lb-viagem__agora" role="status">Agora: <strong>{AGORA[agora]}</strong></p>
      <p className="lb-viagem__dica">{DICA_DO_MODO[modo]}</p>
      {modo !== 'parado' && (
        <>
          {corre ? (
            forca('fundo', 'Fundo correndo', 'O fundo da cena de dentro passa da frente para trás.')
          ) : (
            <div className="lb-viagem__forca">
              <p className="lb-viagem__dica">{doFundo === undefined ? 'A cena de dentro está sem fundo, então nada passa lá fora.' : 'As vistas do alto não correm. Escolha outro fundo para vê-lo passar.'}</p>
              <button type="button" className="lb-btn lb-btn--compact" onClick={escolherOFundo}>
                Escolher o fundo
              </button>
            </div>
          )}
          {corre && forcas.fundo > 0 && (
            <div className="lb-viagem__forca">
              <CampoSeg rotulo="Frente no mapa de dentro" opcoes={FRENTES} valor={frente} onChange={(nova) => mudar({ frente: nova })} />
              {emPe && <p className="lb-viagem__dica">Com trilho, rua ou ponte, desenhe o veículo deitado: parado, esse fundo está sempre deitado.</p>}
            </div>
          )}
          {forca('balanco', 'Balanço', `A tela dos jogadores balança de leve: ${jeito.balanco}. Para na batalha e para quem pede menos movimento.`)}
          {forca('som', 'Som', `Baixinho: ${jeito.som}. Segue os "Efeitos de sala" de cada um.`)}
        </>
      )}
    </div>
  )
}
