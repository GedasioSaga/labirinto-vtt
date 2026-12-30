import { usePerguntaDoVeiculo } from '../../stores/mapa/genteDentroDoVeiculo'
import { CaixaDePergunta } from './CaixaDePergunta'

/** "3 pessoas estão dentro do veículo": antes de apagar o veículo (ou a entrada dele) com jogador no mapa de dentro. */
export function PerguntaDoVeiculo() {
  const pergunta = usePerguntaDoVeiculo((estado) => estado.pergunta)
  if (pergunta === null) return null
  const quantos = pergunta.veiculos.reduce((soma, veiculo) => soma + veiculo.quantos, 0)
  const nomes = pergunta.veiculos.map((veiculo) => veiculo.nome).join(', ')
  return (
    <CaixaDePergunta
      titulo={`${quantos === 1 ? '1 pessoa está dentro' : `${quantos} pessoas estão dentro`}: ${nomes}`}
      texto={'Sem a entrada, quem está no mapa de dentro fica sem saída. "Tirar todos aqui" põe cada jogador ao lado do veículo, nesta cena, e só depois apaga.'}
      fazer="Tirar todos aqui"
      responder={usePerguntaDoVeiculo.getState().responder}
    />
  )
}
