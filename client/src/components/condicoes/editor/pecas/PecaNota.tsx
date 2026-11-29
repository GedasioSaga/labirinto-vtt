import { useId, useState } from 'react'
import { NOTA_DA_CONDICAO_MAX } from '../../../../lib/condicoes/modelo'
import { Nota } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

/** Linhas da caixa de texto ao abrir (cresce com o arrasto do canto). */
const LINHAS_DA_NOTA = 3

/**
 * NOTA (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md D7): o que a condição só LEMBRA ao
 * mestre, às claras (o app não aplica nada). Nasceu na E1 com o mínimo; na E5 ganhou a caixa de várias linhas (os
 * lembretes das 6 das fichas passam de 200 letras), a conta das letras e o "Pôr peça".
 *
 * Como o `TextoCurto` das peças: apagar tudo não grava (o leitor recusa a Nota vazia); o campo fica vermelho até
 * voltar a ter texto, e sair dele volta ao último texto gravado.
 */
export function PecaNota({ peca, aoMudar }: PropsDaPecaDaCondicao<'nota'>) {
  const id = useId()
  const [digitado, setDigitado] = useState<string | null>(null)
  const naTela = digitado ?? peca.texto
  const vazia = naTela.trim() === ''
  return (
    <>
      <div className="lb-pc__campo">
        <label className="lb-pc__rot" htmlFor={id}>
          O que ela lembra ao mestre
        </label>
        <textarea
          id={id}
          className="lb-pc__txt lb-cde-lembrete"
          rows={LINHAS_DA_NOTA}
          value={naTela}
          maxLength={NOTA_DA_CONDICAO_MAX}
          aria-invalid={vazia || undefined}
          aria-describedby={`${id}-conta`}
          spellCheck
          onChange={(evento) => {
            const texto = evento.target.value
            setDigitado(texto)
            if (texto.trim() !== '') aoMudar({ ...peca, texto })
          }}
          onBlur={() => setDigitado(null)}
        />
        <span className="lb-pc__nota-curta" id={`${id}-conta`}>
          {vazia ? 'Vazia, a nota não grava: escreva o lembrete.' : `${naTela.length} de ${NOTA_DA_CONDICAO_MAX} letras`}
        </span>
      </div>
      <Nota>Só lembra: aparece no cartão e no texto da habilidade que a põe. O app não aplica nada.</Nota>
    </>
  )
}
