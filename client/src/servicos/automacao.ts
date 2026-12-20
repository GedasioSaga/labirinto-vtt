/**
 * FACHADA DA AUTOMAÇÃO DOS ACIONÁVEIS PARA AS TELAS (fatia d2, 20/12/2026; muro tela-sem-rede): o "Acionar agora" da
 * seção "Ao acionar" roda a lista pelo app do mestre (`acionarDoMestre`, `doApp/automacaoNoApp.ts`), o mesmo caminho do
 * toque do jogador. A tela não importa `doApp/` nem `net/`: importa daqui. Só reexporta; a regra continua em
 * `regras/automacao/` e a entrega ao mundo, no `doApp/`.
 */

export { acionarDoMestre } from '../doApp/automacaoNoApp'
