import { useId } from 'react'
import type { Faixa } from '../../regras/faixa'
import { FAIXAS_DA_SOMBRA, SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import type { ModoDoSol, SombrasDoMapa } from '../../types/mapa/sombras'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'
import './sombrasDaCena.css'

/** Os textos das sombras moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Sombras',
  chave: 'Sombra macia no chão',
  sobre: 'As paredes, os telhados, os móveis e os carimbos fazem sombra no chão, e o topo deles fica limpo. Os jogadores veem igual.',
  desligada: 'Desligado, cada parede, móvel e carimbo fica com a sombra de antes.',
  pe: 'No pé da parede e do móvel',
  largura: 'Largura',
  forca: 'Força',
  semFaixa: 'sem faixa',
  sol: 'Sol',
  direcao: 'Direção',
  direcaoDeManha: 'Direção de manhã',
  comprimento: 'Comprimento',
  desfoque: 'Borda macia',
  semSombra: 'sem sombra',
  bordaFirme: 'firme',
  interior: 'Esta cena é interior, sempre de dia, e a sombra não anda. Para ela andar, ligue Cena externa: aba Grupo, em Período.',
  periodoFixo: 'Esta cena fica sempre no mesmo período, e a sombra não anda. Isso se muda em Período fixo, no Ambiente da cena.',
} as const

const MODOS: readonly { valor: ModoDoSol; nome: string; sobre: string }[] = [
  { valor: 'hora', nome: 'Pela hora', sobre: 'De manhã a sombra cai para um lado; à tarde, para o outro, mais comprida; à noite fica curta e fraca. Com o calendário ligado, ela anda com o relógio.' },
  { valor: 'fixo', nome: 'Parado', sobre: 'A sombra fica sempre igual, em qualquer hora.' },
  { valor: 'nenhum', nome: 'Sem sol', sobre: 'Para cripta, caverna e porão: fica só o escuro no pé de cada coisa.' },
]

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

/** De 0,05 em 0,05 casa, e de 5 em 5%: mais fino que isto não se nota no mapa. */
const PASSO = 0.05

const emCasas = (n: number): string => (n === 0 ? TEXTOS.semFaixa : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} casa`)
const emAltura = (n: number): string => (n === 0 ? TEXTOS.semSombra : `${Math.round(n * 100)}% da altura`)
const emBorda = (n: number): string => (n === 0 ? TEXTOS.bordaFirme : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} casa`)
const emGraus = (n: number): string => `${n}°`
const emPorCento = (n: number): string => `${Math.round(n * 100)}%`

function Regua(props: { titulo: string; mostra: string; faixa: Faixa; valor: number; passo?: number; aoMudar: (valor: number) => void }) {
  const id = useId()
  return (
    <div className="lb-regua-da-chave">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {props.titulo}
        </label>
        <span className="lb-num">{props.mostra}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={props.faixa.minimo}
        max={props.faixa.maximo}
        step={props.passo ?? PASSO}
        value={props.valor}
        aria-valuetext={props.mostra}
        onChange={(event) => props.aoMudar(Number(event.target.value))}
      />
    </div>
  )
}

/** Para onde a sombra cai: oito setas; o ajuste fino é a régua logo embaixo. */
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

function SolDaCena({ sol }: { sol: SombrasDoMapa['sol'] }) {
  const mudarSombras = useMapStore((s) => s.mudarSombras)
  // "Pela hora" numa cena parada no tempo: sem dizer, parece defeito.
  const parada = useMapStore((s) => (s.map.periodoFixo !== undefined ? TEXTOS.periodoFixo : s.map.externa === true ? null : TEXTOS.interior))
  const tituloId = useId()
  const direcaoId = useId()
  return (
    <div className="gr-sombras__assunto" role="group" aria-labelledby={tituloId} data-sombra-do-sol={sol.modo}>
      <span id={tituloId} className="lb-field__title">
        {TEXTOS.sol}
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={tituloId}>
        {MODOS.map((m) => (
          <button key={m.valor} type="button" role="radio" aria-checked={sol.modo === m.valor} className="lb-seg__option" onClick={() => mudarSombras({ sol: { modo: m.valor } })}>
            {m.nome}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">{(sol.modo === 'hora' ? parada : null) ?? MODOS.find((m) => m.valor === sol.modo)?.sobre}</p>
      {sol.modo !== 'nenhum' && (
        <>
          <div className="gr-sombras__direcao">
            <Bussola rotuloId={direcaoId} graus={sol.direcao} aoMudar={(direcao) => mudarSombras({ sol: { direcao } })} />
            <div className="gr-sombras__fina">
              <span id={direcaoId} className="lb-label">
                Para onde a sombra cai
              </span>
              <Regua
                titulo={sol.modo === 'hora' ? TEXTOS.direcaoDeManha : TEXTOS.direcao}
                mostra={emGraus(sol.direcao)}
                faixa={FAIXAS_DA_SOMBRA.direcao}
                valor={sol.direcao}
                passo={1}
                aoMudar={(direcao) => mudarSombras({ sol: { direcao } }, 'sombras-sol-direcao')}
              />
            </div>
          </div>
          <Regua titulo={TEXTOS.comprimento} mostra={emAltura(sol.comprimento)} faixa={FAIXAS_DA_SOMBRA.comprimento} valor={sol.comprimento} aoMudar={(comprimento) => mudarSombras({ sol: { comprimento } }, 'sombras-sol-comprimento')} />
          <Regua titulo={TEXTOS.desfoque} mostra={emBorda(sol.desfoque)} faixa={FAIXAS_DA_SOMBRA.desfoque} valor={sol.desfoque} passo={0.02} aoMudar={(desfoque) => mudarSombras({ sol: { desfoque } }, 'sombras-sol-desfoque')} />
          <Regua titulo={TEXTOS.forca} mostra={emPorCento(sol.forca)} faixa={FAIXAS_DA_SOMBRA.forca} valor={sol.forca} aoMudar={(forca) => mudarSombras({ sol: { forca } }, 'sombras-sol-forca')} />
        </>
      )}
    </div>
  )
}

/**
 * AS SOMBRAS DA CENA (22/12/2026, itens 1 a 4) na página "Esta cena" do Livro: a chave de todas e, ligada, um grupo por
 * assunto. Desligar guarda os números. Cada arrasto de um deslizante é um passo só no desfazer.
 */
export function SombrasDaCena() {
  const salvas = useMapStore((s) => s.map.sombras)
  const mudarSombras = useMapStore((s) => s.mudarSombras)
  const sobreId = useId()
  const peId = useId()
  const ligado = salvas?.ligado === true
  const { pe, sol } = salvas ?? SOMBRAS_PADRAO
  return (
    <div className="lb-field gr-sombras" data-sombras-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={ligado} describedBy={sobreId} onChange={(liga) => mudarSombras({ ligado: liga })} />
      <p id={sobreId} className="lb-field__hint">
        {ligado ? TEXTOS.sobre : TEXTOS.desligada}
      </p>
      {ligado && (
        <div className="gr-sombras__assunto" role="group" aria-labelledby={peId} data-sombra-no-pe="">
          <span id={peId} className="lb-field__title">
            {TEXTOS.pe}
          </span>
          <Regua titulo={TEXTOS.largura} mostra={emCasas(pe.largura)} faixa={FAIXAS_DA_SOMBRA.largura} valor={pe.largura} aoMudar={(largura) => mudarSombras({ pe: { largura } }, 'sombras-pe-largura')} />
          <Regua titulo={TEXTOS.forca} mostra={emPorCento(pe.forca)} faixa={FAIXAS_DA_SOMBRA.forca} valor={pe.forca} aoMudar={(forca) => mudarSombras({ pe: { forca } }, 'sombras-pe-forca')} />
        </div>
      )}
      {ligado && <SolDaCena sol={sol} />}
    </div>
  )
}
