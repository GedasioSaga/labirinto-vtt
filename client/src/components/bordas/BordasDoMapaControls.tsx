import { useId } from 'react'
import { bordasNovas, FORCA_DAS_BORDAS } from '../../regras/bordas/limites'
import { useMapStore } from '../../stores/mapStore'
import type { BeiraViva } from '../../types/mapa/bordas'
import { Toggle } from '../Toggle'
import './bordas.css'

/** Os textos das bordas vivas moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Bordas vivas',
  beira: 'Mato na beira de trilha e água',
  sobre: 'Capim, pedras e folhas nascem sozinhos na beira, em trechos. Nada cai em cima da trilha nem da água. Os jogadores veem igual.',
  desligada: 'Desligado, a beira fica limpa, como antes.',
  forca: 'Força',
  oQueNasce: 'O que nasce na beira',
  capim: 'Capim e flores',
  pedras: 'Pedras',
  folhas: 'Folhas',
  sortear: 'Sortear de novo',
  sobreOSorteio: 'Muda onde nascem o capim, as pedras e as folhas.',
} as const

/** De 5 em 5%: mais fino que isto não se nota no mapa. */
const PASSO_DA_FORCA = 5
const O_QUE_NASCE = ['capim', 'pedras', 'folhas'] as const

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

/** A parte sem a chave é ligada: só `false` fica gravado. */
function comChave(beira: BeiraViva, chave: (typeof O_QUE_NASCE)[number], liga: boolean): BeiraViva {
  const { [chave]: _antes, ...resto } = beira
  return liga ? resto : { ...resto, [chave]: false }
}

/** ITEM 6: a beira de trilha e água. */
function BlocoDaBeira() {
  const salva = useMapStore((s) => s.map.bordas?.beira)
  const definirBordas = useMapStore((s) => s.definirBordas)
  const sobreId = useId()
  const listaId = useId()
  const beira = salva ?? bordasNovas().beira
  if (beira === undefined) return null
  const ligado = salva?.ligado === true
  return (
    <div className="bv-bloco" data-borda-da-beira="">
      <Toggle label={TEXTOS.beira} checked={ligado} describedBy={sobreId} onChange={(liga) => definirBordas({ beira: { ...beira, ligado: liga } })} />
      <p id={sobreId} className="lb-field__hint">
        {ligado ? TEXTOS.sobre : TEXTOS.desligada}
      </p>
      {ligado && (
        <>
          <ReguaDaForca valor={beira.valor} aoMudar={(valor) => definirBordas({ beira: { ...beira, valor } }, 'bordas-beira-forca')} />
          <div className="bv-lista" role="group" aria-labelledby={listaId}>
            <span id={listaId} className="lb-field__title">
              {TEXTOS.oQueNasce}
            </span>
            {O_QUE_NASCE.map((chave) => (
              <Toggle key={chave} label={TEXTOS[chave]} checked={beira[chave] !== false} onChange={(liga) => definirBordas({ beira: comChave(beira, chave, liga) })} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/**
 * A ficha "Bordas vivas" da página Cena (22/12/2026, itens 6 a 9): um bloco por assunto e, embaixo, o sorteio, que vale
 * para todos. Traz a própria moldura. Desligar guarda os números; cada arrasto da régua é um passo só no desfazer.
 */
export function BordasDoMapaControls() {
  const algumaLigada = useMapStore((s) => s.map.bordas?.beira?.ligado === true)
  const sortearBordas = useMapStore((s) => s.sortearBordas)
  const dicaId = useId()
  return (
    <div className="lb-field bv-ficha" data-bordas-do-mapa="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <BlocoDaBeira />
      {algumaLigada && (
        <div className="bv-sorteio">
          <button type="button" className="lb-btn" aria-describedby={dicaId} onClick={sortearBordas}>
            {TEXTOS.sortear}
          </button>
          <p id={dicaId} className="lb-field__hint">
            {TEXTOS.sobreOSorteio}
          </p>
        </div>
      )}
    </div>
  )
}
