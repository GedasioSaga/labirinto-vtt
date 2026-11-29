import type { AlvoMasDoBloqueio, BloqueioDaCondicao, PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { Caixa, Frase, Nota, Segmentos, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'
import { BLOQUEIOS_NA_TELA, EXPLICA_DO_NAO_DESVIA, explicaDoNaoPodeSerAlvo, REACOES_DO_NAO_DESVIA_NA_TELA, reacoesDoNaoDesvia, type ReacoesDoNaoDesvia } from './vocabulario'

type Bloqueio = PecaDaCondicaoDa<'bloqueio'>

/** Os bloqueios com um ligado ou desligado; o desligado sai da lista (só os `true` ficam gravados). */
function comBloqueio(itens: Bloqueio['itens'], bloqueio: BloqueioDaCondicao, ligado: boolean): Bloqueio['itens'] {
  const { [bloqueio]: _antes, ...outros } = itens
  return ligado ? { ...outros, [bloqueio]: true } : outros
}

/** O que o "Não pode desviar" tira: as duas = sem `desviaTira` (o padrão de sempre); uma só = a lista com ela. */
function comReacoes(peca: Bloqueio, reacoes: ReacoesDoNaoDesvia): Bloqueio {
  const { desviaTira: _desviaTira, ...sem } = peca
  return reacoes === 'duas' ? sem : { ...sem, desviaTira: [reacoes] }
}

/** O `alvoMas` com só o que está desligado; nada desligado = ausente (a área pega e a ajuda pode, o padrão). */
function alvoMasDe(areaPega: boolean, ajudaPode: boolean): AlvoMasDoBloqueio | undefined {
  if (areaPega && ajudaPode) return undefined
  if (areaPega) return { ajuda: false }
  if (ajudaPode) return { area: false }
  return { area: false, ajuda: false }
}

function comAlvoMas(peca: Bloqueio, areaPega: boolean, ajudaPode: boolean): Bloqueio {
  const { alvoMas: _alvoMas, ...sem } = peca
  const alvoMas = alvoMasDe(areaPega, ajudaPode)
  return alvoMas === undefined ? sem : { ...sem, alvoMas }
}

/** O que o cartão de cada bloqueio explica: o "Não pode desviar" e o "Não pode ser alvo" dizem o que as sub-opções deixam. */
function explicaDe(peca: Bloqueio, bloqueio: BloqueioDaCondicao, padrao: string): string {
  if (bloqueio === 'naoDesvia') return EXPLICA_DO_NAO_DESVIA[reacoesDoNaoDesvia(peca)]
  if (bloqueio === 'naoAlvo') return explicaDoNaoPodeSerAlvo(peca.alvoMas)
  return padrao
}

/**
 * BLOQUEIO (`corpoBloqueio` do protótipo): o que quem está com ela não pode fazer. Um cartão por bloqueio,
 * com o nome e o que ele quer dizer na mesa; vários podem valer juntos.
 *
 * Condições personalizáveis (§1 linhas 12 e 13, E5): o que vinha embutido virou escolha à vista, logo abaixo do
 * bloqueio ligado. O "Não pode desviar" tira a Esquiva e o Contra-ataque, ou só um deles; o "Não pode ser alvo" deixa a
 * área pegar e a ajuda mirar, ou não. O padrão é o de sempre. As escolhas ficam gravadas com o bloqueio desligado,
 * para voltar quando o mestre o liga de novo.
 */
export function PecaBloqueio({ peca, aoMudar }: PropsDaPecaDaCondicao<'bloqueio'>) {
  const areaPega = peca.alvoMas?.area !== false
  const ajudaPode = peca.alvoMas?.ajuda !== false
  return (
    <>
      <fieldset className="lb-cd-bloqs">
        <legend className="lb-sr-only">O que não pode fazer</legend>
        {BLOQUEIOS_NA_TELA.map(({ bloqueio, nome, explica }) => (
          <label key={bloqueio} className="lb-cd-bloq">
            <input type="checkbox" checked={peca.itens[bloqueio] === true} onChange={(evento) => aoMudar({ ...peca, itens: comBloqueio(peca.itens, bloqueio, evento.target.checked) })} />
            <b>{nome}</b>
            <small>{explicaDe(peca, bloqueio, explica)}</small>
          </label>
        ))}
      </fieldset>
      {peca.itens.naoDesvia === true && (
        <Frase sub>
          <Texto forte>Não pode desviar</Texto>
          <Texto>tira</Texto>
          <Segmentos rotulo="O que o Não pode desviar tira" valor={reacoesDoNaoDesvia(peca)} opcoes={REACOES_DO_NAO_DESVIA_NA_TELA} onChange={(reacoes) => aoMudar(comReacoes(peca, reacoes))} />
        </Frase>
      )}
      {peca.itens.naoAlvo === true && (
        <>
          <Frase sub>
            <Texto forte>Não pode ser alvo,</Texto>
            <Texto>mas</Texto>
            <Caixa rotulo="o golpe em área pega" marcado={areaPega} onChange={(pega) => aoMudar(comAlvoMas(peca, pega, ajudaPode))} />
            <Caixa rotulo="um aliado pode ajudá-lo" marcado={ajudaPode} onChange={(pode) => aoMudar(comAlvoMas(peca, areaPega, pode))} />
          </Frase>
          {/* Honesto: o motor desta versão (lib/batalha/golpe.ts) ainda não lê o `alvoMas`; a escolha fica gravada. */}
          {(!areaPega || !ajudaPode) && <Nota>A batalha desta versão ainda deixa a área pegar e a ajuda mirar nele; a escolha fica gravada e vale quando ela passar a ler.</Nota>}
        </>
      )}
    </>
  )
}
