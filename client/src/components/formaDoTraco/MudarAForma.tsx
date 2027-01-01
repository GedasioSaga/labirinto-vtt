import { useEffect } from 'react'
import { TAMANHO_DA_FORMA, useFormaDasFerramentas, type MexerNaForma } from '../../stores/formaDasFerramentas'
import { useMapStore } from '../../stores/mapStore'
import type { DrawingTool } from '../../types/tools'
import { Escolha } from '../cidade/Escolha'
import { Regua } from '../cidade/Regua'

const MEXER: readonly { readonly id: MexerNaForma; readonly nome: string }[] = [
  { id: 'nao', nome: 'Não mexer' },
  { id: 'somar', nome: 'Somar' },
  { id: 'tirar', nome: 'Tirar' },
]

/**
 * SOMAR E TIRAR PEDAÇO DA ÁREA ESCOLHIDA, com o pincel, na ficha dela. Ligar põe na mão a ferramenta da área, que é quem tem o gesto; fechar a ficha
 * desliga, para o próximo clique escolher outra em vez de pintar.
 */
function MudarAForma({ ferramenta, nome }: { readonly ferramenta: DrawingTool; readonly nome: string }) {
  const { mexer, tamanho, mudarMexer, mudarTamanho } = useFormaDasFerramentas()
  const escolher = (valor: MexerNaForma): void => {
    if (valor !== 'nao') useMapStore.getState().setActiveTool(ferramenta)
    mudarMexer(valor)
  }
  useEffect(() => () => useFormaDasFerramentas.getState().mudarMexer('nao'), [])
  return (
    <>
      <Escolha rotulo="Mudar a forma" opcoes={MEXER} valor={mexer} aoEscolher={escolher} />
      {mexer !== 'nao' && (
        <>
          <Regua
            id="mudar-a-forma-tamanho"
            rotulo="Tamanho do pincel"
            valor={tamanho}
            aoMudar={mudarTamanho}
            limites={[TAMANHO_DA_FORMA.min, TAMANHO_DA_FORMA.max]}
            passo={1}
            dizer={(v) => (v === 1 ? '1 quadrado' : `${v} quadrados`)}
          />
          <p className="lb-field__hint">{mexer === 'somar' ? `Arraste a partir da beira: o que o pincel cobrir passa a ser ${nome}.` : `Arraste por cima: o que o pincel cobrir deixa de ser ${nome}.`} Alt faz o contrário.</p>
        </>
      )}
    </>
  )
}

export const MudarAFormaDaZona = () => <MudarAForma ferramenta="concealZone" nome="zona" />
export const MudarAFormaDoAbismo = () => <MudarAForma ferramenta="abismo" nome="abismo" />
