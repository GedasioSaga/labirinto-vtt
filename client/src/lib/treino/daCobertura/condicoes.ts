/** A cobertura das condições (peças, bloqueios, opções, contas da vez, agarra, saídas, mantida e selos com regra), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { SELOS_COM_REGRA } from '../../batalha/condicoes'
import type { EscolhaDaSaida } from '../../batalha/condicoesNaVez'
import type { MantidaAMao } from '../../batalha/mecanicasAMao'
import type { AgarraDaCondicao, BloqueioDaCondicao, ContaDaVez, FamiliaDaPecaDaCondicao, PecaDaCondicao, TipoDaSaida } from '../../condicoes/modelo'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, pula, NO_MAPA } from './base'

// ─── As condições (`lib/condicoes/modelo.ts`) ──────────────────────────────

export const COBERTURA_DA_CONDICAO = {
  vez: MOTOR,
  atributo: MOTOR,
  /** Cada bloqueio tem a linha dele (`COBERTURA_DOS_BLOQUEIOS`). */
  bloqueio: MOTOR,
  ataque: MOTOR,
  /** B7: com o mapa, o limite de casas da vez já lê o % (`acoesDaVez`), e o robô anda só o que sobra dele. */
  deslocamento: NO_MAPA,
  /**
   * L6 do laboratório (ACO): as Ações na vez somam e tiram nas ações da vez (`acoesDaVez`), e o robô gasta o que a vez tem,
   * como sempre; a técnica de apoio que põe a condição com ações a mais vai num colega (`seloQueApressa` em `robo.ts`, como a
   * guarda). O caso: a Pressa da Inspirar Pressa dá à Rosa 2 Tiros Certeiros na mesma vez (`lib/treino/roboDoControle.test.ts`).
   */
  acoes: SEMPRE,
  /** Agarrão completo (pedidos de 30/11/2026): cada opção tem a linha dela (`COBERTURA_DAS_OPCOES_DO_AGARRA`). */
  agarra: MOTOR,
  /**
   * B9 (b): o motor aplica o dano recebido % (e o de um tipo só) e o "toma 0"; a Esperta (`estrategia`) os lê antes de
   * escolher o golpe (`danoEsperado` em `roboEsperto.ts`): no alvo que anula Cortante, bate com o Impacto. A Simples bate pelo
   * dano cru. O caso: `lib/treino/roboEsperto.test.ts`.
   */
  danoCura: pelaOpcao('estrategia'),
  anula: pelaOpcao('estrategia'),
  gatilho: MOTOR,
  /**
   * LC-3 (o Puxado do kit): a vantagem e o "só em" da Marca da condição criada chegam ao selo posto pela técnica
   * (`seloComACondicao`); o caso: o Orc Puxado reage ao Soco com desvantagem (`stores/batalhaFabrica.kitMagnetico.test.ts`).
   */
  marca: MOTOR,
  /** B7: com o mapa, a aura pega quem entra no raio (o motor, `mudancaDasAuras`, pela casa da mesa). */
  aura: NO_MAPA,
  contra: MOTOR,
  /** Versão 7: a Nota só lembra. */
  nota: pula('nota da condição: só lembra o mestre, nada acontece na luta de teste'),
} satisfies Record<FamiliaDaPecaDaCondicao, Cobertura>

export const COBERTURA_DOS_BLOQUEIOS = {
  perdeVez: MOTOR,
  naoReage: MOTOR,
  reageDesv: MOTOR,
  naoDesvia: MOTOR,
  /** B7: com o mapa, quem não pode se mover fica (`andarDaVez` em robo.ts). */
  naoMove: NO_MAPA,
  naoTecnica: MOTOR,
  soSimples: MOTOR,
  /**
   * O motor recusa o golpe de alvo escolhido; o robô monta todos para um alvo só e perde a vez (B5). LC item 1 (30/11): a
   * técnica com área (a forma em volta de quem usa) pega quem tem, a não ser que a condição desligue (`alvoMas`, abaixo).
   */
  /** B5: o robô troca o alvo recusado pelo próximo inimigo (`podeSerAlvo` em robo.ts); desligada, perde a vez como antes. */
  naoAlvo: pelaOpcao('trocarAlvo'),
  /**
   * L6 do laboratório (PRO, o Provocar forte): o motor recusa o golpe de alvo escolhido em quem não pôs; o robô mira quem
   * pôs pelo alvo sugerido (`alvoSugerido` em lib/batalha/golpe.ts, sem opção) e tira os outros da troca (`podeSerAlvo`). O
   * caso: a Rosa provocada pelo Bastião Provocador não tira vida da Clériga e bate nele (`lib/treino/roboDoControle.test.ts`).
   */
  soMiraQuemPos: SEMPRE,
  /**
   * L6 do laboratório (LAD, o Encantar e o Erguer): quem tem luta do lado de quem pôs (`quemLutaPeloDono` no host; o robô e
   * o fim da luta pelo `ladoNaLutaDaVaga`). O robô encanta o inimigo que mais bate (com a opção `apoio`) e ergue o inimigo
   * caído (com a `reviver`). O caso: a Yume encanta, o Morvath ergue, e o placar das 20 lutas fecha
   * (`lib/treino/roboDoControle.test.ts`). L6c: o lado salta mais de uma vez (`quemDaOLadoNaBatalha`: o invocado do
   * encantado e o encantado por um invocado), o fim do duelo do site e da luta v4 conta pelo lado de agora
   * (`noLadoDeAgora`), e o alvo sugerido lê o lado de agora: no mesmo caso, o antigo colega tira vida do encantado. L6f:
   * o erguido sai da ordem e entra no bando de quem o ergueu (`comErguidosEmDia`, na mesma store que o robô usa); o robô o
   * joga na carta do bando com as técnicas da ficha dele (no mesmo caso, `linhasDoErguido`; cair de novo o devolve à carta).
   * W1b: no duelo do site e na luta v4, a vez e a reação do encantado ou do erguido com carta própria são da conta de quem
   * o pôs (`vagaQueComanda`), e o robô do Judge joga também o que uma ficha dele comanda. O caso: a Rosa encantada pela
   * Yume da conta no robô tem a vez jogada pelo robô (`lib/treino/duelo.w1b.test.ts`).
   */
  lutaPorQuemPos: SEMPRE,
} satisfies Record<BloqueioDaCondicao, Cobertura>

/**
 * As sub-opções da peça Bloqueio (condições personalizáveis, §1 linhas 12 e 13): o "Não desvia" de uma reação só e o
 * "Não pode ser alvo" também na área e na ajuda (`alvoMas`, LC item 1: o host e a mira leem `motivoDoNaoAlvo`). O
 * robô não decide nada: o motor vale na luta de teste como no app. A troca de alvo recusado é a linha `naoAlvo` (B5, feita). O
 * caso de robô do `alvoMas`: na Névoa, a área da Explosão tira dano, e com "a área também não pega" não tira nada
 * (`condicoesDaLCNoTreino.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_BLOQUEIO = {
  desviaTira: MOTOR,
  alvoMas: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'bloqueio' }>, 'tipo' | 'itens'>, Cobertura>

/**
 * L6 do laboratório (PRO, o Provocar leve): a opção nova da peça Ataca com (o filtro `se` é o de sempre, na linha `ataque`).
 * O motor dá a desvantagem só contra quem não é quem pôs (`atacaComNaReacao`); o robô não decide nada. O caso: o teste do
 * motor (`lib/batalha/controleDaL6.test.ts`) e a luta do robô com o leve (`lib/treino/roboDoControle.test.ts`: a Rosa mira a
 * Clériga com desvantagem). O robô não troca de alvo para fugir da desvantagem (decisão do Claude na L6a; fica na L6b).
 */
export const COBERTURA_DAS_OPCOES_DO_ATAQUE = {
  naoQuemPos: MOTOR,
  /**
   * L10 do laboratório (CRI): o crítico do Ataca com ("o alvo crita com o d20 de 1 a N", "o crítico vale xM"; o `faz`
   * 'normal' é o Ataca com só com o crítico). O motor guarda a faixa e o multiplicador na rolagem da reação
   * (`criticoDaReacao`, `rolarReacao`), e o robô rola como sempre: a luta de teste já dá o crítico maior. O caso:
   * `lib/batalha/criticoL10.test.ts` (o motor) e a luta do robô em `lib/treino/roboDaL10.test.ts` (a Sombra marca a garganta).
   */
  critaAte: MOTOR,
  critico: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'ataque' }>, 'tipo' | 'faz' | 'se'>, Cobertura>

/**
 * L3 do laboratório (GUA): a guarda da peça Dano e cura (os números de sempre estão em `danoCura`, acima). O motor manda a
 * parte do dano para quem pôs; o robô põe a condição com a guarda num colega, nunca nele (`ajudas` em `robo.ts`), pela opção
 * `apoio`. O caso: o Bastião guarda a Clériga contra 2 Marinheiros (`lib/treino/roboDaGuarda.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_DANO_CURA = {
  guarda: pelaOpcao('apoio'),
  /**
   * Pedido de 30/11/2026: as linhas em número (recebe +10 por golpe; causa −5; cura +8; recupera 6 por golpe que acerta).
   * O motor soma depois das % no golpe e na cura; o robô não decide nada. O caso: o Juggernaut com o Abraço Armado que põe
   * "recebe +10" (`lib/treino/roboDoAgarraoCompleto.test.ts`).
   */
  emNumero: MOTOR,
} satisfies Record<Exclude<keyof Extract<PecaDaCondicao, { tipo: 'danoCura' }>, 'tipo' | 'recV' | 'recTipo' | 'cauV' | 'curaV' | 'cddV'>, Cobertura>

/**
 * Agarrão completo (pedido de 30/11/2026, parte 1): como o Efeito na vez conta. O `atributo` (o atributo de QUEM PÔS vezes
 * N, "tira a Força de quem agarrou") vira número quando a condição pega (`vezEmNumeros`): o motor tira na vez de quem tem,
 * na luta de teste como no app. O caso: o Abraço Armado do Juggernaut (Força 40) tira 40 do Goblin por vez
 * (`lib/treino/roboDoAgarraoCompleto.test.ts`).
 */
export const COBERTURA_DAS_CONTAS_DA_VEZ = {
  fixo: MOTOR,
  pctMax: MOTOR,
  pctAtual: MOTOR,
  atributo: MOTOR,
} satisfies Record<ContaDaVez, Cobertura>

/**
 * Agarrão completo (pedidos de 30/11/2026, partes 2, 4 e 5): o laço com quem pôs. O motor põe o "Segurando" em quem pôs e
 * tira o par junto (`agarroesEmDia`, na gravação da cena), e solta quando quem pôs cai ou toma o dano forte num golpe só
 * (`soltosPeloDano`, no golpe): na luta de teste como no app, o robô não decide nada. Os casos: o Juggernaut agarra, toma o
 * golpe forte do aliado do Goblin e solta; e, com o "solta ao cair", cai e o agarrado sai (`lib/treino/roboDoAgarraoLigado.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DO_AGARRA = {
  segura: MOTOR,
  /** B7b (sobra 7 da AGR): com o mapa, quem segura e anda leva o agarrado junto (`arrastarJunto` em lutaAutomatica.ts; o caso: roboDoMapa.test.ts (3)). */
  arrasta: NO_MAPA,
  soltaAoCair: MOTOR,
  soltaComDano: MOTOR,
} satisfies Record<keyof AgarraDaCondicao, Cobertura>

/**
 * Agarrão completo (parte 3): o teste resistido das saídas por teste (`contra`: a Força de quem tem contra a Força de quem
 * pôs). O motor rola os dois lados no "Tentar sair" e no teste do fim da vez; o robô tenta sair como sempre. O caso: o
 * Goblin robô sai do Agarrado pela Força contra a Força (`lib/treino/roboDoAgarraoLigado.test.ts`).
 */
export const COBERTURA_DAS_OPCOES_DA_SAIDA = {
  contra: MOTOR,
} satisfies Record<'contra', Cobertura>

export const COBERTURA_DAS_SAIDAS = {
  /** O d20 do fim da vez. */
  teste: MOTOR,
  /** O "Tentar sair": o robô sempre tenta (o motor paga se puder, senão rola). */
  pagar: SEMPRE,
  cura: MOTOR,
  dano: MOTOR,
  agir: MOTOR,
} satisfies Record<TipoDaSaida, Cobertura>

/**
 * Bug do dono (30/11/2026): na saída "pagar OU teste" quem sai pela tela escolhe ("Pagar 25 SP" ou o teste; o host
 * confere). O robô não manda escolha: o motor paga quando ele tem o recurso e rola quando não tem. O caso: o Agarrado
 * do Abraço que o robô preso paga para sair (`lib/treino/roboDoAgarrao.test.ts`).
 */
export const COBERTURA_DAS_ESCOLHAS_DA_SAIDA = {
  pagar: SEMPRE,
  teste: SEMPRE,
} satisfies Record<EscolhaDaSaida, Cobertura>

/**
 * Bug do dono (30/11/2026): as opções da técnica mantida (`MantidaAMao`). O "para quando a condição sair do alvo" é do
 * motor: a mantida para sozinha no começo da vez do dono (o robô nem vê o lembrete); o Parar dela tira a condição do
 * alvo. O caso: o Abraço que para depois que o Goblin robô paga para sair (`lib/treino/roboDoAgarrao.test.ts`).
 */
export const COBERTURA_DA_MANTIDA = {
  /** O lembrete "Manter / Parar": o robô sempre mantém (`respostasDoLembrete`); sem o recurso, o motor para. */
  custoPorVez: SEMPRE,
  /** O Campo: cada vez mantida dá +1 de Concentração (o motor). */
  cargaPorVez: MOTOR,
  paraComACondicao: MOTOR,
  /**
   * Pedido do dono (30/11/2026): a espera do Tempo que começa ao usar (o motor marca a recarga no uso e o Parar não a
   * recomeça). O caso: o Abraço com "ao usar" volta antes que o de "quando parar" (`lib/treino/roboDoAgarraoLigado.test.ts`).
   */
  esperaAoUsar: MOTOR,
} satisfies Record<keyof MantidaAMao, Cobertura>

/** As de fábrica com regra pelo nome (`SELOS_COM_REGRA`): o motor aplica. */
export const COBERTURA_DOS_SELOS_COM_REGRA = {
  Atordoado: MOTOR,
  Paralisado: MOTOR,
  Aéreo: MOTOR,
  Cego: MOTOR,
  Marcado: MOTOR,
  Sangrando: MOTOR,
  Queimando: MOTOR,
  'Cura reduzida': MOTOR,
  Envenenado: MOTOR,
  /** O "só ação simples" é do motor; o deslocamento dele, a linha `deslocamento` acima. */
  Lento: MOTOR,
  Confuso: MOTOR,
} satisfies Record<(typeof SELOS_COM_REGRA)[number], Cobertura>
