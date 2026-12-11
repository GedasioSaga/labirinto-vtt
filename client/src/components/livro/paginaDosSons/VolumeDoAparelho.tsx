import { useId, type ChangeEvent } from 'react'
import { estaCalado, percentualDoVolume, useSomStore } from '../../../stores/somStore'
import { SomIcon, SomMudoIcon } from '../../icons'

/** Ícone do mudo no tamanho e traço dos ícones do livro (os da linha de cada som). */
const ICONE_DO_MUDO = { size: 16, strokeWidth: 1.6 }

/**
 * Volume DESTE computador (pedido de 29/10/2026: "isso serve só para mim"). É
 * a mesma preferência do Som da mesa (`somStore`, no localStorage de quem
 * ouve), então a ficha da página Mesa mostra o mesmo número. O motor já
 * multiplica o volume de cada som por ela e assina a mudança (rampa curta, sem
 * clique), e nada disso vai pela rede: cada jogador ouve no volume do próprio
 * aparelho, e o volume de cada som continua o mesmo.
 */
export function VolumeDoAparelho({ tocandoAlgo, tocarAmostra }: { tocandoAlgo: boolean; tocarAmostra: () => void }) {
  const volume = useSomStore((estado) => estado.volume)
  const mudo = useSomStore((estado) => estado.mudo)
  const faixaId = useId()
  const notaId = useId()
  const percentual = percentualDoVolume(volume)
  const calado = estaCalado({ volume, mudo })
  const texto = mudo ? 'Mudo' : `${percentual}%`

  function mudarVolume(evento: ChangeEvent<HTMLInputElement>): void {
    const som = useSomStore.getState()
    som.setVolume(Number(evento.currentTarget.value) / 100)
    // Como no Som da mesa: quem mexe na barra quer ouvir.
    if (som.mudo) som.alternarMudo()
  }

  function alternarMudo(): void {
    useSomStore.getState().alternarMudo()
    // Sem nada tocando, a amostra confirma que o som voltou; com música tocando, a própria música confirma.
    if (!useSomStore.getState().mudo && !tocandoAlgo) tocarAmostra()
  }

  return (
    <div className="lb-sons__volume" data-estado={calado ? 'mudo' : 'ligado'}>
      <div className="gr-campo__rot">
        {/* A nota fica na linha do rótulo: o topo é fixo, e uma linha a menos é mais lista à vista. */}
        <span className="lb-sons__volume-rot">
          <label htmlFor={faixaId}>Volume</label>
          <span id={notaId} className="lb-sons__volume-nota">
            Só neste computador
          </span>
        </span>
        <output htmlFor={faixaId}>{texto}</output>
      </div>
      <div className="lb-sons__volume-linha">
        <input
          id={faixaId}
          className="gr-faixa"
          type="range"
          min={0}
          max={100}
          step={1}
          value={percentual}
          aria-valuetext={mudo ? `Mudo, ${percentual}%` : `${percentual}%`}
          aria-describedby={notaId}
          onChange={mudarVolume}
        />
        <button
          type="button"
          className="lb-efeito__acao lb-sons__mudo"
          aria-label="Mudo"
          aria-pressed={mudo}
          aria-describedby={notaId}
          title={mudo ? 'Tirar do mudo' : 'Mudo'}
          onClick={alternarMudo}
        >
          {calado ? <SomMudoIcon {...ICONE_DO_MUDO} /> : <SomIcon {...ICONE_DO_MUDO} />}
        </button>
      </div>
    </div>
  )
}
