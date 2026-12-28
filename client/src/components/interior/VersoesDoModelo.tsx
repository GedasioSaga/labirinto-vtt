import { useEffect, useId, useRef } from 'react'
import type { VarianteDoInterior } from '../../regras/interior/modelos'
import { VARIANTE_DE_BASE } from '../../regras/interior/variantes'
import type { DesenhoDaMiniatura, FaixaDaSala, PlantaDaSala } from './desenhoDaMiniatura'
import { MiniaturaDoArranjo } from './MiniaturaDoArranjo'
import * as R from './rotulosDoInterior'
import { movimentoReduzido } from '../../lib/movimento'

interface Props {
  /** As versões que servem nesta sala (`versoesDaSala`), na ordem da regra: a base primeiro. */
  versoes: readonly VarianteDoInterior[]
  /** Quantas versões o modelo tem ao todo (a base e as da pesquisa), em qualquer época, riqueza e sala. */
  total: number
  /** O id da versão posta agora. */
  marcada: string
  planta: PlantaDaSala | null
  faixa: FaixaDaSala | null
  /** O desenho de cada versão pelo id dela; o que a fila ociosa ainda não fez falta (a planta já aparece). */
  desenhoDe: (varianteId: string) => DesenhoDaMiniatura | null
  onEscolher: (varianteId: string) => void
  onOutra: () => void
}

/** O nome da versão no cartão: o da pesquisa, ou "Básica" na base (que não tem nome próprio). */
export const nomeDaVersao = (v: VarianteDoInterior): string => (v.id === VARIANTE_DE_BASE ? R.VERSAO_BASICA : v.nome)

/**
 * AS VERSÕES DO MODELO ABERTO (18/12/2026, volta 2 do conselho): depois do clique num modelo, as variantes dele que
 * servem a esta sala, cada uma com a miniatura do que o clique põe e o nome embaixo. Um clique força a versão; o
 * "Outra versão" anda para a próxima da grade (com uma só, sorteia outro arranjo dela). A marcada é a posta agora.
 */
export function VersoesDoModelo({ versoes, total, marcada, planta, faixa, desenhoDe, onEscolher, onOutra }: Props) {
  const idDoTitulo = useId()
  const idDaDica = useId()
  const varias = versoes.length >= 2
  const bloco = useRef<HTMLDivElement>(null)
  // Ao aparecer (o primeiro clique num modelo, ou outro modelo), o título e a primeira fileira entram na vista se
  // ficaram embaixo da dobra: o mestre clicou para ir mudando, e as versões nasceram fora da tela. "nearest": se já
  // estão à vista, nada rola.
  useEffect(() => {
    const alvo = bloco.current?.querySelector('.lb-interior__cartao') ?? bloco.current
    const reduzido = movimentoReduzido()
    alvo?.scrollIntoView({ block: 'nearest', behavior: reduzido ? 'auto' : 'smooth' })
  }, [])
  return (
    <div ref={bloco} className="lb-field lb-interior__versoes">
      <div className="lb-section__row">
        <span id={idDoTitulo} className="lb-label">
          {R.ROTULO_DAS_VERSOES}
        </span>
        <button type="button" className="lb-btn lb-btn--compact" onClick={onOutra}>
          {R.OUTRA_VERSAO}
        </button>
      </div>
      {/* Fixa, não balão: diz por que a grade tem estas e não todas (o mestre pediu "umas 20-100 variações"). */}
      <p id={idDaDica} className="lb-field__hint lb-field__hint--fixa">
        {varias ? R.dicaDasVersoes(versoes.length, total) : R.umaVersaoSo(total)}
      </p>
      {varias && (
        <div className="lb-seg lb-seg--grid lb-interior__grade-de-versoes" role="radiogroup" aria-labelledby={idDoTitulo} aria-describedby={idDaDica}>
          {versoes.map((v) => (
            <CartaoDaVersao key={v.id} nome={nomeDaVersao(v)} marcada={v.id === marcada} planta={planta} faixa={faixa} desenho={desenhoDe(v.id)} onEscolher={() => onEscolher(v.id)} />
          ))}
        </div>
      )}
    </div>
  )
}

interface PropsDoCartao {
  nome: string
  marcada: boolean
  planta: PlantaDaSala | null
  faixa: FaixaDaSala | null
  desenho: DesenhoDaMiniatura | null
  onEscolher: () => void
}

/** Um cartão de versão: a miniatura do arranjo nesta sala e o nome. O nome acessível é o nome ("Casal com lareira"). */
function CartaoDaVersao({ nome, marcada, planta, faixa, desenho, onEscolher }: PropsDoCartao) {
  const idDoNaoCabe = useId()
  // Desenho pronto sem nenhuma peça posta: a versão não cabe nesta sala (o clique diria o que faltou).
  const naoCabe = desenho !== null && desenho.postas === 0
  return (
    <button
      type="button"
      role="radio"
      aria-checked={marcada}
      aria-label={nome}
      aria-describedby={naoCabe ? idDoNaoCabe : undefined}
      className="lb-seg__option lb-interior__cartao lb-interior__versao"
      data-pronta={desenho !== null ? '' : undefined}
      onClick={onEscolher}
    >
      <span className="lb-interior__quadro" data-nao-cabe={naoCabe ? '' : undefined}>
        {planta !== null && <MiniaturaDoArranjo planta={planta} desenho={desenho} faixa={faixa} />}
        {naoCabe && (
          <span id={idDoNaoCabe} className="lb-interior__nao-cabe">
            {R.NAO_CABE}
          </span>
        )}
      </span>
      <span className="lb-interior__nome-da-versao">{nome}</span>
    </button>
  )
}
