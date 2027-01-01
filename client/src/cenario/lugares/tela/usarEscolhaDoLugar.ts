import { useRef } from 'react'
import { lugarNovo } from '../../../regras/pinos/lugarNoPino'
import { CENARIO_PADRAO, type CenarioDoPino } from '../../catalogo'
import type { IdDoLugar } from '../dados'
import type { EscolhaNaBandeja } from './BandejaDeLugares'

/** O último de cada jeito enquanto a tela está aberta: passear pela bandeja e voltar atrás não perde o que o mestre tinha escolhido. */
interface Antes {
  deLugar?: CenarioDoPino
  moldura?: CenarioDoPino
}

/** O que a bandeja mostra escolhido, e o que cada clique dela grava no pino. A ficha e o cartão usam a mesma conta. */
export function usarEscolhaDoLugar(cenario: CenarioDoPino | undefined, combina: IdDoLugar, onChange: (cenario: CenarioDoPino | undefined) => void) {
  const antesRef = useRef<Antes>({})
  const lugar = cenario?.lugar
  if (cenario !== undefined) antesRef.current[lugar === undefined ? 'moldura' : 'deLugar'] = cenario
  const valor: EscolhaNaBandeja = cenario === undefined ? 'nenhuma' : lugar === undefined ? 'antes' : (lugar.animacao ?? combina)

  function escolher(escolha: EscolhaNaBandeja): void {
    if (escolha === valor) return
    if (escolha === 'nenhuma') return onChange(undefined)
    const { deLugar, moldura } = antesRef.current
    if (escolha === 'antes') {
      const { lugar: _lugar, duracaoS: _duracaoS, ...resto } = deLugar ?? CENARIO_PADRAO
      return onChange(moldura ?? { ...resto, quando: CENARIO_PADRAO.quando })
    }
    // A duração da moldura é outra conta. E a que combina não fica escrita: assim ela acompanha o pino se ele mudar.
    onChange(lugarNovo(deLugar ?? { ...(moldura ?? CENARIO_PADRAO), duracaoS: undefined }, escolha === combina ? undefined : escolha))
  }
  return { valor, escolher }
}
