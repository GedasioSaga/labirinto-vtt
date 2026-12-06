import type { SaidaDaTecnica } from '../../../../lib/batalha/combate'
import type { PecaReageComoSempre as PecaReageComoSempreDoMotor } from '../../../../lib/batalha/mecanica/pecas'
import { Escolher, Frase, Nota, Texto } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import type { OpcaoDaPeca } from './vocabulario'

/** O valor da lista quando nenhuma saída vem marcada (a peça fica sem `sugerida`). */
const NENHUMA = 'nenhuma'

type Marcada = SaidaDaTecnica | typeof NENHUMA

/** As saídas da caixa REAÇÃO, com o nome que a pessoa vê, e o "nenhuma" (quem reage escolhe). */
const OPCOES: readonly OpcaoDaPeca<Marcada>[] = [
  { valor: NENHUMA, rotulo: 'nenhuma (quem reage escolhe)' },
  { valor: 'rolar', rotulo: 'rolar o d20' },
  { valor: 'esquiva', rotulo: 'esquivar' },
  { valor: 'metade', rotulo: 'defender (metade)' },
  { valor: 'contra', rotulo: 'contra-atacar' },
  { valor: 'cheio', rotulo: 'tomar cheio' },
]

/**
 * REAGE COMO SEMPRE (migração das habilidades, rodada 2, M3; docs/design/migracao-habilidades/PLANO.md): a técnica usada
 * no lugar da reação SEM defesa própria, como a "Reação/Ação Simples" de texto de hoje. Na caixa REAÇÃO ela dá as saídas
 * de toda técnica de reação, pagando o custo e a recarga da mecânica; o efeito dela não roda na reação. A única escolha é
 * a saída que já vem marcada no botão (a que o robô do balanceador usa); "nenhuma" = quem reage escolhe na hora.
 */
export function PecaReageComoSempre({ peca, aoMudar }: PropsDaPeca<'reageComoSempre'>) {
  const trocar = (valor: Marcada): void => {
    const { sugerida: _antes, ...sem } = peca
    const nova: PecaReageComoSempreDoMotor = valor === NENHUMA ? sem : { ...sem, sugerida: valor }
    aoMudar(nova)
  }
  return (
    <>
      <Frase>
        <Texto>No lugar da reação, dá as saídas de sempre. Já vem marcada:</Texto>
        <Escolher rotulo="Saída que já vem marcada" valor={peca.sugerida ?? NENHUMA} opcoes={OPCOES} onChange={trocar} />
      </Frase>
      <Nota>Paga o custo e a recarga desta técnica; o efeito dela só roda quando usada na vez. Sem saída marcada, o robô do balanceador não reage com ela.</Nota>
    </>
  )
}
