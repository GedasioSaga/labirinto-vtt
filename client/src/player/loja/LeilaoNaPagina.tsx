import { useCallback, useState } from 'react'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import '../../loja/casa.css'
import { Icone } from '../../loja/Icone'
import { comoEsta, TelaDoLeilao } from '../../loja/jogadora/TelaDoLeilao'
import type { PlayerConnection } from '../conexao/contrato'
import type { LeilaoDaPagina } from '../conexao/lojaNaConexao'

function Pilula({ leilao, aoAbrir, aoFechar }: Pick<LeilaoDaPagina, 'leilao'> & { aoAbrir: () => void; aoFechar: () => void }) {
  return (
    <div className="pilula-do-leilao" data-fim={leilao.fim !== undefined} role="status">
      <button type="button" className="pilula-do-leilao__abrir" onClick={aoAbrir}>
        <b>{leilao.peca.nome}</b> {leilao.lances.at(-1)?.valor ?? leilao.minimo}, {comoEsta(leilao)}
      </button>
      {leilao.fim !== undefined && <button type="button" className="pilula-do-leilao__x" aria-label={`Fechar o aviso do leilão: ${leilao.peca.nome}`} onClick={aoFechar}><Icone nome="fechar" /></button>}
    </div>
  )
}

/**
 * O leilão por cima do mapa ou da loja. Uma peça nova abre sozinha; recolhida vira uma pílula com o preço de agora, e um toque a traz de volta.
 * Duas lojas podem leiloar ao mesmo tempo: uma peça fica aberta e as outras esperam em pílulas, sem tomar o lugar da que ela disputa. Ao fechar
 * a aberta, as que esperavam continuam em pílulas: quem escolhe a próxima é ela.
 */
export default function LeilaoNaPagina({ leiloes, connection }: { leiloes: readonly LeilaoDaPagina[]; connection: Pick<PlayerConnection, 'darLance' | 'fecharOLeilao'> }) {
  const resolver = useImagemDaMesa()
  const [recolhidos, setRecolhidos] = useState<readonly string[]>([])
  const aberto = leiloes.find(({ leilao }) => !recolhidos.includes(leilao.id))
  const pinAberto = aberto?.pinId ?? ''
  const recolher = useCallback(() => setRecolhidos(leiloes.map(({ leilao }) => leilao.id)), [leiloes])
  const acabar = useCallback(() => {
    recolher()
    connection.fecharOLeilao(pinAberto)
  }, [connection, pinAberto, recolher])
  const abrir = (id: string): void => setRecolhidos(leiloes.map(({ leilao }) => leilao.id).filter((outro) => outro !== id))
  const guardados = leiloes.filter((l) => l !== aberto)
  return (
    <>
      {aberto !== undefined && <TelaDoLeilao key={aberto.leilao.id} pinId={pinAberto} leilao={aberto.leilao} chegouEm={aberto.chegouEm} recusa={aberto.recusa} resolver={resolver} aoLance={(valor) => connection.darLance(pinAberto, valor)} aoRecolher={recolher} aoAcabar={acabar} />}
      {guardados.length > 0 && (
        <div className="pilulas-do-leilao">
          {guardados.map(({ pinId, leilao }) => <Pilula key={leilao.id} leilao={leilao} aoAbrir={() => abrir(leilao.id)} aoFechar={() => connection.fecharOLeilao(pinId)} />)}
        </div>
      )}
    </>
  )
}
