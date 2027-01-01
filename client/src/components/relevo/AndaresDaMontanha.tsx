import { alturaDoAndar, andarEmCima, andaresDa, limitesDoAndar, tirarAndar, voltarAoSorteio } from '../../regras/relevo/aMao/andares'
import { parteQueVale } from '../../regras/relevo/aMao/contorno'
import { ANDARES_MAX, dizerAltura, metrosDe } from '../../regras/relevo/medidas'
import { vulcaoAoSorteio } from '../../regras/relevo/vulcao'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { mudarEscolhida } from '../../stores/formaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import type { MontanhaDoRelevo } from '../../types/mapa/relevo'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'

/** OS ANDARES DA MONTANHA, um por um: o que está na mão é o que os pontos e o pincel mudam no mapa. */
export function AndaresDaMontanha({ forma }: { readonly forma: MontanhaDoRelevo }) {
  const pedida = useFerramentaDoRelevo((s) => s.parte)
  const { setParte, dizer } = useFerramentaDoRelevo.getState()
  const lista = andaresDa(forma)
  if (lista.length === 0) return null
  const parte = parteQueVale(forma, pedida)
  const n = typeof parte === 'number' ? parte : null
  const opcoes = lista.map((_, k) => ({ valor: String(k), nome: `${k + 1}º` }))
  const daMao = lista.some((a) => a.daMao === true)
  function porEmCima(): void {
    if (mudarEscolhida((cena) => andarEmCima(cena, forma.id))) setParte(lista.length)
  }
  function aoSorteio(): void {
    if (forma.vulcao === undefined) {
      mudarEscolhida((cena) => voltarAoSorteio(cena, forma.id))
      return
    }
    const r = useMapStore.getState().noRelevo((map, piso) => vulcaoAoSorteio(map, piso, forma.id))
    if (r !== null) dizer(r.avisos.join(' '))
  }
  return (
    <>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Andar na mão<output>{n === null ? 'A cratera' : dizerAltura(lista[n].altura)}</output></p>
        <GrupoDeEscolha rotulo="Andar na mão" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={opcoes} valor={n === null ? '' : String(n)} aoEscolher={(v) => setParte(Number(v))} />
        <p className="lb-field__hint">O 1º é o pé. Os pontos e o pincel mudam só o andar que está na mão; a cruz no meio dele o leva para o lado.</p>
      </div>
      {n !== null && (
        <Regua id={`lb-relevo-altura-do-andar-${n}`} rotulo="Altura deste andar" limites={limitesDoAndar(forma, n)} passo={1} dizer={(v) => `${dizerAltura(v)} (${metrosDe(v)})`} valor={lista[n].altura} aoMudar={(v, juntar) => mudarEscolhida((cena) => alturaDoAndar(cena, forma.id, n, v), juntar)} />
      )}
      <div className="lb-relevo-dupla">
        <button type="button" className="lb-btn" disabled={lista.length >= ANDARES_MAX} onClick={porEmCima}>Pôr um andar em cima</button>
        <button type="button" className="lb-btn" disabled={n === null || lista.length < 2} onClick={() => n !== null && mudarEscolhida((cena) => tirarAndar(cena, forma.id, n))}>Tirar este andar</button>
      </div>
      {daMao && (
        <div className="lb-field">
          <button type="button" className="lb-btn lb-btn--block" onClick={aoSorteio}>Voltar ao sorteio</button>
          <p className="lb-field__hint">{forma.vulcao === undefined ? 'Desfaz o que você desenhou nos andares desta montanha. Ctrl+Z traz de volta.' : 'Desfaz o que você desenhou nos andares e na cratera, e refaz a lava e a cinza em volta. Ctrl+Z traz de volta.'}</p>
        </div>
      )}
    </>
  )
}
