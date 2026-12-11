import { useState } from 'react'
import { IconeDoJogador, type NomeDoIcone } from '../IconeDoJogador'

// As peças pequenas do painel do jogador (`PlayerPanel.tsx`): a medalha da ficha, a letra do nome, o ponto do chat e o "Sair".

/** A medalha de latão no cabeçalho de uma ficha da aba Jogo: só desenho, o nome da ficha é o título. */
export function MedalhaDaFicha({ nome }: { nome: NomeDoIcone }) {
  return (
    <span className="pp-bloco__med" aria-hidden="true">
      <IconeDoJogador nome={nome} />
    </span>
  )
}

/**
 * A letra da bola do personagem, como no protótipo; sem nome (só espaços),
 * nenhuma. Vai num `data-` desenhado pelo CSS, e não como texto: o texto do
 * botão continua só o nome (quem copia, busca ou lê a linha não ganha a letra).
 */
export function inicialDoNome(nome: string): string {
  return nome.trim().charAt(0).toLocaleUpperCase('pt-BR')
}

/** Ponto de menção nova no chat. O texto escondido dá o aviso a quem usa leitor de tela. */
export function UnreadDot() {
  return (
    <span className="pp-unread">
      <span className="pp-visually-hidden"> (menção nova no chat)</span>
    </span>
  )
}

/**
 * CONTAS: "Sair" pede um segundo toque — sair por engano no meio da mesa
 * obrigaria a digitar nome e PIN de novo. Esc ou "Ficar" desiste.
 */
export function SignOutButton({ onSignOut }: { onSignOut: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button type="button" className="pp-sair" onClick={() => setAsking(true)}>
        <IconeDoJogador nome="sair" />
        Sair
      </button>
    )
  }
  return (
    <div
      role="group"
      aria-label="Sair da mesa online e deste aparelho"
      className="pp-sair-pergunta"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setAsking(false)
      }}
    >
      <p className="pp-sair-pergunta__texto">Sair da mesa online? Da próxima vez, este aparelho pede o seu nome (e o PIN, se tiver conta).</p>
      <div className="pp-sair-pergunta__acoes">
        <button type="button" className="pp-button pp-button--perigo" autoFocus onClick={onSignOut}>
          Sair
        </button>
        <button type="button" className="pp-button pp-button--fantasma" onClick={() => setAsking(false)}>
          Ficar
        </button>
      </div>
    </div>
  )
}
