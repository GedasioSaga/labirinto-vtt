import { MODOS } from '../../regras/mundo/caminhos'
import { ORDEM_DOS_MODOS, emDias, emKm } from '../../regras/mundo/viagem'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { Botao } from '../grimorio/Botao'
import { BotaoDeIcone } from './pecas'

/** A viagem que se planeja: os quatro jeitos com os dias de cada um, e andar um dia ou até o fim. */
export function BarraDaViagem() {
  const plano = useTelaDoMundo((s) => s.plano), palco = useTelaDoMundo((s) => s.palco), andando = useTelaDoMundo((s) => s.passeio !== null), verComo = useTelaDoMundo((s) => s.verComo)
  const agora = plano?.caminhos[plano.modo]
  if (!plano || !palco || !agora || verComo) return null
  return (
    <div className="lb-panel lb-mundo-viagem" role="group" aria-label="Viagem do grupo">
      <p><strong>{plano.alvo.nome ?? 'Viagem'}</strong> a {emKm(agora.km)}</p>
      <div className="gr-seg" role="radiogroup" aria-label="Como viajar">
        {ORDEM_DOS_MODOS.map((m) => {
          const c = plano.caminhos[m]
          return (
            <button key={m} type="button" role="radio" className="gr-seg__op" aria-checked={m === plano.modo} disabled={!c || andando} title={c ? emKm(c.km) : 'Não há caminho assim'} onClick={() => palco.trocarModo(m)}>
              {MODOS[m].nome}{c ? `: ${emDias(c.dias)}` : ''}
            </button>
          )
        })}
      </div>
      <Botao disabled={andando} onClick={() => palco.andar(1)}>Andar um dia</Botao>
      <Botao variante="primario" disabled={andando} onClick={() => palco.andar()}>Ir até o fim</Botao>
      <BotaoDeIcone icone="fechar" nome="Desistir da viagem" parado={andando} aoClicar={palco.desistirDaViagem} />
    </div>
  )
}
