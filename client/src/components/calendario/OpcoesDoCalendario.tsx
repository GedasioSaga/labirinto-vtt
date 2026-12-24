import { useId, useState } from 'react'
import { semCalendario, type AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { horaDoSolDaAgenda } from '../../regras/calendario/horaDaSessao'
import { ceuDaCena } from '../../regras/calendario/horaSolar'
import { FORCA_DA_LUA } from '../../regras/calendario/leitor'
import { sombraAndaComAHora } from '../../regras/calendario/sombraDaHora'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { Toggle } from '../Toggle'
import { EditorDoCalendario } from './EditorDoCalendario'

const PASSO_DA_LUA_PCT = 5

type Chave = 'mudaALuz' | 'dataParaTodos' | 'horaParaTodos'

/** O que o botão Desfazer diz de cada chave. */
const NOME_DA_CHAVE: Readonly<Record<Chave, string>> = { mudaALuz: 'a luz pela hora', dataParaTodos: 'a data aos jogadores', horaParaTodos: 'a hora aos jogadores' }

/** Ligada, a chave é `true`; desligada, sai do arquivo. */
function comChave(calendario: CalendarioDaCampanha, chave: Chave, ligada: boolean): CalendarioDaCampanha {
  const { [chave]: _antes, ...resto } = calendario
  return ligada ? { ...resto, [chave]: true } : resto
}

export interface OpcoesDoCalendarioProps {
  agenda: AgendaDaCampanha
  calendario: CalendarioDaCampanha
  /** `rotulo` é o que o Desfazer diz; as mudanças seguidas do mesmo `arrasto` são um passo só. */
  onGravar(agenda: AgendaDaCampanha, rotulo: string, arrasto?: string): void
}

/** O que a hora faz nesta cena; `null` = a chave está desligada e não há o que dizer. */
function fraseDaCena(agenda: AgendaDaCampanha, map: MapData): string | null {
  const sol = horaDoSolDaAgenda(agenda)
  if (sol === null) return null
  if (map.periodoFixo !== undefined) return 'Esta cena fica sempre no mesmo período, e a hora não muda nada nela. Para mudar, aperte Seguir o Período no botão Luz da barra.'
  if (ceuDaCena(map, sol) === null) return 'Esta cena é interior, sempre de dia, e a hora não muda nada nela. Para mudar, ligue Cena externa: aba Grupo, em Período.'
  if (sombraAndaComAHora(map.sombras)) return 'Nesta cena a sombra do sol também anda com a hora.'
  return 'Nesta cena a sombra do sol fica parada. Para ela andar, ligue Sombra macia no chão na página Cena, em Sombras, com o Sol em Pela hora.'
}

/** O que o calendário faz na mesa: a luz, o claro da lua e o que os jogadores leem. E a porta do editor. */
export function OpcoesDoCalendario({ agenda, calendario, onGravar }: OpcoesDoCalendarioProps) {
  const luzId = useId()
  const dataId = useId()
  const [editando, setEditando] = useState(false)
  const nestaCena = useMapStore((estado) => fraseDaCena(agenda, estado.map))
  const ligar = (chave: Chave) => (ligada: boolean) => onGravar({ ...agenda, calendario: comChave(calendario, chave, ligada) }, NOME_DA_CHAVE[chave])
  const claro = Math.round((calendario.forcaDaLua ?? FORCA_DA_LUA.padrao) * 100)
  return (
    <div className="lb-cal-opcoes">
      <div className="lb-field">
        <Toggle label="A hora muda a luz" checked={calendario.mudaALuz === true} describedBy={luzId} onChange={ligar('mudaALuz')} />
        <p id={luzId} className="lb-field__hint">
          Só nas cenas externas. As interiores e as presas num período não mudam.
        </p>
        {/* `--fixa`: é estado desta cena, e não dica do controle (`lib/dicaDoPainel.ts` a esconderia num balão). */}
        {nestaCena !== null && <p className="lb-field__hint lb-field__hint--fixa">{nestaCena}</p>}
      </div>
      {calendario.mudaALuz === true && calendario.luas.length > 0 && (
        <label className="lb-cal-opcoes__claro">
          <span>Claro da lua</span>
          <input type="range" min={0} max={100} step={PASSO_DA_LUA_PCT} value={claro} onChange={(evento) => onGravar({ ...agenda, calendario: { ...calendario, forcaDaLua: Number(evento.target.value) / 100 } }, 'claro da lua', 'claro-da-lua')} />
          <output>{claro}%</output>
        </label>
      )}
      <div className="lb-field">
        <Toggle label="Mostrar a data aos jogadores" checked={calendario.dataParaTodos === true} describedBy={dataId} onChange={ligar('dataParaTodos')} />
        <p id={dataId} className="lb-field__hint">
          Eles leem a data, a estação e as luas. Os eventos continuam só seus.
        </p>
      </div>
      {calendario.dataParaTodos === true && (
        <Toggle label="Mostrar também a hora" checked={calendario.horaParaTodos === true} onChange={ligar('horaParaTodos')} />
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
          onGravar({ ...agenda, calendario: novo }, 'calendário editado')
        }}
        onApagar={() => {
          setEditando(false)
          onGravar(semCalendario(agenda), 'calendário apagado')
        }}
      />
    </div>
  )
}
