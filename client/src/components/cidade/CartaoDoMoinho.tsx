import { TAMANHO_DO_MOINHO } from '../../regras/cidade/estilo'
import type { GestoDoMoinho, JeitoDoMoinho } from '../../regras/cidade/gestoDoMoinho'
import { moinhoPeloNumero, type Moinho } from '../../regras/cidade/moinho'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useMapStore } from '../../stores/mapStore'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { Chave } from './Escolha'
import { Regua } from './Regua'
import './cartaoDoMoinho.css'

const GRAUS = 180 / Math.PI
const UM_OITAVO = Math.PI / 4
const PASSO_DO_TAMANHO = 0.1
const emPorcento = (v: number): string => `${Math.round(v * 100)}%`
const emGraus = (v: number): string => `${v} graus`
/** A régua vai de 0 a 355, e o rumo é guardado para os dois lados do zero. */
const naRegua = (rumo: number): number => (((Math.round((rumo * GRAUS) / 5) * 5) % 360) + 360) % 360

/** Para que lado as pás olham, e se giram. O Construtor mostra os mesmos dois na ficha dele, e cada tela faz o gesto pela porta dela. */
export function JeitoDasPas({ numero, aoFazer }: { readonly numero: number; readonly aoFazer: (gesto: GestoDoMoinho, juntar?: string) => void }) {
  const rumo = useMapStore((s) => moinhoPeloNumero(s.map.cidade, numero)?.rumo ?? null)
  const parado = useMapStore((s) => moinhoPeloNumero(s.map.cidade, numero)?.parado === true)
  if (rumo === null) return null
  const mudar = (muda: Partial<JeitoDoMoinho>, juntar?: string): void => aoFazer({ tipo: 'mudarMoinho', id: numero, muda }, juntar)
  return (
    <>
      <Regua id="lb-moinho-rumo" rotulo="Para que lado elas olham" limites={[0, 355]} passo={5} dizer={emGraus} valor={naRegua(rumo)} aoMudar={(v, juntar) => mudar({ rumo: v / GRAUS }, juntar)} />
      <Chave nome="As pás deste giram" ajuda="A velocidade é uma só para todos, em Moinhos, no cartão da cidade." valor={!parado} aoMudar={(giram) => mudar({ parado: !giram })} />
    </>
  )
}

/** O CARTÃO DE UM MOINHO: cada botão é um passo do desfazer. */
export function CartaoDoMoinho({ moinho: { id, tam, rumo } }: { readonly moinho: Moinho }) {
  const fazer = (gesto: GestoDoMoinho, juntar?: string): void => fazerNaCidade(gesto, { juntar })
  const mudar = (muda: Partial<JeitoDoMoinho>, juntar?: string): void => fazer({ tipo: 'mudarMoinho', id, muda }, juntar)
  return (
    <>
      <Cabeca titulo="Moinho">Arraste no mapa para mudar de lugar.</Cabeca>
      <div className="lb-moinho-acoes">
        <button type="button" className="lb-btn" onClick={() => mudar({ rumo: rumo + UM_OITAVO })}>Girar</button>
        <button type="button" className="lb-btn" onClick={() => fazer({ tipo: 'copiarMoinho', id })}>Copiar</button>
        <button type="button" className="lb-btn" disabled={tam <= TAMANHO_DO_MOINHO.minimo} onClick={() => mudar({ tam: tam - PASSO_DO_TAMANHO })}>Menor</button>
        <button type="button" className="lb-btn" disabled={tam >= TAMANHO_DO_MOINHO.maximo} onClick={() => mudar({ tam: tam + PASSO_DO_TAMANHO })}>Maior</button>
      </div>
      <Regua id="lb-moinho-tamanho" rotulo="Tamanho" limites={[TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo]} passo={0.05} dizer={emPorcento} valor={tam} aoMudar={(v, juntar) => mudar({ tam: v }, juntar)} />
      <JeitoDasPas numero={id} aoFazer={fazer} />
      <ApagarNoFim onClick={() => fazer({ tipo: 'tirarMoinho', id })}>Apagar o moinho</ApagarNoFim>
    </>
  )
}
