/** A cobertura dos pedidos à batalha (ação, invocação, respostas da marca e saídas da reação), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { PedidoDeAcao, PedidoDeMarca, PedidoDePassiva, PedidoDeReacao, SaidaDaReacao } from '../../batalha/combate'
import type { ComoMarca } from '../../batalha/marca'
import type { PecaInvocacao } from '../../batalha/mecanica/pecas'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, pula, NO_MAPA, TOMAR_DEPOIS_DO_DADO, SEM_TAMANHO } from './base'

// ─── Os pedidos à batalha ───────────────────────────────────────────────────

export const COBERTURA_DOS_PEDIDOS = {
  atacar: SEMPRE,
  habilidade: SEMPRE,
  concentrar: pelaOpcao('concentrar'),
  /**
   * B6: gasta o contra-ataque guardado que nenhum golpe usou (`contraDoRobo`). B7b: com o mapa, anda de verdade até onde
   * um golpe alcança quem atacou (`andarDoContra` em robo.ts; o caso: roboDoMapa.test.ts (4)). Sem o mapa, só gasta.
   */
  mover: NO_MAPA,
  /** B9b (e), B10g-2: a troca no grupo só na Esperta (`formaQueDaMais`); a forma do mestre só com os números de partida (`decidirForma`). */
  transformar: pelaOpcao('formas'),
  /** B9b (e), B10g-2: só a Esperta, quando o custo por turno da forma tiraria o SP do golpe (`desfazFormaPeloCusto`, acima). */
  destransformar: pelaOpcao('formas'),
  /**
   * LC-3 (nº 15): o "Ao acertar" do item lê a condição criada pelo catálogo da mesa (`catalogoDeCondicoes`), como a
   * técnica. B5: o robô usa o item (`pedidoDoItem`, opção `consumiveis`); a condição do acerto vem do mesmo
   * `pedidoComACondicao`, com as pilhas, a força e o ajuste. O caso: lib/treino/roboDosItens.test.ts.
   */
  item: pelaOpcao('consumiveis'),
  rolar: SEMPRE,
  rerolar: pula('rerolar com Ponto Saga: o robô não gasta Ponto Saga'),
  /** A melhor saída que o dado liberou (esquiva, metade, cheio); o contra-ataque, só com a opção `contraAtaque` (B6). */
  escolher: SEMPRE,
  /** A vaga "Fica parado", e o golpe de Overload ou Surpresa. */
  naoReagir: SEMPRE,
  passar: pula(TOMAR_DEPOIS_DO_DADO),
  /**
   * B6: a técnica de reação antes do d20 (`tecnicaDaReacao`, a escolha única). B7b: o "reagir por perto" (`por`, o Aplauso
   * da May no lugar do aliado) também, só com o mapa ligado junto (o "perto" vem da casa; o caso: roboDaReacao.test.ts (4)).
   * B9b, só a Esperta: a técnica que rola o d20 dela sai quando o dano esperado com o modificador da ficha é menor que o do
   * d20 puro (`rolarValeMais`), e a técnica de SP não sai quando tiraria o SP do golpe que derruba alguém na próxima vez
   * (`spLivreDaVaga` em robo.ts). Os casos: lib/treino/roboEsperto.sobras.test.ts (2) e (3).
   */
  tecnica: pelaOpcao('reacoes'),
  semDano: pula('passar sem dano: é decisão do mestre na mesa, a luta de teste não tem mestre'),
  /** O "Ativar" da passiva pronta; o lembrete, abaixo. */
  passiva: pelaOpcao('passivas'),
  /** A Preparação e o "Ativar" pela opção `passivas`; o "a cada turno" e o "Tentar sair" sempre. */
  lembrete: SEMPRE,
  /** O conserto da B3: a luta automática também responde (como, abaixo em `COBERTURA_DAS_RESPOSTAS_DA_MARCA`). */
  marcar: pelaOpcao('marca'),
} satisfies Record<PedidoDeAcao['tipo'] | PedidoDeReacao['tipo'] | PedidoDePassiva['tipo'] | PedidoDeMarca['tipo'], Cobertura>

/**
 * L2 (laboratório §3.1): cada opção da peça Invocação. A opção `invocacao` liga a invocação inteira (`COBERTURA_DAS_PECAS`);
 * aqui, o que o robô decide (o Ultra primeiro, o desvio sozinho; a concentração e a carga que a opção pede, ele concentra
 * até ela, `concentrarParaInvocar`) e o que o motor faz sozinho quando ele invoca. Do outro lado, o robô bate no invocado
 * inimigo que cai em até 2 golpes (`invocadoQueCaiLogo`, em `robo.ts`): o invocado cai e o dono invoca de novo.
 */
export const COBERTURA_DA_INVOCACAO = {
  nome: MOTOR,
  vida: MOTOR,
  dano: MOTOR,
  casas: pula('casas da invocação: o robô põe o invocado na casa livre mais perto do dono, sem medir as casas da peça'),
  max: MOTOR,
  concentracao: pelaOpcao('invocacao'),
  ultra: pelaOpcao('invocacao'),
  carga: pelaOpcao('invocacao'),
  imagem: MOTOR,
  tamanho: pula(SEM_TAMANHO),
  porUso: MOTOR,
  gastaCarga: MOTOR,
  reage: pelaOpcao('invocacao'),
  aoNascer: MOTOR,
  someComODono: MOTOR,
  ultraForca: MOTOR,
  ultraNome: MOTOR,
  ultraImagem: MOTOR,
  ultraTamanho: pula(SEM_TAMANHO),
  ultraTiraComuns: MOTOR,
  ultraGastaCarga: MOTOR,
  /**
   * O molde nasce no Colocar do motor (`moldeDaPendencia`). A cópia de quem invoca vale na luta de teste; G1: o NPC do
   * bestiário também, porque a montagem leva junto, sem vaga, o NPC que uma peça cita (`comOsMoldesDoBestiario`). O
   * desvio com o atributo do molde (`reage.atributo`) sai da ficha do molde no Colocar, e o robô reage com ele.
   */
  molde: pelaOpcao('invocacao'),
  /** As técnicas que ficam no invocado; o robô do bando as usa pelo menu do membro (`golpesDoBando`, `golpesDoRobo`). */
  tecnicas: pelaOpcao('invocacao'),
  /** Sem mestre nem jogador, o robô joga o bando do lado do dono, quem quer que comande (§3.2). */
  comanda: pelaOpcao('invocacao'),
  /** O Colocar do robô já é a casa livre mais perto do dono (`casaParaOInvocado`): o "colado" de sempre na luta de teste. */
  nasce: pelaOpcao('invocacao'),
  /**
   * O motor tira o invocado no começo da vez do dono (N vezes) e quando a técnica mantida para (enquanto ligada). M3 (D4):
   * "enquanto a forma" sai quando a forma desliga (`desligarAForma` tira todos; `tempoDoInvocadoAcabou` é a rede de segurança).
   */
  dura: MOTOR,
  /**
   * Transformações (M3, D4): cada ataque do dono com a forma ligada chama um (até o máximo); o motor cria a pendência no golpe
   * (`chamarInvocadoPeloAtaque`) e o robô a põe no mapa pela opção `formas` (só as "enquanto a forma"); a mesa do treino só
   * cria invocado com a opção `invocacao`. O caso: roboDasTransformacoes.test.ts (e), A Caçada com 3 Lobos.
   */
  porAtaque: pelaOpcao('invocacao'),
  /**
   * Transformações (M3b, D4): o Golpe da ficha temporária nasce no 1º dano (o Colocar do motor) e o 1º golpe dele o troca
   * para o `dano` (`primeiroGolpeDoInvocado`, no fim do golpe). O robô do bando usa o Golpe da ficha, então o número muda
   * sozinho; a mesa do treino só cria invocado com a opção `invocacao`. O caso: roboDasTransformacoes.test.ts (j).
   */
  primeiroDano: pelaOpcao('invocacao'),
} satisfies Record<Exclude<keyof PecaInvocacao, 'tipo'>, Cobertura>

/** As respostas ao "Marcar o alvo?" (`COMO_MARCA`), na ordem em que o robô tenta (`RESPOSTAS_DA_MARCA` em robo.ts). */
export const COBERTURA_DAS_RESPOSTAS_DA_MARCA = {
  /** O d20 do motor contra a CD da passiva. */
  teste: pelaOpcao('marca'),
  /** O "Marcar" da passiva sem custo, e o teste sem CD (o "rolei fora"), que o robô dá por passado: o teto de cima. */
  passou: pelaOpcao('marca'),
  sp: pelaOpcao('marca'),
  falhou: pula('teste rolado fora que falhou: sem CD o robô dá o teste por passado (desligue a marca para ver a passiva sem ela)'),
  /** Quando nada vale (SP curto, alvo já marcado), e sempre com a opção `marca` desligada. */
  agoraNao: SEMPRE,
} satisfies Record<ComoMarca, Cobertura>

/** B6: as saídas da reação (`SaidaDaReacao`): a que o robô escolhe depois do d20 (`escolher`) e as que o motor dá sozinho. */
export const COBERTURA_DAS_SAIDAS_DA_REACAO = {
  /** O 1 natural: o motor manda, nenhuma saída o tira. */
  critico: MOTOR,
  cheio: SEMPRE,
  metade: SEMPRE,
  esquiva: SEMPRE,
  /** Com o 20: quando o melhor golpe dele vale mais que a metade do dano que a esquiva evitaria (`contraVale`), e o guardado vira golpe. */
  contra: pelaOpcao('contraAtaque'),
  /** O "Fica parado" (a vaga do Judge), e o golpe de Overload ou Surpresa sem técnica que valha contra ele. */
  naoReagiu: SEMPRE,
  passou: pula(TOMAR_DEPOIS_DO_DADO),
  /** O golpe que não deixa reagir (o Buff, o de Overload contra quem não tem a técnica, o reviver no caído, L6d): o motor resolve. */
  semReacao: MOTOR,
} satisfies Record<SaidaDaReacao, Cobertura>
