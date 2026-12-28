import '../lib/ligarAnimacoes'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AvisoDeMovimento } from '../components/animacoes/AvisoDeMovimento'
import { receberAnimacoesDoLink } from '../lib/movimento'
import { tableCodeFromSearch, tableKeyFromSearch } from '../lib/tableScreen'
import { lembrarCanaisDesteAparelho } from '../stores/somStore'
import { PlayerApp } from './main'
import { TableApp } from './TableScreen'

// Ponto de entrada de `player.html`. Mora fora de `main.tsx` para que importar
// a tela do jogador não desenhe a página inteira: a janela da Visão de jogador
// (`visaoDeTeste/entrada.tsx`) monta o mesmo `Session` sem o formulário de entrada.

const root = document.getElementById('root')
if (!root) throw new Error('player.html sem #root')
// `?mesa` no endereço = TELA DA MESA (TV, projetor): espectador sem ficha, ver `TableScreen.tsx`.
const tableCode = tableCodeFromSearch(location.search)
// Música, efeitos e sala: só o jogador tem onde mexer. A TV fica no neutro, e a Visão de jogador não guarda nada.
if (tableCode === null) lembrarCanaisDesteAparelho()
// Antes de desenhar: quem entra pelo Lobby traz de lá a escolha de animações, e o aviso não pergunta de novo.
receberAnimacoesDoLink(location.hash)
// O aviso das animações mora aqui, e não nas telas: a Visão de jogador usa as mesmas telas e não avisa nada.
const botoesDoAviso = ['pe-btn pe-btn--primary', 'pe-btn'] as const
createRoot(root).render(
  <StrictMode>
    {tableCode === null ? (
      <>
        <PlayerApp />
        <AvisoDeMovimento porCima botoes={botoesDoAviso} trocarDepois="no Painel, em Visão" />
      </>
    ) : (
      <>
        <TableApp initialCode={tableCode} tableKey={tableKeyFromSearch(location.search)} />
        <AvisoDeMovimento porCima naTv botoes={botoesDoAviso} />
      </>
    )}
  </StrictMode>,
)
