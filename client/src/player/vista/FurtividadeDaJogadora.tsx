import type { FurtividadeNoFio } from '../../regras/vida/furtividade'
import { GRAU_MAXIMO_DO_MEDIDOR, JEITOS_NO_FIO } from '../../regras/vida/furtividade'
import { alcancouVoce, DICA_DO_ANEL, GUARDA_SEM_NOME, grauDoGuarda, LANTERNA_ACESA, ondeAPedraCai, passoNoAnel, PRESA, recusaDaPedra, ROTULO_DA_LANTERNA, ROTULO_DA_PEDRA, ROTULOS_DA_MIRA, TE_VIRAM, teViramComo } from '../../components/vida/rotulosDaFurtividade'
import type { FolegoDela } from '../conexao/folegoDaFicha'
import { FolegoNaTela } from './FolegoNaTela'
import type { PedraNaTela } from './usarPedra'
import '../../components/vida/furtividade.css'

/** Os degraus do medidor, de 1 ao cheio (`GRAU_MAXIMO_DO_MEDIDOR`, `regras/vida/furtividade.ts`). */
const DEGRAUS = Array.from({ length: GRAU_MAXIMO_DO_MEDIDOR }, (_, i) => i + 1)
/** O aro do anel na tela: o tamanho parado e quanto cresce por casa de som. */
const ARO_BASE_EM = 0.7
const ARO_POR_CASA_EM = 0.22

/** Uma pedrinha de cantos quebrados. */
function DesenhoDaPedra() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M4 12.5 6 6.8 11.2 4.6 16 8.4 15.6 13.6 10.8 16 5.6 15.4Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M6 6.8 9.6 9.4 16 8.4M9.6 9.4 10.8 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity="0.65" />
    </svg>
  )
}

/** A lanterna de mão; acesa, com o facho. */
function DesenhoDaLanterna({ acesa }: { acesa: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M2.8 8.2h7l2.6-2.4v8.4L9.8 11.8h-7Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      {acesa && <path d="M14.6 10h3M14.4 7l2.4-1.6M14.4 13l2.4 1.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  )
}

/** O que os botões dela fazem. Ausente = só mostra (a página antiga, o teste que só quer a tela). */
export interface BotoesDaFurtividade {
  pedra: PedraNaTela
  onLanterna: (acesa: boolean) => void
}

/**
 * A FURTIVIDADE NA TELA DA JOGADORA (R5.2, `docs/design/imersao/rotina/DESENHO.md` §7): o anel do passo (quantas
 * casas o passo dela soa), o medidor de 4 degraus de cada guarda que ela vê, "Te viram" (a frase longa só se o mestre
 * deixou), a borda vermelha enquanto o perseguidor está na tela, "Tomé te alcançou…" até o mestre decidir, e a
 * prisão. Só o que vem no fio: nunca o número da suspeita, a fase do guarda nem o cone inteiro. Sem furtividade, nada.
 * 23/12/2026: os botões PEDRA e LANTERNA, só com a opção ligada pelo mestre (`pd` e `la` no fio).
 */
export function FurtividadeDaJogadora({ furtividade, nomeDe, botoes, folego }: { furtividade: FurtividadeNoFio | undefined; nomeDe: (tokenId: string) => string | undefined; botoes?: BotoesDaFurtividade; folego?: FolegoDela | null }) {
  if (furtividade === undefined) return null
  const { a, m, v, b, al, p, pd, la } = furtividade
  const pedra = pd === undefined ? undefined : botoes?.pedra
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
        {folego !== undefined && folego !== null && <FolegoNaTela folego={folego} />}
        {m !== undefined &&
          m.map(([id, grau]) => (
            <div key={id} className="lb-furtiva__medidor" data-grau={grau} aria-label={grauDoGuarda(nomeDe(id) ?? GUARDA_SEM_NOME, grau)}>
              <span className="lb-furtiva__quem">{nomeDe(id) ?? GUARDA_SEM_NOME}</span>
              {DEGRAUS.map((d) => (
                <span key={d} className={`lb-furtiva__degrau${d <= grau ? ' lb-furtiva__degrau--cheio' : ''}`} />
              ))}
            </div>
          ))}
        {pedra !== undefined && (pedra.recusa !== null || pedra.mirando) && (
          <p className={`lb-furtiva__dica${pedra.recusa === null ? '' : ' lb-furtiva__dica--recusa'}`}>{pedra.recusa === null ? ondeAPedraCai(pd?.[2] ?? 0) : recusaDaPedra(pedra.recusa.porque, pd?.[0] ?? 0, pedra.faltaS)}</p>
        )}
        {la === 1 && <p className="lb-furtiva__dica">{LANTERNA_ACESA}</p>}
      </div>
      {botoes !== undefined && (pd !== undefined || la !== undefined) && (
        <div className="lb-furtiva__acoes" role="group" aria-label="Furtividade">
          {pedra !== undefined && (
            <button type="button" className="lb-furtiva__botao" aria-pressed={pedra.mirando} disabled={pedra.faltaS > 0} onClick={pedra.alternar}>
              <DesenhoDaPedra />
              <span className="lb-furtiva__conta">{pedra.faltaS > 0 ? `${ROTULO_DA_PEDRA}: ${pedra.faltaS} s` : pedra.mirando ? ROTULOS_DA_MIRA.desistir : ROTULO_DA_PEDRA}</span>
            </button>
          )}
          {la !== undefined && (
            <button type="button" className="lb-furtiva__botao" aria-pressed={la === 1} onClick={() => botoes.onLanterna(la !== 1)}>
              <DesenhoDaLanterna acesa={la === 1} />
              <span>{ROTULO_DA_LANTERNA}</span>
            </button>
          )}
        </div>
      )}
    </>
  )
}
