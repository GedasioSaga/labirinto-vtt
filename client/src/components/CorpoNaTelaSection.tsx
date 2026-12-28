import { useId } from 'react'
import {
  FORCA_MAX,
  FORCA_PADRAO,
  LIMIAR_DA_VIDA_MAX,
  LIMIAR_DA_VIDA_MIN,
  LIMIAR_DA_VIDA_PADRAO,
  limiarLido,
  type CorpoNaTela,
  type EfeitoDoCorpo,
} from '../regras/corpoNaTela'
import { Toggle } from './Toggle'
import './corpoNaTelaSection.css'

export interface CorpoNaTelaSectionProps {
  /** O que vale nesta aventura (`corpoNaTelaQueVale`); ausente = tudo desligado. */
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

export const CORPO_NA_TELA_HINT = 'Vale para a aventura toda, em todas as cenas. Só a jogadora daquela ficha vê. Ela pode desligar na própria tela; com movimento reduzido fica só a cor.'

/** A prévia de um efeito ligado nunca some: na força 0 a cor ainda fica a 25%, e chega a 100% na força inteira. */
const OPACIDADE_MIN_DA_PREVIA = 0.25
/** De 5 em 5 (%): o passo do deslizador da força e do campo do limiar. */
const PASSO_DA_FORCA = 5

/** Os nomes dos efeitos acesos, na ordem da tela: o resumo de quem monta. */
export function efeitosLigados(corpo: CorpoNaTela | undefined): string[] {
  return LINHAS.filter(({ chave }) => corpo?.[chave]?.ligado === true).map(({ rotulo }) => rotulo)
}

function efeitoDe(corpo: CorpoNaTela | undefined, chave: Chave): EfeitoDoCorpo {
  return corpo?.[chave] ?? { ligado: false, forca: FORCA_PADRAO }
}

/** O corpo com um efeito trocado; a vida baixa leva o limiar junto (o de antes, se não vier outro). */
function comEfeito(corpo: CorpoNaTela | undefined, chave: Chave, efeito: EfeitoDoCorpo, limiar = corpo?.vidaBaixa?.limiar ?? LIMIAR_DA_VIDA_PADRAO): CorpoNaTela {
  if (chave === 'vidaBaixa') return { ...corpo, vidaBaixa: { ...efeito, limiar } }
  if (chave === 'veneno') return { ...corpo, veneno: efeito }
  return { ...corpo, bebado: efeito }
}

/** O nome do efeito como a chave dele na página Cena. */
export function nomeDoEfeito(chave: Chave): string {
  return LINHAS.find((linha) => linha.chave === chave)?.rotulo ?? chave
}

/** O corpo com o efeito ligado e a força que ele já tinha: o que a chave dele faz. */
export function comEfeitoLigado(corpo: CorpoNaTela | undefined, chave: Chave): CorpoNaTela {
  return comEfeito(corpo, chave, { ...efeitoDe(corpo, chave), ligado: true })
}

/**
 * O CORPO NA TELA, na página Cena (PLANO.md §2, "Opções da campanha"): 3 linhas, cada uma com a chave, a força e a
 * prévia. Vale para a aventura inteira, como o Período; a jogadora só vê o efeito da ficha DELA. O título e o padrão
 * deste computador são de quem monta (`livro/CorpoNaTelaDaCena.tsx`).
 */
export function CorpoNaTelaSection({ corpo, onChange }: CorpoNaTelaSectionProps) {
  return (
    <div className="lb-corpo">
      <p className="lb-field__hint">{CORPO_NA_TELA_HINT}</p>
      {LINHAS.map((linha) => (
        <LinhaDoCorpo key={linha.chave} linha={linha} corpo={corpo} onChange={onChange} />
      ))}
    </div>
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
          <span className="lb-corpo__previa-cor" style={{ opacity: efeito.ligado ? OPACIDADE_MIN_DA_PREVIA + ((1 - OPACIDADE_MIN_DA_PREVIA) * efeito.forca) / FORCA_MAX : 0 }} />
        </span>
      </div>
      <label className="lb-corpo__forca">
        <span>Força</span>
        <input
          className="lb-range"
          type="range"
          min={0}
          max={FORCA_MAX}
          step={PASSO_DA_FORCA}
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
            step={PASSO_DA_FORCA}
            value={limiar}
            disabled={!efeito.ligado}
            aria-label="Limiar da vida baixa (%)"
            onChange={(evento) => {
              const valor = Number(evento.target.value)
              // Campo no meio da digitação: o limiar fica o de antes (o `limiarLido` trocaria pelo padrão).
              if (!Number.isFinite(valor)) return
              onChange(comEfeito(corpo, 'vidaBaixa', efeito, limiarLido(valor)))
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
