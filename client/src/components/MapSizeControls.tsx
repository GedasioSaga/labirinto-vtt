import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { pecasDeFora } from '../lib/foraDoMapa/fora'
import { contaDasPecas } from '../lib/foraDoMapa/textos'
import { AVISO_DO_TETO_DO_MAPA, MAP_SIDE_MAX, isValidMapSide, ladoNoTeto } from '../lib/mapFactory'
import { ForaNoTamanho, type ForaDoMapaNoPainel } from './foraDoMapa/ForaNoTamanho'
import { PreviaDoTamanho } from './foraDoMapa/PreviaDoTamanho'
import './foraDoMapa/foraDoMapa.css'

export interface MapSizeControlsProps {
  /** `MapData.width` atual, em quadros. */
  width: number
  /** `MapData.height` atual, em quadros. */
  height: number
  /** Troca o tamanho do mapa inteiro (`mapStore.setMapSize`, 1 Ctrl+Z desfaz).
   *  Só no Aplicar ou no Enter, nunca a cada tecla: largura e altura são dois
   *  campos, e cada tecla viraria uma entrada de undo e um envio aos jogadores. */
  onApply: (width: number, height: number) => void
  /** A cena por trás dos campos: a prévia da borda nova e a lista do que ficou fora. Ausente, só os campos. */
  fora?: ForaDoMapaNoPainel
}

const SIDE_ERROR = `Use um número inteiro de 1 a ${MAP_SIDE_MAX}.`

/**
 * Texto do campo como lado do mapa; `null` = vazio, zero, negativo, fração ou
 * lixo. Inteiro acima do teto vira o teto (caça 12/11, P22: aplica o teto e avisa).
 */
function parseSide(text: string): number | null {
  if (text.trim() === '') return null
  const value = passaDoTeto(text) ? ladoNoTeto(Number(text)) : Number(text)
  return isValidMapSide(value) ? value : null
}

/** O campo pede mais que o teto (e `parseSide` o trouxe para o teto). */
function passaDoTeto(text: string): boolean {
  const value = Number(text)
  return Number.isInteger(value) && value > MAP_SIDE_MAX
}

/** "Vão ficar fora: 3 pinos, 12 móveis. A borda corta: 4 paredes. Nada é apagado." */
function oQueMuda(fora: string, cortadas: string): string {
  const partes = [fora === '' ? '' : `Vão ficar fora: ${fora}.`, cortadas === '' ? '' : `A borda corta: ${cortadas}.`].filter((parte) => parte !== '')
  return partes.length === 0 ? 'Tudo cabe.' : `${partes.join(' ')} Nada é apagado.`
}

/** A borda nova antes de aplicar e, em palavras, o que ficaria além dela. */
function AntesDeAplicar({ fora: { mapa, piso }, width, height }: { fora: ForaDoMapaNoPainel; width: number; height: number }) {
  const { fora: ficamFora, cortadas } = useMemo(() => pecasDeFora(mapa, { width, height }), [mapa, width, height])
  const mudou = width !== mapa.width || height !== mapa.height
  return (
    <>
      <PreviaDoTamanho mapa={mapa} piso={piso} novo={{ width, height }} ficamFora={ficamFora} />
      <p id="lb-mapsize-cabe" className="lb-field__hint lb-mapsize__cabe" role="status">
        {mudou && oQueMuda(contaDasPecas(ficamFora.map((peca) => peca.item.kind)), contaDasPecas(cortadas.map((peca) => peca.item.kind)))}
      </p>
    </>
  )
}

/**
 * "Tamanho do mapa" na janela Configurações do mapa. Aumentar põe quadros
 * novos à direita e embaixo e deixa tudo o que existe no mesmo lugar — e é
 * esse "mesmo lugar" que deixa o explorado de cada jogador onde estava
 * (`hostSession.existingMemory`), com a faixa nova preta.
 */
export function MapSizeControls({ width, height, onApply, fora }: MapSizeControlsProps) {
  const [widthText, setWidthText] = useState(String(width))
  const [heightText, setHeightText] = useState(String(height))
  // Erro só depois de tentar aplicar: não reprovar a cada tecla da digitação.
  const [showErrors, setShowErrors] = useState(false)
  const widthRef = useRef<HTMLInputElement>(null)
  const heightRef = useRef<HTMLInputElement>(null)
  const applyRef = useRef<HTMLButtonElement>(null)

  // O mapa mudou de tamanho por fora (aplicado aqui, outra cena aberta): os
  // campos voltam a dizer o tamanho de verdade.
  useEffect(() => {
    setWidthText(String(width))
    setHeightText(String(height))
    setShowErrors(false)
  }, [width, height])

  const nextWidth = parseSide(widthText)
  const nextHeight = parseSide(heightText)
  const widthError = showErrors && nextWidth === null
  const heightError = showErrors && nextHeight === null
  const unchanged = nextWidth === width && nextHeight === height
  // Aplicado com o teto: os campos voltam a dizer 500 (efeito acima), e o aviso
  // fica até a próxima tecla, para o mestre saber por que não é o que digitou.
  const [tetoAplicado, setTetoAplicado] = useState(false)
  const avisoDoTeto = passaDoTeto(widthText) || passaDoTeto(heightText) || tetoAplicado

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (nextWidth === null || nextHeight === null) {
      setShowErrors(true)
      ;(nextWidth === null ? widthRef : heightRef).current?.focus()
      return
    }
    if (passaDoTeto(widthText) || passaDoTeto(heightText)) {
      setWidthText(String(nextWidth))
      setHeightText(String(nextHeight))
      setTetoAplicado(true)
    }
    if (unchanged) return
    // O botão desabilita quando o tamanho novo chega: o foco não pode ficar
    // num botão desabilitado (cai no body e sai da janela).
    if (document.activeElement === applyRef.current) widthRef.current?.focus()
    onApply(nextWidth, nextHeight)
  }

  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Tamanho do mapa</h2>
      <form className="lb-mapsize" onSubmit={apply} noValidate>
        <div className="lb-field">
          <label className="lb-label" htmlFor="lb-mapsize-width">
            Largura (casas)
          </label>
          <input
            ref={widthRef}
            id="lb-mapsize-width"
            className="lb-input"
            type="number"
            min={1}
            max={MAP_SIDE_MAX}
            step={1}
            value={widthText}
            aria-invalid={widthError || undefined}
            aria-describedby={widthError ? 'lb-mapsize-width-error lb-mapsize-hint' : 'lb-mapsize-hint'}
            onChange={(event) => {
              setWidthText(event.target.value)
              setTetoAplicado(false)
            }}
          />
          {widthError && (
            <p id="lb-mapsize-width-error" className="lb-field__error">
              {SIDE_ERROR}
            </p>
          )}
        </div>

        <div className="lb-field">
          <label className="lb-label" htmlFor="lb-mapsize-height">
            Altura (casas)
          </label>
          <input
            ref={heightRef}
            id="lb-mapsize-height"
            className="lb-input"
            type="number"
            min={1}
            max={MAP_SIDE_MAX}
            step={1}
            value={heightText}
            aria-invalid={heightError || undefined}
            aria-describedby={heightError ? 'lb-mapsize-height-error lb-mapsize-hint' : 'lb-mapsize-hint'}
            onChange={(event) => {
              setHeightText(event.target.value)
              setTetoAplicado(false)
            }}
          />
          {heightError && (
            <p id="lb-mapsize-height-error" className="lb-field__error">
              {SIDE_ERROR}
            </p>
          )}
        </div>

        <div id="lb-mapsize-teto" role="status">
          {avisoDoTeto && <p className="lb-field__hint">{AVISO_DO_TETO_DO_MAPA}</p>}
        </div>

        <p id="lb-mapsize-hint" className="lb-field__hint">
          De 1 a {MAP_SIDE_MAX} casas. Aumentar põe casas novas à direita e embaixo: o que já está desenhado fica no mesmo
          lugar, e o que os jogadores exploraram também. Diminuir tira casas da direita e de baixo.
        </p>

        {fora && <AntesDeAplicar fora={fora} width={nextWidth ?? width} height={nextHeight ?? height} />}

        <button
          ref={applyRef}
          id="lb-mapsize-apply"
          type="submit"
          className="lb-btn lb-btn--primary lb-btn--block"
          disabled={unchanged}
        >
          {nextWidth !== null && nextHeight !== null ? `Aplicar ${nextWidth} × ${nextHeight}` : 'Aplicar tamanho'}
        </button>
      </form>
      {fora && <ForaNoTamanho mapa={fora.mapa} onIr={fora.onIr} onTrazer={fora.onTrazer} focoDeVolta={widthRef} />}
    </section>
  )
}
