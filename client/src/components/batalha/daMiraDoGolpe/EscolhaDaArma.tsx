/**
 * B38: A ARMA NA MIRA. A técnica que soma o Dano da Arma ou o Dano da Bala, de quem leva mais de uma: o rádio "Qual arma?",
 * cada uma com a conta pronta e o total, já marcada a do golpe (`armaDaTecnica` diz qual). Trocar a arma troca o golpe
 * inteiro pelo feito com ela: a conta, a bala do pente dela, o Perfurante e as perguntas. Só a mira usa.
 */

import { formatarNumero, type DanoNaTela, type GolpeNaTela } from '../dadosDoMenu'
import { mudancaNaMira, respostasAoAbrir } from './pedidoDaMira'
import './escolhaDaArma.css'

/** O golpe do menu com a arma escolhida; a do golpe (ou uma que ele já não tem) devolve o próprio. */
export function golpeComAArma(doMenu: GolpeNaTela, armaId: string | null): GolpeNaTela {
  const escolhida = armaId === doMenu.armaId ? undefined : doMenu.armas?.find((arma) => arma.id === armaId)
  if (escolhida === undefined) return doMenu
  // O "Usar mesmo assim" e o cinza são de quem abriu a mira, não da arma.
  const { armas, motivo, faltaDosRequisitos, forcarRequisitos } = doMenu
  return { ...escolhida.comEla(), armas, motivo, faltaDosRequisitos, forcarRequisitos }
}

/** Como a mira fica ao trocar para o golpe com outra arma: as respostas que ele ainda pergunta seguem, e o resto abre de novo. */
export function aoTrocarDeArma(golpe: GolpeNaTela, antes: Readonly<Record<string, string | number>>, opcaoChave: string | null) {
  const respostas = Object.fromEntries(Object.entries(respostasAoAbrir(golpe.perguntas)).map(([chave, padrao]) => [chave, antes[chave] ?? padrao]))
  // Como na opção e na resposta: o dano próprio delas tira a bala da conta.
  const proprio = golpe.opcoes?.find((opcao) => opcao.chave === opcaoChave)?.dano ?? mudancaNaMira(golpe, respostas).dano ?? null
  const { valor } = proprio ?? golpe.dano
  return {
    respostas,
    baseTexto: valor === null ? '' : String(valor),
    balaId: proprio === null ? (golpe.balaQueSai ?? null) : null,
    perfurante: (proprio === null ? golpe : (golpe.semBala ?? golpe)).perfurante,
  }
}

/** "10 Bala + 20 Pistola + 35 Percepção = 65": o total já está à direita. Sem número, a frase inteira. */
function contaSemOTotal({ valor, conta }: DanoNaTela): string {
  const igual = conta.lastIndexOf(' = ')
  return valor === null || igual < 0 ? conta : conta.slice(0, igual)
}

export function EscolhaDaArma({ idBase, golpe, onEscolher }: { idBase: string; golpe: GolpeNaTela; onEscolher: (armaId: string) => void }) {
  return (
    <>
      {golpe.armas !== undefined && (
        <fieldset className="bt-mira__balas">
          <legend>Qual arma?</legend>
          {golpe.armas.map((arma) => (
            <label key={arma.id} className="bt-bala">
              <input type="radio" name={`${idBase}-arma`} checked={golpe.armaId === arma.id} onChange={() => onEscolher(arma.id)} />
              <span className="bt-bala__nome">
                {arma.nome}
                <small className="bt-arma__conta">{contaSemOTotal(arma.dano)}</small>
              </span>
              <span className="bt-bala__dano">
                {arma.nota !== null && <span className="bt-bala__fonte">{arma.nota}</span>}
                <b>{arma.dano.valor === null ? 'à mão' : `= ${formatarNumero(arma.dano.valor)}`}</b>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {golpe.avisoDaArma !== undefined && (
        <p className="bt-mira__nota bt-arma__aviso" role="status">
          {golpe.avisoDaArma}
        </p>
      )}
    </>
  )
}
