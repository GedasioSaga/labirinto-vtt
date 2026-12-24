import { useId, useMemo, useState } from 'react'
import { useMapStore } from '../../stores/mapStore'
import { EscolhaDoInterior } from './EscolhaDoInterior'
import { escolhaLembrada } from './escolhaLembrada'
import { ParedesQueNaoFecham } from './ParedesQueNaoFecham'
import { PlantaDaCasa } from './PlantaDaCasa'
import { botaoDaPlanta } from './plantasDaCasa'
import * as P from './rotulosDaPlanta'
import * as R from './rotulosDoInterior'
import { EstadoDaSala } from './EstadoDaSala'

type Aberta = 'nada' | 'mobiliar' | 'planta'

/**
 * O MIOLO DA FICHA "INTERIOR" DA SALA (Cidade viva, parte 4, I3): fechada, a dica e o botão "Mobiliar"; aberta, a
 * escolha do modelo. Quem desenha a ficha em volta é o `RoomControls.tsx` (uma linha), com `key` pela sala: outra sala
 * escolhida começa fechada.
 *
 * A PLANTA DA CASA (parte 5, P7a): ao lado de "Mobiliar", "Dividir em cômodos", sempre à vista na casa grande; quando
 * não serve, desligado e com o motivo embaixo dos dois botões (`botaoDaPlanta`). Na casa que já tem planta, o mesmo
 * botão diz "Planta da casa" e abre a escolha mesmo com motivo: o "Tirar a planta" vale em qualquer dia.
 */
export function InteriorDaSala({ salaId }: { salaId: string }) {
  const [aberta, setAberta] = useState<Aberta>('nada')
  const props = useMapStore((s) => s.map.props)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const idDoMotivo = useId()
  // O mapa entra pelas referências da casa: a ficha que anda não refaz a conta.
  const botao = useMemo(() => {
    const { epoca, padrao } = escolhaLembrada()
    return botaoDaPlanta(useMapStore.getState().map, salaId, { tipo: 'familia', epoca, padrao })
  }, [salaId, props, regions, walls, grid])

  if (aberta === 'mobiliar') return <EscolhaDoInterior salaId={salaId} onFechar={() => setAberta('nada')} />
  if (aberta === 'planta') return <PlantaDaCasa salaId={salaId} onFechar={() => setAberta('nada')} />
  const desligado = botao.mostra && botao.motivo !== null && !botao.temPlanta
  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{R.DICA_FECHADA}</p>
      <div className={botao.mostra ? 'lb-interior__entrada lb-interior__entrada--dupla' : 'lb-interior__entrada'}>
        <button type="button" className="lb-btn lb-btn--block" onClick={() => setAberta('mobiliar')}>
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
      <ParedesQueNaoFecham salaId={salaId} />
      <EstadoDaSala salaId={salaId} />
    </div>
  )
}
