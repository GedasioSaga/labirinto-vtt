import { useId, type MouseEvent } from 'react'
import { comOQueNasce, O_QUE_NASCE } from '../../regras/bordas/escolhaDoMato'
import { FORCA_DAS_BORDAS, SEMENTE_MAXIMA } from '../../regras/bordas/limites'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import type { MatoDaBeira } from '../../types/mapa/bordas'
import { FichaLembrada } from '../livro/FichaLembrada'
import { Toggle } from '../Toggle'
import { BorrachaDoMato } from './BorrachaDoMato'
import '../grimorio/grimorio.css'
import './bordas.css'

/** De quem é a beira: a frase diz o que a chave alcança, e o que acontece com ela desligada. */
const DE_QUEM = {
  agua: { ligado: 'Vale só para esta água.', desligado: 'A beira desta água fica limpa.' },
  proxima: { ligado: 'Vale para a próxima água que você traçar.', desligado: 'A próxima água nasce com a beira limpa.' },
  trilha: { ligado: 'Vale só para esta trilha.', desligado: 'A beira desta trilha fica limpa.' },
  pintadas: { ligado: 'Vale para todas as trilhas pintadas desta cena.', desligado: 'A beira das trilhas pintadas desta cena fica limpa.' },
} as const

const TEXTOS = {
  chave: 'Mato na beira',
  oQueE: 'Capim, pedras e folhas nascem sozinhos na beira, e os jogadores veem igual.',
  ajustes: 'Ajustes',
  forca: 'Força',
  capim: 'Capim e flores',
  pedras: 'Pedras',
  folhas: 'Folhas',
  sortear: 'Sortear de novo',
  sobreOSorteio: 'Muda onde nascem o capim, as pedras e as folhas.',
  sorteioDepois: 'Para sortear outro lugar para cada peça, trace a água e clique nela.',
  desligadoNaCena: 'Está desligado na cena inteira.',
  irACena: 'Ir para Cena',
} as const

/** De 5 em 5%: mais fino que isto não se nota no mapa. */
const PASSO_DA_FORCA = 5

/** Um arrasto da régua é um passo só do desfazer: quem grava junta os que chegam com `arrastando`. */
export type AoMudarOMato = (mato: MatoDaBeira, arrastando: boolean) => void

export interface MatoDaBeiraControlsProps {
  /** O que vale agora nesta beira; `null` = desligado na cena inteira. */
  mato: MatoDaBeira | null
  deQuem: keyof typeof DE_QUEM
  /** Por que esta beira não tem mato (a margem de pedra): a chave fica desligada, com o motivo escrito. */
  motivo?: string | null
  /** Um aviso que fica à vista embaixo da chave; o resto das frases vira o balão dela. */
  nota?: string
  aoMudar: AoMudarOMato
}

function ReguaDaForca({ valor, aoMudar }: { valor: number; aoMudar: (valor: number) => void }) {
  const id = useId()
  return (
    <div className="lb-regua-da-chave">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {TEXTOS.forca}
        </label>
        <span className="lb-num">{`${valor}%`}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={FORCA_DAS_BORDAS.minimo}
        max={FORCA_DAS_BORDAS.maximo}
        step={PASSO_DA_FORCA}
        value={valor}
        aria-valuetext={`${valor}%`}
        onChange={(event) => aoMudar(Number(event.target.value))}
      />
    </div>
  )
}

/** A chave geral mora na página Cena: ela entra, e o foco vai à chave (o link some com a página de antes). */
function irAChaveDaCena(evento: MouseEvent<HTMLButtonElement>): void {
  useLivroDoMestreStore.getState().abrirPagina('cena', evento.detail > 0)
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-bordas-do-mapa] input')?.focus())
}

/** O que se acerta depois de ligar. Nasce recolhido, e a escolha de abrir vale para todas as beiras. */
function AjustesDoMato({ mato, sorteia, aoMudar }: { mato: MatoDaBeira; sorteia: boolean; aoMudar: AoMudarOMato }) {
  const dicaId = useId()
  return (
    <FichaLembrada prefixo="lb-section:mato-da-beira-" id="ajustes" titulo={TEXTOS.ajustes} icone="regua" padrao={false} resumo={`${mato.valor}%`}>
      <div className="bv-ajustes">
        <ReguaDaForca valor={mato.valor} aoMudar={(valor) => aoMudar({ ...mato, valor }, true)} />
        {O_QUE_NASCE.map((qual) => (
          <Toggle key={qual} label={TEXTOS[qual]} checked={mato[qual] !== false} onChange={(nasce) => aoMudar(comOQueNasce(mato, qual, nasce), false)} />
        ))}
        {sorteia && (
          <button type="button" className="lb-btn" aria-describedby={dicaId} onClick={() => aoMudar({ ...mato, semente: Math.floor(Math.random() * (SEMENTE_MAXIMA + 1)) }, false)}>
            {TEXTOS.sortear}
          </button>
        )}
        <p id={dicaId} className="lb-field__hint">
          {sorteia ? TEXTOS.sobreOSorteio : TEXTOS.sorteioDepois}
        </p>
      </div>
    </FichaLembrada>
  )
}

/**
 * "MATO NA BEIRA" de uma água ou de uma trilha (pedido de 24/12/2026: "essa parte deveria ficar dentro de" o painel da Água).
 * A chave fica à vista, porque tirar o mato é o que se faz com pressa; os ajustes, recolhidos embaixo. Na página Cena fica só
 * a chave geral (`BordasDoMapaControls`): com ela desligada, esta não liga nada, e o link leva até lá.
 */
export function MatoDaBeiraControls({ mato, deQuem, motivo = null, nota, aoMudar }: MatoDaBeiraControlsProps) {
  const sobreId = useId()
  const pode = mato !== null && motivo === null
  const ligado = pode && mato.ligado
  return (
    <div className="bv-bloco" data-mato-da-beira={deQuem}>
      <Toggle label={TEXTOS.chave} checked={ligado} disabled={!pode} describedBy={sobreId} onChange={(liga) => mato !== null && aoMudar({ ...mato, ligado: liga }, false)} />
      <p id={sobreId} className="lb-field__hint">
        {mato === null ? (
          <>
            {TEXTOS.desligadoNaCena}{' '}
            <button type="button" className="gr-link" onClick={irAChaveDaCena}>
              {TEXTOS.irACena}
            </button>
          </>
        ) : (
          (motivo ?? (ligado ? `${TEXTOS.oQueE} ${DE_QUEM[deQuem].ligado}` : DE_QUEM[deQuem].desligado))
        )}
      </p>
      {nota !== undefined && <p className="lb-field__hint">{nota}</p>}
      {ligado && <AjustesDoMato mato={mato} sorteia={deQuem !== 'proxima'} aoMudar={aoMudar} />}
      {ligado && deQuem !== 'proxima' && <BorrachaDoMato />}
    </div>
  )
}
