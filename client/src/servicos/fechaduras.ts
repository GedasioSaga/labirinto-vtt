/**
 * FACHADA DA FECHADURA PARA A TELA DO MESTRE (Fase 3 da arrumação, muro
 * tela-sem-rede da guarda): o mestre abre a fechadura pela ficha encostada na
 * porta, e a tela precisa saber quem tenta, mandar a tentativa e ler a recusa.
 * Só reexporta; a regra continua em `net/`. Os tipos ficam em `tipos/rede.ts`.
 */

export { quemTentaNaPorta, tentarComAFicha, TEXTO_SEM_FICHA_ENCOSTADA } from '../net/fechaduraDoMestre'
export { hostPlayerChanges } from '../net/playerChanges'
export { textoDaRecusaDoPuzzle } from '../net/protocoloDoPuzzle'
export { fichaDoBoneco, mochilaQueConta } from '../net/puzzleNoHost'
