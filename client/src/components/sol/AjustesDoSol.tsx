import { useId, useRef, type ReactNode } from 'react'
import { FAIXAS_DA_SOMBRA, SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { useMapStore } from '../../stores/mapStore'
import { Botao } from '../grimorio/Botao'
import { andarPelosRadios } from '../grimorio/comum'
import { ReguaDaSombra, emPorCento } from '../livro/ReguaDaSombra'
import { MODOS_NA_TELA } from './textosDoSol'

const TEXTOS = {
  modo: 'Como o sol fica',
  desligada: 'A sombra macia no chão está desligada nesta cena, e o sol não muda nada no mapa.',
  ligarASombra: 'Ligar a sombra',
  interior: 'Esta cena é interior: fica sempre de dia, e a sombra não anda.',
  ligarExterna: 'Ligar Cena externa',
  periodoFixo: 'Esta cena fica sempre no mesmo período, e a sombra não anda.',
  soltarPeriodo: 'Tirar o período fixo',
  paraOnde: 'Para onde a sombra cai',
  direcao: 'Direção',
  direcaoDeManha: 'Direção de manhã',
  comprimento: 'Comprimento',
  desfoque: 'Borda macia',
  forca: 'Força',
} as const

/** De cima para baixo e da esquerda para a direita, como na bússola; `null` = o meio dela. */
const RUMOS: readonly ({ graus: number; nome: string } | null)[] = [
  { graus: 225, nome: 'Para cima e para a esquerda' },
  { graus: 270, nome: 'Para cima' },
  { graus: 315, nome: 'Para cima e para a direita' },
  { graus: 180, nome: 'Para a esquerda' },
  null,
  { graus: 0, nome: 'Para a direita' },
  { graus: 135, nome: 'Para baixo e para a esquerda' },
  { graus: 90, nome: 'Para baixo' },
  { graus: 45, nome: 'Para baixo e para a direita' },
]
const GRAUS_POR_RUMO = 45

const emAltura = (n: number): string => (n === 0 ? 'sem sombra' : `${Math.round(n * 100)}% da altura`)
const emBorda = (n: number): string => (n === 0 ? 'firme' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} casa`)
const emGraus = (n: number): string => `${n}°`

/** Para onde a sombra cai: oito setas; o ajuste fino é a régua logo ao lado. */
function Bussola({ rotuloId, graus, aoMudar }: { rotuloId: string; graus: number; aoMudar: (graus: number) => void }) {
  const doRumo = (Math.round(graus / GRAUS_POR_RUMO) * GRAUS_POR_RUMO) % 360
  return (
    <div className="gr-bussola" role="radiogroup" aria-labelledby={rotuloId} data-direcao-da-sombra={graus}>
      {RUMOS.map((rumo) =>
        rumo === null ? (
          <span key="meio" className="gr-bussola__meio" aria-hidden="true" />
        ) : (
          <button
            key={rumo.graus}
            type="button"
            role="radio"
            aria-checked={doRumo === rumo.graus}
            aria-label={rumo.nome}
            title={rumo.nome}
            className="lb-seg__option gr-bussola__rumo"
            onClick={() => aoMudar(rumo.graus)}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" style={{ transform: `rotate(${rumo.graus}deg)` }}>
              <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ),
      )}
    </div>
  )
}

/** Por que nada muda no mapa, com a chave que resolve ao lado da frase. */
function PorQueNaoMuda({ children, botao, aoLigar }: { children: ReactNode; botao: string; aoLigar: () => void }) {
  return (
    <div className="lb-sol__aviso">
      <p role="status">{children}</p>
      <Botao variante="latao" tamanho="p" onClick={aoLigar}>
        {botao}
      </Botao>
    </div>
  )
}

/**
 * O SOL DA CENA ABERTA: o jeito, para onde a sombra cai, o comprimento, a borda e a força (item 2 de 22/12/2026). Morava na
 * página Cena; desde 24/12/2026 é o miolo da janela "Sol e sombra" (`JanelaDoSol.tsx`). Cada arrasto de um deslizante é um
 * passo só no desfazer.
 */
export function AjustesDoSol() {
  const salvas = useMapStore((s) => s.map.sombras)
  const externa = useMapStore((s) => s.map.externa === true)
  const periodoFixo = useMapStore((s) => s.map.periodoFixo !== undefined)
  const mudarSombras = useMapStore((s) => s.mudarSombras)
  const setOutdoor = useMapStore((s) => s.setOutdoor)
  const setPeriodoFixo = useMapStore((s) => s.setPeriodoFixo)
  const direcaoId = useId()
  const modos = useRef<HTMLDivElement>(null)
  const ligada = salvas?.ligado === true
  const { sol } = salvas ?? SOMBRAS_PADRAO
  const peloRelogio = sol.modo === 'hora'
  // "Pela hora" numa cena parada no tempo: sem dizer, parece defeito.
  const parada = ligada && peloRelogio && (periodoFixo || !externa)

  /** O botão some junto com o aviso: o foco vai ao jeito escolhido, e não ao nada. */
  const resolver = (acao: () => void) => () => {
    acao()
    requestAnimationFrame(() => modos.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
  }

  return (
    <div className="lb-sol" data-sombra-do-sol={sol.modo}>
      {!ligada && (
        <PorQueNaoMuda botao={TEXTOS.ligarASombra} aoLigar={resolver(() => mudarSombras({ ligado: true }))}>
          {TEXTOS.desligada}
        </PorQueNaoMuda>
      )}
      {parada && periodoFixo && (
        <PorQueNaoMuda botao={TEXTOS.soltarPeriodo} aoLigar={resolver(() => setPeriodoFixo(undefined))}>
          {TEXTOS.periodoFixo}
        </PorQueNaoMuda>
      )}
      {parada && !periodoFixo && (
        <PorQueNaoMuda botao={TEXTOS.ligarExterna} aoLigar={resolver(() => setOutdoor(true))}>
          {TEXTOS.interior}
        </PorQueNaoMuda>
      )}
      <fieldset className="lb-sol__ajustes" disabled={!ligada}>
        <div ref={modos} className="lb-seg" role="radiogroup" aria-label={TEXTOS.modo} onKeyDown={andarPelosRadios}>
          {MODOS_NA_TELA.map((m) => (
            <button key={m.valor} type="button" role="radio" aria-checked={sol.modo === m.valor} className="lb-seg__option" onClick={() => mudarSombras({ sol: { modo: m.valor } })}>
              {m.nome}
            </button>
          ))}
        </div>
        {!parada && <p className="lb-field__hint">{MODOS_NA_TELA.find((m) => m.valor === sol.modo)?.sobre}</p>}
        {sol.modo !== 'nenhum' && (
          <>
            <div className="lb-sol__direcao">
              <Bussola rotuloId={direcaoId} graus={sol.direcao} aoMudar={(direcao) => mudarSombras({ sol: { direcao } })} />
              <div className="lb-sol__fina">
                <span id={direcaoId} className="lb-label">
                  {TEXTOS.paraOnde}
                </span>
                <ReguaDaSombra
                  titulo={peloRelogio ? TEXTOS.direcaoDeManha : TEXTOS.direcao}
                  mostra={emGraus(sol.direcao)}
                  faixa={FAIXAS_DA_SOMBRA.direcao}
                  valor={sol.direcao}
                  passo={1}
                  aoMudar={(direcao) => mudarSombras({ sol: { direcao } }, 'sombras-sol-direcao')}
                />
              </div>
            </div>
            <ReguaDaSombra titulo={TEXTOS.comprimento} mostra={emAltura(sol.comprimento)} faixa={FAIXAS_DA_SOMBRA.comprimento} valor={sol.comprimento} aoMudar={(comprimento) => mudarSombras({ sol: { comprimento } }, 'sombras-sol-comprimento')} />
            <ReguaDaSombra titulo={TEXTOS.desfoque} mostra={emBorda(sol.desfoque)} faixa={FAIXAS_DA_SOMBRA.desfoque} valor={sol.desfoque} passo={0.02} aoMudar={(desfoque) => mudarSombras({ sol: { desfoque } }, 'sombras-sol-desfoque')} />
            <ReguaDaSombra titulo={TEXTOS.forca} mostra={emPorCento(sol.forca)} faixa={FAIXAS_DA_SOMBRA.forca} valor={sol.forca} aoMudar={(forca) => mudarSombras({ sol: { forca } }, 'sombras-sol-forca')} />
          </>
        )}
      </fieldset>
    </div>
  )
}
