import { useCallback, useState } from 'react'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import '../../loja/casa.css'
import { Icone } from '../../loja/Icone'
import { comoEsta, TelaDoLeilao } from '../../loja/jogadora/TelaDoLeilao'
import type { PlayerConnection } from '../conexao/contrato'
import type { LeilaoDaPagina } from '../conexao/lojaNaConexao'

/** O leilão por cima do mapa ou da loja. Recolhido vira uma pílula com o preço de agora, e um toque o traz de volta. Uma peça nova abre sozinha. */
export default function LeilaoNaPagina({ leilao: { pinId, leilao, chegouEm, recusa }, connection }: { leilao: LeilaoDaPagina; connection: Pick<PlayerConnection, 'darLance' | 'fecharOLeilao'> }) {
  const resolver = useImagemDaMesa()
  const [recolhido, setRecolhido] = useState<string | null>(null)
  const recolher = useCallback(() => setRecolhido(leilao.id), [leilao.id])
  const acabar = useCallback(() => connection.fecharOLeilao(), [connection])
  if (recolhido !== leilao.id) return <TelaDoLeilao key={leilao.id} pinId={pinId} leilao={leilao} chegouEm={chegouEm} recusa={recusa} resolver={resolver} aoLance={(valor) => connection.darLance(valor)} aoRecolher={recolher} aoAcabar={acabar} />
  const valor = leilao.lances.at(-1)?.valor ?? leilao.minimo
  return (
    <div className="pilula-do-leilao" data-fim={leilao.fim !== undefined} role="status">
      <button type="button" className="pilula-do-leilao__abrir" onClick={() => setRecolhido(null)}>
        <b>{leilao.peca.nome}</b> {valor}, {comoEsta(leilao)}
      </button>
      {leilao.fim !== undefined && <button type="button" className="pilula-do-leilao__x" aria-label="Fechar o aviso do leilão" onClick={acabar}><Icone nome="fechar" /></button>}
    </div>
  )
}
