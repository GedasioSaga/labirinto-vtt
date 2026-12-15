import { useId } from 'react'
import {
  FORCA_MAX,
  FORCA_PADRAO,
  LIMIAR_DA_VIDA_MAX,
  LIMIAR_DA_VIDA_MIN,
  LIMIAR_DA_VIDA_PADRAO,
  type CorpoNaTela,
  type EfeitoDoCorpo,
} from '../regras/corpoNaTela'
import { Toggle } from './Toggle'
import './corpoNaTelaSection.css'

export interface CorpoNaTelaSectionProps {
  /** O que está na aventura (`Adventure.corpoNaTela`); ausente = tudo desligado. */
  corpo: CorpoNaTela | undefined
  onChange(corpo: CorpoNaTela): void
}

type Chave = keyof CorpoNaTela

interface Linha {
  chave: Chave
  rotulo: string
  dica: string
}

const LINHAS: readonly Linha[] = [
  { chave: 'vidaBaixa', rotulo: 'Vida baixa', dica: 'Borda vermelha que pulsa abaixo do limiar. A vida vem da ficha do sistema: sem ela, não acende.' },
  { chave: 'veneno', rotulo: 'Veneno', dica: 'Tela verde e um tremor curto com Envenenado ou condição com "Efeito na tela: veneno".' },
  { chave: 'bebado', rotulo: 'Bêbado', dica: 'A vista balança com Bêbado ou condição com "Efeito na tela: balanço".' },
]

export const CORPO_NA_TELA_HINT = 'Só a jogadora daquela ficha vê. Ela pode desligar na própria tela; com movimento reduzido fica só a cor.'

function efeitoDe(corpo: CorpoNaTela | undefined, chave: Chave): EfeitoDoCorpo {
  return corpo?.[chave] ?? { ligado: false, forca: FORCA_PADRAO }
}

/** O corpo com um efeito trocado; a vida baixa leva o limiar junto. */
function comEfeito(corpo: CorpoNaTela | undefined, chave: Chave, efeito: EfeitoDoCorpo): CorpoNaTela {
  if (chave === 'vidaBaixa') return { ...corpo, vidaBaixa: { ...efeito, limiar: corpo?.vidaBaixa?.limiar ?? LIMIAR_DA_VIDA_PADRAO } }
  if (chave === 'veneno') return { ...corpo, veneno: efeito }
  return { ...corpo, bebado: efeito }
}

/**
 * O CORPO NA TELA na aba Grupo do mestre (PLANO.md §2, "Opções da campanha"): 3 linhas, cada uma com a chave, a
 * força e a prévia. Vale para a aventura inteira, como o Período; a jogadora só vê o efeito da ficha DELA.
 */
export function CorpoNaTelaSection({ corpo, onChange }: CorpoNaTelaSectionProps) {
  const headingId = useId()
  const hintId = useId()
  return (
    <section className="lb-corpo" aria-labelledby={headingId}>
      <h3 id={headingId} className="lb-eyebrow">
        O corpo na tela
      </h3>
      <p id={hintId} className="lb-field__hint">
        {CORPO_NA_TELA_HINT}
      </p>
      {LINHAS.map((linha) => (
        <LinhaDoCorpo key={linha.chave} linha={linha} corpo={corpo} onChange={onChange} />
      ))}
    </section>
  )
}

function LinhaDoCorpo({ linha, corpo, onChange }: { linha: Linha; corpo: CorpoNaTela | undefined; onChange(corpo: CorpoNaTela): void }) {
  const dicaId = useId()
  const efeito = efeitoDe(corpo, linha.chave)
  const limiar = corpo?.vidaBaixa?.limiar ?? LIMIAR_DA_VIDA_PADRAO
  return (
    <div className="lb-field lb-corpo__linha" data-efeito={linha.chave} data-ligado={efeito.ligado ? '' : undefined}>
      <div className="lb-corpo__topo">
        <Toggle label={linha.rotulo} checked={efeito.ligado} describedBy={dicaId} onChange={(ligado) => onChange(comEfeito(corpo, linha.chave, { ...efeito, ligado }))} />
        <span className={`lb-corpo__previa lb-corpo__previa--${linha.chave}`} aria-hidden="true">
          <span className="lb-corpo__previa-cor" style={{ opacity: efeito.ligado ? 0.25 + (0.75 * efeito.forca) / FORCA_MAX : 0 }} />
        </span>
      </div>
      <label className="lb-corpo__forca">
        <span>Força</span>
        <input
          type="range"
          min={0}
          max={FORCA_MAX}
          step={5}
          value={efeito.forca}
          disabled={!efeito.ligado}
          aria-label={`Força: ${linha.rotulo}`}
          onChange={(evento) => onChange(comEfeito(corpo, linha.chave, { ...efeito, forca: Number(evento.target.value) }))}
        />
        <output>{efeito.forca}%</output>
      </label>
      {linha.chave === 'vidaBaixa' && (
        <label className="lb-corpo__forca">
          <span>Abaixo de</span>
          <input
            className="lb-input lb-corpo__limiar"
            type="number"
            min={LIMIAR_DA_VIDA_MIN}
            max={LIMIAR_DA_VIDA_MAX}
            step={5}
            value={limiar}
            disabled={!efeito.ligado}
            aria-label="Limiar da vida baixa (%)"
            onChange={(evento) => {
              const valor = Number(evento.target.value)
              if (!Number.isFinite(valor)) return
              const preso = Math.min(LIMIAR_DA_VIDA_MAX, Math.max(LIMIAR_DA_VIDA_MIN, Math.round(valor)))
              onChange({ ...corpo, vidaBaixa: { ...efeito, limiar: preso } })
            }}
          />
          <span>% da vida</span>
        </label>
      )}
      <p id={dicaId} className="lb-field__hint">
        {linha.dica}
      </p>
    </div>
  )
}
