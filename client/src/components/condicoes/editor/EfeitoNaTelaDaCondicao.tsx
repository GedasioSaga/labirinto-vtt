import { useRef, type ComponentType, type RefObject } from 'react'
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

export const EFEITO_NA_TELA_HINT = 'Muda a tela de quem joga com a ficha, se o efeito estiver ligado em Cena › O corpo na tela.'

/** A condição com o efeito trocado; "Nenhum" tira a chave (a condição de antes volta igual). */
export function comEfeitoNaTela(condicao: CondicaoPropria, efeito: EfeitoNaTela | undefined): CondicaoPropria {
  if (efeito !== undefined) return { ...condicao, efeitoNaTela: efeito }
  const { efeitoNaTela: _antigo, ...sem } = condicao
  return sem
}

export interface AvisoDoEfeitoProps {
  efeito: EfeitoNaTela
  /** Onde está a escolha: ligado o efeito, o aviso some e o foco volta para ela. */
  controle: RefObject<HTMLElement | null>
}

export interface EfeitoNaTelaDaCondicaoProps {
  valor: EfeitoNaTela | undefined
  aoMudar(efeito: EfeitoNaTela | undefined): void
  /** Embaixo do efeito escolhido: o que falta para ele aparecer. Vem de quem lê a aventura; ausente = nada. */
  Aviso?: ComponentType<AvisoDoEfeitoProps>
}

/** "Efeito na tela" no editor da condição (O CORPO NA TELA, PLANO.md §2). */
export function EfeitoNaTelaDaCondicao({ valor, aoMudar, Aviso }: EfeitoNaTelaDaCondicaoProps) {
  const campo = useRef<HTMLDivElement>(null)
  return (
    <div ref={campo} className="lb-field">
      <Escolher<ValorDoEfeito> rotulo="Efeito na tela" valor={valor ?? 'nenhum'} opcoes={OPCOES} onChange={(escolhido) => aoMudar(escolhido === 'nenhum' ? undefined : escolhido)} />
      <p className="lb-field__hint">{EFEITO_NA_TELA_HINT}</p>
      {valor !== undefined && Aviso !== undefined && <Aviso efeito={valor} controle={campo} />}
    </div>
  )
}
