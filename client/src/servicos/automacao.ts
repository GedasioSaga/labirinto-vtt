/**
 * FACHADA DA AUTOMAÇÃO DOS ACIONÁVEIS PARA AS TELAS (fatia d2, 20/12/2026; muro tela-sem-rede): o "Acionar agora" da
 * seção "Ao acionar" roda a lista pelo app do mestre (`acionarDoMestre`, `doApp/automacaoNoApp.ts`), o mesmo caminho do
 * toque do jogador; desde a fatia f, com a sala aberta, a tela nova e as frases do Avisar chegam a quem está na sala
 * (a entrega de fábrica do `acionarDoMestre`, ligada por `useSalaAbertaNoEditor`). A tela não importa `doApp/` nem
 * `net/`: importa daqui. Só reexporta; a regra continua em
 * `regras/automacao/` e a entrega ao mundo, no `doApp/`.
 */

export { acionarDoMestre } from '../doApp/automacaoNoApp'
