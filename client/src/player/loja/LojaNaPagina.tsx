import type { PlayerConnection } from '../conexao/contrato'
import type { LojaDaPagina } from '../conexao/lojaNaConexao'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import { TelaDela } from '../../loja/jogadora/TelaDela'

interface Props {
  loja: LojaDaPagina
  /** O nome com que ela entrou na mesa: vale quando o mestre não diz o da ficha. */
  nome: string
  connection: Pick<PlayerConnection, 'fazerNaLoja' | 'sairDaLoja'>
}

/** A loja aberta por cima do mapa. Chega à parte (`import()`): a arte só baixa para quem entra numa loja. */
export default function LojaNaPagina({ loja: { pinId, vitrine, mesa, respostas }, nome, connection }: Props) {
  const resolver = useImagemDaMesa()
  if (mesa === null) return null
  return <TelaDela key={pinId} pinId={pinId} vitrine={vitrine} mesa={mesa} nome={mesa.ficha || nome} resolver={resolver} respostas={respostas} aoFazer={(acao) => connection.fazerNaLoja(acao)} aoSair={() => connection.sairDaLoja()} />
}
