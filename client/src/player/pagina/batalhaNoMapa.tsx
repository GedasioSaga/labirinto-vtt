// Sessão do jogador (`main.tsx`), tela da mesa: a batalha One Piece e a Dragon Ball por cima do mapa ao vivo.

import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import { BatalhaDoJogador } from '../../components/batalha/BatalhaDoJogador'
import { RECARGA_NA_VEZ_NAO_SAIU } from './constantes'
import { tremer } from '../../components/batalha/EfeitosDaBatalha'
import { EfeitosDoJogadorDBT } from '../../components/dbt/batalha/EfeitosDBT'
import { BatalhaDoJogadorDBT } from '../../components/dbt/batalha/BatalhaDoJogadorDBT'

type EntradaDeBatalhaNoMapa = Pick<ReturnType<typeof calcularTelaDaMesa>, 'otherFloor'> & Pick<ReturnType<typeof usarFichasEInventario>, 'meusNaBatalha' | 'aliadosNaBatalha'> & Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'consultaEstavel' | 'alvoDoMapa' | 'setMirandoNaBatalha' | 'mapaQueTreme' | 'vistaDBT' | 'enviarNaBatalhaDBT' | 'recusaDaBatalhaDBT' | 'mirandoNaBatalha' | 'tecnicaDoPersonagemDBT'> & {
  state: EstadoNaMesa
}

/**
 * Os filhos da mesa logo depois do mapa: a batalha de cada sistema (só no andar ao vivo).
 */
export function batalhaNoMapa(ctx: EntradaDeBatalhaNoMapa) {
  const {
    state, otherFloor, meusNaBatalha, aliadosNaBatalha, connection, consultaEstavel, alvoDoMapa, setMirandoNaBatalha, mapaQueTreme, vistaDBT,
    enviarNaBatalhaDBT, recusaDaBatalhaDBT, mirandoNaBatalha, tecnicaDoPersonagemDBT,
  } = ctx
  return (
    <>
      {/*
        BATALHA F2 (S3): efeitos sobre o mapa (com o tremor do invólucro),
        o menu da vez, o botão e a caixa REAÇÃO e a escolha de armas. Só
        com a batalha ligada na cena dele.
      */}
      {state.batalhaEstado !== undefined && otherFloor === null && (
        <BatalhaDoJogador
          estado={state.batalhaEstado}
          efeitos={state.batalhaEfeitos}
          meus={meusNaBatalha}
          aliados={aliadosNaBatalha}
          fichas={state.map.tokens}
          sistema={state.sistemaDeRpg ?? null}
          conexao={{
            agir: (vez, pedido) => connection.agirNaBatalha(vez, pedido),
            reagir: (pedido) => connection.reagirNaBatalha(pedido),
            escolherArmas: (personagemId, armas) => connection.escolherArmasNaBatalha(personagemId, armas),
            passarVez: (cartaId, rodada) => connection.passarVezNaBatalha(cartaId, rodada),
            zerarCarga: (personagemId) => connection.zerarCargaNaBatalha(personagemId),
            recarregar: (vez, armaId, balaId) => (connection.recarregarNaBatalha(vez, armaId, balaId) ? null : RECARGA_NA_VEZ_NAO_SAIU),
            passiva: (pedido) => connection.passivaNaBatalha(pedido),
            evoluir: (pedido) => connection.evoluirNaBatalha(pedido),
            invocar: (pedido) => connection.invocarNaBatalha(pedido),
            agirComInvocado: (vez, tokenId, pedido) => connection.agirComInvocadoNaBatalha(vez, tokenId, pedido),
            marcar: (pedido) => connection.marcarNaBatalha(pedido),
            ajuda: (pedido) => connection.ajudaNaBatalha(pedido),
            queda: (pedido) => connection.quedaNaBatalha(pedido),
            mirar: (msg) => connection.mirarNaBatalha(msg),
          }}
          tamanhoDaCasa={state.map.grid}
          mapa={state.map}
          mirasDaMesa={state.mirasDaMesa}
          consulta={consultaEstavel}
          alvoDoMapa={alvoDoMapa}
          onMirando={setMirandoNaBatalha}
          onTremor={() => tremer(mapaQueTreme.current)}
          recusa={state.recusaDaBatalha}
          onEquiparArma={(tokenId, vagaId, equipado) => connection.pedirNaMochila({ type: 'mochila.equipar', tokenId, vagaId, equipado })}
        />
      )}
      {/*
        BATALHA DBT: o menu da vez, as respostas que esperam por ele e a
        caixa de reação da batalha Dragon Ball, só com o recorte DBT da cena
        dele (a cena nunca está nas duas batalhas). A mira é a mesma do mapa.
        Os efeitos (golpe, dano, Ki, forma) cobrem a janela, por baixo do menu.
      */}
      {vistaDBT !== undefined && otherFloor === null && (
        <>
          <EfeitosDoJogadorDBT vista={vistaDBT} efeitos={state.batalhaDBTEfeitos} consulta={consultaEstavel} />
          <BatalhaDoJogadorDBT
            vista={vistaDBT}
            enviar={enviarNaBatalhaDBT}
            recusa={recusaDaBatalhaDBT}
            mira={{ ligada: mirandoNaBatalha, onLigar: setMirandoNaBatalha, alvo: alvoDoMapa }}
            tecnicaDoPersonagem={tecnicaDoPersonagemDBT}
          />
        </>
      )}
    </>
  )
}
