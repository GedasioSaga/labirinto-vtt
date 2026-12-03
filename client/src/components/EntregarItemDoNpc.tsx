import { useId, useState, type KeyboardEvent } from 'react'
import { ITEM_QUANTIDADE_MAX, quantidadeDe, type ItemParaDar } from '../lib/items'
import { moedasLabel } from '../lib/troca'
import type { EntregaDoNpc } from '../net/hostSession'
import { ponteDaEntrega } from '../stores/entregaDoNpc'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { CarriedItem } from '../types/map'
import { AdicionarAMochila } from './MochilaDoMestre'

/**
 * O NPC ENTREGA (N2, pedido do dono de 02/12, item 2: "a mecânica de npc entregar item"; resposta dele: "Mestre
 * manda pelo NPC"). No cartão "Mochila" do token do NPC e na ficha do NPC: o "Entregar item" escolhe de onde (a
 * mochila do NPC, o Acervo ou as moedas dele), o quê, quantos e a ficha de jogador ENCOSTADA nele. Quem confere e
 * grava é a sessão da sala (`entregarDoNpc`); o jogador lê "Hector 2 te entregou …" com o desenho do item.
 */
export interface EntregarItemDoNpcProps {
  /** O token do NPC no mapa. */
  npcTokenId: string
  /** "Hector 2": o nome do token no mapa do mestre. */
  npcNome: string
  /** A mochila do NPC de agora (a da cópia com ficha, ou `Token.mochila` sem ficha). */
  mochila: readonly CarriedItem[]
  moedas: number
}

type DeOnde = EntregaDoNpc['origem']['de']

/** "3" → 3; vazio ou torto = `null`. */
function inteiroDoTexto(texto: string): number | null {
  const limpo = texto.trim()
  return /^\d+$/.test(limpo) ? Number(limpo) : null
}

function escFecha(fechar: () => void): (event: KeyboardEvent<HTMLElement>) => void {
  return (event) => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    fechar()
  }
}

export function EntregarItemDoNpc({ npcTokenId, npcNome, mochila, moedas }: EntregarItemDoNpcProps) {
  const idBase = useId()
  const [aberto, setAberto] = useState(false)
  const [deOnde, setDeOnde] = useState<DeOnde>(mochila.length > 0 ? 'mochila' : 'acervo')
  const [vagaId, setVagaId] = useState(mochila[0]?.id ?? '')
  const [paraEscolhido, setParaEscolhido] = useState('')
  const [quantidadeTexto, setQuantidadeTexto] = useState('1')
  const [erro, setErro] = useState<string | null>(null)
  // As fichas encostadas mudam quando um token anda: o mapa novo refaz a lista.
  useMapStore((state) => state.map.tokens)

  const fechar = () => {
    setAberto(false)
    setErro(null)
  }
  if (!aberto) {
    return (
      <button type="button" className="lb-btn lb-btn--compact" aria-expanded={false} onClick={() => setAberto(true)}>
        Entregar item
      </button>
    )
  }

  const ponte = ponteDaEntrega()
  const alvos = ponte?.alvosDaEntregaDoNpc(npcTokenId) ?? []
  const para = alvos.find((alvo) => alvo.tokenId === paraEscolhido) ?? alvos[0]
  const vaga = mochila.find((item) => item.id === vagaId) ?? mochila[0]
  const tem = deOnde === 'moedas' ? moedas : deOnde === 'mochila' && vaga !== undefined ? quantidadeDe(vaga) : ITEM_QUANTIDADE_MAX

  const entregar = (origem: EntregaDoNpc['origem'], oQue: string): string | null => {
    if (ponte === null || para === undefined) return `Encoste a ficha de um jogador em ${npcNome} para entregar.`
    const motivo = ponte.entregarDoNpc({ npcTokenId, paraTokenId: para.tokenId, origem })
    if (motivo !== null) return motivo
    useToastStore.getState().push('info', `${npcNome} entregou ${oQue} a ${para.nome} (${para.jogador}).`)
    fechar()
    return null
  }

  const entregarEscolhido = () => {
    const quantos = inteiroDoTexto(quantidadeTexto) ?? 0
    if (quantos < 1 || quantos > tem) {
      setErro(`Diga quantos, de 1 a ${tem.toLocaleString('pt-BR')}.`)
      return
    }
    if (deOnde === 'moedas') {
      setErro(entregar({ de: 'moedas', moedas: quantos }, moedasLabel(quantos)))
      return
    }
    if (vaga === undefined) {
      setErro(`A mochila de ${npcNome} está vazia.`)
      return
    }
    setErro(entregar({ de: 'mochila', vagaId: vaga.id, quantidade: quantos }, quantos > 1 ? `${vaga.nome} ×${quantos}` : vaga.nome))
  }

  const doAcervo = (item: ItemParaDar, quantidade: number): string | null => entregar({ de: 'acervo', item, quantidade }, quantidade > 1 ? `${item.nome} ×${quantidade}` : item.nome)

  return (
    <div className="lb-inv-mestre__form" role="group" aria-label={`Entregar item de ${npcNome}`} onKeyDown={escFecha(fechar)}>
      {para === undefined ? (
        <p className="lb-ficha__vazio" role="status">
          {ponte === null ? 'Abra a sala: a entrega vai a uma ficha de jogador encostada.' : `Encoste a ficha de um jogador em ${npcNome} para entregar.`}
        </p>
      ) : (
        <>
          <div className="lb-inv-mestre__linha">
            <label className="lb-field" htmlFor={`${idBase}-para`}>
              <span className="lb-label">Para quem (encostado)</span>
              <select id={`${idBase}-para`} className="lb-input" value={para.tokenId} onChange={(event) => setParaEscolhido(event.target.value)}>
                {alvos.map((alvo) => (
                  <option key={alvo.tokenId} value={alvo.tokenId}>
                    {alvo.nome} ({alvo.jogador})
                  </option>
                ))}
              </select>
            </label>
            <label className="lb-field" htmlFor={`${idBase}-de`}>
              <span className="lb-label">De onde</span>
              <select
                id={`${idBase}-de`}
                className="lb-input"
                value={deOnde}
                onChange={(event) => {
                  const escolha = event.target.value
                  if (escolha === 'mochila' || escolha === 'acervo' || escolha === 'moedas') setDeOnde(escolha)
                  setQuantidadeTexto('1')
                  setErro(null)
                }}
              >
                <option value="mochila" disabled={mochila.length === 0}>
                  Da mochila de {npcNome}
                </option>
                <option value="acervo">Do Acervo (nasce novo)</option>
                <option value="moedas" disabled={moedas < 1}>
                  Moedas de {npcNome}
                </option>
              </select>
            </label>
          </div>
          {deOnde === 'acervo' ? (
            <AdicionarAMochila rotulo={`Entregar do Acervo a ${para.nome}`} onAdicionar={doAcervo} onFechar={fechar} />
          ) : (
            <div className="lb-inv-mestre__linha">
              {deOnde === 'mochila' && vaga !== undefined && (
                <label className="lb-field" htmlFor={`${idBase}-vaga`}>
                  <span className="lb-label">Item</span>
                  <select
                    id={`${idBase}-vaga`}
                    className="lb-input"
                    value={vaga.id}
                    onChange={(event) => {
                      setVagaId(event.target.value)
                      setQuantidadeTexto('1')
                    }}
                  >
                    {mochila.map((item) => (
                      <option key={item.id} value={item.id}>
                        {quantidadeDe(item) > 1 ? `${item.nome} (${quantidadeDe(item)})` : item.nome}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {tem > 1 && (
                <label className="lb-field" htmlFor={`${idBase}-qtd`}>
                  <span className="lb-label">{deOnde === 'moedas' ? `Quantas (tem ${tem.toLocaleString('pt-BR')})` : `Quantos (tem ${tem.toLocaleString('pt-BR')})`}</span>
                  <input id={`${idBase}-qtd`} className="lb-input" inputMode="numeric" value={quantidadeTexto} onChange={(event) => setQuantidadeTexto(event.target.value)} />
                </label>
              )}
            </div>
          )}
        </>
      )}
      {erro !== null && (
        <p className="lb-field__error" role="alert">
          {erro}
        </p>
      )}
      {(para === undefined || deOnde !== 'acervo') && (
        <div className="lb-inv__acoes">
          {para !== undefined && (
            <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" onClick={entregarEscolhido}>
              Entregar
            </button>
          )}
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={fechar}>
            Cancelar
          </button>
        </div>
      )}
    </div>
  )
}
