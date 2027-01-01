import type { FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { formaDeCriar, ondeAFormaVale, PINCEL_DA_FORMA, useFerramentaDoRelevo, type FormaPara, type ModoDoRelevo } from '../../stores/ferramentaDoRelevo'
import { Regua } from '../cidade/Regua'
import { EscolhaDaForma, type FormaAMais } from '../formaDoTraco/EscolhaDaForma'

/** COM QUE FORMA CRIAR, à vista em todo modo que cria uma área: fica também com uma forma já escolhida, porque a próxima pode ser de outro jeito. */

const SORTEADA: FormaAMais<'sorteada'> = { valor: 'sorteada', nome: 'Sorteada', traco: 'M2.5 20 9 7l4 7 2.5-4 6 10zM7 11l2 2 2-2.5', dica: 'Aperte no meio e puxe até o tamanho que quiser. Um clique no vazio põe a do cartão.' }
const BEIRA: FormaAMais<'beira'> = { valor: 'beira', nome: 'Beira', traco: 'M3 6h9v5l-1.5 3L12 17v3h9M6 9v2M9 9v3M7 14v3', dica: 'Puxe a beira. O lado de cima nasce alto; F troca o lado.' }
const quadrados = (n: number): string => `${n} ${n === 1 ? 'quadrado' : 'quadrados'}`

export function FormaParaCriar({ modo }: { readonly modo: ModoDoRelevo }) {
  const onde = useFerramentaDoRelevo((s) => ondeAFormaVale(modo, s.novo))
  const formaPara = useFerramentaDoRelevo((s) => s.formaPara)
  const comPincel = useFerramentaDoRelevo((s) => formaDeCriar(s) === 'pincel')
  const tamanho = useFerramentaDoRelevo((s) => s.pincelDaForma)
  const { setFormaPara, setPincelDaForma } = useFerramentaDoRelevo.getState()
  if (onde === null) return null
  const pincel = comPincel && <Regua id="lb-relevo-pincel-de-criar" rotulo="Tamanho do pincel" limites={[PINCEL_DA_FORMA.min, PINCEL_DA_FORMA.max]} passo={PINCEL_DA_FORMA.passo} dizer={quadrados} valor={tamanho} aoMudar={setPincelDaForma} />
  if (onde === 'montanha') return <EscolhaDaForma rotulo="Criar com" extras={[SORTEADA]} valor={formaPara.montanha} aoEscolher={(f: FormaPara['montanha']) => setFormaPara('montanha', f)}>{pincel}</EscolhaDaForma>
  if (onde === 'penhasco') return <EscolhaDaForma rotulo="Criar com" extras={[BEIRA]} valor={formaPara.penhasco} aoEscolher={(f: FormaPara['penhasco']) => setFormaPara('penhasco', f)}>{pincel}</EscolhaDaForma>
  return <EscolhaDaForma rotulo="Criar com" valor={formaPara[onde]} aoEscolher={(f: FormaDoTraco) => setFormaPara(onde, f)} />
}
