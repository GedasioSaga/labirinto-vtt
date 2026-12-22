import type { ReactNode } from 'react'
import { minutoDoMomento, momentoNoMinuto, type MomentoDaMesa } from '../../lib/agendaDaCampanha'
import { estacaoDoDia, solDoDia, textoDaData } from '../../regras/calendario/data'
import { diasAteACheia, faseDaLua } from '../../regras/calendario/luas'
import { maisMinutos, proximoAmanhecer, proximoAnoitecer, proximoMeioDia } from '../../regras/calendario/saltos'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { DesenhoDaLua } from './DesenhoDaLua'
import { HoraNoCeu } from './HoraNoCeu'

const HORA_MIN = 60
const DEZ_MIN = 10

/** "cheia hoje", "cheia amanhã", "cheia em 5 dias". */
function quandoACheia(faltam: number): string {
  if (faltam === 0) return 'cheia hoje'
  return faltam === 1 ? 'cheia amanhã' : `cheia em ${faltam} dias`
}

export interface DataDaMesaProps {
  agora: MomentoDaMesa
  calendario: CalendarioDaCampanha
  /** A hora andou (ou voltou) dentro do relógio. */
  onAndar(momento: MomentoDaMesa): void
  onDiaSeguinte(): void
  /** O Desfazer da Agenda, embaixo dos saltos: é ali que se erra a hora. */
  desfazer: ReactNode
}

/** A DATA E A HORA DA MESA, no alto da Agenda com calendário: a data por extenso, a estação, o céu do dia, os saltos e as luas. */
export function DataDaMesa({ agora, calendario, onAndar, onDiaSeguinte, desfazer }: DataDaMesaProps) {
  const estacao = estacaoDoDia(calendario, agora.dia)
  const { nascer, por } = solDoDia(calendario, agora.dia)
  return (
    <div className="lb-data">
      <p className="lb-data__texto" aria-live="polite">
        {textoDaData(calendario, agora.dia)}
      </p>
      {estacao !== null && (
        <p className="lb-data__estacao">
          <span className="lb-data__cor" style={{ background: estacao.cor }} />
          {estacao.nome}
        </p>
      )}
      <HoraNoCeu minuto={minutoDoMomento(agora)} nascer={nascer} por={por} onHora={(minuto) => onAndar(momentoNoMinuto(agora.dia, minuto))} />
      <div className="lb-data__saltos">
        <button type="button" className="lb-btn" onClick={() => onAndar(maisMinutos(agora, DEZ_MIN))}>
          +10 min
        </button>
        <button type="button" className="lb-btn" onClick={() => onAndar(maisMinutos(agora, HORA_MIN))}>
          +1 h
        </button>
        <button type="button" className="lb-btn" title="O dia seguinte, na mesma hora do relógio" onClick={onDiaSeguinte}>
          +1 dia
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" title="O próximo nascer do sol" onClick={() => onAndar(proximoAmanhecer(calendario, agora))}>
          Amanhecer
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" title="O próximo meio-dia" onClick={() => onAndar(proximoMeioDia(agora))}>
          Meio-dia
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" title="O próximo pôr do sol" onClick={() => onAndar(proximoAnoitecer(calendario, agora))}>
          Anoitecer
        </button>
      </div>
      {desfazer}
      {calendario.luas.length > 0 && (
        <ul className="lb-data__luas" aria-label="Luas">
          {calendario.luas.map((lua) => {
            const { nome } = faseDaLua(lua, agora.dia)
            return (
              <li key={lua.id}>
                <DesenhoDaLua className="lb-data__lua" fase={nome} cor={lua.cor} />
                <span>
                  <b>{lua.nome}</b> {nome.toLowerCase()}
                  {nome !== 'Cheia' && <span className="lb-data__cheia"> · {quandoACheia(diasAteACheia(lua, agora.dia))}</span>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
