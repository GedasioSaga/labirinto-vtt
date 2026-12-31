import type { CampoVivo, AguaViva } from '../lib/agua/viva'
import type { Liquido } from '../lib/agua/dados'
import type { TipoDeAgua } from '../types/map'
import { Regua } from './cidade/Regua'

/**
 * AS QUATRO MEDIDAS DA ÁGUA VIVA, iguais na ferramenta Água, no Relevo e na Caverna: cada uma muda uma coisa que se vê, e a que não vale
 * para o tipo escolhido não aparece.
 */

interface MedidaViva {
  readonly campo: CampoVivo
  readonly nome: string
  readonly naLava?: string
  readonly vale: (tipo: TipoDeAgua, lava: boolean) => boolean
}

const MEDIDAS: readonly MedidaViva[] = [
  { campo: 'funda', nome: 'Fundo escuro', vale: (_tipo, lava) => !lava },
  { campo: 'veios', nome: 'Veios de luz', vale: (_tipo, lava) => !lava },
  // A beira do mar é a praia; a da lava só se quebra onde ela cai.
  { campo: 'beiraQuebrada', nome: 'Beira quebrada', vale: (tipo, lava) => (lava ? tipo === 'rio' : tipo !== 'mar') },
  { campo: 'nevoaDaQueda', nome: 'Névoa no pé da queda', naLava: 'Respingo no pé da queda', vale: (tipo) => tipo === 'rio' },
]

const emPorcento = (v: number): string => `${Math.round(v)}%`

export function AguaVivaNoCartao({ prefixo, viva, tipo, liquido, aoMudar }: {
  readonly prefixo: string
  readonly viva: AguaViva
  readonly tipo: TipoDeAgua
  readonly liquido: Liquido
  readonly aoMudar: (muda: AguaViva, juntar: string) => void
}) {
  const lava = liquido === 'lava'
  return (
    <>
      {MEDIDAS.filter((m) => m.vale(tipo, lava)).map(({ campo, nome, naLava }) => (
        <Regua key={campo} id={`${prefixo}-${campo}`} rotulo={lava ? (naLava ?? nome) : nome} limites={[0, 100]} passo={5} dizer={emPorcento} valor={viva[campo] ?? 0} aoMudar={(v, juntar) => aoMudar({ [campo]: v }, `${campo}-${juntar}`)} />
      ))}
      {tipo === 'rio' && <p className="lb-field__hint">{lava ? 'As duas aparecem onde a lava cai de um andar.' : 'A névoa aparece onde o rio cai de um andar.'}</p>}
    </>
  )
}
