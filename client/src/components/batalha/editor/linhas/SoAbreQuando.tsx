import type { ObjetoJson, TipoDeRequisito, ValorJson } from '../../../../lib/batalha/requisitos/modelo'
import { ehObjetoJson, requisitoNovo, textoDoJson, tipoNaTela, type OpcoesDasFontes } from '../../blocos/requisitosNaTela'

/** As duas horas que trancam uma técnica, com o nome do botão. A busca dos requisitos também as acha (B9 e B10). */
const HORAS: readonly { tipo: TipoDeRequisito; rotulo: string }[] = [
  { tipo: 'caiu', rotulo: 'Quem usa cair a 0 de vida' },
  { tipo: 'derrubou', rotulo: 'Derrubar inimigos nesta batalha' },
]

/** Os tipos já postos, soltos ou dentro de um "Um destes". */
function tiposPostos(todos: readonly ValorJson[]): string[] {
  return todos.filter(ehObjetoJson).flatMap((peca: ObjetoJson) => (Array.isArray(peca.umDestes) ? peca.umDestes.filter(ehObjetoJson) : [peca]).map((uma) => textoDoJson(uma, 'tipo')))
}

/**
 * SÓ ABRE QUANDO (pedido de 28/12/2026): o atalho para trancar a técnica até o dono cair ou derrubar N inimigos. Só põe o
 * requisito na lista de baixo, onde os números dele se editam (uma coisa, um lugar); o que já está lá sai daqui.
 */
export function SoAbreQuando({ todos, fontes, onPor }: { todos: readonly ValorJson[]; fontes: OpcoesDasFontes; onPor: (peca: ObjetoJson) => void }) {
  const postos = tiposPostos(todos)
  const livres = HORAS.filter((hora) => !postos.includes(hora.tipo))
  const nenhuma = livres.length === HORAS.length
  return (
    <div className="lb-req__marcas" role="group" aria-label="Só abre quando">
      <span className="lb-ed__rot">Só abre quando</span>
      {livres.map((hora) => (
        <button
          key={hora.tipo}
          type="button"
          className="lb-ed__bt lb-ed__bt--p"
          onClick={() => {
            const daHora = tipoNaTela(hora.tipo)
            if (daHora !== undefined) onPor(requisitoNovo(daHora, fontes))
          }}
        >
          + {hora.rotulo}
        </button>
      ))}
      <span className="lb-ed__dica">
        {livres.length === 0 ? 'para abrir com qualquer um dos dois, clique em Virar "Um destes" no grupo' : nenhuma ? 'fechada, a habilidade fica cinza com o motivo e a conta' : 'o que já está posto se edita na lista abaixo'}
      </span>
    </div>
  )
}
