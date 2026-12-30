import { MOINHOS_DE_FABRICA, QUANTOS_MOINHOS, TAMANHO_DO_MOINHO, VENTO_DE_FABRICA } from '../../regras/cidade/estilo'
import { mudarMoinhos } from '../../stores/cidade/aparencia'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { Chave } from './Escolha'
import { Regua } from './Regua'

const moinhosEmTexto = (n: number): string => (n === 0 ? 'Nenhum' : n === 1 ? '1 moinho' : `${n} moinhos`)
const emPorcento = (v: number): string => `${Math.round(v * 100)}%`

/** Os moinhos, em qualquer tipo de cidade e de casa. A régua mostra quantos estão de pé: cada um precisa de um lugar aberto. */
export function EscolhasDosMoinhos() {
  const { quantos, tamanho, vento } = useObraDaCidade((s) => s.escolhas.moinhos) ?? MOINHOS_DE_FABRICA
  return (
    <>
      <Regua id="lb-cidade-moinhos" rotulo="Moinhos" limites={[QUANTOS_MOINHOS.minimo, QUANTOS_MOINHOS.maximo]} passo={1} dizer={moinhosEmTexto} valor={quantos} aoMudar={(v, juntar) => mudarMoinhos({ quantos: v }, juntar)} />
      {quantos > 0 && (
        <>
          <Regua id="lb-cidade-moinhos-tamanho" rotulo="Tamanho dos moinhos" limites={[TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo]} passo={0.1} dizer={emPorcento} valor={tamanho} aoMudar={(v, juntar) => mudarMoinhos({ tamanho: v }, juntar)} />
          <Chave nome="As pás giram" ajuda="Na sua tela e na dos jogadores que já viram o moinho." valor={vento > 0} aoMudar={(giram) => mudarMoinhos({ vento: giram ? VENTO_DE_FABRICA : 0 })} />
          {vento > 0 && <Regua id="lb-cidade-moinhos-vento" rotulo="Giro das pás" comTitulo menos="Paradas" mais="Rápidas" valor={vento} aoMudar={(v, juntar) => mudarMoinhos({ vento: v }, juntar)} />}
        </>
      )}
    </>
  )
}
