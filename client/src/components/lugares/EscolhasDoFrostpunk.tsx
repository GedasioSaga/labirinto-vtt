import { useId } from 'react'
import { ALCANCE_DO_CALOR } from '../../lib/mobilia/efeitosDaPeca'
import { ESTADOS_DO_LUGAR, HORAS_DO_LUGAR, NEVES_DO_LUGAR, type EscolhasDoLugar, type EstadoDoLugar, type NeveDoLugar } from '../../types/mapa/lugares'
import { Escolha, emQuadrados, ReguaOuAutomatica } from '../cidade/Escolha'
import { NOME_DA_HORA } from './EscolhasDaIndustria'

/** O que só os lugares do frostpunk perguntam: o estado, quanta neve, a força do calor e as luzes. */

export const NOME_DO_ESTADO_NO_FRIO: Readonly<Record<EstadoDoLugar, string>> = { funcionando: 'Funcionando', parada: 'Congelado', emRuina: 'Em ruína' }
export const NOME_DA_NEVE: Readonly<Record<NeveDoLugar, string>> = { nenhuma: 'Nenhuma', pouca: 'Pouca', media: 'Média', muita: 'Muita' }
const ESTADOS = ESTADOS_DO_LUGAR.map((id) => ({ id, nome: NOME_DO_ESTADO_NO_FRIO[id] }))
const NEVES = NEVES_DO_LUGAR.map((id) => ({ id, nome: NOME_DA_NEVE[id] }))
const HORAS = HORAS_DO_LUGAR.map((id) => ({ id, nome: NOME_DA_HORA[id] }))

interface Props {
  readonly escolhas: EscolhasDoLugar
  readonly mudar: (muda: Partial<EscolhasDoLugar>) => void
  /** O lugar já está no mapa. */
  readonly jaPosto?: true
}

export function EscolhasDoFrostpunk({ escolhas, mudar, jaPosto }: Props) {
  const id = useId()
  const { estado = 'funcionando', neve = 'media', hora = 'dia' } = escolhas
  return (
    <>
      <Escolha rotulo="Estado" opcoes={ESTADOS} valor={estado} aoEscolher={(novo) => mudar({ estado: novo })} />
      <Escolha rotulo="Quanta neve" opcoes={NEVES} valor={neve} aoEscolher={(nova) => mudar({ neve: nova })} />
      <Escolha rotulo="Luz" opcoes={HORAS} valor={hora} aoEscolher={(nova) => mudar({ hora: nova })} />
      <ReguaOuAutomatica id={id} rotulo="Força do calor" minimo={ALCANCE_DO_CALOR.minimo} maximo={ALCANCE_DO_CALOR.maximo} dizer={emQuadrados} valor={escolhas.calor ?? null} aoMudar={(n) => mudar({ calor: n ?? undefined })} />
      <p className="lb-field__hint">
        O calor é até onde o gerador e as torres derretem a neve do chão. {jaPosto === true ? 'Aqui ele muda em todos de uma vez, e na ficha de cada um, só naquele.' : 'Depois de posto, ele muda no cartão do lugar ou na ficha de cada um.'} Congelado desliga as máquinas, o calor e as luzes. Em ruína quebra as máquinas e abre um teto. Com neve em Nenhuma, só o desenho do gerador, das torres, dos tubos e dos silos guarda um resto dela.
      </p>
    </>
  )
}
