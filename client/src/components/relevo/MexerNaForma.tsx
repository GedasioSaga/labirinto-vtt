import type { FormaDoRelevo } from '../../types/mapa/relevo'
import { PINCEL_DA_FORMA, useFerramentaDoRelevo, type ModoDeMexer } from '../../stores/ferramentaDoRelevo'
import { trancarEscolhidas } from '../../stores/formaEscolhida'
import { Regua } from '../cidade/Regua'
import { Opcoes } from './EscolhasDoRelevo'

/** COMO MUDAR O DESENHO DA FORMA ESCOLHIDA: pelos pontos do contorno, ou com um pincel que soma ou tira chão dela. */

const JEITOS: readonly { readonly valor: ModoDeMexer; readonly nome: string }[] = [{ valor: 'pontos', nome: 'Pontos' }, { valor: 'somar', nome: 'Pincel que soma' }, { valor: 'tirar', nome: 'Pincel que tira' }]
const COMO: Readonly<Record<ModoDeMexer, string>> = {
  pontos: 'No mapa, puxe os pontos claros. A bolinha no meio da linha vira um ponto novo, e dois cliques tiram um ponto. Os quadrados dos cantos mudam o tamanho.',
  somar: 'Pinte no mapa: o que o pincel cobrir entra na forma. Segure Alt para tirar.',
  tirar: 'Pinte no mapa: o que o pincel cobrir sai da forma. Segure Alt para somar.',
}
const PELA_LINHA: Partial<Readonly<Record<FormaDoRelevo['tipo'], string>>> = {
  rio: 'No mapa, puxe os pontos claros para mudar o caminho. A bolinha no meio da linha vira um ponto novo, e dois cliques tiram um ponto.',
  passagem: 'No mapa, puxe uma das duas pontas.',
  ponte: 'No mapa, puxe uma das duas pontas.',
}
export const DESTRANCAR_O_VULCAO = 'Destrancar o vulcão'
const quadrados = (n: number): string => `${n} ${n === 1 ? 'quadrado' : 'quadrados'}`

export function MexerNaForma({ tipo }: { readonly tipo: FormaDoRelevo['tipo'] }) {
  const mexer = useFerramentaDoRelevo((s) => s.mexer)
  const tamanho = useFerramentaDoRelevo((s) => s.pincelDaForma)
  const { setMexer, setPincelDaForma } = useFerramentaDoRelevo.getState()
  const pelaLinha = PELA_LINHA[tipo]
  if (pelaLinha !== undefined) return <p className="lb-field__hint">{pelaLinha}</p>
  return (
    <>
      <Opcoes rotulo="Mudar o desenho com" opcoes={JEITOS} valor={mexer} aoEscolher={setMexer} />
      {mexer !== 'pontos' && <Regua id="lb-relevo-pincel-da-forma" rotulo="Tamanho do pincel" limites={[PINCEL_DA_FORMA.min, PINCEL_DA_FORMA.max]} passo={PINCEL_DA_FORMA.passo} dizer={quadrados} valor={tamanho} aoMudar={setPincelDaForma} />}
      <p className="lb-field__hint">{COMO[mexer]}</p>
    </>
  )
}

/** No lugar do desenho, enquanto a forma está trancada. `peloVulcao`: quem está trancado é o vulcão de que ela é parte, e é ele que solta. */
export function FormaTrancada({ peloVulcao }: { readonly peloVulcao: boolean }) {
  return (
    <div className="lb-field">
      <button type="button" className="lb-btn lb-btn--block" onClick={() => trancarEscolhidas(false)}>{peloVulcao ? DESTRANCAR_O_VULCAO : 'Destrancar'}</button>
      <p className="lb-field__hint">{peloVulcao ? 'O vulcão inteiro está trancado: nada dele anda, muda ou se apaga até você destrancar.' : 'Trancada: não anda, não muda e não se apaga até você destrancar.'}</p>
    </div>
  )
}
