import { useId, useMemo, useState } from 'react'
import type { CitadoQueFicou } from '../../regras/interior/citados'
import { casaDividida } from '../../regras/interior/planta/casaDividida'
import { useMapStore } from '../../stores/mapStore'
import { MotivoDeEstarParado } from '../controleParado/ControleParado'
import { listasDeFora } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import { EscolhaDoInterior } from './EscolhaDoInterior'
import { escolhaLembrada } from './escolhaLembrada'
import { ParedesQueNaoFecham } from './ParedesQueNaoFecham'
import { PlantaDaCasa } from './PlantaDaCasa'
import { botaoDaPlanta } from './plantasDaCasa'
import * as P from './rotulosDaPlanta'
import * as R from './rotulosDoInterior'
import { EstadoDaSala } from './EstadoDaSala'

type Aberta = 'nada' | 'mobiliar' | 'planta' | 'outrosMoveis'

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
 */
export function InteriorDaSala({ salaId }: { salaId: string }) {
  const [aberta, setAberta] = useState<Aberta>('nada')
  const props = useMapStore((s) => s.map.props)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const [nota, setNota] = useState<string | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const idDoMotivo = useId()
  const idDoParado = useId()
  // O mapa entra pelas referências da casa: a ficha que anda não refaz a conta.
  const botao = useMemo(() => {
    const { epoca, padrao } = escolhaLembrada()
    return botaoDaPlanta(useMapStore.getState().map, salaId, { tipo: 'familia', epoca, padrao })
  }, [salaId, props, regions, walls, grid])

  if (aberta === 'mobiliar') return <EscolhaDoInterior salaId={salaId} onFechar={() => setAberta('nada')} />
  if (aberta === 'planta' || aberta === 'outrosMoveis') return <PlantaDaCasa salaId={salaId} arrumarAoAbrir={aberta === 'outrosMoveis'} onFechar={() => setAberta('nada')} />
  const dividida = casaDividida({ regions }, salaId)
  const tirar = () => {
    const resultado = useMapStore.getState().tirarAPlanta(salaId, { fora: listasDeFora() })
    setFicaram(resultado?.ficaram ?? [])
    setNota(resultado === null ? P.CAMADA_RECUSOU : P.textoDoTirar(resultado))
  }
  const desligado = botao.mostra && botao.motivo !== null && !botao.temPlanta
  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{R.DICA_FECHADA}</p>
      <div className={botao.mostra ? 'lb-interior__entrada lb-interior__entrada--dupla' : 'lb-interior__entrada'}>
        <button type="button" className="lb-btn lb-btn--block" disabled={dividida} aria-describedby={dividida ? idDoParado : undefined} onClick={() => setAberta('mobiliar')}>
          {R.MOBILIAR}
        </button>
        {botao.mostra && (
          <button
            type="button"
            className="lb-btn lb-btn--block"
            disabled={desligado}
            aria-describedby={desligado ? idDoMotivo : undefined}
            onClick={() => setAberta('planta')}
          >
            {botao.temPlanta ? P.PLANTA_DA_CASA : P.DIVIDIR}
          </button>
        )}
        {/* O motivo na largura dos dois botões: na coluna de um só, ele quebrava a cada duas palavras. */}
        {desligado && botao.motivo !== null && (
          <p id={idDoMotivo} className="lb-interior__motivo">
            {P.MOTIVO_DO_BOTAO[botao.motivo]}
          </p>
        )}
      </div>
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
