import type { SomPelaPortaNoFio } from '../../net/protocoloDoSomPelaPorta'
import { fraseDoSom } from '../../regras/somPelaPorta'
import './sonsPelaPorta.css'

/**
 * SOM PELA PORTA (ideia 7), a frase embaixo do mapa: o que as fichas dela ouvem agora, como o mestre escreveu
 * ("Marteladas, abafado, vem de baixo, à esquerda"). Serve a quem joga sem som e confirma o que sai da caixa: a lista é
 * a mesma que o tocador toca (`sonsDosObjetosDoJogador.ts`). Nunca diz de que sala é. Sem nada chegando, some.
 *
 * `data-volume` e `data-filtro-hz` são o que foi pedido ao áudio (a prova mede por eles; medir não é ouvir).
 */
export function SonsPelaPorta({ lista }: { lista: readonly SomPelaPortaNoFio[] | undefined }) {
  const sons = lista ?? []
  return (
    <div className="pp-sons-porta" role="status" aria-live="polite" aria-label="Sons que chegam" data-sons={sons.length}>
      {sons.map((item) => (
        <p key={item.chave} className="pp-sons-porta__som" data-abafado={item.abafado === true ? 'sim' : 'nao'} data-volume={item.som.volume} data-filtro-hz={item.filtroHz}>
          <span className="pp-sons-porta__onda" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {fraseDoSom(item.texto, item.abafado === true, item.lado ?? null)}
        </p>
      ))}
    </div>
  )
}
