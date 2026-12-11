/**
 * A BALA NA MIRA: a bala com que a mira abre, a quantidade que ela mostra e a opção de bala (o rádio com o dano, o
 * efeito e o "Ao acertar"). Saiu de `MiraDoGolpe.tsx` no corte da Fase 3; só a mira a usa.
 */

import { formatarNumero, type BalaNaTela, type DanoNaTela, type GolpeNaTela } from '../dadosDoMenu'

export const SEM_BALAS: readonly BalaNaTela[] = []

/**
 * MUNIÇÃO: a bala com que a mira abre. Na arma que exige munição é a primeira que tem (não há "Sem bala
 * especial"); `null` = sem bala especial. Conserto de 27/11/2026 (Bala de Prata, 72 que chegava 55): o Dano
 * base, o Perfurante e a bala marcada abrem todos por ela; antes o Dano base abria com o da arma sem bala, e
 * clicar na bala já marcada não refazia a conta.
 */
export function balaAoAbrir(golpe: GolpeNaTela): BalaNaTela | null {
  if (golpe.exigeMunicao !== true) return null
  return (golpe.balas ?? SEM_BALAS).find((bala) => (bala.municao ?? 0) > 0) ?? null
}

/** "3 na mochila" (bala ligada à munição da mochila) ou "Qtd. 6" (o texto da ficha, só mostra); vazio = nada a dizer. */
export function quantidadeDaBala(bala: Pick<BalaNaTela, 'municao' | 'quantidade' | 'doPente'>): string {
  // "0", não "nenhuma": a mira estreita cortava a frase longa, e o zero é o que o mestre procura.
  if (bala.municao !== undefined) return `${bala.municao} ${bala.doPente === true ? 'no pente' : 'na mochila'}`
  return bala.quantidade === '' ? '' : `Qtd. ${bala.quantidade}`
}

/**
 * Uma bala na escolha da mira: o nome, o dano como a ficha diz ("+15" soma,
 * "40" troca) e o total do ataque com ela; embaixo, o efeito numa linha (o
 * texto inteiro no `title`) e a quantidade, que só mostra.
 */
export function OpcaoDeBala({
  nome,
  marcada,
  titulo,
  danoTexto,
  total,
  detalhe,
  quantidade = '',
  onEscolher,
  semMunicao = false,
  aoAcertar = '',
}: {
  nome: string
  marcada: boolean
  titulo: string
  danoTexto: string
  total: DanoNaTela
  detalhe: string
  /** Conserto de 27/11/2026: a condição que a bala põe no acerto, numa linha própria (não corta, como o efeito). '' = nada. */
  aoAcertar?: string
  /** "3 na mochila" / "Qtd. 6": fica fora do `detalhe` porque o efeito longo corta com reticências e a contagem não pode sumir. */
  quantidade?: string
  onEscolher: () => void
  /** MUNIÇÃO: a mochila não tem esta bala; a opção fica apagada e não se escolhe (o tiro seria recusado). */
  semMunicao?: boolean
}) {
  const dica = [detalhe, quantidade].filter(Boolean).join(' · ')
  const dicaInteira = [dica, aoAcertar].filter(Boolean).join(' · ')
  return (
    <label className={semMunicao ? 'bt-bala bt-bala--sem' : 'bt-bala'} title={dicaInteira === '' ? undefined : dicaInteira}>
      <input type="radio" name={nome} checked={marcada} disabled={semMunicao} onChange={onEscolher} />
      <span className="bt-bala__nome">
        {titulo}
        {dica !== '' && (
          <span className="bt-bala__linha">
            {detalhe !== '' && <small className="bt-bala__det">{detalhe}</small>}
            {quantidade !== '' && <small className="bt-bala__qtd">{detalhe === '' ? quantidade : `· ${quantidade}`}</small>}
          </span>
        )}
        {aoAcertar !== '' && <small className="bt-bala__acerto">{aoAcertar}</small>}
      </span>
      <span className="bt-bala__dano">
        <span className="bt-bala__fonte">{danoTexto}</span>
        <b>{total.valor === null ? 'à mão' : `= ${formatarNumero(total.valor)}`}</b>
      </span>
    </label>
  )
}
