/**
 * BATALHA ONE PIECE, F1 (seção 3 de docs/planos/batalha-one-piece-f1-plano.md):
 * as mensagens da ordem dos turnos entre o jogador e o host, e a validação de
 * fronteira de cada uma.
 *
 * Do jogador para o host — os ÚNICOS pedidos de batalha que passam pela rede
 * (tudo o mais é ação local do mestre na store):
 *  - `batalha.passar`: "Passar a vez", com a carta e a rodada que ele viu;
 *  - `batalha.desfazer`: Desfazer uma linha do registro;
 *  - F2 (seção 4 de docs/planos/batalha-one-piece-f2-plano.md):
 *    `batalha.agir` (Atacar, Habilidade, Concentrar, o contra-ataque gasto em
 *    Mover), `batalha.reagir` (o d20 é rolado pelo HOST: o pedido não tem
 *    campo de dado), `batalha.dano` (dano livre na ficha dele) e
 *    `batalha.armas` (as armas da batalha, quando quiser, Q8) e
 *    `batalha.zerarCarga` (zerar a concentração, a qualquer hora);
 *  - itens refeitos, E6a: `batalha.recarregar` (Recarregar / Trocar bala na
 *    vez dele: a arma da carta da vez e a bala escolhida da mochila);
 *  - F3 (fatia T): nenhuma mensagem nova; `batalha.agir` aceita `transformar`
 *    e `destransformar`, e `atacar`/`habilidade` aceitam `selo?`;
 *  - balas: `atacar` aceita `balaId?` (só com `armaId`); F2 (revisão da
 *    fatia E): `habilidade` também (a técnica que diz "Dano da Bala");
 *  - tipos de habilidade F1: `batalha.reagir` aceita `tecnica` (a técnica
 *    de reação no lugar do d20; "rolar" com `modificador`);
 *  - tipos de habilidade F2: o selo do pedido aceita `mods?` (as linhas
 *    "atributo / delta" do Buff/Debuff); a carta do recorte leva `mods` e
 *    `natureza` de cada selo.
 *  - tipos de habilidade F3: `batalha.passiva` (Ativar/Desligar, lembrete);
 *  - tipos de habilidade F4: `habilidade` e a passiva aceitam `variante?`
 *    (a opção escolhida); `batalha.evoluir` (Evoluir a técnica nesta
 *    batalha); o combate do recorte leva `evoluidas`.
 *  - invocação: `batalha.invocar` (pedir a técnica de Tipo Invocação; o
 *    mestre põe no mapa); a carta do recorte aceita `bando?` (os invocados de
 *    um dono, com a vida só do lado dele).
 * O host confere o resto (é a vez dele? a linha é dele?) e responde só
 * `ok: false`, sem motivo: motivo ensinaria ids.
 *
 * Do host para o jogador:
 *  - `batalha.estado`: o recorte dele (`vistaParaJogador`), só quando muda;
 *    `null` uma vez ao sair da batalha ou da cena;
 *  - `batalha.aliados`: os personagens dos aliados (perfil e vida), sem `dono`;
 *  - `batalha.resultado`: a resposta a cada pedido, pelo `reqId`;
 *  - F2: `batalha.efeitos`, as animações novas que a tela dele pode tocar.
 *
 * Entrada é hostil dos dois lados: campo torto derruba a mensagem inteira. O
 * host já corta nomes e textos no teto (`vistaDoJogador.ts`, `registro.ts`),
 * então acima do teto aqui é mensagem forjada.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui: o ciclo entre os
 * dois deixaria um deles meio carregado conforme a ordem de import.
 *
 * Fase 3 (12/12/2026): o código mora em `net/batalha/`; este arquivo só reexporta, e
 * quem importa de `./protocoloDaBatalha` não muda. A ordem entre eles (sem ciclo):
 * `mensagensDaBatalha` <- `leitoresComunsDaBatalha` <- `pedidosDaBatalha` <-
 * `estadoDaBatalhaNoFio` <- `efeitosEMiraDaBatalha`.
 */

export {
  ID_DA_BATALHA_MAX,
  RODADA_MAX,
  PEDIDOS_DE_BATALHA_POR_JANELA,
  JANELA_DOS_PEDIDOS_DE_BATALHA_MS,
  ALIADOS_MAX,
  MOTIVO_DA_RECUSA_MAX,
  motivoNoFio,
} from './batalha/mensagensDaBatalha'
export type {
  BatalhaPassarMessage,
  BatalhaDesfazerMessage,
  BatalhaAgirMessage,
  BatalhaReagirMessage,
  BatalhaDanoMessage,
  BatalhaArmasMessage,
  BatalhaZerarCargaMessage,
  BatalhaRecarregarMessage,
  BatalhaPassivaMessage,
  BatalhaEvoluirMessage,
  BatalhaInvocarMessage,
  BatalhaMarcarMessage,
  BatalhaAjustarMessage,
  BatalhaContadorMessage,
  BatalhaAjudaMessage,
  BatalhaQuedaMessage,
  BatalhaCompanionsMessage,
  BatalhaPlayerMessage,
  BatalhaAcaoPlayerMessage,
  BatalhaEstadoMessage,
  BatalhaAliadosMessage,
  BatalhaResultadoMessage,
  BatalhaEfeitosMessage,
  BatalhaHostMessage,
  BatalhaMiraMessage,
  MiraNaMesaNoFio,
  MiraNaTelaDoMestre,
  BatalhaMiraNaMesaMessage,
} from './batalha/mensagensDaBatalha'
export {
  parseBatalhaPassar,
  parseBatalhaDesfazer,
  lerSeloPedido,
  lerPedidoDeAcao,
  parseBatalhaAgir,
  lerPedidoDeReacao,
  parseBatalhaReagir,
  parseBatalhaDano,
  parseBatalhaArmas,
  parseBatalhaZerarCarga,
  parseBatalhaRecarregar,
  lerPedidoDePassiva,
  parseBatalhaPassiva,
  lerPedidoDeEvolucao,
  parseBatalhaEvoluir,
  lerPedidoDeInvocacao,
  parseBatalhaInvocar,
  parseBatalhaMarcar,
  parseBatalhaAjustar,
  parseBatalhaAjuda,
  parseBatalhaQueda,
  parseBatalhaContador,
  parseBatalhaCompanions,
} from './batalha/pedidosDaBatalha'
export { lerEstadoParaJogador, parseBatalhaEstado, parseBatalhaAliados } from './batalha/estadoDaBatalhaNoFio'
export {
  parseBatalhaEfeitos,
  parseBatalhaResultado,
  parseBatalhaMira,
  parseBatalhaMiraNaMesa,
} from './batalha/efeitosEMiraDaBatalha'
