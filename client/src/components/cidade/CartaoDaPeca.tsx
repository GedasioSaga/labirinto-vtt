import { nomeDaPeca, temOQueLimpar, TROCAS_DA_PRACA, type MudancaDaPeca, type PecaNoMapa } from '../../regras/cidade/pecasDaPraca'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { Escolha } from './Escolha'

/** O CARTÃO DA PEÇA DA PRAÇA: o chafariz, a barraca ou o banco que a cidade pintou no calçamento. Cada botão é um passo do desfazer. */
export function CartaoDaPeca({ escolhida: { bairro, qual, pintada } }: { readonly escolhida: PecaNoMapa }) {
  const temNoMeio = useMapStore(({ map: { cidade } }) => cidade?.bairros.some((b) => b.id === bairro && temOQueLimpar(b, cidade.estilo)) === true)
  const { escolher } = useFerramentaDoBairro.getState()
  const mudar = (faz: MudancaDaPeca): void => fazerNaCidade({ tipo: 'mexerNaPraca', bairro, qual, faz })
  return (
    <>
      <Cabeca titulo={nomeDaPeca(pintada.peca)}>Na praça. Arraste no mapa para mudar de lugar.</Cabeca>
      <Escolha rotulo="Trocar por" opcoes={TROCAS_DA_PRACA} valor={pintada.peca.startsWith('copa') ? 'copa0' : pintada.peca} aoEscolher={(peca) => mudar({ trocar: peca })} />
      <button type="button" className="lb-btn lb-btn--block" disabled={!temNoMeio} onClick={() => fazerNaCidade({ tipo: 'limparAPraca', bairro })}>
        {temNoMeio ? 'Limpar o meio da praça' : 'O meio da praça está livre'}
      </button>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => escolher({ tipo: 'bairro', id: bairro })}>Mexer no bairro</button>
      <ApagarNoFim onClick={() => mudar({ tirar: true })}>Tirar da praça</ApagarNoFim>
    </>
  )
}
