/**
 * Recursos escondidos da interface por decisão de produto (plano de
 * 15/09/2026, D1). Esconder não é apagar: componente, rota, dado e teste
 * continuam existindo e compilando, então religar um recurso é trocar a
 * flag aqui.
 *
 * Quem depende de uma flag recebe `flags = FEATURES` como parâmetro com
 * default (D2), para o teste provar os dois estados sem mock de módulo.
 */
export interface FeatureFlags {
  /** Cartão "Opções" no menu inicial. A rota `options` continua existindo. */
  optionsScreen: boolean
  /** Isometric e World Map: a escolha de tipo de mapa antes do formulário. */
  otherMapTypes: boolean
  /** Campo "Link de cenário" na janela Configurações do mapa. O dado continua lido e gravado. */
  scenarioLink: boolean
  /** Ferramenta Token e o atalho K. `TOOL_SHORTCUTS.token` continua na tabela. */
  tokenTool: boolean
  /** Aba Jogo: painel "Pistas" (quem recebeu e quem leu cada pino). O host continua registrando. */
  painelPistas: boolean
  /** "Andar do prédio" na janela Configurações do mapa. Prédio e andar guardados continuam valendo. */
  andarDoPredio: boolean
  /** "Gatilho" (Nenhum/Armadilha/Alarme) no painel da Sala (a Região continua com ele). O gatilho guardado continua valendo. */
  gatilhoDeArea: boolean
  /** "Perigo" (Pôr fogo/Pôr água) no painel da Sala. O perigo em curso continua avançando. */
  perigoDaSala: boolean
  /**
   * PRELÚDIO, a preparação de sessão (docs/planos/preludio-2026-11-08.md §5):
   * a porta da tela inicial e tudo que lê ou grava em `<appData>/preparo/`.
   * Desligada, o Ctrl+Alt+P da tela inicial liga só neste PC (`lib/preparo/chave.ts`).
   */
  preparo: boolean
  /** Ferramenta Bairro (cidade de casas leves). Desligada, o bairro de um mapa que já o tem continua desenhado e segurando. */
  bairro: boolean
  /** Ferramenta Caverna. Desligada, a caverna de um mapa que já a tem continua desenhada e segurando. */
  caverna: boolean
}

export const FEATURES: Readonly<FeatureFlags> = {
  optionsScreen: false,
  otherMapTypes: false,
  scenarioLink: false,
  tokenTool: false,
  // Pedido do usuário em 06/10/2026: tirar da aba Jogo.
  painelPistas: false,
  // Pedido do usuário em 07/10/2026: tirar da janela Configurações do mapa.
  andarDoPredio: false,
  // Pedido do usuário em 07/10/2026: tirar do painel da Sala.
  gatilhoDeArea: false,
  perigoDaSala: false,
  // Frente nova de 08/11/2026: escondida até o mestre dizer "pode ligar".
  preparo: false,
  // Só liga com a vista da jogadora pronta e provada (28/12/2026).
  bairro: true,
  caverna: true,
}
