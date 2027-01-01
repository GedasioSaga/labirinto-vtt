import { useId } from 'react'
import type { EfeitoComValor, EfeitosDaPoca, LiquidoDaPoca, Poca } from '../types/mapa/pocas'
import { corDaPoca, DANO, efeitosLimpos, ESCORREGA, LIQUIDOS_DA_POCA, ORDEM_DOS_LIQUIDOS, RAIO_MAXIMO_DA_POCA, RAIO_MINIMO_DA_POCA } from '../regras/pocas'
import { limitarNaFaixa, type Faixa } from '../regras/faixa'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDaPoca } from '../stores/ferramentaDaPoca'
import { TOOL_HINTS } from './labels'
import { Toggle } from './Toggle'
import { umPassoPorEscolha } from './umPassoPorEscolha'
import './PocaControls.css'

function textoDoRaio(raio: number): string {
  const numero = raio.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return raio === 1 ? '1,0 casa' : `${numero} casas`
}

function EscolhaDoLiquido({ valor, aoEscolher }: { valor: LiquidoDaPoca; aoEscolher: (liquido: LiquidoDaPoca) => void }) {
  return (
    <div className="lb-seg lb-seg--grid" role="radiogroup" aria-label="Líquido">
      {ORDEM_DOS_LIQUIDOS.map((liquido) => (
        <button key={liquido} type="button" role="radio" aria-checked={valor === liquido} className="lb-seg__option" onClick={() => aoEscolher(liquido)}>
          {/* Só a cor fica no estilo: ela vem da tabela dos líquidos (`regras/pocas.ts`). */}
          <span aria-hidden="true" className="lb-poca-amostra" style={{ background: LIQUIDOS_DA_POCA[liquido].cor }} />
          {LIQUIDOS_DA_POCA[liquido].nome}
        </button>
      ))}
    </div>
  )
}

interface EfeitoComNumeroProps {
  rotulo: string
  unidade: string
  efeito: EfeitoComValor | undefined
  faixa: Faixa
  aoMudar: (efeito: EfeitoComValor) => void
}

/** Um efeito que liga e desliga, com o número ao lado; desligado, o número fica guardado e cinza. */
function EfeitoComNumero({ rotulo, unidade, efeito, faixa, aoMudar }: EfeitoComNumeroProps) {
  const id = useId()
  const ligado = efeito?.ligado === true
  const valor = efeito?.valor ?? faixa.padrao
  return (
    <div className="lb-field">
      <Toggle label={rotulo} checked={ligado} onChange={(liga) => aoMudar({ ligado: liga, valor })} />
      <div className={ligado ? 'lb-section__row lb-poca-numero' : 'lb-section__row lb-poca-numero lb-poca-numero--desligado'}>
        <label className="lb-label" htmlFor={id}>
          {unidade}
        </label>
        <input
          id={id}
          className="lb-input"
          type="number"
          min={faixa.minimo}
          max={faixa.maximo}
          step={1}
          value={valor}
          disabled={!ligado}
          onChange={(event) => {
            const numero = Number(event.target.value)
            if (Number.isFinite(numero) && event.target.value !== '') aoMudar({ ligado, valor: limitarNaFaixa(numero, faixa) })
          }}
        />
      </div>
    </div>
  )
}

/** `aoSoltar` ausente: escolhida com a seta, e o Apagar e o Esc já estão na cabeça da ficha. */
function PainelDaEscolhida({ poca, aoSoltar }: { poca: Poca; aoSoltar?: () => void }) {
  const corId = useId()
  const mudarPoca = useMapStore((s) => s.mudarPoca)
  const apagarPoca = useMapStore((s) => s.apagarPoca)
  const efeitos: EfeitosDaPoca = poca.efeitos ?? {}
  // Sai do arquivo o que está ausente: "Avisa ao pisar" desligado não deixa `false` gravado.
  const mudarEfeitos = (parcial: Partial<EfeitosDaPoca>) => mudarPoca(poca.id, { efeitos: efeitosLimpos({ ...efeitos, ...parcial }) })
  return (
    <>
      <h2 className="lb-eyebrow">Poça escolhida</h2>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={corId}>
          Cor livre
        </label>
        <input ref={umPassoPorEscolha} id={corId} type="color" value={corDaPoca(poca)} onChange={(event) => mudarPoca(poca.id, { cor: event.target.value }, `poca-cor:${poca.id}`)} />
        {poca.cor !== undefined && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => mudarPoca(poca.id, { cor: null })}>
            Cor do líquido
          </button>
        )}
      </div>
      <Toggle label="Oculta para jogadores" checked={poca.secret === true} onChange={(oculta) => mudarPoca(poca.id, { secret: oculta })} />
      <h2 className="lb-eyebrow">Efeitos ao pisar</h2>
      <p className="lb-field__hint">Todos nascem desligados. Ligado algum, quando uma ficha pisa o aviso vai à sua Caixa, com os números, e você decide o teste.</p>
      <Toggle label="Avisa ao pisar" checked={efeitos.avisaAoPisar === true} onChange={(liga) => mudarEfeitos({ avisaAoPisar: liga ? true : undefined })} />
      <EfeitoComNumero rotulo="Escorrega" unidade="Casas" efeito={efeitos.escorrega} faixa={ESCORREGA} aoMudar={(escorrega) => mudarEfeitos({ escorrega })} />
      <EfeitoComNumero rotulo="Dano" unidade="Pontos de dano" efeito={efeitos.dano} faixa={DANO} aoMudar={(dano) => mudarEfeitos({ dano })} />
      {aoSoltar !== undefined && (
        <div className="lb-section__row">
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-keyshortcuts="Delete" onClick={() => { apagarPoca(poca.id); aoSoltar() }}>
            Apagar a poça
          </button>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-keyshortcuts="Escape" onClick={aoSoltar}>
            Soltar
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Painel da ferramenta POÇA (`pixi/pocaNoEditor.ts`), fora do painel da água
 * (ordem do conselho): o líquido e o raio da próxima poça e, com uma poça
 * escolhida, o dela na hora, a cor livre, "Oculta para jogadores" e os efeitos
 * (liga e desliga, com valor). Lê e escreve as stores direto, como o Abismo.
 * `pelaSeta`: a poça escolhida com a seta, com os mesmos controles e sem mexer na próxima poça da ferramenta.
 */
export function PocaControls({ pelaSeta }: { pelaSeta?: Poca }) {
  const raioId = useId()
  const liquido = useFerramentaDaPoca((s) => s.liquido)
  const raio = useFerramentaDaPoca((s) => s.raio)
  const escolhidaId = useFerramentaDaPoca((s) => s.escolhida)
  const { escolherLiquido, escolherRaio, escolher } = useFerramentaDaPoca.getState()
  const daFerramenta = useMapStore((s) => (escolhidaId === null ? undefined : s.map.pocas?.find((p) => p.id === escolhidaId && (p.piso ?? 0) === s.pisoAtivo)))
  const escolhida = pelaSeta ?? daFerramenta
  const mudarPoca = useMapStore((s) => s.mudarPoca)

  const aoEscolherLiquido = (novo: LiquidoDaPoca) => {
    if (pelaSeta === undefined) escolherLiquido(novo)
    // Trocar o líquido da escolhida volta à cor dele: a cor livre era do líquido de antes.
    if (escolhida !== undefined) mudarPoca(escolhida.id, { liquido: novo, cor: null })
  }
  const aoMudarRaio = (novo: number) => {
    if (pelaSeta === undefined) escolherRaio(novo)
    if (escolhida !== undefined) mudarPoca(escolhida.id, { raio: novo }, `poca-raio:${escolhida.id}`)
  }
  const raioMostrado = escolhida?.raio ?? raio

  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Líquido</h2>
      <EscolhaDoLiquido valor={escolhida?.liquido ?? liquido} aoEscolher={aoEscolherLiquido} />
      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={raioId}>
            Raio
          </label>
          <span className="lb-num">{textoDoRaio(raioMostrado)}</span>
        </div>
        <input
          id={raioId}
          className="lb-range"
          type="range"
          min={RAIO_MINIMO_DA_POCA}
          max={RAIO_MAXIMO_DA_POCA}
          step={0.1}
          value={raioMostrado}
          onChange={(event) => aoMudarRaio(Number(event.target.value))}
        />
      </div>
      <p className="lb-field__hint">{escolhida === undefined ? TOOL_HINTS.poca : 'Muda a poça escolhida na hora.'}</p>
      {escolhida !== undefined && <PainelDaEscolhida poca={escolhida} aoSoltar={pelaSeta === undefined ? () => escolher(null) : undefined} />}
    </section>
  )
}
