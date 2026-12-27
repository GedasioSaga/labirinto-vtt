import { useId, useRef } from 'react'
import type { FloorStyle, MapFrame } from '../types/map'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { useMapStore } from '../stores/mapStore'
import { AJUDA_DO_CHAO_LEVE, useChaoLeveStore } from '../stores/chaoLeveStore'
import { AdvancedField, AdvancedSection } from './AdvancedSection'
import { Toggle } from './Toggle'
import { ControleParado } from './controleParado/ControleParado'
import './FloorStyleControls.css'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'

export interface FloorStyleControlsProps {
  style: FloorStyle
  onStyleChange: (patch: Partial<FloorStyle>) => void
  frame: MapFrame | null
  onFrameChange: (frame: MapFrame | null) => void
  /** Retângulo usado ao ligar a moldura pela primeira vez. */
  defaultFrameRect: Pick<MapFrame, 'x' | 'y' | 'w' | 'h'>
  /** O mapa tem peças de chão, linhas ou portas de minimapa. Cor, contorno,
   *  precisão e render fiel só desenham isso; sem nada, mudar não aparece. */
  hasFloorContent: boolean
}

const DEFAULT_FRAME_TITLE = 'Mapa'

/** `FloorStyle.sampleStep` ausente === 2 (types/map.ts). */
const DEFAULT_SAMPLE_STEP = 2
/** Cor do contorno ao ligá-lo pela primeira vez — escuro lê como borda sobre qualquer preenchimento. */
const DEFAULT_STROKE_COLOR = '#000000'

const SAMPLE_STEP_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0.5, label: 'Alta' },
  { value: 1, label: 'Média' },
  { value: 2, label: 'Rápida' },
]

/**
 * O interruptor "Manchas do chão" do MAPA (`MapData.manchasDoChao`, Meio-Termo):
 * lê e grava direto na store, com desfazer (`definirManchasDoChao`), como a
 * "Vista 3/4" dos móveis. Nasce desligado; desligar tira o campo do mapa.
 */
function ManchasDoChaoDoMapa() {
  const ajudaId = `${useId()}-manchas`
  const ligadas = useMapStore((state) => state.map.manchasDoChao === true)
  return (
    <>
      <Toggle
        label="Manchas do chão"
        checked={ligadas}
        describedBy={ajudaId}
        onChange={(ligar) => useMapStore.getState().definirManchasDoChao(ligar)}
      />
      <p className="lb-field__hint" id={ajudaId}>
        Manchas claras e escuras sobre as texturas do chão deste mapa, para o mestre e para os jogadores.
      </p>
    </>
  )
}

/**
 * O interruptor "Chão leve" DESTE COMPUTADOR (`stores/chaoLeveStore.ts`): não
 * entra no mapa nem no desfazer; vale para todos os mapas abertos aqui.
 */
function ChaoLeveDaMaquina() {
  const ajudaId = `${useId()}-chao-leve`
  const ligado = useChaoLeveStore((state) => state.ligado)
  return (
    <>
      <Toggle label="Chão leve" checked={ligado} describedBy={ajudaId} onChange={(ligar) => useChaoLeveStore.getState().definir(ligar)} />
      <p className="lb-field__hint" id={ajudaId}>
        {AJUDA_DO_CHAO_LEVE}
      </p>
    </>
  )
}

/**
 * Estilo do chão do MAPA inteiro (não de uma peça). A criação de peças a
 * partir da imagem de fundo saiu daqui para o menu Arquivo do livro do mestre
 * (trecho "Imagem de fundo e conversão"), que só a oferece quando há imagem.
 *
 * Peça mapa-inteiro-enxuto (laudo do painel, rodada 2): cada cor mora na
 * linha do rótulo (`FloorStyleControls.css`). Num mapa sem chão por peças nem
 * minimapa a cor e o contorno não mudam nada na tela: ficam parados, com o
 * motivo à vista e o botão que pega a ferramenta Chão (27/12/2026).
 */
export function FloorStyleControls({
  style,
  onStyleChange,
  frame,
  onFrameChange,
  defaultFrameRect,
  hasFloorContent,
}: FloorStyleControlsProps) {
  const sampleStep = style.sampleStep ?? DEFAULT_SAMPLE_STEP
  const semChaoId = `${useId()}-sem-chao`
  // Ids fixos: o "Chão do mapa" mora só na página Cena (a ficha do Chão leva
  // até lá pela nota "Ir para Cena"), então não há segunda cópia montada.
  const corDoChaoId = 'lb-floor-fill-color'
  const corDoContornoId = 'lb-floor-stroke-color'
  const tituloDaMolduraId = 'lb-map-frame-title'
  /** Sem chão no mapa, cor e contorno não aparecem na tela: os dois apontam a frase que diz por quê. */
  const explicaSemChao = hasFloorContent ? undefined : semChaoId
  const apagada = hasFloorContent ? undefined : ''
  // O botão pega uma ferramenta: quem fica com o foco é o mapa, não um campo daqui.
  const semControle = useRef<HTMLElement>(null)

  // Sem <section>/título próprios: quem envolve é a `CollapsibleSection`
  // "Chão" do PropertiesPanel, que já é a seção e o cabeçalho.
  return (
    <>
      {!hasFloorContent && (
        <ControleParado id={semChaoId} botao="Pegar a ferramenta Chão" aoResolver={() => useMapStore.getState().setActiveTool('floor')} controle={semControle}>
          Este mapa ainda não tem chão: a cor e o contorno não aparecem na tela.
        </ControleParado>
      )}
      <div className="lb-field lb-floor-linha" data-apagada={apagada}>
        <label className="lb-label" htmlFor={corDoChaoId}>
          Cor do chão
        </label>
        <CampoDeCorComPipeta
          id={corDoChaoId}
          value={style.fillColor}
          disabled={!hasFloorContent}
          aria-describedby={explicaSemChao}
          rotuloDaPipeta="Pegar do mapa a cor do chão"
          onChange={(cor) => onStyleChange({ fillColor: cor })}
        />
      </div>

      <Toggle
        label="Contorno"
        checked={style.strokeColor !== null}
        disabled={!hasFloorContent}
        describedBy={explicaSemChao}
        onChange={(checked) => onStyleChange({ strokeColor: checked ? DEFAULT_STROKE_COLOR : null })}
      />
      {style.strokeColor !== null && (
        <div className="lb-field lb-floor-linha" data-apagada={apagada}>
          <label className="lb-label" htmlFor={corDoContornoId}>
            Cor do contorno
          </label>
          <CampoDeCorComPipeta
            id={corDoContornoId}
            value={style.strokeColor}
            disabled={!hasFloorContent}
            rotuloDaPipeta="Pegar do mapa a cor do contorno"
            onChange={(cor) => onStyleChange({ strokeColor: cor })}
          />
        </div>
      )}
      {/* As manchas só existem no desenho do Meio-Termo (`texturas/meioTermo/chaoNoMundo.ts`). */}
      {meioTermoLigado() && <ManchasDoChaoDoMapa />}
      {/* O chão em pedaços também só existe no Meio-Termo: desligado, o chão já é o leve. */}
      {meioTermoLigado() && <ChaoLeveDaMaquina />}

      {/* Decisão do usuário (14/09/2026): controles técnicos ficam no Avançado, fechado, com a frase do que fazem. */}
      <AdvancedSection>
        <AdvancedField hint="Quanto o contorno do chão segue a forma original: Alta é mais fiel e mais lenta, Rápida é mais leve.">
          {(hintId) => (
            <div className="lb-field">
              <span className="lb-label">Precisão do contorno</span>
              <div className="lb-seg" role="radiogroup" aria-label="Precisão do contorno do chão" aria-describedby={hintId}>
                {SAMPLE_STEP_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={sampleStep === option.value}
                    className="lb-seg__option"
                    onClick={() => onStyleChange({ sampleStep: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </AdvancedField>

        <AdvancedField hint="Desenha o minimapa recriado ponto a ponto, igual à imagem original, em vez de traços.">
          {(hintId) => (
            <Toggle
              label="Render fiel (minimapa)"
              checked={style.renderMode === 'raster'}
              describedBy={hintId}
              onChange={(checked) => onStyleChange({ renderMode: checked ? 'raster' : 'vector' })}
            />
          )}
        </AdvancedField>

        <AdvancedField hint="Coloca uma moldura com título em volta do mapa, como numa folha impressa.">
          {(hintId) => (
            <>
              <Toggle
                label="Moldura com título"
                checked={frame !== null}
                describedBy={hintId}
                onChange={(checked) => onFrameChange(checked ? { title: DEFAULT_FRAME_TITLE, ...defaultFrameRect } : null)}
              />
              {frame !== null && (
                <div className="lb-field">
                  <label className="lb-label" htmlFor={tituloDaMolduraId}>
                    Título da moldura
                  </label>
                  <input
                    id={tituloDaMolduraId}
                    className="lb-input"
                    type="text"
                    value={frame.title}
                    onChange={(event) => onFrameChange({ ...frame, title: event.target.value })}
                  />
                </div>
              )}
            </>
          )}
        </AdvancedField>
      </AdvancedSection>
    </>
  )
}
