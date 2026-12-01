import { CRITA_ATE_MAX, CRITICO_VEZES_MAX, CRITICO_VEZES_MIN, type CriticoDaPecaDaCondicao } from '../../../../lib/condicoes/modelo'
import { Caixa, Frase, Numero, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'

/** A faixa de partida ao ligar o "crita com 1 a N" e o multiplicador de partida ao ligar o "crítico vale x". */
const CRITA_ATE_DE_PARTIDA = 3
const CRITICO_DE_PARTIDA = 2

/** O crítico sem o campo `chave` (a opção desligada volta ao de sempre). */
function sem<P extends CriticoDaPecaDaCondicao>(peca: P, chave: keyof CriticoDaPecaDaCondicao): P {
  const copia = { ...peca }
  delete copia[chave]
  return copia
}

/**
 * L10 do laboratório (CRI): as duas opções do crítico, na Marca e no Ataca com. Cada uma liga e desliga sozinha:
 * "O alvo crita com o d20 de 1 a N" (o de sempre é só o 1) e "O crítico vale xM" (o de sempre é x1,5).
 */
export function CriticoDaPeca<P extends CriticoDaPecaDaCondicao>({ peca, aoMudar }: { peca: P; aoMudar: (peca: P) => void }) {
  return (
    <>
      <Frase>
        <Caixa rotulo="O alvo crita com o d20 de 1 a" marcado={peca.critaAte !== undefined} onChange={(liga) => aoMudar(liga ? { ...peca, critaAte: CRITA_ATE_DE_PARTIDA } : sem(peca, 'critaAte'))} />
        {peca.critaAte !== undefined && <Numero rotulo="Crita até" valor={peca.critaAte} minimo={2} maximo={CRITA_ATE_MAX} onChange={(critaAte) => aoMudar({ ...peca, critaAte })} />}
      </Frase>
      <Frase>
        <Caixa rotulo="O crítico vale" marcado={peca.critico !== undefined} onChange={(liga) => aoMudar(liga ? { ...peca, critico: CRITICO_DE_PARTIDA } : sem(peca, 'critico'))} />
        {peca.critico !== undefined && (
          <>
            <Numero rotulo="Vezes o dano no crítico" valor={peca.critico} minimo={CRITICO_VEZES_MIN} maximo={CRITICO_VEZES_MAX} onChange={(critico) => aoMudar({ ...peca, critico })} />
            <Texto>vezes o dano</Texto>
          </>
        )}
      </Frase>
    </>
  )
}
