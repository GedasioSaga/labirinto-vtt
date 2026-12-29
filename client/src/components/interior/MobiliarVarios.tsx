import { useId, useState } from 'react'
import { nomeDoPiso } from '../../lib/pisos'
import type { ModoDoInterior, PedidoDoInterior } from '../../regras/interior/aplicar'
import type { CitadoQueFicou } from '../../regras/interior/citados'
import { nomeDoModelo } from '../../regras/interior/modelos'
import { casaDividida } from '../../regras/interior/planta/casaDividida'
import { PRIMEIRA_VEZ } from '../../regras/interior/saidaDaVez'
import type { OpcoesDaSaida } from '../../regras/interior/saidaDaVez'
import { comAVersaoDoNome, modeloSugerido, modelosNaOrdem } from '../../regras/interior/sugestao'
import { useMapStore } from '../../stores/mapStore'
import type { Region } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'
import { casasDaSala, listasDeFora, modeloDaEpoca, novaChave, passoDosMoveisNoTopo } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import * as R from './rotulosDoInterior'

interface Props {
  salaId: string
  comodos: readonly Region[]
  titulo: string
  dica: string
  epoca: Epoca
  opcoes: OpcoesDaSaida
  modo: ModoDoInterior
  grade: number
  /** Mostra o piso na frente do nome ("Mobiliar todos os pisos"). */
  comPiso?: boolean
}

/**
 * "MOBILIAR A CASA" e "MOBILIAR TODOS OS PISOS" (PARTE-4, passo 5): uma linha por cômodo, com o modelo sugerido e
 * trocável, e um botão que mobilia todos num passo só do Ctrl+Z. Os ajustes do arranjo são os da escolha aberta.
 */
export function MobiliarVarios({ salaId, comodos, titulo, dica, epoca, opcoes, modo, grade, comPiso = false }: Props) {
  const [escolhidos, setEscolhidos] = useState<Readonly<Record<string, string>>>({})
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const [feito, setFeito] = useState<string | null>(null)
  // Os móveis que este botão pôs: o Desfazer do aviso só vale enquanto o passo deles for o último (como na escolha).
  const [postos, setPostos] = useState<readonly string[]>([])
  const podeDesfazer = useMapStore((s) => passoDosMoveisNoTopo(s.past, s.map, postos))
  const regions = useMapStore((s) => s.map.regions)
  const idBase = useId()
  const idDoTitulo = useId()
  const modelos = modelosNaOrdem('').filter((m) => modeloDaEpoca(m, epoca))
  const modeloDe = (r: Region): string => escolhidos[r.id] ?? modeloSugerido(r.room?.name ?? '', casasDaSala(r, grade))
  const nomeDo = (r: Region): string => {
    const nome = r.room?.name?.trim() || R.COMODO_SEM_NOME
    return comPiso ? `${nomeDoPiso(r.piso ?? 0)} · ${nome}` : nome
  }
  const dividida = (id: string): boolean => casaDividida({ regions }, id)
  const aMobiliar = comodos.filter((r) => !dividida(r.id))
  const mobiliar = () => {
    // Aqui não há versão para escolher: no Hospital, quem diz se é a recepção ou a cirurgia é o nome do cômodo.
    const pedidos: PedidoDoInterior[] = aMobiliar.map((r) => {
      const modeloId = modeloDe(r)
      return { salaId: r.id, modeloId, modo, vez: PRIMEIRA_VEZ, opcoes: comAVersaoDoNome(opcoes, r.room?.name ?? '', modeloId), fora: listasDeFora() }
    })
    const resultados = useMapStore.getState().mobiliarComodos(pedidos, novaChave(`varios:${salaId}`))
    if (resultados === null) return
    setPostos(resultados.flatMap((r) => r.postos))
    setFicaram(resultados.flatMap((r) => r.ficaram))
    setFeito(R.feitoDosVarios(resultados.filter((r) => r.recusa === undefined).length))
  }
  const desfazer = () => {
    if (!podeDesfazer) return
    useMapStore.getState().undo()
    setPostos([])
    setFicaram([])
    setFeito(null)
  }
  return (
    <section className="lb-interior__varios" aria-labelledby={idDoTitulo}>
      <h4 id={idDoTitulo} className="lb-interior__subtitulo">
        {titulo}
      </h4>
      <p className="lb-field__hint">{dica}</p>
      <div className="lb-interior__linhas">
        {comodos.map((r, i) => (
          <div key={r.id} className="lb-interior__linha">
            <label htmlFor={`${idBase}-${i}`}>{nomeDo(r)}</label>
            {dividida(r.id) ? (
              <span id={`${idBase}-${i}`} className="lb-field__hint">
                {R.JA_DIVIDIDA}
              </span>
            ) : (
              <select id={`${idBase}-${i}`} className="lb-input" value={modeloDe(r)} onChange={(e) => setEscolhidos({ ...escolhidos, [r.id]: e.target.value })}>
                {modelos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {nomeDoModelo(m, epoca)}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
      <button type="button" className="lb-btn lb-btn--block" disabled={aMobiliar.length === 0} onClick={mobiliar}>
        {R.botaoDosVarios(aMobiliar.length)}
      </button>
      {feito !== null && (
        <p className="lb-field__hint lb-interior__status" role="status">
          {feito}
        </p>
      )}
      <AvisoDosCitados ficaram={ficaram} onDesfazer={desfazer} podeDesfazer={podeDesfazer} />
    </section>
  )
}
