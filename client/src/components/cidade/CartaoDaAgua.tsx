import { PINCEL_DO_MAR } from '../../regras/cidade/mar/acomodar'
import { useFerramentaDoBairro, type AguaNova } from '../../stores/ferramentaDoBairro'
import { Cabeca } from './Cabeca'
import { Escolha, emQuadrados } from './Escolha'
import { Regua } from './Regua'

const FAZ: readonly { readonly id: AguaNova['faz']; readonly nome: string }[] = [{ id: 'agua', nome: 'Mar' }, { id: 'terra', nome: 'Terra' }]
const JEITOS: readonly { readonly id: AguaNova['jeito']; readonly nome: string }[] = [{ id: 'pincel', nome: 'Pincel' }, { id: 'contorno', nome: 'Contorno' }]
const BEIRAS: readonly { readonly id: AguaNova['beira']; readonly nome: string }[] = [{ id: 'praia', nome: 'Praia' }, { id: 'falesia', nome: 'Penhasco' }]

/** Puxar a beira do mar: onde a mão passa vira mar ou terra, e a cidade se acerta com a costa nova. */
export function CartaoDaAgua() {
  const { faz, jeito, tamanho, beira } = useFerramentaDoBairro((s) => s.aguaNova)
  const setAguaNova = useFerramentaDoBairro((s) => s.setAguaNova)
  return (
    <>
      <Cabeca titulo="Água">Vale para o próximo traço</Cabeca>
      <Escolha rotulo="O traço faz" opcoes={FAZ} valor={faz} aoEscolher={(novo) => setAguaNova({ faz: novo })} />
      <Escolha rotulo="Jeito" opcoes={JEITOS} valor={jeito} aoEscolher={(novo) => setAguaNova({ jeito: novo })} />
      {jeito === 'pincel' && <Regua id="lb-agua-pincel" rotulo="Tamanho do pincel" limites={[PINCEL_DO_MAR.minimo, PINCEL_DO_MAR.maximo]} passo={PINCEL_DO_MAR.passo} dizer={emQuadrados} valor={tamanho} aoMudar={(novo) => setAguaNova({ tamanho: novo })} />}
      <Escolha rotulo="Beira" opcoes={BEIRAS} valor={beira} aoEscolher={(nova) => setAguaNova({ beira: nova })} />
      <p className="lb-field__hint lb-field__hint--fixa">O mar leva só as casas que ele alcança. Um Ctrl+Z traz todas de volta.</p>
    </>
  )
}
