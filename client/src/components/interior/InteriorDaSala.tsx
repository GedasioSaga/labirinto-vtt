import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react'
import { trocarOsMoveis, type CitadoQueFicou } from '../../regras/interior/citados'
import { casaDividida } from '../../regras/interior/planta/casaDividida'
import { comodosDoLugar, type LugarDosComodos } from '../../regras/interior/planta/comodosAchados'
import { contarMudancas } from '../../regras/interior/planta/oQueOMestreMudou'
import { paredesDoMestre, temParedeDoMestre } from '../../regras/interior/planta/paredesDoMestre'
import { useMapStore } from '../../stores/mapStore'
import { usePrediosNoEditor } from '../../stores/prediosNoEditor'
import { MotivoDeEstarParado } from '../controleParado/ControleParado'
import { listasDeFora } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import { ComodosDaCasa } from './ComodosDaCasa'
import { EscolhaDoInterior } from './EscolhaDoInterior'
import { escolhaLembrada } from './escolhaLembrada'
import { ParedesQueNaoFecham } from './ParedesQueNaoFecham'
import { PlantaDaCasa } from './PlantaDaCasa'
import { botaoDaPlanta } from './plantasDaCasa'
import { RefazerAsParedes, type OQueHaNaCasa } from './RefazerAsParedes'
import * as P from './rotulosDaPlanta'
import * as C from './rotulosDosComodos'
import * as R from './rotulosDoInterior'
import { EstadoDaSala } from './EstadoDaSala'

type Aberta = 'nada' | 'mobiliar' | 'comodos' | 'planta' | 'refazer' | 'outrosMoveis'

/**
 * O MIOLO DA FICHA "INTERIOR" DA SALA (Cidade viva, parte 4, I3): fechada, a dica e o botão "Mobiliar"; aberta, a
 * escolha do modelo. Quem desenha a ficha em volta é o `RoomControls.tsx` (uma linha), com `key` pela sala: outra sala
 * escolhida começa fechada.
 *
 * A PLANTA DA CASA (parte 5, P7a): ao lado de "Mobiliar", "Dividir em cômodos", sempre à vista na casa grande; quando
 * não serve, desligado e com o motivo embaixo dos dois botões (`botaoDaPlanta`). Na casa que já tem planta, o mesmo
 * botão diz "Planta da casa" e abre a escolha mesmo com motivo: o "Tirar a planta" vale em qualquer dia. Nela o "Mobiliar"
 * fica parado, com o motivo e os dois botões que resolvem: para o mapa ela é uma sala só, e ele tirava os móveis de todos
 * os cômodos (o conselho, 24/12/2026).
 *
 * A CASA COM AS PAREDES DO DONO (27/12/2026): com dois cômodos ou mais separados por parede dele, o 1º botão mobilia cada
 * cômodo (`ComodosDaCasa`) e o 2º vira "Trocar a planta", que pergunta antes: as paredes dele saem com a planta nova. O
 * Mobiliar de sempre fica embaixo, em "Mobiliar como uma sala só": os arranjos guardados e os outros pisos estão nele.
 */
export function InteriorDaSala({ salaId }: { salaId: string }) {
  const [aberta, setAberta] = useState<Aberta>('nada')
  const props = useMapStore((s) => s.map.props)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const epocaDaCena = useMapStore((s) => s.map.epoca)
  const lugar = useMemo<LugarDosComodos>(() => ({ tipo: 'sala', salaId }), [salaId])
  // Adiado: arrastar a casa ou uma parede dela não espera a conta dos cômodos.
  const regionsDepois = useDeferredValue(regions)
  const wallsDepois = useDeferredValue(walls)
  const temComodos = useMemo(() => {
    const map = { regions: regionsDepois, walls: wallsDepois, grid }
    const sala = regionsDepois.find((r) => r.id === salaId)
    if (sala === undefined || !temParedeDoMestre(map, sala)) return false
    const { comodos } = comodosDoLugar(map, lugar)
    return comodos.length > 1 && comodos.some((c) => c.emprestada)
  }, [regionsDepois, wallsDepois, grid, salaId, lugar])
  /** O que há na casa que a planta nova tira ou pode tirar: a pergunta está aberta. */
  const [aRefazer, setARefazer] = useState<OQueHaNaCasa | null>(null)
  const [tirarSoltos, setTirarSoltos] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const idDoMotivo = useId()
  const idDoParado = useId()
  const idDeUmaSo = useId()
  // PRÉDIO POR FORA: a fachada cobriria os móveis e as paredes que ele vai escolher. Fica ligado ao fechar: é o que ele acabou de pôr.
  const ehPredio = regions.find((r) => r.id === salaId)?.room?.predio !== undefined
  const escolhendo = aberta !== 'nada'
  useEffect(() => {
    if (escolhendo && ehPredio) usePrediosNoEditor.getState().mudarVerDentro(salaId, true)
  }, [escolhendo, ehPredio, salaId])
  // O mapa entra pelas referências da casa: a ficha que anda não refaz a conta.
  const botao = useMemo(() => {
    const { epoca, padrao } = escolhaLembrada()
    return botaoDaPlanta(useMapStore.getState().map, salaId, { tipo: 'familia', epoca, padrao })
  }, [salaId, props, regions, walls, grid, epocaDaCena])

  // Trocar a época da cena com um deles aberto o reabre nela: a escolha feita ali valia na de antes (`escolhaLembrada.ts`).
  if (aberta === 'mobiliar') return <EscolhaDoInterior key={epocaDaCena} salaId={salaId} onFechar={() => setAberta('nada')} />
  if (aberta === 'comodos') return <ComodosDaCasa key={epocaDaCena} lugar={lugar} onFechar={() => setAberta('nada')} />
  if (aberta !== 'nada') return <PlantaDaCasa key={epocaDaCena} salaId={salaId} arrumarAoAbrir={aberta === 'outrosMoveis'} onArrumou={() => setAberta('planta')} refazerParedes={aberta === 'refazer'} tirarSoltos={tirarSoltos} onFechar={() => setAberta('nada')} />
  const dividida = casaDividida({ regions }, salaId)
  const tirar = () => {
    const resultado = useMapStore.getState().tirarAPlanta(salaId, { fora: listasDeFora() })
    setFicaram(resultado?.ficaram ?? [])
    setNota(resultado === null ? P.CAMADA_RECUSOU : P.textoDoTirar(resultado))
  }
  const abrirAPlanta = () => {
    const sala = regions.find((r) => r.id === salaId)
    if (botao.mostra && botao.refaz && sala !== undefined) {
      const soltos = trocarOsMoveis(useMapStore.getState().map, salaId, listasDeFora()).tirados.length
      return setARefazer({ paredes: contarMudancas(paredesDoMestre({ walls, grid }, sala), 0), soltos })
    }
    setAberta('planta')
  }
  const desligado = botao.mostra && botao.motivo !== null && !botao.temPlanta
  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{temComodos ? C.DICA_FECHADA : R.DICA_FECHADA}</p>
      <div className={botao.mostra ? 'lb-interior__entrada lb-interior__entrada--dupla' : 'lb-interior__entrada'}>
        <button type="button" className="lb-btn lb-btn--block" disabled={dividida} aria-describedby={dividida ? idDoParado : undefined} onClick={() => setAberta(temComodos ? 'comodos' : 'mobiliar')}>
          {temComodos ? C.MOBILIAR_OS_COMODOS : R.MOBILIAR}
        </button>
        {botao.mostra && (
          <button
            type="button"
            className="lb-btn lb-btn--block"
            disabled={desligado}
            aria-describedby={desligado ? idDoMotivo : undefined}
            onClick={abrirAPlanta}
          >
            {botao.temPlanta ? P.PLANTA_DA_CASA : temComodos ? C.TROCAR_A_PLANTA : P.DIVIDIR}
          </button>
        )}
        {/* O motivo na largura dos dois botões: na coluna de um só, ele quebrava a cada duas palavras. */}
        {desligado && botao.motivo !== null && (
          <p id={idDoMotivo} className="lb-interior__motivo">
            {P.MOTIVO_DO_BOTAO[botao.motivo]}
          </p>
        )}
      </div>
      {temComodos && (
        <>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" aria-describedby={idDeUmaSo} onClick={() => setAberta('mobiliar')}>
            {C.MOBILIAR_COMO_UMA_SO}
          </button>
          <p id={idDeUmaSo} className="lb-field__hint lb-field__hint--fixa">
            {C.DICA_DE_UMA_SO}
          </p>
        </>
      )}
      <RefazerAsParedes
        casa={aRefazer}
        onCancelar={() => setARefazer(null)}
        onRefazer={(comOsSoltos) => {
          setARefazer(null)
          setTirarSoltos(comOsSoltos)
          setAberta('refazer')
        }}
      />
      {dividida && (
        <>
          <MotivoDeEstarParado id={idDoParado}>{P.MOBILIAR_PARADO}</MotivoDeEstarParado>
          <div className="lb-interior__acoes">
            <button type="button" className="lb-btn" onClick={() => setAberta('outrosMoveis')}>
              {P.OUTROS_MOVEIS}
            </button>
            <button type="button" className="lb-btn" onClick={tirar}>
              {P.TIRAR}
            </button>
          </div>
          <p className="lb-field__hint lb-field__hint--fixa">{P.VALE_PARA_A_CASA}</p>
        </>
      )}
      {nota !== null && (
        <p role="status" className="lb-field__hint lb-field__hint--fixa">
          {nota}
        </p>
      )}
      <AvisoDosCitados ficaram={ficaram} />
      <ParedesQueNaoFecham salaId={salaId} />
      <EstadoDaSala salaId={salaId} />
    </div>
  )
}
