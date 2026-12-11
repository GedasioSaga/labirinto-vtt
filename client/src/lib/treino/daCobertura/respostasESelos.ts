/** A cobertura das respostas, das perguntas, da marca e dos selos da técnica, tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { AlvoDaMecanica, Custo, Efeito, EvolucaoDaMecanica, FormaDoAlvo, Teste } from '../../batalha/mecanica/modelo'
import type { PecaMarca, PerguntaDaPeca, RespostaDaPeca } from '../../batalha/mecanica/pecas'
import type { PerguntaNaHora } from '../../batalha/perguntaNaHora'
import type { MecanicaAMao, MudancaDaResposta } from '../../batalha/mecanicasAMao'
import type { CriticoDaPecaDaCondicao } from '../../condicoes/modelo'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao } from './base'

/** L10 (CRI): o crítico da peça Marca, no golpe que aproveita a marca. Do motor, como o do Ataca com (acima). */
export const COBERTURA_DO_CRITICO_DA_MARCA = {
  critaAte: MOTOR,
  critico: MOTOR,
} satisfies Record<keyof CriticoDaPecaDaCondicao, Cobertura>

/**
 * L10 do laboratório (PCU): o preço da resposta da Pergunta na hora (+N de SP ou HP, cobrado com a técnica). O host cobra e
 * recusa a que não cabe; a Esperta escolhe a paga de mais dano (`respostasDeMaisDano`). B10b ("Ficou da L10" (e)): a Simples
 * manda a 1ª resposta que cabe (`respostasQueCabem`; antes a 1ª que não cabia era recusada e o robô passava ao próximo
 * golpe), então o preço vale nas duas. O `dano` da resposta (o "+N" em cada alvo): a Esperta o soma no peso do golpe
 * (`golpeNosLutadores`, como o host em `lancarGolpe`); a Simples pesa pelo dano cru. Os casos: `lib/treino/roboDaL10.test.ts`
 * (o Pacto Variável da Lyra; "Ficou da L10" (e1) e (e2)). O `custo` em BALAS (L10e), B10g ("Ficou da B10f" (a)): a técnica que
 * atira com "Dano da Bala" leva a bala no pedido (`balaDaTecnica` em robo.ts, com `consumiveis`) e as duas estratégias contam
 * as balas dela no preço (`respostasDoGolpe`, a mesma conta do host); sem bala, 0, e a resposta de balas fica de fora (nunca
 * a que o host recusa). Caso: `roboDaL10.test.ts` B10g (a Rajada do Vincent com 2 e com 6 no pente da Rosa).
 */
export const COBERTURA_DA_RESPOSTA = {
  custo: SEMPRE,
  dano: pelaOpcao('estrategia'),
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P1): a fórmula que a resposta troca. O host relê o
   * dano da montada com a resposta do pedido (`comODanoDasPecas` em lib/batalha/golpe.ts -> `danoDasPecas` em
   * lib/batalha/leituraDaTecnica.ts, pela `MudancaDaResposta.dano` da linha); o robô lê o dano com a resposta que vai
   * (`danoNoAlvo` em robo.ts) e a Esperta escolhe pela fórmula na pergunta de escolha (`COBERTURA_DA_PERGUNTA_DA_PECA`).
   */
  formula: MOTOR,
  /**
   * P1: a resposta que a forma ligada veta. O host recusa (`motivoDaRespostaVetada` pelo cartão, lib/batalha/golpe.ts) e o
   * robô troca pela 1ª que fica (`perguntasComAsFormas` pelo cartão em robo.ts), nas duas estratégias.
   * Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P1).
   */
  naoValeCom: SEMPRE,
} satisfies Record<keyof Pick<RespostaDaPeca, 'custo' | 'dano' | 'formula' | 'naoValeCom'>, Cobertura>

/**
 * P1 (migração das habilidades): a pergunta da peça marcada "escolha de quem usa" vira a `escolha` da `PerguntaNaHora`
 * (`comAPeca` em lib/batalha/mecanica/leitura.ts): a Esperta pesa a fórmula que a resposta troca (`comAFormulaQueDaMais`
 * em robo.ts); a Simples fica na 1ª. Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P1).
 */
export const COBERTURA_DA_PERGUNTA_DA_PECA = {
  escolha: pelaOpcao('estrategia'),
} satisfies Record<keyof Pick<PerguntaDaPeca, 'escolha'>, Cobertura>

/**
 * P2 (migração das habilidades): o teste da técnica montada. `noAcerto`: o teste rola depois do acerto e decide a condição
 * (`seloDoGolpeNoAcerto` em stores/batalha/selos.ts, pela `disputaNoAcerto` do cartão); com "o alvo reage antes", o alvo
 * reage com o d20 de sempre (`reacaoDasPecas` em lib/batalha/mecanica/leitura.ts) e o robô do alvo reage como a qualquer
 * golpe. `seFalhar`: os turnos das condições negativas de quem falha dobram (`dobraOsDebuffs` da disputa ao usar, em
 * stores/batalha/golpe.ts). Ninguém decide: o motor. Caso: lib/treino/roboDaMigracao.p1p3.test.ts (P2).
 */
export const COBERTURA_DO_TESTE_DA_TECNICA = {
  noAcerto: MOTOR,
  seFalhar: MOTOR,
} satisfies Record<keyof Pick<Extract<Teste, { tipo: 'resistencia' }>, 'noAcerto' | 'seFalhar'>, Cobertura>

/**
 * P3 (migração das habilidades): a técnica sem alvo. Só a mira muda (abre sem ninguém e aceita lançar: `semAlvo` do golpe em
 * components/batalha/dadosDoMenu.ts); o host aceita o pedido de técnica com ou sem alvos (`motivoDosAlvos(ctx, alvos, 0)` em
 * lib/batalha/golpe.ts), então na luta de teste o robô a manda como as outras: a de dano nos alvos que escolhe. Caso:
 * lib/treino/roboDaMigracao.p1p3.test.ts (P3).
 */
export const COBERTURA_DO_SEM_ALVO = {
  semAlvo: MOTOR,
} satisfies Record<keyof Pick<AlvoDaMecanica, 'semAlvo'>, Cobertura>

/**
 * P7 (migração das habilidades): o golpe corpo a corpo sem a raça (a linha `corpoACorpo` com `somaDaRaca: false`). O motor
 * não soma o corpo a corpo da raça (`somaCorpoACorpo` pelo cartão, em lib/batalha/golpe.ts) e o golpe passa nos filtros
 * "só corpo a corpo" (`corpoACorpoDe`, `emTodoGolpeDo` em lib/batalha/mecanicasAMao.ts); o robô o usa como os outros.
 * Caso: lib/treino/roboDaMigracao.p7p9.test.ts (P7).
 */
export const COBERTURA_DO_CORPO_A_CORPO_SEM_RACA = {
  corpoACorpoSemRaca: MOTOR,
} satisfies Record<keyof Pick<AlvoDaMecanica, 'corpoACorpoSemRaca'>, Cobertura>

/**
 * P8 (migração das habilidades): a técnica mantida que dá carga (a linha `mantida.cargaPorVez`). Cada vez mantida soma +1 de
 * Concentração (`manterNaVez` pelo cartão, em lib/batalha/custoPorTurno.ts, chamado no lembrete de stores/batalha/formas.ts) e
 * usar não gasta a guardada (`gastaACarga`); o robô sempre mantém (`respostasDoLembrete`). Caso: roboDaMigracao.p7p9.test.ts (P8).
 */
export const COBERTURA_DA_CARGA_POR_VEZ = {
  cargaPorVez: MOTOR,
} satisfies Record<keyof Pick<Custo, 'cargaPorVez'>, Cobertura>

/**
 * P9 (migração das habilidades): o dreno no fim da vez do selo (a linha `drenoNoFimDaVez`). No fim da vez de quem tem o selo,
 * o motor tira o SP dele, dá o SP a quem pôs e tira a parte do HP máximo de quem pôs (stores/batalha/vez.ts, a regra lida pelo
 * cartão da ficha de quem pôs, R2). Ninguém decide. Caso: roboDaMigracao.p7p9.test.ts (P9).
 */
export const COBERTURA_DO_DRENO_DO_SELO = {
  drenoNoFimDaVez: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'drenoNoFimDaVez'>, Cobertura>

/**
 * P11 (migração das habilidades): o selo da passiva que reforça o dono (a linha `contraOSeloDaPassiva`). Em todo golpe do
 * dono, o motor soma o dano em quem tem o selo que ele pôs na opção principal (`somaContraOSelo` com os cartões do dono, em
 * lib/batalha/golpe.ts, R2). Ninguém decide. Caso: stores/batalhaFabrica.migracaoP10P12.test.ts (P11).
 */
export const COBERTURA_DO_SELO_QUE_REFORCA = {
  danoDoDonoContra: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'danoDoDonoContra'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): o dano dividido com as somas inteiras em cada alvo (a linha `divide`, como a tabela
 * à mão). O motor divide a base antes das somas (`comDanoDividido` e depois `comSomaNoDano`, em lib/batalha/golpe.ts) e não
 * divide de novo nos multiplicadores (`divisaoDasPecas`, `somaInteiraNaDivisao` em lib/batalha/mecanica/leitura.ts); o robô a
 * usa como a outra que divide. Caso: lib/treino/roboDaMigracao.m1.test.ts (a).
 */
export const COBERTURA_DA_SOMA_INTEIRA = {
  somaInteira: MOTOR,
} satisfies Record<keyof Pick<Extract<FormaDoAlvo, { tipo: 'varios' }>, 'somaInteira'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): o nome do selo do efeito, agora também o nome INTEIRO de uma condição de fábrica ou
 * das fichas acima do teto do selo (`nomeDoSeloDoEfeito` em lib/batalha/mecanica/modelo.ts). O motor põe o selo da linha como o
 * da tabela (`seloDaMecanica` em lib/batalha/mecanicasAMao.ts) e as regras saem do catálogo pelo nome (`comportamentoDoSelo` em
 * lib/batalha/condicoes.ts); o robô usa a técnica como as outras. Caso: roboDaMigracao.m1.test.ts (b).
 */
export const COBERTURA_DO_NOME_DO_SELO = {
  nome: MOTOR,
} satisfies Record<keyof Pick<Extract<Efeito, { tipo: 'selo' }>, 'nome'>, Cobertura>

/**
 * M1 (migração das habilidades, rodada 2): a CD do teste da Marca na passiva. Na resposta "teste" ao "Marcar?", o motor rola
 * d20 + o atributo contra a CD da peça (`marcaDaPassivaMontada` em lib/batalha/marca.ts); o robô tenta o teste primeiro
 * (`RESPOSTAS_DA_MARCA` em robo.ts, a resposta `teste` de `COBERTURA_DAS_RESPOSTAS_DA_MARCA`). Caso: roboDaMigracao.m1.test.ts (c).
 */
export const COBERTURA_DA_CD_DA_MARCA = {
  cd: pelaOpcao('marca'),
} satisfies Record<keyof Pick<PecaMarca, 'cd'>, Cobertura>

/**
 * Rodada 3 (migração das habilidades): a Marca que dura até ser usada. O motor põe a marca sem turnos (`marcaDaPeca` em
 * lib/batalha/mecanica/leitura.ts: o selo do molde sai com `turnos: null`, e `criarMarca` em lib/batalha/marca.ts o cria sem
 * prazo); ela sai no golpe que a aproveita (`acertoNaMarca`). O robô marca e golpeia como sempre. Caso: roboDaMigracao.r3.test.ts.
 */
export const COBERTURA_DA_MARCA_ATE_USADA = {
  ateUsada: MOTOR,
} satisfies Record<keyof Pick<PecaMarca, 'ateUsada'>, Cobertura>

/**
 * P12 (migração das habilidades): a Evolução que pede o selo e a que volta (as linhas `evoluirPede` e
 * `voltaDepoisDoOverload`). O host recusa o Evoluir sem o selo da passiva pedida (`motivoDoEvoluir`, pelo cartão, em
 * lib/batalha/escolhaEEvolucao.ts; o robô não evolui) e, depois da evoluída (Overload) usada, a base sai livre de novo no
 * menu que o robô lê (`motivoDaTecnica` em lib/batalha/acoes.ts, pelo cartão). Casos: stores/batalhaFabrica.migracaoP10P12.test.ts
 * (P12, motor) e roboDaMigracao.p10p12.test.ts (P12, o menu do robô).
 */
export const COBERTURA_DA_EVOLUCAO_DA_PECA = {
  pedeOSeloDe: MOTOR,
  voltaDepoisDoOverload: MOTOR,
} satisfies Record<keyof EvolucaoDaMecanica, Cobertura>

/**
 * B10f ("Ficou da B10e" (b)): a resposta da Pergunta na hora da técnica da TABELA À MÃO (`respostasMudam`). Antes o robô a
 * mandava sem respostas, e o host não refaz a padrão: o "+10" do fogo do Siegfried (`soma`) e a fórmula trocada pela resposta
 * (`dano`, o "vital") nunca valiam. Agora vai como na montada (`respostasDoGolpe` em robo.ts): a Esperta escolhe a de mais
 * `soma` que paga; a Simples manda a 1ª que cabe; a resposta que a forma ligada veta (o fogo com a Ignição) troca pela 1ª
 * que fica. O `dano` vale nas duas, lido com a resposta que vai (`danoNoAlvo`). Escolher pela fórmula só na pergunta de
 * escolha (`COBERTURA_DA_PERGUNTA_DE_ESCOLHA`, abaixo); a de fato ("acertou o ponto vital?") fica como veio. O caso:
 * `lib/treino/roboDaL10.test.ts`, B10f (b1) e (b2).
 */
export const COBERTURA_DA_RESPOSTA_DA_TABELA = {
  soma: pelaOpcao('estrategia'),
  dano: SEMPRE,
} satisfies Record<keyof Pick<MudancaDaResposta, 'soma' | 'dano'>, Cobertura>

/**
 * B10h ("Ficou da B10f" (f), feita no bloco 17): a marca `escolha` da Pergunta na hora (a resposta é escolha de quem usa,
 * como o "Imbuir fogo?", e não fato do golpe). Na Esperta, a resposta que troca a fórmula do dano (`dano` em
 * `respostasMudam`, o fogo do Vagn: "Espírito + 20 + 10") vale pelo dano lido com ela (`comAFormulaQueDaMais` em robo.ts);
 * a forma ligada que veta a resposta (a Ignição) continua vencendo. A Simples segue na 1ª que cabe. O caso:
 * `lib/treino/roboDoFogo.b10h.test.ts`.
 */
export const COBERTURA_DA_PERGUNTA_DE_ESCOLHA = {
  escolha: pelaOpcao('estrategia'),
} satisfies Record<keyof Pick<Extract<PerguntaNaHora, { tipo: 'opcoes' }>, 'escolha'>, Cobertura>

/**
 * B10h ("Ficou da B10f" (g)): a técnica da tabela à mão FORA do golpe (cura, apoio, Debuff, terreno, preparo). Antes só o
 * golpe mandava as respostas; a Bênção da Aira ("Quantos turnos?", "Qual físico?") ia sem elas e o host punha o selo das
 * respostas sem turnos e sem o bônus. Agora toda chamada fora do golpe vai com as padrão menos a vetada (`pedidoForaDoGolpe`
 * em robo.ts), nas duas estratégias. O caso: `lib/treino/roboDaTabelaAMao.b10h.test.ts`.
 */
export const COBERTURA_DA_TABELA_FORA_DO_GOLPE = {
  seloDasRespostas: SEMPRE,
} satisfies Record<keyof Pick<MecanicaAMao, 'seloDasRespostas'>, Cobertura>
