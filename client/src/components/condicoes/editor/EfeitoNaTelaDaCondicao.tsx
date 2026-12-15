import type { CondicaoPropria, EfeitoNaTela } from '../../../types/mapa/fichas'
import { Escolher } from '../../batalha/editor/pecas/controlesDaPeca'
import type { OpcaoDaPeca } from '../../batalha/editor/pecas/vocabulario'

type ValorDoEfeito = EfeitoNaTela | 'nenhum'

const OPCOES: readonly OpcaoDaPeca<ValorDoEfeito>[] = [
  { valor: 'nenhum', rotulo: 'Nenhum' },
  { valor: 'vidaBaixa', rotulo: 'Borda vermelha (vida baixa)' },
  { valor: 'veneno', rotulo: 'Verde e tremido (veneno)' },
  { valor: 'balanco', rotulo: 'A vista balança (bêbado)' },
]

export const EFEITO_NA_TELA_HINT = 'Muda a tela de quem joga com a ficha, se o efeito estiver ligado em Grupo › O corpo na tela.'

/** A condição com o efeito trocado; "Nenhum" tira a chave (a condição de antes volta igual). */
export function comEfeitoNaTela(condicao: CondicaoPropria, efeito: EfeitoNaTela | undefined): CondicaoPropria {
  if (efeito !== undefined) return { ...condicao, efeitoNaTela: efeito }
  const { efeitoNaTela: _antigo, ...sem } = condicao
  return sem
}

/** "Efeito na tela" no editor da condição (O CORPO NA TELA, PLANO.md §2). */
export function EfeitoNaTelaDaCondicao({ valor, aoMudar }: { valor: EfeitoNaTela | undefined; aoMudar(efeito: EfeitoNaTela | undefined): void }) {
  return (
    <div className="lb-field">
      <Escolher<ValorDoEfeito> rotulo="Efeito na tela" valor={valor ?? 'nenhum'} opcoes={OPCOES} onChange={(escolhido) => aoMudar(escolhido === 'nenhum' ? undefined : escolhido)} />
      <p className="lb-field__hint">{EFEITO_NA_TELA_HINT}</p>
    </div>
  )
}
