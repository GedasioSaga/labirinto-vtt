import { useMemo, useState } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { ROTULO_MOBILIA } from '../../../lib/mobilia'
import { TIPOS_DE_ESTATUA, TIPOS_DE_MARCA } from '../../../puzzles/estatuas/estatuasQueAndam'
import { casaDoPonto, casasDaGaleria, minimoNoMapa, regraDaGaleria } from '../../../puzzles/estatuas/noMapa'
import { ESTATUAS_NO_MAPA_MAX, type EstatuasDoPuzzle, type EstatuasNoMapa } from '../../../puzzles/tipos'
import { useMapStore } from '../../../stores/mapStore'
import type { Prop } from '../../../types/map'

/**
 * A GALERIA NO MAPA na ficha (01/12): o mestre põe as estátuas e as marcas no
 * mapa com o catálogo de objetos de sempre (a estátua de cavalo, a placa de
 * pressão...) e aqui marca quais andam e quais são marcas. Cada marca pode
 * pedir uma estátua certa. O começo é onde as estátuas estão quando ele as
 * marca; "Gravar o começo" o troca, "Pôr no começo" as leva de volta (no mapa,
 * com o Ctrl+Z do mapa). As mudanças da ficha têm o Desfazer do editor.
 */
interface Props {
  estatuas: EstatuasDoPuzzle
  noMapa: EstatuasNoMapa
  trocar: (mudanca: Partial<EstatuasDoPuzzle>) => void
}

function nomeDoObjeto(prop: Prop, grid: number): string {
  const tipo = prop.mobilia === undefined ? null : ROTULO_MOBILIA[prop.mobilia]
  const rotulo = typeof prop.playerLabel === 'string' && prop.playerLabel.trim() !== '' ? prop.playerLabel.trim() : (tipo ?? 'Objeto de imagem')
  const casa = casaDoPonto(prop.x, prop.y, grid)
  return `${rotulo} (coluna ${casa.col + 1}, linha ${casa.row + 1})`
}

export function EstatuasNoMapaNaFicha({ estatuas, noMapa, trocar }: Props) {
  const map = useMapStore((estado) => estado.map)
  const moveProp = useMapStore((estado) => estado.moveProp)
  const [todos, setTodos] = useState(false)
  const grid = map.grid
  const ehEstatua = (p: Prop) => p.mobilia !== undefined && TIPOS_DE_ESTATUA.includes(p.mobilia)
  const ehMarca = (p: Prop) => p.mobilia !== undefined && TIPOS_DE_MARCA.includes(p.mobilia)
  const marcadas = new Set(noMapa.estatuas.map((e) => e.propId))
  const dasMarcas = new Set(noMapa.marcas.map((m) => m.propId))
  // A lista curta: estátuas e placas do catálogo, mais o que já está marcado. "Todos os objetos" abre o resto.
  const opcoesDeEstatua = map.props.filter((p) => (todos || ehEstatua(p) || marcadas.has(p.id)) && !dasMarcas.has(p.id))
  const opcoesDeMarca = map.props.filter((p) => (todos || ehMarca(p) || dasMarcas.has(p.id)) && !marcadas.has(p.id))

  const mudarNoMapa = (proximo: EstatuasNoMapa) => trocar({ noMapa: proximo })
  const alternarEstatua = (prop: Prop, ligar: boolean) => {
    if (ligar && noMapa.estatuas.length >= ESTATUAS_NO_MAPA_MAX) return
    const estatuasNovas = ligar ? [...noMapa.estatuas, { propId: prop.id, x: prop.x, y: prop.y }] : noMapa.estatuas.filter((e) => e.propId !== prop.id)
    // A marca que pedia a estátua tirada passa a aceitar qualquer uma.
    const marcas = ligar ? noMapa.marcas : noMapa.marcas.map((m) => (m.estatua === prop.id ? { propId: m.propId } : m))
    mudarNoMapa({ estatuas: estatuasNovas, marcas })
  }
  const alternarMarca = (prop: Prop, ligar: boolean) => {
    if (ligar && noMapa.marcas.length >= ESTATUAS_NO_MAPA_MAX) return
    mudarNoMapa({ ...noMapa, marcas: ligar ? [...noMapa.marcas, { propId: prop.id }] : noMapa.marcas.filter((m) => m.propId !== prop.id) })
  }
  const pedirEstatua = (marcaId: string, estatua: string) => mudarNoMapa({ ...noMapa, marcas: noMapa.marcas.map((m) => (m.propId === marcaId ? (estatua === '' ? { propId: m.propId } : { propId: m.propId, estatua }) : m)) })
  const gravarComeco = () => mudarNoMapa({ ...noMapa, estatuas: noMapa.estatuas.map((e) => {
    const prop = map.props.find((p) => p.id === e.propId)
    return prop === undefined ? e : { propId: e.propId, x: prop.x, y: prop.y }
  }) })
  const porNoComeco = () => {
    for (const e of noMapa.estatuas) {
      const prop = map.props.find((p) => p.id === e.propId)
      if (prop !== undefined && (prop.x !== e.x || prop.y !== e.y)) moveProp(e.propId, e.x, e.y)
    }
  }

  // O que a ficha diz: falta algo, sem solução daqui, ou o mínimo de movimentos.
  const situacao = useMemo(() => {
    const casas = casasDaGaleria(map, noMapa)
    if (casas.estatuas.length === 0 || casas.marcas.length === 0) return 'Marque pelo menos uma estátua e uma marca no chão.'
    if (casas.estatuas.length < casas.marcas.length) return 'Há mais marcas do que estátuas: a porta nunca abriria.'
    const minimo = minimoNoMapa(casas.estatuas, casas.marcas, regraDaGaleria(map, noMapa, estatuas.puxar), estatuas.puxar)
    if (minimo === 0) return 'As estátuas já estão nas marcas: mova uma estátua no mapa e grave o começo.'
    if (minimo === null) return 'Daqui não tem solução pela regra (empurrar pede espaço atrás da estátua). Mude as estátuas ou ligue o puxar.'
    return `Resolve em ${minimo} ${minimo === 1 ? 'movimento' : 'movimentos'}, no mínimo, das posições de agora.`
  }, [map, noMapa, estatuas.puxar])

  const foraDoComeco = noMapa.estatuas.some((e) => {
    const prop = map.props.find((p) => p.id === e.propId)
    return prop !== undefined && (prop.x !== e.x || prop.y !== e.y)
  })

  return (
    <div className="pze-estatuas-no-mapa">
      <fieldset className="pze-grupo">
        <legend>Estátuas que andam (até {ESTATUAS_NO_MAPA_MAX})</legend>
        {opcoesDeEstatua.length === 0 && <p className="pze-nota">Nenhuma estátua nesta cena. Ponha uma pelo catálogo de objetos (Castelo, Estátua de cavalo) e volte aqui.</p>}
        {opcoesDeEstatua.map((p) => (
          <label key={p.id} className="pze-escolha">
            <input type="checkbox" checked={marcadas.has(p.id)} disabled={!marcadas.has(p.id) && noMapa.estatuas.length >= ESTATUAS_NO_MAPA_MAX} onChange={(ev) => alternarEstatua(p, ev.target.checked)} />
            {nomeDoObjeto(p, grid)}
          </label>
        ))}
      </fieldset>
      <fieldset className="pze-grupo">
        <legend>Marcas no chão (até {ESTATUAS_NO_MAPA_MAX})</legend>
        {opcoesDeMarca.length === 0 && <p className="pze-nota">Nenhuma marca nesta cena. Ponha uma Placa de pressão (catálogo de objetos) onde cada estátua deve parar.</p>}
        {opcoesDeMarca.map((p) => {
          const marca = noMapa.marcas.find((m) => m.propId === p.id)
          return (
            <div key={p.id} className="pze-escolha-linha">
              <label className="pze-escolha">
                <input type="checkbox" checked={marca !== undefined} disabled={marca === undefined && noMapa.marcas.length >= ESTATUAS_NO_MAPA_MAX} onChange={(ev) => alternarMarca(p, ev.target.checked)} />
                {nomeDoObjeto(p, grid)}
              </label>
              {marca !== undefined && noMapa.estatuas.length > 0 && (
                <label className="pze-escolha-pede">
                  Pede
                  <select value={marca.estatua ?? ''} onChange={(ev) => pedirEstatua(p.id, ev.target.value)}>
                    <option value="">Qualquer estátua</option>
                    {noMapa.estatuas.map((e) => {
                      const prop = map.props.find((q) => q.id === e.propId)
                      return (
                        <option key={e.propId} value={e.propId}>
                          {prop === undefined ? 'Estátua apagada' : nomeDoObjeto(prop, grid)}
                        </option>
                      )
                    })}
                  </select>
                </label>
              )}
            </div>
          )
        })}
      </fieldset>
      <CampoLiga rotulo="Mostrar todos os objetos" ajuda="Para usar como estátua ou marca um objeto que não é do catálogo de estátuas nem placa de pressão." ligado={todos} onChange={setTodos} />
      <p className="pze-nota" role="status">{situacao}</p>
      <div className="pze-linha-de-botoes">
        <Botao tamanho="p" disabled={noMapa.estatuas.length === 0 || !foraDoComeco} onClick={gravarComeco} title="O começo passa a ser onde as estátuas estão agora no mapa">
          Gravar o começo
        </Botao>
        <Botao tamanho="p" disabled={!foraDoComeco} onClick={porNoComeco} title="As estátuas voltam ao começo no mapa (o Ctrl+Z do mapa desfaz)">
          Pôr as estátuas no começo
        </Botao>
      </div>
      <p className="pze-nota">A porta ligada a este desafio abre quando toda marca tem estátua. O selo do desafio pode ficar em lugar nenhum: a jogadora empurra direto no mapa.</p>
    </div>
  )
}
