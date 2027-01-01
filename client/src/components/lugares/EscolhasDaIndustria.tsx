import { useId } from 'react'
import { ESTADOS_DO_LUGAR, HORAS_DO_LUGAR, TETO_DE_CHAMINES, type EscolhasDoLugar, type EstadoDoLugar, type HoraDoLugar } from '../../types/mapa/lugares'
import { Escolha, ReguaOuAutomatica } from '../cidade/Escolha'

/** O que só os lugares do dieselpunk perguntam: as chaminés, o estado e as luzes. */

export const NOME_DO_ESTADO: Readonly<Record<EstadoDoLugar, string>> = { funcionando: 'Funcionando', parada: 'Parada', emRuina: 'Em ruína' }
export const NOME_DA_HORA: Readonly<Record<HoraDoLugar, string>> = { dia: 'De dia', noite: 'De noite' }
const ESTADOS = ESTADOS_DO_LUGAR.map((id) => ({ id, nome: NOME_DO_ESTADO[id] }))
export const HORAS = HORAS_DO_LUGAR.map((id) => ({ id, nome: NOME_DA_HORA[id] }))

interface Props {
  readonly escolhas: EscolhasDoLugar
  readonly mudar: (muda: Partial<EscolhasDoLugar>) => void
}

function EstadoELuz({ escolhas: { estado = 'funcionando', hora = 'dia' }, mudar }: Props) {
  return (
    <>
      <Escolha rotulo="Estado" opcoes={ESTADOS} valor={estado} aoEscolher={(novo) => mudar({ estado: novo })} />
      <Escolha rotulo="Luz" opcoes={HORAS} valor={hora} aoEscolher={(nova) => mudar({ hora: nova })} />
    </>
  )
}

export function EscolhasDaIndustria({ escolhas, mudar }: Props) {
  const id = useId()
  return (
    <>
      <ReguaOuAutomatica id={id} rotulo="Chaminés" minimo={0} maximo={TETO_DE_CHAMINES} dizer={(n) => (n === 0 ? 'Nenhuma' : String(n))} valor={escolhas.chamines ?? null} aoMudar={(n) => mudar({ chamines: n ?? undefined })} />
      <EstadoELuz escolhas={escolhas} mudar={mudar} />
      <p className="lb-field__hint">Parada desliga as máquinas e as luzes. Em ruína quebra as máquinas, abre um teto e tira o elevador. De noite acende letreiro, postes, faróis e holofote.</p>
    </>
  )
}
