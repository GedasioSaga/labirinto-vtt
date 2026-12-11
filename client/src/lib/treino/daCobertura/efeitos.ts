/** A cobertura dos efeitos da mecânica (efeitos, reviver, condição posta, usos, formas do alvo e tipos do golpe), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { Efeito, FormaDoAlvo, TipoDoGolpe, UsoDaMecanica } from '../../batalha/mecanica/modelo'
import type { PedidoDaCondicaoPosta } from '../../batalha/mecanica/pecas'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, pula, NO_MAPA } from './base'

// ─── Os efeitos da mecânica ─────────────────────────────────────────────────

export const COBERTURA_DOS_EFEITOS = {
  /** O golpe com selo sempre; o Buff e o Debuff sem dano pela opção `apoio`. */
  selo: SEMPRE,
  cura: pelaOpcao('cura'),
  /**
   * Conferido na B3: a limpeza das peças (`limpezaDasPecas`) lê o "tira condições" como cura de 0, e o robô deixa de
   * fora a cura que não devolve nada. Junto com uma cura, a limpeza vai com ela (o motor tira). B10: a Esperta usa a que
   * só tira condições nos dois lados (a do aliado na L9, o dissipar puro no inimigo na B9b, `ladoDoEfeito.dissipaSemDano`);
   * a Simples, só junto com uma cura. O caso da tela: lib/treino/inventarioDaLuta.b10.test.ts (1).
   * Pedido de 07/12/2026 (a condição gasta pela técnica): o "tira pelo nome" alcança também a condição que o gatilho de
   * uma passiva pôs (`selosQueALimpezaTira`), sai mesmo com o alvo passando no teste, e a técnica que move ou deixa zona
   * não cai na recusa "ninguém ferido" da cura. O motor é o mesmo do robô: a luta de teste gasta igual. O caso:
   * stores/batalhaFabrica.tirarDoGatilho.test.ts (2).
   */
  tirarSelos: pelaOpcao('estrategia'),
  dreno: MOTOR,
  /**
   * B5: a técnica (e o item) de reviver no primeiro aliado caído, antes de tudo na vez (`revives` em robo.ts). L6d (h),
   * decisão do Claude: o caído não reage ao reviver (`reacaoDasPecas`, o alvo caído = 'nunca'), no host, na mira e no
   * robô juntos; o Erguer no inimigo caído pega sempre. O caso: `lib/treino/roboDoControle.test.ts` (LAD, L6d).
   */
  reviver: pelaOpcao('reviver'),
  /** B7: com o mapa, o motor empurra, puxa e leva quem usa pela casa livre (`deslocarToken` da mesa). L7: os jeitos em `COBERTURA_DO_MOVER`. */
  mover: NO_MAPA,
  /** B7: com o mapa, a zona fica no chão e pega quem está nela (o motor, pela casa da mesa). */
  zona: NO_MAPA,
  /**
   * L3 do laboratório (FORA, o "Age fora da vez"): o robô usa a técnica que dá a ação (no colega, a Presa da Mira) e a ação
   * guardada (só o permitido), pela opção do contra-ataque. O caso: lib/treino/roboForaDaVez.test.ts; o do motor:
   * lib/batalha/foraDaVez.test.ts.
   */
  foraDaVez: pelaOpcao('contraAtaque'),
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P4): a técnica montada que sobe a Parte da forma.
   * O motor troca o pedido dela pelo Ativar da Parte seguinte (`subidaDoPedido` em stores/batalha/formas.ts, pelo cartão em
   * `subidaDeParte`, lib/batalha/transformacao.ts); o robô a manda no preparo da vez, pela opção das formas (`formas` em
   * robo.ts), quando o menu não a apaga. Caso: lib/treino/roboDaMigracao.p4p6.test.ts (P4).
   */
  sobeDeParte: pelaOpcao('formas'),
  aMao: pula('efeito à mão: o app só lembra o mestre, e a luta de teste não tem mestre'),
} satisfies Record<Efeito['tipo'], Cobertura>

/**
 * L6g do laboratório (LAD, decisão 17 (a)): o "Entra no bando de quem ergueu" da peça Reviver. O robô usa a mesma store do
 * app: ligado (o padrão), o erguido entra no bando e o robô o joga lá (o caso LAD de `roboDoControle.test.ts`); desligado,
 * joga pela carta própria do lado de quem pôs; com as casas, anda esse número no bando. O caso do desligado:
 * lib/treino/roboDoControle.l6g.test.ts.
 */
export const COBERTURA_DO_REVIVER = {
  bando: SEMPRE,
} satisfies Record<Exclude<keyof Extract<Efeito, { tipo: 'reviver' }>, 'tipo' | 'volta'>, Cobertura>

/**
 * Versão 7 (condições personalizáveis): a condição que o selo põe (a variação, a própria) e o pedido dela. O motor resolve
 * tudo. LC-2 (nº 5, versão 9): o `ajuste` vale também na condição das peças (`CondicaoDaPeca`: Pergunta, Imbuir, Gatilho,
 * Zona, Mover, Invocação ao nascer), pelo mesmo `seloDaCondicao` → `pedidoComACondicao` da luta de teste. O caso de robô:
 * o Envenenado ajustado na Pergunta tira 9 por pilha, o de fábrica 3 (`condicoesDaLCNoTreino.test.ts`). LC-3c (parte 5,
 * versão 9): a `propria` também vale na condição das peças ("+ Criar condição nova"), pelo mesmo caminho; o caso: a
 * Gosma criada na Pergunta tira 9 por pilha (o mesmo arquivo). LC-3c (nº 5 no item): pilhas, força e ajuste também na
 * condição do item; o robô usa o item desde a B5 (a linha `item`, abaixo, com `consumiveis`), e o caso do motor
 * pelos dois caminhos (a ficha e o selo da batalha) está em `stores/batalhaFabrica.condicaoDoItem.test.ts`.
 */
export const COBERTURA_DA_CONDICAO_POSTA = {
  ajuste: MOTOR,
  propria: MOTOR,
  pilhas: MOTOR,
  forca: MOTOR,
  /** LC itens 3 e 4 (30/11): o "só o nome" também não muda o alcance pelo nome nem acende a pastilha do mapa (o Lento não corta o passo). */
  semRegra: MOTOR,
} satisfies Record<keyof PedidoDaCondicaoPosta | keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'ajuste' | 'propria'>, Cobertura>

export const COBERTURA_DOS_USOS = {
  ativa: SEMPRE,
  /** B6 (`roboDaReacao.ts`): no lugar do d20, a que anula o golpe forte e a que vale contra Overload e Surpresa. */
  reacao: pelaOpcao('reacoes'),
  /** Na vez, como ativa; como reação, a mesma escolha da `reacao` (o pedido `tecnica`, abaixo). */
  ativaOuReacao: SEMPRE,
  passiva: pelaOpcao('passivas'),
  /**
   * Conferido na B3 ("Ligar e manter"): entra como ajuda quando o selo dela muda alguma conta (`ajudaComEfeito`); a
   * mantida sem selo (o Imbuir mantido) fica de fora enquanto há golpe. O custo por vez chega como lembrete, que o robô paga.
   */
  manter: pelaOpcao('apoio'),
} satisfies Record<UsoDaMecanica, Cobertura>

export const COBERTURA_DAS_FORMAS = {
  um: SEMPRE,
  /** B5: os N inimigos mais feridos (`alvosDoGolpe`); desligada, só o alvo sugerido. */
  varios: pelaOpcao('variosAlvos'),
  /** B7: com o mapa, a direção, ou o centro na casa (ou na ficha) de um inimigo, que pega mais inimigos (`melhorColocacao`). */
  linha: NO_MAPA,
  quadrado: NO_MAPA,
  raio: NO_MAPA,
  cruz: NO_MAPA,
  leque: NO_MAPA,
} satisfies Record<FormaDoAlvo['tipo'], Cobertura>

/** Como o golpe bate e o que ele causa: a regra de cada tipo é do motor. */
export const COBERTURA_DOS_TIPOS_DO_GOLPE = {
  impacto: MOTOR,
  cortante: MOTOR,
  perfurante: MOTOR,
  queimadura: MOTOR,
  veneno: MOTOR,
  congelamento: MOTOR,
  choque: MOTOR,
  cegueira: MOTOR,
  enfraquecer: MOTOR,
  outro: MOTOR,
} satisfies Record<TipoDoGolpe, Cobertura>
