import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import type { Periodo } from '../types/map'
import { ambienteNoEscuro, PASSO_DO_ESCURO } from '../lib/luzDaCena'
import { PERIODOS, ambienteDoPeriodo, lerPeriodo, periodoDaCena } from '../lib/periodo'
import { TOOL_SHORTCUTS } from '../lib/keymap'
import { corDaHoraDaCena } from '../regras/luz/corDaHora'
import { periodoDaSessao, useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useTintaNoEditor } from '../stores/tintaNoEditor'
import { PERIODO_LABEL } from './PeriodoDaSessaoSection'
import { CenaPresaNoPeriodo } from './controleParado/CenaPresaNoPeriodo'
import { Toggle } from './Toggle'
import type { ComSaidaFilho } from './grimorio/ComSaida'
import { andarPelosRadios } from './grimorio/comum'
import { LuzVivaDaCena } from './luzViva/LuzVivaDaCena'
import { useArrastoComUmPasso } from './useArrastoComUmPasso'
import './LuzDaCenaRapida.css'

export interface LuzDaCenaRapidaProps extends ComSaidaFilho {
  /** Fecha o balão (Escape). */
  onClose: () => void
  /** Arma a ferramenta de pôr um ponto de luz no mapa (a de sempre, tecla H). */
  onPorLuz: () => void
}

const O_QUE_O_PERIODO_FAZ: Readonly<Record<Periodo, string>> = {
  dia: 'Os jogadores veem o mapa claro.',
  tarde: 'O fogo e as luzes clareiam um pouco.',
  noite: 'Longe do fogo e das luzes fica escuro.',
}

/** Escolher um período aqui prende a cena nele: a frase avisa antes do clique. */
const ATE_ESCOLHER = {
  externa: 'Esta cena segue o Período do Grupo até você escolher um aqui. ',
  interior: 'Esta cena é interior: fica de dia até você escolher um aqui. ',
} as const

function porcento(forca: number): string {
  return `${Math.round(forca * 100)}%`
}

/**
 * LUZ DA CENA (pedido do mestre de 09/11/2026): o que o botão do sol da barra
 * abre. Dia, Tarde ou Noite e a força do escuro DESTA cena, com efeito na hora
 * no mapa do mestre e na tela de todos os jogadores, guardados na cena
 * (`periodoFixo` e `ambientePorPeriodo`, os campos de sempre da Luz).
 *
 * É o controle rápido; o ajuste fino (cor, visão em casas, atalhos da noite)
 * continua na ficha "Ambiente da cena" da página Cena. Lê e grava direto nas
 * lojas, como a `Toolbar` que o hospeda.
 *
 * EFEITOS: a fumaça e as brasas saíram daqui para a ferramenta Ambiente
 * (decisão do mestre de 12/11/2026, `components/AmbienteControls.tsx`); fica
 * só a linha que diz onde estão.
 */
export function LuzDaCenaRapida({ onClose, onPorLuz, saindo }: LuzDaCenaRapidaProps) {
  const id = useId()
  const tituloId = `${id}-titulo`
  const fraseId = `${id}-frase`
  const forcaId = `${id}-forca`
  const forcaDicaId = `${id}-forca-dica`
  const verId = `${id}-ver`
  const raiz = useRef<HTMLDivElement>(null)
  const periodos = useRef<HTMLDivElement>(null)

  const externa = useMapStore((s) => s.map.externa)
  const periodoFixo = useMapStore((s) => s.map.periodoFixo)
  const ambientePorPeriodo = useMapStore((s) => s.map.ambientePorPeriodo)
  const cidade = useMapStore((s) => s.map.cidade)
  const sessao = useAdventureStore(periodoDaSessao)
  const comoJogador = useTintaNoEditor((estado) => estado.comoJogador)
  const setComoJogador = useTintaNoEditor((estado) => estado.setComoJogador)
  const arrastar = useArrastoComUmPasso()

  // Abriu pelo botão: o foco entra no balão, para as setas valerem aqui.
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus()
  }, [])

  // O teto do balão é o que sobra acima do botão, como no menu de variantes: com a barra em duas fileiras (janela de
  // 1280 px), sem a medida ele passava do topo da janela e escondia o Dia, Tarde e Noite.
  useLayoutEffect(() => {
    const balao = raiz.current
    if (!balao) return
    const medir = () => {
      const ancora = balao.offsetParent ?? balao
      balao.style.setProperty('--lb-toolvariant-teto', `${Math.max(0, Math.round(ancora.getBoundingClientRect().top))}px`)
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  // O Escape fecha o balão onde quer que o foco esteja (o mestre abre, clica num
  // campo do painel e aperta Esc). Na captura do documento: o Escape é deste
  // balão enquanto ele está aberto, e não fecha nem cancela mais nada por baixo.
  useEffect(() => {
    if (saindo) return
    const aoApertar = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', aoApertar, true)
    return () => document.removeEventListener('keydown', aoApertar, true)
  }, [onClose, saindo])

  const cena = { externa, periodoFixo, ambientePorPeriodo, cidade }
  const periodo = periodoDaCena(cena, sessao)
  const preso = lerPeriodo(periodoFixo)
  const ambiente = periodo === 'dia' ? null : ambienteDoPeriodo(cena, periodo)

  const mudarForca = (forca: number) => {
    if (periodo === 'dia') return
    arrastar(() => useMapStore.getState().setAmbienteDaCenaLive(periodo, ambienteNoEscuro(periodo, forca, ambienteDoPeriodo(useMapStore.getState().map, periodo))))
  }

  return (
    <div
      ref={raiz}
      className={`lb-panel lb-scroll lb-toolvariant-menu lb-luz-da-cena gr-anima${saindo ? ' gr-sai' : ''}`}
      inert={saindo}
      role="dialog"
      aria-labelledby={tituloId}
    >
      <h3 id={tituloId} className="lb-eyebrow">
        Luz da cena
      </h3>

      <div className="lb-field">
        <div ref={periodos} className="lb-seg" role="radiogroup" aria-labelledby={tituloId} aria-describedby={fraseId} onKeyDown={andarPelosRadios}>
          {PERIODOS.map((opcao) => (
            <button
              key={opcao}
              type="button"
              role="radio"
              aria-checked={periodo === opcao}
              tabIndex={periodo === opcao ? 0 : -1}
              className="lb-seg__option"
              onClick={() => useMapStore.getState().setPeriodoFixo(opcao)}
            >
              {PERIODO_LABEL[opcao]}
            </button>
          ))}
        </div>
        {/* `status`: trocar o período muda a frase, e o leitor de tela a lê sem roubar o foco. */}
        <p id={fraseId} className="lb-field__hint" role="status">
          {preso === undefined ? ATE_ESCOLHER[externa === true ? 'externa' : 'interior'] : ''}
          {O_QUE_O_PERIODO_FAZ[periodo]}
        </p>
        {preso !== undefined && <CenaPresaNoPeriodo preso={preso} externa={externa === true} controle={periodos} />}
      </div>

      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={forcaId}>
            Força do escuro
          </label>
          <span className="lb-num">{ambiente === null ? '0%' : porcento(ambiente.forca)}</span>
        </div>
        <input
          id={forcaId}
          className="lb-range"
          type="range"
          min={0}
          max={1}
          step={PASSO_DO_ESCURO}
          disabled={ambiente === null}
          value={ambiente === null ? 0 : ambiente.forca}
          aria-valuetext={ambiente === null ? 'Sem escuro' : porcento(ambiente.forca)}
          aria-describedby={forcaDicaId}
          onChange={(event) => mudarForca(Number(event.target.value))}
        />
        <p id={forcaDicaId} className="lb-field__hint">
          {ambiente === null ? 'De dia não há escuro. Escolha Tarde ou Noite para ajustar.' : 'Em 100% fica breu: só o fogo e as luzes clareiam.'}
        </p>
      </div>

      <div className="lb-field">
        <Toggle label="Cores como o jogador vê" checked={comoJogador} describedBy={verId} onChange={setComoJogador} />
        <p id={verId} className="lb-field__hint">
          {corDaHoraDaCena({ cidade }) > 0 ? 'No seu mapa, a cor da hora desta cidade já aparece como na mesa, sem chegar ao preto; o tema, pela metade.' : 'No seu mapa, o escuro e o tema aparecem pela metade, para você enxergar.'} Ligado, você vê as cores e as luzes como os jogadores; a névoa deles não aparece.
        </p>
      </div>

      <LuzVivaDaCena />

      <div className="lb-luz-da-cena__efeitos">
        <h3 className="lb-eyebrow">Efeitos</h3>
        <p className="lb-field__hint">
          Fumaça e brasas agora ficam na ferramenta Clima da barra, junto com a chuva, a neve e as folhas.
        </p>
      </div>

      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact lb-luz-da-cena__por-luz" onClick={onPorLuz}>
        <span>Pôr uma luz no mapa</span>
        <kbd className="gr-kbd">{TOOL_SHORTCUTS.light}</kbd>
      </button>
    </div>
  )
}
