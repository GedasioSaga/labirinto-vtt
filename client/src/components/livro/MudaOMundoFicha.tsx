import { useId } from 'react'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { GatilhoDoMundo } from '../../types/map'
import { novoGatilho } from '../../regras/mundoQueMuda'
import { Toggle } from '../Toggle'

/**
 * O MUNDO QUE MUDA (ideia 8, protótipo `docs/design/imersao/mundo/`) na ficha do pino de alavanca e do objeto que
 * serve de gatilho (alavanca de parede, roda de válvula, painel, disjuntor): o estado da aventura que ele troca, o
 * valor, "Perguntar antes" e o que puxar de novo faz. A lista do que muda NÃO mora aqui: é a que o mestre já monta
 * nos estados da aventura (porta, pino, zona, luz e rotina amarrados ao estado). Cada mudança é um passo do Ctrl+Z.
 */
export interface MudaOMundoFichaProps {
  alvo: { tipo: 'pino' | 'objeto'; id: string }
}

export function MudaOMundoFicha({ alvo }: MudaOMundoFichaProps) {
  const ids = useId()
  const gatilho = useMapStore((state) =>
    alvo.tipo === 'pino' ? state.map.pins.find((p) => p.id === alvo.id)?.mudaOMundo : state.map.props.find((p) => p.id === alvo.id)?.mudaOMundo,
  )
  const estados = useAdventureStore((state) => state.adventure?.estados)
  const lista = estados ?? []
  const gravar = (novo: GatilhoDoMundo | undefined) => {
    const store = useMapStore.getState()
    if (alvo.tipo === 'pino') store.updatePin(alvo.id, { mudaOMundo: novo })
    else store.updateProp(alvo.id, { mudaOMundo: novo })
  }
  const estado = gatilho === undefined ? undefined : lista.find((e) => e.id === gatilho.estadoId)
  const quem = alvo.tipo === 'pino' ? 'a alavanca' : 'o objeto'

  if (lista.length === 0) {
    return (
      <section className="lb-section">
        <p className="lb-field__hint">
          Para {quem} mudar o mundo, crie antes um estado da aventura (Livro › Aventura › Estados do mundo), como Energia: Ligada,
          Desligada.
        </p>
      </section>
    )
  }

  return (
    <section className="lb-section">
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${ids}-estado`}>
          Muda o estado
        </label>
        <select
          id={`${ids}-estado`}
          className="gr-entrada"
          value={estado?.id ?? ''}
          onChange={(event) => {
            const escolhido = lista.find((e) => e.id === event.target.value)
            if (escolhido === undefined) return gravar(undefined)
            // O valor proposto é o primeiro que não é o de agora: a primeira puxada sempre muda algo.
            const valor = escolhido.valores.find((v) => v !== escolhido.atual) ?? escolhido.atual
            gravar(gatilho === undefined ? novoGatilho(escolhido.id, valor) : { estadoId: escolhido.id, valor, perguntar: gatilho.perguntar, deNovo: gatilho.deNovo })
          }}
        >
          <option value="">Nenhum</option>
          {lista.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>
      {gatilho !== undefined && estado !== undefined && (
        <>
          <div className="lb-field">
            <label className="lb-label" htmlFor={`${ids}-valor`}>
              Para
            </label>
            <select
              id={`${ids}-valor`}
              className="gr-entrada"
              value={estado.valores.includes(gatilho.valor) ? gatilho.valor : ''}
              aria-describedby={`${ids}-de-onde`}
              onChange={(event) => gravar({ ...gatilho, valor: event.target.value })}
            >
              {estado.valores.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            {/* Volta 3 do conselho no protótipo: dizer de onde vem a lista. */}
            <p className="lb-field__hint" id={`${ids}-de-onde`}>
              O que muda vem de {estado.nome} {gatilho.valor}, que você já monta nos estados da aventura: tudo o que obedece a {estado.nome} muda
              junto, em todas as cenas. Agora: {estado.atual}.
            </p>
          </div>
          <Toggle label="Perguntar antes" checked={gatilho.perguntar} describedBy={`${ids}-perguntar`} onChange={(perguntar) => gravar({ ...gatilho, perguntar })} />
          <p className="lb-field__hint" id={`${ids}-perguntar`}>
            {gatilho.perguntar
              ? 'Quando puxarem, você lê o pedido em Pedidos e escolhe Deixar ou Recusar. Quem puxou só vê a própria mão.'
              : 'Muda na hora em que puxarem. O aviso traz Desfazer.'}
          </p>
          <div className="lb-field">
            <label className="lb-label" htmlFor={`${ids}-de-novo`}>
              Puxar de novo
            </label>
            <select
              id={`${ids}-de-novo`}
              className="gr-entrada"
              value={gatilho.deNovo}
              onChange={(event) => gravar({ ...gatilho, deNovo: event.target.value === 'nada' ? 'nada' : 'volta' })}
            >
              <option value="volta">Volta ao que era</option>
              <option value="nada">Não faz nada (vale uma vez)</option>
            </select>
          </div>
        </>
      )}
    </section>
  )
}
