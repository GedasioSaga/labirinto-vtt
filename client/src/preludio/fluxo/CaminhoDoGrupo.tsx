import { useMemo } from 'react'
import { alternarPasso, fluxoDaSessao, noJogo, ROTULO_DA_CAIXA, type Seguinte } from '../../lib/preparo/fluxo'
import type { CaixaDoFluxo, LigaCena, Verbete } from '../../lib/preparo/tipos'
import { mudarFluxo } from '../estado/fluxo'
import { usePreludio } from '../estado/preludio'
import { RevelarDaMencao } from '../sessoes/RevelarHoje'
import { IconeDaCaixa } from './icones'
import { SEM_NOME, useNomesDasCaixas, type NomesDasCaixas } from './nomesDasCaixas'
import './caminhoDoGrupo.css'

/**
 * ONDE O GRUPO ESTÁ E O QUE VEM AGORA: a caixa de agora, com o mapa ou o
 * Revelar dela, e as que podem vir, cada uma com um botão. O mesmo bloco ao lado
 * da folha do fluxo e no Roteiro do Livro do mestre, durante o jogo.
 */

interface CaminhoDoGrupoProps {
  sessao: Verbete
  campanhaId: string | null
  aoAbrirCena: (cena: LigaCena) => void
  /** Na folha do fluxo, o nome da caixa leva a ela. */
  aoIrACaixa?: (id: string) => void
}

export function CaminhoDoGrupo({ sessao, campanhaId, aoAbrirCena, aoIrACaixa }: CaminhoDoGrupoProps) {
  const fluxo = fluxoDaSessao(sessao)
  const jogo = useMemo(() => noJogo(fluxo), [fluxo])
  const nomes = useNomesDasCaixas(fluxo.caixas)
  const pode = usePreludio((estado) => !estado.travado && !estado.soLeitura.has(sessao.id))
  const passar = (id: string) => mudarFluxo(sessao.id, (atual) => alternarPasso(atual, id))
  const { agora, seguintes } = jogo
  return (
    <div className="fx-jogo">
      {agora !== undefined && (
        <section className="fx-jogo__agora" aria-label="Onde o grupo está">
          <CaixaNoTexto caixa={agora} nomes={nomes} rotulo="Agora" aoIr={aoIrACaixa} />
          <AcaoDaCaixa caixa={agora} sessao={sessao} campanhaId={campanhaId} aoAbrirCena={aoAbrirCena} />
          {pode && (
            <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="Tira esta caixa do caminho" onClick={() => passar(agora.id)}>
              Voltar um passo
            </button>
          )}
        </section>
      )}
      {seguintes.length > 0 ? (
        <section aria-label="O que vem agora">
          <h4 className="fx-jogo__titulo">{agora === undefined ? 'Começa por' : agora.tipo === 'escolha' ? 'O que eles decidiram?' : 'A seguir'}</h4>
          <ul className="fx-jogo__seguintes">
            {seguintes.map((seguinte) => (
              <Proxima key={seguinte.caixa.id} seguinte={seguinte} nomes={nomes} podeMarcar={pode} comeco={agora === undefined} aoPassar={() => passar(seguinte.caixa.id)} aoIr={aoIrACaixa} />
            ))}
          </ul>
        </section>
      ) : (
        <p className="pr-quieto">{agora?.tipo === 'fim' ? 'O fluxo desta sessão acabou.' : 'Nenhuma seta sai daqui para uma caixa nova.'}</p>
      )}
    </div>
  )
}

function CaixaNoTexto({ caixa, nomes, rotulo, aoIr }: { caixa: CaixaDoFluxo; nomes: NomesDasCaixas; rotulo: string; aoIr: ((id: string) => void) | undefined }) {
  const nome = nomes.get(caixa.id)?.nome || SEM_NOME
  return (
    <div className={`fx-jogo__caixa fx-tipo--${caixa.tipo}`}>
      <IconeDaCaixa tipo={caixa.tipo} />
      <div>
        <small>
          {rotulo}, {ROTULO_DA_CAIXA[caixa.tipo].toLowerCase()}
        </small>
        {aoIr === undefined ? (
          <span className="fx-jogo__nome">{nome}</span>
        ) : (
          <button type="button" className="fx-jogo__nome" title="Ver na folha" onClick={() => aoIr(caixa.id)}>
            {nome}
          </button>
        )}
      </div>
    </div>
  )
}

/** O que se faz na caixa de agora: abrir o mapa dela, ou revelar a pista. */
function AcaoDaCaixa({ caixa, sessao, campanhaId, aoAbrirCena }: { caixa: CaixaDoFluxo; sessao: Verbete; campanhaId: string | null; aoAbrirCena: (cena: LigaCena) => void }) {
  const { cena } = caixa
  const pista = caixa.tipo === 'pista' ? caixa.verbetes?.[0] : undefined
  if (cena !== undefined)
    return (
      <button type="button" className="gr-bt gr-bt--p gr-bt--latao" onClick={() => aoAbrirCena(cena)}>
        Ir ao mapa
      </button>
    )
  return pista === undefined ? null : <RevelarDaMencao sessao={sessao} verbeteId={pista} campanhaId={campanhaId} />
}

interface ProximaProps {
  seguinte: Seguinte
  nomes: NomesDasCaixas
  podeMarcar: boolean
  comeco: boolean
  aoPassar: () => void
  aoIr: ((id: string) => void) | undefined
}

function Proxima({ seguinte: { caixa, seta }, nomes, podeMarcar, comeco, aoPassar, aoIr }: ProximaProps) {
  const nome = nomes.get(caixa.id)?.nome || SEM_NOME
  return (
    <li>
      {seta !== undefined && seta.rotulo.trim() !== '' && <p className="fx-jogo__se">{seta.rotulo}</p>}
      <CaixaNoTexto caixa={caixa} nomes={nomes} rotulo={comeco ? 'Primeiro' : 'Pode vir'} aoIr={aoIr} />
      {podeMarcar && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao" aria-label={`${comeco ? 'Começar aqui' : 'Foi por aqui'}: ${nome}`} onClick={aoPassar}>
          {comeco ? 'Começar aqui' : 'Foi por aqui'}
        </button>
      )}
    </li>
  )
}
