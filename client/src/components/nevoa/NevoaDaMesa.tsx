import { type AlvoDaNevoa, AUSENCIA_QUE_CONTA_MS, type EscopoDaNevoa, type ResultadoDoReinicio } from '../../regras/nevoaDoGrupo'
import { Acoes } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { ReiniciarNevoa } from './ReiniciarNevoa'
import './nevoa.css'

export interface NevoaDaMesaProps {
  readonly quemFaltouRecebe: boolean
  readonly onQuemFaltouRecebe: (recebe: boolean) => void
  /** `null` = sala fechada. */
  readonly onReiniciar: (alvo: AlvoDaNevoa, escopo: EscopoDaNevoa) => ResultadoDoReinicio | null
}

const MINUTOS_FORA = AUSENCIA_QUE_CONTA_MS / 60_000

/** A névoa da mesa inteira, no pé do Grupo (22/12/2026, item 25): o que quem faltou recebe na volta e o reinício de todos. */
export function NevoaDaMesa({ quemFaltouRecebe, onQuemFaltouRecebe, onReiniciar }: NevoaDaMesaProps) {
  return (
    <div className="nevoa-mesa" role="group" aria-label="Névoa da mesa">
      <CampoLiga
        rotulo="Quem faltou recebe a névoa que o grupo abriu"
        ajuda={`Vale para quem ficou ${MINUTOS_FORA} minutos ou mais fora e para quem entra pela primeira vez. Sala secreta continua secreta.`}
        ligado={quemFaltouRecebe}
        onChange={onQuemFaltouRecebe}
      />
      <Acoes>
        <ReiniciarNevoa alvo="todos" quem="todos" onReiniciar={onReiniciar} />
      </Acoes>
    </div>
  )
}
