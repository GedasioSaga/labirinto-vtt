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
 * SOMAR E TIRAR PEDAÇO DA ÁREA ESCOLHIDA, com o pincel, na ficha dela. Ligar põe na mão a ferramenta da área, que é quem tem o gesto; fechar a ficha ou
 * largar a ferramenta (outra na mão, Esc) desliga, para o próximo clique escolher outra em vez de pintar.
 */
function MudarAForma({ ferramenta, nome, pegar }: {
  readonly ferramenta: DrawingTool
  readonly nome: string
  /** Como a ferramenta vai para a mão, quando não é só trocar. Aí, parar de mexer volta à Selecionar. */
  readonly pegar?: () => void
}) {
  const { mexer, tamanho, mudarMexer, mudarTamanho } = useFormaDasFerramentas()
  const naMao = useMapStore((s) => s.activeTool === ferramenta)
  const escolher = (valor: MexerNaForma): void => {
    const { setActiveTool } = useMapStore.getState()
    if (valor === 'nao') {
      if (pegar !== undefined) setActiveTool('select')
    } else if (pegar !== undefined) pegar()
    else setActiveTool(ferramenta)
    mudarMexer(valor)
  }
  useEffect(() => {
    if (!naMao) useFormaDasFerramentas.getState().mudarMexer('nao')
  }, [naMao])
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

/** Trocar de ferramenta solta o que está escolhido no mapa: a região volta a ficar escolhida, para a ficha dela não fechar. */
function pegarARegiao(): void {
  const { selection, setActiveTool, setSelection } = useMapStore.getState()
  setActiveTool('region')
  setSelection(selection)
}

export const MudarAFormaDaRegiao = () => <MudarAForma ferramenta="region" nome="região" pegar={pegarARegiao} />
export const MudarAFormaDaZona = () => <MudarAForma ferramenta="concealZone" nome="zona" />
export const MudarAFormaDoAbismo = () => <MudarAForma ferramenta="abismo" nome="abismo" />
