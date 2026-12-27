import { useEffect, useId, useRef, useState } from 'react'
import { useAdventureStore } from '../../stores/adventureStore'
import { automacaoDe, useMapStore } from '../../stores/mapStore'
import type { GatilhoDoMundo } from '../../types/map'
import { novoGatilho } from '../../regras/mundoQueMuda'
import { EFEITOS_MAX } from '../../regras/automacao/limites'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { Nota } from '../grimorio/Nota'
import { Toggle } from '../Toggle'
// A frase do que o clique fez usa a mesma linha do "Acionar agora" (`.lb-ao-acionar__feito`: some vazia).
import '../aoAcionar/aoAcionar.css'

/**
 * O MUNDO QUE MUDA (ideia 8, protótipo `docs/design/imersao/mundo/`) na ficha do pino de alavanca e do objeto que
 * serve de gatilho (alavanca de parede, roda de válvula, painel, disjuntor): o estado da aventura que ele troca, o
 * valor, "Perguntar antes" e o que puxar de novo faz. A lista do que muda NÃO mora aqui: é a que o mestre já monta
 * nos estados da aventura (porta, pino, zona, luz e rotina amarrados ao estado). Cada mudança é um passo do Ctrl+Z.
 *
 * "Passar para a lista" (20/12/2026, a opção A do HANDOFF): um clique tira esta ligação e põe o mesmo estado como o
 * primeiro passo de "Ao acionar", num passo só do Ctrl+Z (`passarParaALista`, `stores/mapa/fatiaDaAutomacao.ts`).
 */
export interface MudaOMundoFichaProps {
  alvo: { tipo: 'pino' | 'objeto'; id: string }
}

const PASSOU = 'Passou para a lista. Veja em Ao acionar.'
const LISTA_CHEIA = `Ao acionar já tem ${EFEITOS_MAX} passos: tire um para passar este.`

export function MudaOMundoFicha({ alvo }: MudaOMundoFichaProps) {
  const ids = useId()
  const aviso = useRef<HTMLParagraphElement>(null)
  const [passagem, setPassagem] = useState<'passou' | 'cheia' | null>(null)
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
  // O Ctrl+Z devolveu a ligação: o "Passou" de antes não vale mais (o reset durante o render, sem efeito).
  if (passagem === 'passou' && gatilho !== undefined) setPassagem(null)
  const passar = () => setPassagem(useMapStore.getState().passarParaALista(alvo, lista))
  // O botão some com a ligação: o foco vai ao aviso, que diz para onde ela foi (depois do render, quando ele tem texto).
  // Na lista cheia o botão fica, e o foco também.
  useEffect(() => {
    if (passagem === 'passou') aviso.current?.focus()
  }, [passagem])
  // "Cheia" só vale enquanto a lista está cheia: o mestre que tirou um passo não vê o aviso velho.
  const passos = useMapStore((state) => automacaoDe(state.map, alvo)?.efeitos.length ?? 0)
  const cheia = passagem === 'cheia' && passos >= EFEITOS_MAX

  if (lista.length === 0) {
    return (
      <section className="lb-section">
        <Nota ir={{ rotulo: 'Ir para Aventura', onClick: (evento) => useLivroDoMestreStore.getState().abrirPagina('aventura', evento.detail > 0) }}>
          Para {quem} mudar o mundo, crie antes um estado em Estado do mundo, como Energia: Ligada, Desligada.
        </Nota>
      </section>
    )
  }

  return (
    <section className="lb-section">
      {/* Montado desde o começo (vazio, o CSS o esconde): o leitor de tela anuncia o texto novo, e o foco tem onde cair. */}
      <p className="lb-ao-acionar__feito" role="status" tabIndex={-1} ref={aviso} data-feito={passagem === 'passou' ? '' : undefined}>
        {passagem === 'passou' && gatilho === undefined ? PASSOU : cheia ? LISTA_CHEIA : ''}
      </p>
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
          <div className="lb-field">
            <button type="button" className="gr-bt" aria-describedby={`${ids}-passar`} onClick={passar}>
              Passar para a lista
            </button>
            {/* `--fixa`: à vista embaixo do botão, não balão (lib/dicaDoPainel.ts); diz o que o clique tira antes do clique. */}
            <p className="lb-field__hint lb-field__hint--fixa" id={`${ids}-passar`}>
              O que {quem} muda hoje vira o primeiro passo de Ao acionar. A seção Muda o mundo fica vazia. Ctrl+Z desfaz. Depois
              disso os jogadores deixam de receber o recado automático do que viram ou ouviram (porta, luz): ponha um Avisar na
              lista se quiser.
            </p>
          </div>
        </>
      )}
    </section>
  )
}
