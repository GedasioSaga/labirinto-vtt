import { casaMostrada, casasAbertas } from '../../regras/cidade/abertas'
import { BAIRRO, MODELO, medidaDoModelo, N, naPonte } from '../../regras/cidade/modelos'
import { alternarTelhado } from '../../stores/cidade/abrirCasa'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { CasaLeve } from '../../types/mapa/cidade'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { QuemMoraNaCasa } from './QuemMoraNaCasa'

export function CartaoDaCasa({ casa }: { readonly casa: CasaLeve }) {
  const n = casa[N]
  const aberta = useMapStore((s) => casasAbertas(s.map).find((a) => a.c[N] === n))
  const vista = useMapStore((s) => aberta !== undefined && casaMostrada(s.map, aberta))
  const portaFechada = useMapStore((s) => aberta !== undefined && s.map.walls.some((w) => w.regionId === aberta.sala && w.door !== null && w.door.secret !== true && !w.door.open))
  const abrirPorta = useMapStore((s) => s.abrirPortaDaCasa)
  const mostrar = useMapStore((s) => s.mostrarCasa)
  const escolher = useFerramentaDoBairro((s) => s.escolher)
  return (
    <>
      <Cabeca titulo="Casa">{`${medidaDoModelo(casa[MODELO]).join(' x ')} quadrados`}</Cabeca>
      {naPonte(casa) ? <p className="lb-field__hint">Está em cima da ponte: não abre, e sai com ela. Apagada, não volta sozinha.</p> : (
        <>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={() => alternarTelhado(n)}>
            {aberta !== undefined && aberta.telhado !== 'fechado' ? 'Fechar o telhado' : 'Abrir esta casa'}
          </button>
          <p className="lb-field__hint">
            {vista ? 'Os jogadores já veem esta casa como sala, no que alcançam. Fechar a porta não a esconde de novo.' : 'Só você vê os cômodos. Para a jogadora ela continua fechada, igual às outras.'}
          </p>
        </>
      )}
      {aberta !== undefined && (
        <>
          <button type="button" className="lb-btn lb-btn--block" disabled={!portaFechada} onClick={() => abrirPorta(n)}>{portaFechada ? 'Abrir a porta' : 'A porta está aberta'}</button>
          {!vista && <button type="button" className="lb-btn lb-btn--block" onClick={() => mostrar(n)}>Mostrar aos jogadores</button>}
        </>
      )}
      <QuemMoraNaCasa casa={casa} />
      <button type="button" className="lb-btn lb-btn--block" onClick={() => escolher({ tipo: 'bairro', id: casa[BAIRRO] })}>Mexer no bairro dela</button>
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarCasas', casas: [n] })}>Apagar a casa</ApagarNoFim>
    </>
  )
}
