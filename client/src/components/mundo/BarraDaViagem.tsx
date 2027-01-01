import { useMemo } from 'react'
import { MODOS } from '../../regras/mundo/caminhos'
import { KM_POR_DIA_MAXIMO } from '../../regras/mundo/leitura'
import { ORDEM_DOS_MODOS, type PlanoDeViagem, emDias, emKm, kmDoPlano } from '../../regras/mundo/viagem'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { veiculosDaCampanha, viajantesDe } from '../../stores/mundo/veiculosDaCampanha'
import { Botao } from '../grimorio/Botao'
import { BotaoDeIcone, CampoQueConfirma } from './pecas'

/** Com que ficha da campanha eles vão, quanto ela anda por dia e quem está a bordo. Só no jeito de viajar que alguma delas tem. */
function ComQual({ plano, parado }: { plano: PlanoDeViagem; parado: boolean }) {
  const map = useMapStore((s) => s.map), cache = useAdventureStore((s) => s.cache), palco = useTelaDoMundo((s) => s.palco)
  // As cenas de fundo entram pelo `cache`: a ficha que mudou numa delas aparece aqui na hora.
  const veiculos = useMemo(() => veiculosDaCampanha({ ...useAdventureStore.getState(), cache }, map).filter((v) => v.modo === plano.modo), [map, cache, plano.modo])
  const { veiculo } = plano, escolhido = veiculo && veiculos.find((v) => v.ficha === veiculo.ficha), viajam = escolhido ? viajantesDe(escolhido, map) : []
  if (veiculos.length === 0 || !map.mundo) return null
  const porKm = (texto: string): void => {
    const km = Math.round(Number(texto.replace(',', '.')))
    if (!veiculo || !(km >= 1 && km <= KM_POR_DIA_MAXIMO)) { palco?.recado(`A velocidade é um número de 1 a ${KM_POR_DIA_MAXIMO} km por dia.`, true); return }
    useMapStore.getState().mudarMundo((c) => ({ ...c, ritmoDosVeiculos: { ...c.ritmoDosVeiculos, [veiculo.ficha]: km } }))
  }
  return (
    <div className="lb-mundo-viagem__veiculo">
      <label>
        Com qual?
        <select className="gr-entrada" value={veiculo?.ficha ?? ''} disabled={parado} onChange={(e) => palco?.escolherVeiculo(e.currentTarget.value || null)}>
          <option value="">Um qualquer</option>
          {veiculos.map((v) => <option key={v.ficha} value={v.ficha} disabled={v.caido}>{`${v.nome} (${v.caido ? 'destruído, não viaja' : v.cena})`}</option>)}
        </select>
      </label>
      {veiculo && <label><CampoQueConfirma nome={`Quantos km ${veiculo.nome} anda por dia`} valor={String(kmDoPlano(map.mundo, plano))} maximo={4} aoGravar={porKm} /> km por dia</label>}
      {escolhido && <span>{viajam.length ? `A bordo: ${viajam.map((t) => t.name).join(', ')}` : 'Ninguém a bordo.'}</span>}
    </div>
  )
}

/** A viagem que se planeja: cada jeito com os dias dele, ou a frase de por que não dá, e andar um dia ou até o fim. */
export function BarraDaViagem() {
  const plano = useTelaDoMundo((s) => s.plano), palco = useTelaDoMundo((s) => s.palco), andando = useTelaDoMundo((s) => s.passeio !== null), verComo = useTelaDoMundo((s) => s.verComo), cena = useMapStore((s) => s.map.mundo)
  const agora = plano?.caminhos[plano.modo]
  if (!plano || !palco || !agora || !cena || verComo) return null
  const porQue = [...new Set(ORDEM_DOS_MODOS.flatMap((m) => plano.porQue?.[m] ?? []))]
  return (
    <div className="lb-panel lb-mundo-viagem" role="group" aria-label="Viagem do grupo">
      <p><strong>{plano.alvo.nome ?? 'Viagem'}</strong> a {emKm(agora.km)}</p>
      <div className="gr-seg" role="radiogroup" aria-label="Como viajar">
        {ORDEM_DOS_MODOS.map((m) => {
          const c = plano.caminhos[m]
          return (
            <button key={m} type="button" role="radio" className="gr-seg__op" aria-checked={m === plano.modo} disabled={!c || andando} title={c ? emKm(c.km) : plano.porQue?.[m]} onClick={() => palco.trocarModo(m)}>
              {MODOS[m].nome}{c ? `: ${emDias(c.km / kmDoPlano(cena, plano, m))}` : ''}
            </button>
          )
        })}
      </div>
      <div className="lb-mundo-viagem__andar">
        <Botao disabled={andando} onClick={() => palco.andar(1)}>Andar um dia</Botao>
        <Botao variante="primario" disabled={andando} onClick={() => palco.andar()}>Ir até o fim</Botao>
      </div>
      <BotaoDeIcone icone="fechar" nome="Desistir da viagem" parado={andando} aoClicar={palco.desistirDaViagem} />
      <ComQual plano={plano} parado={andando} />
      {porQue.length > 0 && <p className="lb-mundo-viagem__porque">{porQue.join(' ')}</p>}
    </div>
  )
}
