import type { FurtividadeNoFio } from '../../regras/vida/furtividade'
import { GRAU_MAXIMO_DO_MEDIDOR, JEITOS_NO_FIO } from '../../regras/vida/furtividade'
import { alcancouVoce, DICA_DO_ANEL, GUARDA_SEM_NOME, grauDoGuarda, passoNoAnel, PRESA, TE_VIRAM, teViramComo } from '../../components/vida/rotulosDaFurtividade'
import '../../components/vida/furtividade.css'

/** Os degraus do medidor, de 1 ao cheio (`GRAU_MAXIMO_DO_MEDIDOR`, `regras/vida/furtividade.ts`). */
const DEGRAUS = Array.from({ length: GRAU_MAXIMO_DO_MEDIDOR }, (_, i) => i + 1)
/** O aro do anel na tela: o tamanho parado e quanto cresce por casa de som. */
const ARO_BASE_EM = 0.7
const ARO_POR_CASA_EM = 0.22

/**
 * A FURTIVIDADE NA TELA DA JOGADORA (R5.2, `docs/design/imersao/rotina/DESENHO.md` §7): o anel do passo (quantas
 * casas o passo dela soa), o medidor de 4 degraus de cada guarda que ela vê, "Te viram" (a frase longa só se o mestre
 * deixou), a borda vermelha enquanto o perseguidor está na tela, "Tomé te alcançou…" até o mestre decidir, e a
 * prisão. Só o que vem no fio: nunca o número da suspeita, a fase do guarda nem o cone inteiro. Sem furtividade, nada.
 */
export function FurtividadeDaJogadora({ furtividade, nomeDe }: { furtividade: FurtividadeNoFio | undefined; nomeDe: (tokenId: string) => string | undefined }) {
  if (furtividade === undefined) return null
  const { a, m, v, b, al, p } = furtividade
  const visto = v === undefined ? null : v === 1 ? TE_VIRAM : teViramComo(v[0], v[1] === 1, JEITOS_NO_FIO[v[2]] ?? 'andando')
  const recado = p === 1 ? PRESA : al !== undefined ? alcancouVoce(al) : visto
  return (
    <>
      {b === 1 && <div className="lb-furtiva__borda" aria-hidden="true" />}
      <div className="lb-furtiva" role="status" aria-live="polite">
        {recado !== null && <p className={`lb-furtiva__recado${p === 1 ? ' lb-furtiva__recado--presa' : ''}`}>{recado}</p>}
        {a !== undefined && (
          <div className="lb-furtiva__anel" title={DICA_DO_ANEL} data-casas={a}>
            {/* O aro cresce com o alcance: 1, 3 ou 7 casas. */}
            <span className="lb-furtiva__aro" style={{ width: `${ARO_BASE_EM + a * ARO_POR_CASA_EM}em`, height: `${ARO_BASE_EM + a * ARO_POR_CASA_EM}em` }} aria-hidden="true" />
            <span>{passoNoAnel(a)}</span>
          </div>
        )}
        {m !== undefined &&
          m.map(([id, grau]) => (
            <div key={id} className="lb-furtiva__medidor" data-grau={grau} aria-label={grauDoGuarda(nomeDe(id) ?? GUARDA_SEM_NOME, grau)}>
              <span className="lb-furtiva__quem">{nomeDe(id) ?? GUARDA_SEM_NOME}</span>
              {DEGRAUS.map((d) => (
                <span key={d} className={`lb-furtiva__degrau${d <= grau ? ' lb-furtiva__degrau--cheio' : ''}`} />
              ))}
            </div>
          ))}
      </div>
    </>
  )
}
