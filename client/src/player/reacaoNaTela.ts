import { create } from 'zustand'

/**
 * A CAIXA REAÇÃO ESTÁ NA TELA (29/12/2026). Quem escreve é só a pilha do pé (`pilhaDoPe.ts`), que já acompanha as caixas das duas
 * batalhas; quem cobriria a caixa lê aqui e sai da frente enquanto ela tem prazo. É a caixa, e não o golpe: ela pode esperar atrás de
 * uma cena ou de outra pergunta, e aí nada tem de sair do lugar.
 */
export const useReacaoNaTela = create<{ readonly aberta: boolean }>()(() => ({ aberta: false }))

export function avisarReacaoNaTela(aberta: boolean): void {
  if (useReacaoNaTela.getState().aberta !== aberta) useReacaoNaTela.setState({ aberta })
}
