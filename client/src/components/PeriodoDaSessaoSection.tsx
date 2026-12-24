import { useId, useRef, useState } from 'react'
import type { Periodo } from '../types/map'
import { PERIODOS, PERIODO_NA_FRASE } from '../lib/periodo'
import { Toggle } from './Toggle'
import { useTintaNoEditor } from '../stores/tintaNoEditor'
import { CenaPresaNoPeriodo } from './controleParado/CenaPresaNoPeriodo'
import { LinhaDoSol } from './sol/LinhaDoSol'
import { EscolhaDaHora } from './vida/EscolhaDaHora'

export interface PeriodoDaSessaoSectionProps {
  /** O período da sessão (o da aventura; no mapa solto, o da sessão). */
  periodo: Periodo
  /** A cena ABERTA é externa: segue o período da sessão. */
  externa: boolean
  /** A cena ABERTA fica sempre num período (`MapData.periodoFixo`); ausente = segue a regra. */
  periodoFixo?: Periodo
  onPeriodoChange(periodo: Periodo): void
  onExternaChange(externa: boolean): void
  /** R2.3: fichas com dia mudam de lugar na troca: "Ir andando" ou "Já estar lá". Ausente = troca direto, como antes. */
  vida?: VidaNaTrocaDaHora
}

export interface VidaNaTrocaDaHora {
  quantosMudam(para: Periodo): number
  onTrocar(para: Periodo, jaLa: boolean): void
}

export const PERIODO_LABEL: Readonly<Record<Periodo, string>> = { dia: 'Dia', tarde: 'Tarde', noite: 'Noite' }

export const PERIODO_HINT = 'Vale para as cenas externas. As outras cenas não mudam.'

/** O mestre vê a tinta da tarde e da noite pela metade (D5); ligado, vê como os jogadores. */
export const VER_COMO_JOGADOR_HINT = 'No mapa, a tarde e a noite aparecem pela metade. Ligado, você vê a cor inteira e só as luzes que os jogadores veem.'

/** O que a cena ABERTA mostra aos jogadores agora, em uma frase. A presa num período já diz isso no aviso dela. */
function estadoDaCenaAberta(periodo: Periodo, externa: boolean): string {
  if (externa) return `Esta cena segue o período: agora está ${PERIODO_NA_FRASE[periodo]}.`
  return 'Esta cena é interior: fica sempre de dia.'
}

/**
 * DIA/TARDE/NOITE na aba Grupo do mestre: o período da sessão em três botões
 * (rádios de botão, o mesmo segmentado do resto do painel; o marcado acende em
 * latão) e a marca de cena externa da cena ABERTA, com a frase do que ela
 * mostra agora. O período é um só para a aventura inteira; a marca é de cada
 * cena. Cena sem marca é interior e ignora a troca (decisão D1 do plano). A cena aberta PRESA num período também a
 * ignora: o aviso fica embaixo dos botões, com o "Seguir o Período" (24/12/2026).
 */
export function PeriodoDaSessaoSection({ periodo, externa, periodoFixo, onPeriodoChange, onExternaChange, vida }: PeriodoDaSessaoSectionProps) {
  const headingId = useId()
  const hintId = useId()
  const estadoId = useId()
  const verComoJogadorId = useId()
  const periodos = useRef<HTMLDivElement>(null)
  const comoJogador = useTintaNoEditor((estado) => estado.comoJogador)
  const setComoJogador = useTintaNoEditor((estado) => estado.setComoJogador)
  // A hora pedida que espera a resposta da pergunta da vida (R2.3).
  const [pendente, setPendente] = useState<{ para: Periodo; quantos: number } | null>(null)
  const escolher = (opcao: Periodo) => {
    const quantos = vida === undefined || opcao === periodo ? 0 : vida.quantosMudam(opcao)
    if (quantos === 0) {
      setPendente(null)
      onPeriodoChange(opcao)
      return
    }
    setPendente({ para: opcao, quantos })
  }
  return (
    <section className="lb-periodo" aria-labelledby={headingId}>
      <h3 id={headingId} className="lb-eyebrow">
        Período
      </h3>
      <div ref={periodos} className="lb-seg" role="radiogroup" aria-labelledby={headingId} aria-describedby={hintId}>
        {PERIODOS.map((opcao) => (
          <button key={opcao} type="button" role="radio" aria-checked={periodo === opcao} className="lb-seg__option" onClick={() => escolher(opcao)}>
            {PERIODO_LABEL[opcao]}
          </button>
        ))}
      </div>
      {pendente !== null && vida !== undefined && (
        <EscolhaDaHora
          para={pendente.para}
          quantos={pendente.quantos}
          onEscolher={(jaLa) => {
            setPendente(null)
            vida.onTrocar(pendente.para, jaLa)
          }}
          onCancelar={() => setPendente(null)}
        />
      )}
      <p id={hintId} className="lb-field__hint">
        {PERIODO_HINT}
      </p>
      {periodoFixo !== undefined && <CenaPresaNoPeriodo preso={periodoFixo} externa={externa} controle={periodos} />}
      <div className="lb-field">
        <Toggle label="Cena externa" checked={externa} describedBy={periodoFixo === undefined ? estadoId : undefined} onChange={onExternaChange} />
        {/* `status`: trocar o período ou a marca muda a frase, e o leitor de tela a lê sem roubar o foco. */}
        {periodoFixo === undefined && (
          <p id={estadoId} className="lb-field__hint lb-periodo__estado" role="status">
            {estadoDaCenaAberta(periodo, externa)}
          </p>
        )}
      </div>
      {/* O SOL (24/12/2026): da cena aberta, como a Cena externa; os ajustes abrem numa janela por cima do mapa. */}
      <LinhaDoSol />
      <div className="lb-field">
        <Toggle label="Ver como jogador" checked={comoJogador} describedBy={verComoJogadorId} onChange={setComoJogador} />
        <p id={verComoJogadorId} className="lb-field__hint">
          {VER_COMO_JOGADOR_HINT}
        </p>
      </div>
    </section>
  )
}
