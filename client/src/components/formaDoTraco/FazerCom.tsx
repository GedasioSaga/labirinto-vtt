import type { FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { FORMAS_DA, TAMANHO_DA_FORMA, useFormaDasFerramentas, type FerramentaComForma, type FormaDaFerramenta } from '../../stores/formaDasFerramentas'
import { Regua } from '../cidade/Regua'
import { FORMAS } from './dicas'
import { EscolhaDaForma, type FormaAMais } from './EscolhaDaForma'

/**
 * O SELETOR DE FORMAS DE UMA FERRAMENTA, ligado ao que ela lembra (`stores/formaDasFerramentas`). `comTamanho`: a ferramenta não tem régua de pincel
 * própria, e a do Pincel e da Linha aparece aqui.
 */
const LINHA: readonly FormaAMais<'linha'>[] = [{ valor: 'linha', ...FORMAS.linha }]
const doTraco = (forma: FormaDaFerramenta): forma is FormaDoTraco => forma !== 'linha'

export function FazerCom({ ferramenta, comTamanho = false, rotulo, aoEscolher }: {
  readonly ferramenta: FerramentaComForma
  readonly comTamanho?: boolean
  readonly rotulo?: string
  /** O que mais muda na ferramenta com a forma escolhida. */
  readonly aoEscolher?: (forma: FormaDaFerramenta) => void
}) {
  const { forma, tamanho, escolher, mudarTamanho } = useFormaDasFerramentas()
  const todas = FORMAS_DA[ferramenta]
  const valor = forma[ferramenta]
  return (
    <EscolhaDaForma
      rotulo={rotulo}
      valor={valor}
      aoEscolher={(v) => {
        escolher(ferramenta, v)
        aoEscolher?.(v)
      }}
      formas={todas.filter(doTraco)}
      extrasNoFim={todas.includes('linha') ? LINHA : undefined}
    >
      {comTamanho && (valor === 'pincel' || valor === 'linha') && (
        <Regua
          id={`forma-tamanho-${ferramenta}`}
          rotulo="Tamanho do pincel"
          valor={tamanho}
          aoMudar={mudarTamanho}
          limites={[TAMANHO_DA_FORMA.min, TAMANHO_DA_FORMA.max]}
          passo={1}
          dizer={(v) => (v === 1 ? '1 quadrado' : `${v} quadrados`)}
        />
      )}
    </EscolhaDaForma>
  )
}
