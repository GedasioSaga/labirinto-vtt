import { CONEXAO_BOA_ATE_MS, CONEXAO_MEDIA_ATE_MS, faixaDaConexao, fraseDaConexao, textoDaConexao } from '../../lib/conexaoDoJogador'
import { useConexaoDosJogadoresStore } from '../../stores/conexaoDosJogadoresStore'
import { useMostrarConexao } from '../../stores/mostrarConexaoStore'
import { CampoLiga } from '../grimorio/CampoLiga'
import './conexao.css'

/**
 * O tempo deste jogador, em ms; `null` = fora, com a aba escondida, com a página antiga (não manda o tempo) ou com a chave
 * do fim do Grupo desligada. Só quem o mostra se redesenha.
 */
function useTempoDoJogador(playerId: string): number | null {
  const ms = useConexaoDosJogadoresStore((state) => state.porJogador[playerId] ?? null)
  const mostra = useMostrarConexao((state) => state.mostra)
  return mostra ? ms : null
}

/**
 * A CONEXÃO na linha do jogador, no Grupo do mestre (22/12/2026, item 38): o tempo em ms e três barras de sinal, na cor da
 * faixa. As barras dizem o mesmo sem a cor (3, 2 ou 1 acesas). Fora do nome acessível da linha: ele mudaria a cada dois
 * segundos; quem usa leitor de tela tem a frase na ficha aberta (`ConexaoNaFicha`).
 */
export function SeloDaConexao({ playerId }: { playerId: string }) {
  const ms = useTempoDoJogador(playerId)
  if (ms === null) return null
  return (
    <span className="lb-conexao" data-faixa={faixaDaConexao(ms)} title={fraseDaConexao(ms)} aria-hidden="true">
      <span className="lb-conexao__tempo">{textoDaConexao(ms)}</span>
      <span className="lb-conexao__barras">
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}

/** A mesma medida por extenso, na ficha aberta do jogador. Sem medida, nada. */
export function ConexaoNaFicha({ playerId }: { playerId: string }) {
  const ms = useTempoDoJogador(playerId)
  if (ms === null) return null
  return <p className="gr-nota">{fraseDaConexao(ms)}</p>
}

/** A chave no fim do Grupo: mostra ou esconde a conexão de todos. É também onde o mestre lê o que cada cor quer dizer. */
export function MostrarAConexao() {
  const { mostra, definir } = useMostrarConexao()
  return (
    <div className="lb-conexao-chave">
      <CampoLiga
        rotulo="Mostrar a conexão de cada jogador"
        ajuda={`Ida e volta, em ms: verde até ${CONEXAO_BOA_ATE_MS}, amarelo até ${CONEXAO_MEDIA_ATE_MS}, vermelho acima. Só você vê.`}
        ligado={mostra}
        onChange={definir}
      />
    </div>
  )
}
