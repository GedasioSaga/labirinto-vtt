/** A cobertura da peça Forma (ligações, mod e status), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { CHAVE_DO_ALCANCE_DA_FORMA, CHAVE_DO_DANO_DA_FORMA } from '../../ajusteDaFicha'
import type { ModDaForma, PecaTransformacao } from '../../batalha/mecanica/pecas'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, NO_MAPA } from './base'

/**
 * L10b do laboratório (FRM; "Ficou da L10b" (1), feita na L10e): as partes novas da Transformação. O robô liga a forma pela
 * opção `formas` (`formasNoMenu`) e o motor faz o resto: o "ao ligar" e o "ao acabar" pegam quem está a N casas, então só
 * com o mapa (sem casas, ninguém entra); o Escudo soma e o "acaba quando" desliga pela regra. A forma ligada pelo gatilho
 * (a Pele do Urso, "ao ser atingido") roda o mesmo "ao ligar" pelo motor, sem a opção. Os casos do robô:
 * lib/treino/roboDaL10b.test.ts ((a) o Urso e o Escudo, (b) o Manto que explode ao acabar, (c) a Pele do Urso).
 */
export const COBERTURA_DA_FORMA_DA_PECA = {
  aoLigar: NO_MAPA,
  escudo: pelaOpcao('formas'),
  acabaQuando: pelaOpcao('formas'),
  aoAcabar: NO_MAPA,
  /**
   * Transformações (M1, D1; docs/design/transformacoes/PLANO.md): a Fadiga que tira X% de todos os atributos. O robô liga a
   * forma pela opção `formas` e o motor põe a Fadiga quando ela acaba (`desligarAForma`). O caso: roboDasTransformacoes.test.ts (a).
   */
  fadigaPorcento: pelaOpcao('formas'),
  /**
   * M2b (D1): o máximo de HP e SP cai o mesmo X% pelos turnos da Fadiga (o selo de máximo, `modsDaFadigaNosMaximos`; a ficha o
   * recebe e devolve por `maximosDaFadigaEmDia`), e o atual acima é cortado. O caso: roboDasTransformacoes.test.ts (i).
   */
  fadigaMaximos: pelaOpcao('formas'),
  /** M1 (D12): o Desfazer recusado; o robô Esperto não desfaz a forma travada pelo custo (`formaQueTiraOSpDoGolpe`). O caso: (b). */
  travada: pelaOpcao('formas'),
  /**
   * M2 (D5): sem recurso para a vez, a forma desce e paga a Parte de baixo (`parteQuePaga`, custoPorTurno.ts). O robô responde
   * "Aplicar" ao lembrete do custo da forma ligada pela opção `formas`; o motor desce e cobra. O caso: roboDasTransformacoes.test.ts (c).
   */
  semRecurso: pelaOpcao('formas'),
  /**
   * M3 (D3): o Escudo da forma pelo atributo da ficha (a Resistência da Resiliente). O robô liga a forma pela opção `formas` e
   * o motor lê o atributo ao ligar (`escudoDaFormaAoLigar`); o "acaba quando o Escudo zerar" é o de sempre. O caso: (f).
   */
  escudoDe: pelaOpcao('formas'),
  /**
   * M3 (D6): a forma que liga sozinha. O Salvar mantém a Passiva por baixo (`comAPassivaDaForma`, listaDaFicha.ts) e o motor a
   * dispara pelo gatilho de passiva de sempre, sem a opção `formas`. Os casos: (g) ("Ao ser atingido") e, na M3b-2, (k) (o
   * Despertar pela vida abaixo de 50%: o "Age fora da vez, só a técnica" da forma sai na hora, pelo motor, sem o menu). O
   * golpe fora da vez que deixa a vida abaixo de N% também liga a forma (pendência 28): lib/batalha/transformacao.m3b2.test.ts.
   */
  ligaSozinha: SEMPRE,
  /**
   * M4 (D8): a aura da forma é só aparência (o mapa do mestre e o recorte do jogador, `tokensComAsAurasDasFormas`); nada muda na conta da
   * luta. O motor a lê da forma ligada (`auraDaFormaLigada`). Os testes: lib/batalha/transformacao.m4.test.ts.
   */
  aura: MOTOR,
  /**
   * M4 (D7): quem controla. Com a forma ligada (pela opção `formas`, ou já ligada), o robô só ataca o mais perto e não apoia
   * ninguém (`lerACarta`, regra pura `alvoDoDescontrolado`). Na luta de teste o "mestre" joga como o "robô": ninguém decide
   * por ele. No controle do robô, o host ainda ataca sozinho no começo da vez (`golpeDoDescontrolado`, vez.ts). O caso: (h).
   */
  controle: pelaOpcao('formas'),
  /** M4 (D7): o aliado só é o mais perto com o mapa; sem o mapa, o descontrolado bate no primeiro do outro lado. O caso: (h). */
  atacaAliados: NO_MAPA,
} satisfies Record<keyof Pick<PecaTransformacao, 'aoLigar' | 'escudo' | 'acabaQuando' | 'aoAcabar' | 'fadigaPorcento' | 'fadigaMaximos' | 'travada' | 'semRecurso' | 'escudoDe' | 'ligaSozinha' | 'aura' | 'controle' | 'atacaAliados'>, Cobertura>

/**
 * Transformações (M2): as ligações que a peça da forma grava nos Requisitos das técnicas (ligacoes.ts; um lugar só: o
 * requisito). A técnica de cópia única do grupo ("Um destes" só com B3 de cada Parte) e a trancada enquanto a forma dura
 * (B3 com "não") são requisitos: o menu do robô (`tecnicasNoMenu`) os lê como lê qualquer requisito, com a forma ligada pela
 * opção `formas`. Casos: ligacoes.test.ts (motor e menu) e roboDasTransformacoes.test.ts (d) (a trancada não sai na vez).
 */
export const COBERTURA_DAS_LIGACOES_DA_FORMA = {
  copiaUnicaNoGrupo: pelaOpcao('formas'),
  trancaEnquantoDura: pelaOpcao('formas'),
} satisfies Record<'copiaUnicaNoGrupo' | 'trancaEnquantoDura', Cobertura>

/**
 * Transformações (M1, D2): como o atributo da forma muda. A soma é a de sempre; o multiplica vai no cartão (`Modificador.vezes`)
 * e a ficha o conta em `atributoComposto`, então o robô o vê ao ligar a forma pela opção `formas`. O caso: transformacao.m1.test.ts (D2).
 * Rodada 2 (motor-5): na Vida e no SP também (o `maximoComposto` conta o `vezes`; a chave 'vida' vira o recurso de vida do
 * sistema no Salvar). O caso de robô: roboDasTransformacoes.test.ts (l), o HP máximo de 900 a 1350.
 */
export const COBERTURA_DO_MOD_DA_FORMA = {
  soma: SEMPRE,
  multiplica: pelaOpcao('formas'),
} satisfies Record<'soma' | NonNullable<ModDaForma['modo']>, Cobertura>

/**
 * Transformações, item 35 (07/12): o que a linha "Muda" da forma aplica no golpe, fora dos atributos e dos recursos. O
 * Dano entra na conta do golpe (`partesDoDanoDaForma` em `comBonusDeDano`, lib/batalha/formula.ts), que o robô lê pela
 * ficha com a forma ligada (a opção `formas` liga). O Alcance soma nas casas acesas da arma e da técnica
 * (`alcanceDaForma` em `mudancasDoAlcanceDeQuemAge`), que só existem no mapa. Casos: roboDasTransformacoes.test.ts (m)
 * Dano +20 e (n) Alcance +2, vistos vermelhos com as duas leituras desligadas. A CA saiu por ordem do dono.
 */
export const COBERTURA_DO_STATUS_DA_FORMA = {
  dano: pelaOpcao('formas'),
  alcance: NO_MAPA,
} satisfies Record<typeof CHAVE_DO_DANO_DA_FORMA | typeof CHAVE_DO_ALCANCE_DA_FORMA, Cobertura>
