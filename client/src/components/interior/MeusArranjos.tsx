import { useId, useState } from 'react'
import { NOME_MAXIMO_DO_ARRANJO, type ArranjoSalvo } from '../../regras/interior/meusArranjos'
import { useAdventureStore } from '../../stores/adventureStore'
import type { DesenhoDaMiniatura, FaixaDaSala, PlantaDaSala } from './desenhoDaMiniatura'
import { Lapis, Lixeira } from './iconesDosArranjos'
import { MiniaturaDoArranjo } from './MiniaturaDoArranjo'
import * as R from './rotulosDoInterior'

interface Props {
  /** Os arranjos guardados na aventura cujo modelo esta versão do app conhece, na ordem em que foram guardados. */
  arranjos: readonly ArranjoSalvo[]
  /** O id do arranjo que o último clique desta escolha aplicou (fica marcado até outro clique mudar a sala). */
  marcado: string | null
  planta: PlantaDaSala | null
  faixa: FaixaDaSala | null
  /** A miniatura de cada arranjo nesta sala, pelo id; o que a fila ociosa ainda não fez falta. */
  desenhoDe: (id: string) => DesenhoDaMiniatura | null
  /** "Quarto · Casal com lareira · Medieval, Médio". */
  descricaoDe: (arranjo: ArranjoSalvo) => string
  onAplicar: (arranjo: ArranjoSalvo) => void
}

/** O arranjo apagado agora, com o lugar dele na lista: o Desfazer o devolve ali. */
interface Apagado {
  readonly arranjo: ArranjoSalvo
  readonly posicao: number
}

/**
 * "MEUS ARRANJOS" (18/12/2026), no topo da escolha do interior: os arranjos que o mestre guardou com a estrela, em
 * qualquer sala da aventura, cada um com a miniatura feita para ESTA sala. Um clique aplica (`onAplicar`); o aplicado
 * fica marcado. O lápis renomeia e a lixeira apaga, com Desfazer. Tudo grava na aventura, fora do Ctrl+Z do mapa.
 */
export function MeusArranjos({ arranjos, marcado, planta, faixa, desenhoDe, descricaoDe, onAplicar }: Props) {
  const idDoTitulo = useId()
  const idDaDica = useId()
  const idDoNome = useId()
  const [renomeando, setRenomeando] = useState<{ readonly id: string; readonly nome: string } | null>(null)
  const [apagado, setApagado] = useState<Apagado | null>(null)
  if (arranjos.length === 0 && apagado === null) return null

  const apagar = (arranjo: ArranjoSalvo) => {
    const lista = useAdventureStore.getState().adventure?.arranjos ?? []
    const posicao = lista.findIndex((a) => a.id === arranjo.id)
    useAdventureStore.getState().apagarMeuArranjo(arranjo.id)
    setApagado({ arranjo, posicao })
    if (renomeando?.id === arranjo.id) setRenomeando(null)
  }
  const desfazer = () => {
    if (apagado === null) return
    useAdventureStore.getState().guardarMeuArranjo(apagado.arranjo, apagado.posicao)
    setApagado(null)
  }
  const renomear = () => {
    if (renomeando === null) return
    if (useAdventureStore.getState().renomearMeuArranjo(renomeando.id, renomeando.nome)) setRenomeando(null)
  }
  const emRenomeio = renomeando === null ? undefined : arranjos.find((a) => a.id === renomeando.id)

  return (
    <div className="lb-field lb-interior__meus-arranjos">
      <span id={idDoTitulo} className="lb-label">
        {R.ROTULO_DOS_MEUS}
      </span>
      <p id={idDaDica} className="lb-field__hint">
        {R.DICA_DOS_MEUS}
      </p>
      {arranjos.length > 0 && (
        <ul className="lb-seg lb-seg--grid lb-interior__meus" aria-labelledby={idDoTitulo} aria-describedby={idDaDica}>
          {arranjos.map((a) => (
            <li key={a.id} className="lb-interior__meu">
              <CartaoDoArranjo
                nome={a.nome}
                descricao={descricaoDe(a)}
                marcado={a.id === marcado}
                planta={planta}
                faixa={faixa}
                desenho={desenhoDe(a.id)}
                onAplicar={() => onAplicar(a)}
              />
              <div className="lb-interior__meu-acoes">
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact lb-interior__acao-do-meu" aria-label={R.renomearArranjo(a.nome)} title={R.renomearArranjo(a.nome)} onClick={() => setRenomeando({ id: a.id, nome: a.nome })}>
                  <Lapis />
                </button>
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact lb-interior__acao-do-meu" aria-label={R.apagarArranjo(a.nome)} title={R.apagarArranjo(a.nome)} onClick={() => apagar(a)}>
                  <Lixeira />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {emRenomeio !== undefined && renomeando !== null && (
        <form
          className="lb-interior__guardar"
          onSubmit={(e) => {
            e.preventDefault()
            renomear()
          }}
        >
          <label className="lb-label" htmlFor={idDoNome}>
            {R.novoNomeDe(emRenomeio.nome)}
          </label>
          <input
            id={idDoNome}
            className="lb-input"
            value={renomeando.nome}
            maxLength={NOME_MAXIMO_DO_ARRANJO}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setRenomeando({ id: renomeando.id, nome: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setRenomeando(null)
              }
            }}
          />
          <div className="lb-interior__botoes">
            <button type="submit" className="lb-btn lb-btn--primary" disabled={renomeando.nome.trim() === ''}>
              {R.GUARDAR}
            </button>
            <button type="button" className="lb-btn lb-btn--ghost" onClick={() => setRenomeando(null)}>
              {R.CANCELAR}
            </button>
          </div>
        </form>
      )}
      {apagado !== null && (
        <p className="lb-field__hint lb-interior__apagado" role="status">
          {R.arranjoApagado(apagado.arranjo.nome)}
          <button type="button" className="lb-btn lb-btn--compact" onClick={desfazer}>
            {R.DESFAZER_O_APAGAR}
          </button>
        </p>
      )}
    </div>
  )
}

interface PropsDoCartao {
  nome: string
  descricao: string
  marcado: boolean
  planta: PlantaDaSala | null
  faixa: FaixaDaSala | null
  desenho: DesenhoDaMiniatura | null
  onAplicar: () => void
}

/**
 * Um cartão de "Meus arranjos": a miniatura do arranjo NESTA sala, o nome que o mestre deu e, embaixo, o modelo, a
 * versão, a época e a riqueza. O nome acessível é o do arranjo ("Taverna do Jorge"); o aplicado leva `aria-current`.
 */
function CartaoDoArranjo({ nome, descricao, marcado, planta, faixa, desenho, onAplicar }: PropsDoCartao) {
  const idDaDescricao = useId()
  const idDoNaoCabe = useId()
  // Desenho pronto sem nenhuma peça posta: o arranjo não cabe nesta sala (o clique diria o que faltou).
  const naoCabe = desenho !== null && desenho.postas === 0
  return (
    <button
      type="button"
      aria-label={nome}
      aria-describedby={naoCabe ? `${idDaDescricao} ${idDoNaoCabe}` : idDaDescricao}
      aria-current={marcado ? 'true' : undefined}
      className="lb-seg__option lb-interior__cartao lb-interior__cartao-meu"
      data-pronta={desenho !== null ? '' : undefined}
      onClick={onAplicar}
    >
      <span className="lb-interior__quadro" data-nao-cabe={naoCabe ? '' : undefined}>
        {planta !== null && <MiniaturaDoArranjo planta={planta} desenho={desenho} faixa={faixa} />}
        {naoCabe && (
          <span id={idDoNaoCabe} className="lb-interior__nao-cabe">
            {R.NAO_CABE}
          </span>
        )}
      </span>
      <span className="lb-interior__texto">
        <span className="lb-interior__nome">{nome}</span>
        <span id={idDaDescricao} className="lb-interior__variante">
          {descricao}
        </span>
      </span>
    </button>
  )
}
