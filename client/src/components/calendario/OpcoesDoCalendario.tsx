import { useId, useState } from 'react'
import type { AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { FORCA_DA_LUA } from '../../regras/calendario/leitor'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { Toggle } from '../Toggle'
import { EditorDoCalendario } from './EditorDoCalendario'

const PASSO_DA_LUA_PCT = 5

type Chave = 'mudaALuz' | 'dataParaTodos' | 'horaParaTodos'

/** Ligada, a chave é `true`; desligada, sai do arquivo. */
function comChave(calendario: CalendarioDaCampanha, chave: Chave, ligada: boolean): CalendarioDaCampanha {
  const { [chave]: _antes, ...resto } = calendario
  return ligada ? { ...resto, [chave]: true } : resto
}

export interface OpcoesDoCalendarioProps {
  agenda: AgendaDaCampanha
  calendario: CalendarioDaCampanha
  onChange(agenda: AgendaDaCampanha): void
}

/** O que o calendário faz na mesa: a luz, o claro da lua e o que os jogadores leem. E a porta do editor. */
export function OpcoesDoCalendario({ agenda, calendario, onChange }: OpcoesDoCalendarioProps) {
  const luzId = useId()
  const dataId = useId()
  const [editando, setEditando] = useState(false)
  const guardar = (novo: CalendarioDaCampanha) => onChange({ ...agenda, calendario: novo })
  const claro = Math.round((calendario.forcaDaLua ?? FORCA_DA_LUA.padrao) * 100)
  return (
    <div className="lb-cal-opcoes">
      <div className="lb-field">
        <Toggle label="A hora muda a luz e o sol" checked={calendario.mudaALuz === true} describedBy={luzId} onChange={(ligada) => guardar(comChave(calendario, 'mudaALuz', ligada))} />
        <p id={luzId} className="lb-field__hint">
          Só nas cenas externas. As interiores e as de período fixo não mudam.
        </p>
      </div>
      {calendario.mudaALuz === true && calendario.luas.length > 0 && (
        <label className="lb-cal-opcoes__claro">
          <span>Claro da lua</span>
          <input type="range" min={0} max={100} step={PASSO_DA_LUA_PCT} value={claro} onChange={(evento) => guardar({ ...calendario, forcaDaLua: Number(evento.target.value) / 100 })} />
          <output>{claro}%</output>
        </label>
      )}
      <div className="lb-field">
        <Toggle label="Mostrar a data aos jogadores" checked={calendario.dataParaTodos === true} describedBy={dataId} onChange={(ligada) => guardar(comChave(calendario, 'dataParaTodos', ligada))} />
        <p id={dataId} className="lb-field__hint">
          Eles leem a data, a estação e as luas. Os eventos continuam só seus.
        </p>
      </div>
      {calendario.dataParaTodos === true && (
        <Toggle label="Mostrar também a hora" checked={calendario.horaParaTodos === true} onChange={(ligada) => guardar(comChave(calendario, 'horaParaTodos', ligada))} />
      )}
      <button type="button" className="lb-btn" onClick={() => setEditando(true)}>
        Editar calendário…
      </button>
      <EditorDoCalendario
        aberto={editando}
        calendario={calendario}
        diaDaMesa={agenda.agora.dia}
        onFechar={() => setEditando(false)}
        onGuardar={(novo) => {
          setEditando(false)
          guardar(novo)
        }}
        onApagar={() => {
          setEditando(false)
          const { calendario: _antes, ...semCalendario } = agenda
          onChange(semCalendario)
        }}
      />
    </div>
  )
}
