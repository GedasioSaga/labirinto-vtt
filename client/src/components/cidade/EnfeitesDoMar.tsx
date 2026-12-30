import { BARCOS_NO_MAR, MAR_DE_FABRICA } from '../../regras/cidade/mar/escolhas'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { EscolhasDoMar } from '../../types/mapa/cidadeDoMar'
import { Regua } from './Regua'

const barcosEmTexto = (n: number): string => (n === 0 ? 'Nenhum' : n === 1 ? '1 barco' : `${n} barcos`)

/** O que enfeita o mar e a beira, igual na costeira e no arquipélago. Vale para a próxima cidade que nascer. */
export function EnfeitesDoMar() {
  const noMar = useObraDaCidade((s) => s.escolhas.noMar) ?? MAR_DE_FABRICA
  const mudarEscolhas = useObraDaCidade((s) => s.mudarEscolhas)
  const mudar = (muda: Partial<EscolhasDoMar>): void => mudarEscolhas({ noMar: { ...noMar, ...muda } })
  return (
    <>
      <Regua id="lb-cidade-barcos" rotulo="Barcos ancorados no mar" limites={[BARCOS_NO_MAR.minimo, BARCOS_NO_MAR.maximo]} passo={1} dizer={barcosEmTexto} valor={noMar.barcos} aoMudar={(barcos) => mudar({ barcos })} />
      <Regua id="lb-cidade-mata" rotulo="Mata" comTitulo menos="Rala" mais="Fechada" valor={noMar.mata} aoMudar={(mata) => mudar({ mata })} />
      <Regua id="lb-cidade-rochas" rotulo="Rochas e recifes" comTitulo menos="Poucos" mais="Muitos" valor={noMar.rochas} aoMudar={(rochas) => mudar({ rochas })} />
    </>
  )
}
