import { CampoSeg } from '../grimorio/CampoSeg'
import { Nota } from '../grimorio/Nota'
import type { JeitoDoFio } from '../../lib/mobilia/fio'
import { useFerramentaDoMuroDeFogo, type FormaDoMuroDeFogo } from '../../stores/ferramentaDoMuroDeFogo'

const FORMAS: readonly { valor: FormaDoMuroDeFogo; rotulo: string }[] = [
  { valor: 'mao', rotulo: 'À mão' },
  { valor: 'pontos', rotulo: 'Ponto a ponto' },
]

/** O que a ficha diz de cada forma: o gesto no mapa e como ele termina. */
const DICA: Readonly<Record<FormaDoMuroDeFogo, string>> = {
  mao: 'Arraste no mapa para riscar o muro: o traço vira curva. Ele nasce com 1 casa de grossura e barra a passagem.',
  pontos: 'Clique os cantos do muro no mapa. Duplo clique ou Enter termina, Esc cancela e Backspace tira o último canto.',
}

/** O fio do chão, com as mesmas duas formas, e o fio esticado, que só tem uma. */
const DICA_DO_CABO: Readonly<Record<FormaDoMuroDeFogo, string>> = {
  mao: 'Arraste no mapa para estender o fio: o traço vira curva.',
  pontos: 'Clique as dobras do fio no mapa. Duplo clique ou Enter termina, Esc cancela e Backspace tira a última.',
}
const DICA_DO_FIO = 'Clique em cada poste: o fio encaixa sozinho, e o poste vira para ele. Duplo clique ou Enter termina, Esc cancela e Backspace tira o último.'

const DICA_DO_CORDAO = 'Clique onde vai cada poste; no vão comprido entram mais postes sozinhos. Duplo clique ou Enter termina, Esc cancela e Backspace tira o último.'

/**
 * MURO DE FOGO (15/11/2026): como o muro é traçado, na ficha da ferramenta
 * Objeto, à vista só com ele escolhido. O muro não nasce de um clique como os
 * outros objetos, então a ficha diz o gesto ali mesmo.
 */
export function TracadoDoMuroDeFogo({ fio = null }: { fio?: JeitoDoFio | null }) {
  const forma = useFerramentaDoMuroDeFogo((estado) => estado.forma)
  const setForma = useFerramentaDoMuroDeFogo((estado) => estado.setForma)
  if (fio === 'esticado') return <Nota>{DICA_DO_FIO}</Nota>
  if (fio === 'cordao') return <Nota>{DICA_DO_CORDAO}</Nota>
  return (
    <>
      <CampoSeg rotulo={fio === null ? 'Traçar o muro de fogo' : 'Estender o fio'} opcoes={FORMAS} valor={forma} onChange={setForma} />
      <Nota>{(fio === null ? DICA : DICA_DO_CABO)[forma]}</Nota>
    </>
  )
}
