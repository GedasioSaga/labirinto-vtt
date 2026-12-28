/**
 * JÁ HÁ ALGO ABERTO PARA ELA LER? (28/12/2026) Olha a página: toda janela e todo cartão do jogador é um `dialog`, e o recado,
 * o rascunho da nota e a troca são `.pp-note`. O Painel, com o chat, não conta: a imagem abre por cima dele, e o que ela
 * escrevia fica.
 */
const ABERTOS = '[role="dialog"], [role="alertdialog"], .pp-note'

export function haCartaoAberto(): boolean {
  return document.querySelector(ABERTOS) !== null
}
