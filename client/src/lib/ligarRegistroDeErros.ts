import { isTauri } from '@tauri-apps/api/core'
import { janelaDaPagina, ligarRegistroDeErros } from './registroDeErros'

/**
 * Liga o registro de erros só de ser importado. Tem de ser o PRIMEIRO import de cada
 * entrada do app (`main.tsx`, batalha, sons, Prelúdio, Visão de jogador): os imports
 * rodam antes do corpo do arquivo, e uma chamada no corpo perderia o erro de quem
 * quebra ao carregar, o que deixa a tela branca. No pacote montado, só o pedaço comum a
 * todas as páginas (React, Tauri, constantes e regras puras) ainda carrega antes.
 *
 * Fora do app (Vite no navegador, site do Lobby, página do jogador) não há onde gravar.
 */
if (isTauri()) {
  try {
    ligarRegistroDeErros(janelaDaPagina(window.location.pathname))
  } catch {
    // Sem o registro, o app abre igual.
  }
}
