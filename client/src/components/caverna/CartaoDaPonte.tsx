import { LARGURA_DA_LIGACAO, LIGACOES, sobeOChao, TIPOS_DE_LIGACAO } from '../../regras/caverna/apoio'
import type { MudaNaLigacao } from '../../regras/caverna/ligacoes'
import { ligacaoTocada } from '../../regras/caverna/luzDaCaverna'
import { cavernaDoPiso } from '../../regras/caverna/noMapa'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { tintaDaCaverna } from '../../texturas/caverna/cores'
import { corDoMaterial } from '../../texturas/caverna/ligacoes'
import type { TipoDeLigacao } from '../../types/mapa/caverna'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import { CorDaCaverna } from './AparenciaDaCaverna'
import { emHex } from './corDaCaverna'
import { quadrados } from './ReguaDeMedida'

/** O CARTÃO DA PONTE (tecla 8): a próxima ponte, escada ou rampa, ou a que o clique escolheu. */

const NOMES: Readonly<Record<TipoDeLigacao, string>> = { tabua: 'Tábuas', madeira: 'Madeira', pedra: 'Pedra', corda: 'Corda', escada: 'Escada', rampa: 'Rampa' }
const TIPOS = TIPOS_DE_LIGACAO.map((valor) => ({ valor, nome: NOMES[valor] }))
const paraQue = (que: TipoDeLigacao): string => (sobeOChao(que) ? 'Liga dois níveis diferentes.' : 'Atravessa o vão. Quem está embaixo passa por baixo.')

/** O que há em comum na próxima ponte e na escolhida. */
function CaraDaPonte({ que, largura, cor, mudar }: { readonly que: TipoDeLigacao; readonly largura: number; readonly cor: string | undefined; readonly mudar: (muda: MudaNaLigacao, juntar?: string) => void }) {
  const daMao = useFerramentaDaCaverna((s) => s.aparencia)
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const tinta = tintaDaCaverna(cavernaDoPiso(map, piso)?.aparencia ?? daMao)
  return (
    <>
      <div className="lb-field">
        <GrupoDeEscolha rotulo="Qual passagem" className="lb-seg lb-seg--grid" opcaoClassName="lb-seg__option" opcoes={TIPOS} valor={que} aoEscolher={(novo) => mudar({ que: novo })} />
        <p className="lb-field__hint">{paraQue(que)}</p>
      </div>
      <Regua id="lb-caverna-ponte-largura" rotulo="Largura" limites={[LARGURA_DA_LIGACAO.min, LARGURA_DA_LIGACAO.max]} passo={LARGURA_DA_LIGACAO.passo} dizer={quadrados} valor={largura} aoMudar={(nova, juntar) => mudar({ largura: nova }, juntar)} />
      <CorDaCaverna campo="ponte" rotulo="Cor" valor={cor} daRocha={emHex(corDoMaterial(que, tinta))} voltar="Voltar à do material" aoMudar={(nova) => mudar({ cor: nova ?? null }, 'cor-da-ponte')} />
    </>
  )
}

export function CartaoDaPonte() {
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const mudarALigacao = useMapStore((s) => s.mudarLigacaoDaCaverna)
  const apagar = useMapStore((s) => s.apagarDaCaverna)
  const { tipoDeLigacao, setTipoDeLigacao, ligacoes, setJeitoDaLigacao, tocada, tocar, dizer } = useFerramentaDaCaverna()
  const escolhida = ligacaoTocada(map, piso, tocada)
  if (escolhida !== null) {
    const { id, que, largura, cor } = escolhida
    return (
      <>
        <Cabeca titulo={LIGACOES[que].nome}>O que você mudar aqui vale já nela</Cabeca>
        <button type="button" className="lb-btn lb-btn--block" onClick={() => tocar(null)}>Voltar para a próxima ponte</button>
        <p className="lb-field__hint">Puxe uma das duas pontas no mapa: ela procura o chão firme mais perto.</p>
        <CaraDaPonte que={que} largura={largura} cor={cor} mudar={(muda, juntar) => dizer(mudarALigacao(id, muda, juntar))} />
        <ApagarNoFim onClick={() => apagar({ que: 'ligacao', id })}>Apagar esta passagem</ApagarNoFim>
      </>
    )
  }
  const mao = ligacoes[tipoDeLigacao]
  const { nome, max, largura: deFabrica } = LIGACOES[tipoDeLigacao]
  const mudar = ({ que, largura, cor }: MudaNaLigacao): void => {
    if (que !== undefined) setTipoDeLigacao(que)
    else setJeitoDaLigacao({ ...(largura === undefined ? {} : { largura }), ...(cor === undefined ? {} : { cor: cor ?? undefined }) })
  }
  return (
    <>
      <Cabeca titulo="Ponte nova">{`${nome}: até ${max} quadrados`}</Cabeca>
      <CaraDaPonte que={tipoDeLigacao} largura={mao.largura} cor={mao.cor} mudar={mudar} />
      {(mao.cor !== undefined || mao.largura !== deFabrica) && <button type="button" className="lb-btn lb-btn--block" onClick={() => setJeitoDaLigacao(null)}>Voltar ao de fábrica</button>}
      <p className="lb-field__hint">As pontas procuram chão firme sozinhas. Um clique numa ponte que já está no mapa escolhe ela para mudar aqui.</p>
    </>
  )
}
