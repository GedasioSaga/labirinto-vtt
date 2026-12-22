import { useId } from 'react'
import { FORCA_DO_FUNDO, forcaDoFundo } from '../../lib/fundoDoJogador'
import { temParedeDaImagem } from '../../lib/importarMapa/paredesDaImagem'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'
import './fundoParaJogadores.css'

const TEXTOS = {
  titulo: 'Imagem do mapa',
  chave: 'Os jogadores veem a imagem',
  ligada: 'Eles recebem só o pedaço que já viram. Lugar secreto chega com o desenho do chão do lado.',
  desligada: 'Desligado, eles veem só a cor do mapa no lugar da imagem.',
  importado: 'As paredes importadas são invisíveis: o desenho delas está na imagem.',
  forca: 'Força',
} as const

/**
 * A IMAGEM DE FUNDO PARA OS JOGADORES (22/12/2026, item 27) na página "Esta cena" do Livro: a chave e o quanto a imagem
 * aparece por cima da cor do mapa. Só com imagem no fundo da cena.
 */
export function FundoParaJogadores() {
  const temImagem = useMapStore((s) => s.map.background.type === 'image' && s.map.background.src !== '')
  const ligado = useMapStore((s) => s.map.fundoDoJogador !== undefined)
  const forca = useMapStore((s) => forcaDoFundo(s.map))
  const importado = useMapStore((s) => temParedeDaImagem(s.map))
  const definirFundoDoJogador = useMapStore((s) => s.definirFundoDoJogador)
  const definirForcaDoFundo = useMapStore((s) => s.definirForcaDoFundo)
  const dicaId = useId()
  const reguaId = useId()
  if (!temImagem) return null
  return (
    <div className="lb-field lb-fundo-dos-jogadores" data-fundo-dos-jogadores="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={ligado} describedBy={dicaId} onChange={definirFundoDoJogador} />
      <p id={dicaId} className="lb-field__hint">
        {ligado ? TEXTOS.ligada : TEXTOS.desligada}
      </p>
      {ligado && (
        <div className="lb-regua-da-chave">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={reguaId}>
              {TEXTOS.forca}
            </label>
            <span className="lb-num">{`${forca}%`}</span>
          </div>
          <input
            id={reguaId}
            className="lb-range"
            type="range"
            min={FORCA_DO_FUNDO.minimo}
            max={FORCA_DO_FUNDO.maximo}
            step={FORCA_DO_FUNDO.passo}
            value={forca}
            aria-valuetext={`${forca}%`}
            onChange={(event) => definirForcaDoFundo(Number(event.target.value))}
          />
        </div>
      )}
      {importado && <p className="lb-field__hint">{TEXTOS.importado}</p>}
    </div>
  )
}
