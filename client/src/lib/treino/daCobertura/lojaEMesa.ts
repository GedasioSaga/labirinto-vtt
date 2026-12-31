/** A cobertura das funções da store da batalha e das capacidades da mesa (andar, mover, muralha, salto, armadilha e o Achar), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { BatalhaState } from '../../../stores/batalha/tipos'
import type { JogoDaAtmosfera } from '../../../types/mapa/atmosfera'
import type { AreaDeRaios } from '../../../types/mapa/raiosNaArea'
import type { ArmadilhaDaZona, JeitoDoMover, MoverDaMecanica, SaltoDoGolpe, ZonaDaMecanica } from '../../batalha/mecanica/modelo'
import type { PecaGatilho, QuandoOGatilhoDispara } from '../../batalha/mecanica/pecas'
import type { MesaDaBatalha } from '../../batalha/mesa'
import type { BotaoDoAjuste } from '../balanceadorComum'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, pula, NO_MAPA, SO_O_MESTRE_DESISTE, DO_MESTRE, FORMA_DO_MESTRE, SO_DA_AVENTURA } from './base'

// ─── As funções da store da batalha e as capacidades da mesa ────────────────

/**
 * B7c: para onde o robô anda na vez, com o mapa (`vezDoRobo` em robo.ts). Até o inimigo (B7a, `andarDaVez`; caso (1) do
 * roboDoMapa.test.ts); até o aliado do apoio (B7c (b), `andarDoApoio`: o reviver, a cura e a ajuda de alvo escolhido
 * que alcança andando nesta vez vêm antes do inimigo; caso (6)); perto do colega que a Guarda dele protege (B7c (b2),
 * `guardadosDaVez`: a Guarda de 1 casa só vale colada, então quem pôs só anda para casas a até N do guardado e, longe
 * dele, volta antes de tudo; caso (7)).
 */
export const COBERTURA_DO_ANDAR = {
  ateOInimigo: NO_MAPA,
  ateOAliado: NO_MAPA,
  pertoDoGuardado: NO_MAPA,
  /**
   * B7d (c): a ficha sem rank de Agilidade (o sistema sem o atributo ou sem a tabela) anda pelo teto do robô,
   * `CASAS_SEM_LIMITE` casas por vez; o balanço marca a vaga (`andouSemLimite`) e a tela do resultado avisa. Caso (10).
   */
  semLimite: NO_MAPA,
  /**
   * L8d ("Ficou da L8b" (b)): quem entra andando na zona com pega COM teste testa (o `somarCaminho` chama o `recalcularAuras`
   * quando há zona que testa, `zonaTestaQuemEntra`), uma vez por entrada. O robô não desvia dela (só da armadilha que vê). Caso (13b).
   */
  naZonaComTeste: NO_MAPA,
  /**
   * Bloco 18 (o robô parado no mapa): com a opção `contornar`, quando nenhuma casa do limite fica mais perto do alvo na
   * conta do xadrez, o andar vai pela distância a pé, dando a volta nas ocupadas (`destinoDoAndar` em movimentoDoRobo.ts),
   * e a casa de quem caiu não tapa o andar do robô (`ocupadaNoAndar`, `mesa.andar` com `pisavel`). Caso:
   * roboParadoNoMapa.test.ts (o Bastião contra 6 Presas fracas, que empatava no teto).
   */
  daAVolta: pelaOpcao('contornar'),
} satisfies Record<'ateOInimigo' | 'ateOAliado' | 'pertoDoGuardado' | 'semLimite' | 'naZonaComTeste' | 'daAVolta', Cobertura>

/**
 * L7 do laboratório (MOV): os jeitos do Mover (`JEITOS_DO_MOVER`). Com o mapa, o motor move pela casa livre da mesa: o golpe
 * que puxa, empurra, anda, recua ou puxa para o centro (o Vórtice, a área com centro) sai como golpe do robô. A casa
 * escolhida (o salto) o robô decide: sem golpe que alcance da casa de agora, salta para a casa livre mais perto do alvo de
 * onde o melhor golpe alcança (`saltoDaVez` em robo.ts; o caso: lib/treino/roboDoMapa.test.ts (8)). A troca de lugar e o
 * Mover em aliado (o Resgate) só movem: sem dano, cura, Buff nem Debuff, o robô ainda não sabe quando usar (o motor:
 * components/arena/arenaComoMesa.test.ts, L7).
 */
export const COBERTURA_DO_MOVER = {
  puxa: NO_MAPA,
  empurra: NO_MAPA,
  anda: NO_MAPA,
  recua: NO_MAPA,
  centro: NO_MAPA,
  casa: NO_MAPA,
  /** B10: a Esperta com o mapa troca de lugar com o aliado ferido colado num inimigo (`quemTrocar` em roboDoTerreno.ts). Caso: roboDoMapa.test.ts (14). */
  troca: pelaOpcao('estrategia'),
  /** B10: a Esperta com o mapa puxa o aliado caído ou abaixo da metade para longe de quem o cerca (`quemResgatar`). Caso: roboDoMapa.test.ts (15). */
  emAliado: pelaOpcao('estrategia'),
} satisfies Record<JeitoDoMover, Cobertura>

/**
 * B10i ("Ficou da B10-robô" (e)): a troca e o Resgate conferem a casa de chegada do aliado. Na troca, a casa de quem usa
 * (com o tamanho do aliado); no Resgate, o caminho do puxão do motor (`chegadaDoPuxao` em roboDoTerreno.ts). Colada em
 * inimigo, a técnica não sai nele. Caso: roboDoTerreno.b10i.test.ts (3).
 */
export const COBERTURA_DA_CHEGADA_DO_MOVER = {
  troca: pelaOpcao('estrategia'),
  emAliado: pelaOpcao('estrategia'),
} satisfies Record<Extract<JeitoDoMover, 'troca' | 'emAliado'>, Cobertura>

/**
 * Linha 17 do laboratório (B10i): a condição que sangra (Sangrando, Queimando) conta no dano da técnica que a pôs, no
 * "dano por técnica" do balanceador (`ContadorDaVaga.danoPorUso`). O selo não guarda quem o pôs: o contador anota o golpe
 * em que ele nasceu ou renovou (`anotarQuemPos` em lutaAutomatica.ts) e soma nele o Aplicar do lembrete. Caso: (4).
 */
export const COBERTURA_DO_DANO_DA_CONDICAO = {
  naTecnicaQueAPos: SEMPRE,
} satisfies Record<'naTecnicaQueAPos', Cobertura>

/**
 * L7f do laboratório (MOV): o "há metal ali?" da casa escolhida (`MoverDaMecanica.metal`, o Passo de Tração do kit). Com o
 * mapa, o robô escolhe a casa livre colada no inimigo (a mesma conta do salto, `saltoDaVez`) e o host recusa a casa sem uma
 * ficha Polarizada ou Metálica nela ou colada nela (`motivoDoMetal` em lib/batalha/golpe.ts); recusado, o robô segue para o
 * próximo lance. O caso: lib/treino/roboDoMapa.test.ts (21). L7h (fila nº 14e (b)): o objeto Metálico do mapa (a grade de
 * ferro, `casasDeMetal` da mesa) também conta; recusada a casa colada no inimigo, o robô tenta a casa livre colada no objeto
 * de onde o melhor golpe alcança. O caso: roboDoMapa.test.ts (24).
 */
export const COBERTURA_DO_METAL = {
  metal: NO_MAPA,
} satisfies Record<Extract<keyof MoverDaMecanica, 'metal'>, Cobertura>

/**
 * L7 do laboratório (MUR): a Muralha (a zona cujas casas viram parede, `ZonaDaMecanica.bloqueia`). Com o mapa, o motor faz
 * das casas dela parede no deslocamento (`passoComAMuralha`) e, a "passagem e visão", na mira do host (`mapaComAMuralha`);
 * o robô (o aviso da B7) não para nelas, dá a volta ao andar e só vai à casa do outro lado se o caminho couber no limite
 * (`mapaDaVista.ocupada` e `paredes` em lutaAutomatica.ts, `casasNoLimite` em movimentoDoRobo.ts), e não mira através da que
 * tapa a visão (o `alcance` da vista). O caso: lib/treino/roboDoMapa.test.ts (9). B10: a Esperta com o mapa ergue a Muralha
 * entre quem usa e o inimigo de alcance curto mais perto (`ladoDaMuralha` em roboDoTerreno.ts), linha `ergue`; caso (16).
 */
export const COBERTURA_DA_MURALHA = {
  passagem: NO_MAPA,
  visao: NO_MAPA,
  ergue: pelaOpcao('estrategia'),
  /** B10i ("Ficou da B10-robô" (c)): a Muralha "num ponto" (sem direção) sai no centro que mais corta o caminho (`pontoDaMuralha`). Caso: roboDoTerreno.b10i.test.ts (2). */
  ergueNumPonto: pelaOpcao('estrategia'),
} satisfies Record<NonNullable<ZonaDaMecanica['bloqueia']> | 'ergue' | 'ergueNumPonto', Cobertura>

/**
 * L7 do laboratório (PER): o "perto" do Dispara sozinha (o inimigo que, andando, chega a até N casas do dono ou foge de perto
 * dele) e o "1 vez por rodada" do gatilho. Com o mapa, o motor confere o caminho de quem andou (`pertoDoAndar` no núcleo,
 * chamado por `somarCaminho`, o mesmo nas 3 mesas) e dá a ação guardada do "Age fora da vez", que o robô usa como o
 * contra-ataque (a opção `contraAtaque`), sem conferir o alcance em quem fugiu (`ContraAtaque.oportunidade`: o golpe o
 * alcança da casa de onde ele saiu). Sem o mapa ninguém está perto de ninguém e nada dispara. O caso: lib/treino/roboDoMapa.test.ts (11).
 */
export const COBERTURA_DO_PERTO = {
  inimigoEntra: NO_MAPA,
  inimigoSai: NO_MAPA,
  umaPorRodada: MOTOR,
} satisfies Record<Extract<QuandoOGatilhoDispara, 'inimigoEntra' | 'inimigoSai'> | Extract<PecaGatilho['vezes'], 'umaPorRodada'>, Cobertura>

/**
 * L8 do laboratório (SAL): o 2º golpe que salta (o Ricochete). Com o mapa, o motor leva cada salto ao inimigo mais perto do
 * último alvo, a até N casas e à vista dele (`alvosDosSaltos` em lib/batalha/salto.ts, chamado por `lancarGolpe`), com a
 * reação do alvo novo; o robô só escolhe a técnica e o 1º alvo, como sempre. Sem o mapa não há para onde saltar. O "para se
 * errar" é do motor: a reação de quem leva o golpe decide o erro (`semOsSaltosParados` na store). O caso:
 * lib/treino/roboDoMapa.test.ts (12).
 * L8c: o "quem usa escolhe" (`escolhe`): na Simples o pedido do robô vai sem `saltos` e o motor salta para o mais perto,
 * como sem a opção. B10b ("Ficou da L8c" (d)): a Esperta com o mapa manda os `saltos` que rendem mais que os do motor (mais
 * inimigos derrubados, depois mais dano que conta; `saltosQueRendem` em roboDoTerreno.ts); rende igual, vai sem eles. Os
 * casos: lib/treino/roboDoMapa.test.ts (12b) (rende igual, sem `saltos`) e (19) (o salto no que cai).
 * L8f ("Ficou da L8e" (d) do laboratório): o item que salta com `escolhe` é a mesma peça e a mesma linha (o inventário a lê
 * das peças do item): a Esperta manda os mesmos `saltos` no pedido `item` (`pedidoComOsSaltos`). O caso: (22). B10g ("Ficou
 * da B10f" (h)): o 1º alvo do item também é escolhido pelos saltos (`temSalto` lê os itens); o caso:
 * `roboDoMapa.itemQueSalta.test.ts`.
 */
export const COBERTURA_DO_SALTO = {
  salta: NO_MAPA,
  paraSeErrar: MOTOR,
  escolhe: pelaOpcao('estrategia'),
} satisfies Record<'salta' | Extract<keyof SaltoDoGolpe, 'paraSeErrar' | 'escolhe'>, Cobertura>

/**
 * L8 do laboratório (ARM): a armadilha da zona (a Runa Explosiva da Lyra). Com o mapa, o motor a dispara em quem ela pega e
 * entra nela, já está nela quando nasce ou começa a vez nela (`testesNasZonas` no núcleo, com o dano da técnica de quem pôs,
 * o teste para a metade e os disparos que faltam). O robô não para na armadilha que vê e que o pega (`casasDasArmadilhasQueEvita`,
 * pela `ocupada` do mapa do robô em lutaAutomatica.ts); a escondida dos outros ele não vê e pisa. Sem o mapa a zona não nasce.
 * O caso: lib/treino/roboDoMapa.test.ts (13). B10 (`poe`): a Esperta, sem golpe que alcance daqui, põe a armadilha na 1ª casa
 * do caminho do inimigo mais perto até ela (`casaDaArmadilha` em roboDoTerreno.ts); caso (18). A Simples solta onde a área cai.
 */
export const COBERTURA_DA_ARMADILHA = {
  dispara: NO_MAPA,
  evita: NO_MAPA,
  metade: MOTOR,
  disparos: MOTOR,
  escondida: NO_MAPA,
  poe: pelaOpcao('estrategia'),
  /**
   * B10i ("Ficou da B10-robô" (b)): com a opção, a armadilha à vista deixa de ser parede: sem golpe que saia sem pisar e com
   * vida para o disparo, o robô pisa nela (`vezPisando` em lutaAutomatica.ts). Caso: roboDoTerreno.b10i.test.ts (1).
   */
  pisa: pelaOpcao('pisaNaArmadilha'),
} satisfies Record<'dispara' | 'evita' | 'metade' | Extract<keyof ArmadilhaDaZona, 'disparos' | 'escondida'> | 'poe' | 'pisa', Cobertura>

/** Uma função da store da batalha (`BatalhaState`): o que a tela, o mestre, a regra ou o robô chamam. */
export type AcaoDaLoja = { [K in keyof BatalhaState]: BatalhaState[K] extends (...args: never[]) => unknown ? K : never }[keyof BatalhaState]

export const COBERTURA_DAS_ACOES_DA_LOJA = {
  /** A luta automática liga a batalha (`comecarLuta`). */
  ligar: SEMPRE,
  desligar: pula('desligar a batalha: a luta de teste acaba pelo próprio fim (vitória ou teto)'),
  zerarCaminhos: pula(DO_MESTRE),
  /** B7: o andar do robô soma o caminho no Mov da vez (`andarNaMesa` em lutaAutomatica.ts). */
  somarCaminho: NO_MAPA,
  /** L7d (m): o arrastado anda até colar em quem segura no mapa da aventura; o andar do robô leva o dele junto (`andarNaMesa`), como a Arena. */
  arrastarOsAgarrados: pula('o agarrado que vai junto no mapa da aventura: o andar do robô já leva o arrastado dele (andarNaMesa)'),
  ligada: MOTOR,
  reset: pula('zerar a store inteira: só o app, ao trocar de aventura'),
  retomar: pula('retomar a batalha salva: a luta de teste volta pela luta gravada dela'),
  encerrarSalva: pula(SO_DA_AVENTURA),
  esquecerCenas: pula(SO_DA_AVENTURA),
  passarVez: SEMPRE,
  espelharPastilhas: MOTOR,
  recalcularAuras: MOTOR,
  /** O robô tenta e a regra recusa o que não vale. */
  motivoDoAgir: MOTOR,
  /**
   * W1c (d): o motivo da reação recusada, só leitura, pela mesma porta que o `reagir` confere (`portaDaReacaoComTecnica`
   * em stores/batalha/golpe.ts). Não é mecânica nova: o robô reage pelo `reagir`, e o duelo do site lê o motivo dele.
   */
  motivoDoReagir: MOTOR,
  alcanceDaMira: pula('a mira desenhada na tela: o robô não desenha; com o mapa ele mede o alcance pela mesma conta das casas'),
  darVez: pula(DO_MESTRE),
  moverCarta: pula(DO_MESTRE),
  ordenarPelaAgilidade: pula(DO_MESTRE),
  trocarDesempate: pula(DO_MESTRE),
  incluirCombatente: pula(DO_MESTRE),
  tirarCombatente: pula(DO_MESTRE),
  adicionarCartaExtra: pula(DO_MESTRE),
  removerCarta: pula(DO_MESTRE),
  definirRegras: pula('regras do campo da cena: a luta de teste não tem cena'),
  normalizarCena: MOTOR,
  trocarEquipe: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  revelar: pula('revelar técnica oculta: a luta de teste não esconde nada de ninguém'),
  registrarAjuste: MOTOR,
  desfazer: pula('desfazer: a luta de teste não volta atrás'),
  agir: SEMPRE,
  reagir: SEMPRE,
  /** 30/12: o dano da queda do veículo no ar da cena aberta, em todos, antes da 1ª vez (`quedaNaLuta.ts`). */
  darDano: pelaOpcao('quedaDoVeiculo'),
  darAcoesExtras: pula(DO_MESTRE),
  escolherArmas: pula('escolher as armas da luta: o robô usa as equipadas'),
  zerarCarga: pula(DO_MESTRE),
  /**
   * N1 da troca com NPC (02/12): a regra passou a recusar só quem está NAQUELA batalha, do outro lado
   * (stores/batalha/darNaBatalha.test.ts). Não muda o robô: ele nunca dá item a ninguém na luta de teste
   * (roboDosItens.ts só usa o item na própria vez), e dar não gasta ação; a regra é do "Dar a…" do mestre e do jogador.
   */
  motivoDoDarNaLuta: MOTOR,
  recebeuNaLuta: MOTOR,
  /** Itens refeitos, E6a: o robô não troca de bala; o pente zerado recarrega sozinho com a mesma (`recargaDepoisDoTiro`). */
  /** 25/12: o tiro do canhão da cena aberta gasta a Simples na vez de quem atira (`canhaoNaLuta.ts`). */
  tiroDeCanhao: pelaOpcao('canhao'),
  recarregar: pula('recarregar ou trocar a bala à mão: o robô usa a recarga sozinha do pente zerado'),
  trocarPerfurante: pula('trocar o Perfurante do golpe: o robô manda o da ficha'),
  moverJudge: pula('o Judge da Arena: a luta de teste não tem Judge na grade'),
  porSelo: pula('pôr selo à mão: o robô nunca põe selo por conta própria'),
  editarSelo: pula(DO_MESTRE),
  tirarSelo: pula(DO_MESTRE),
  tirarSelosPeloUso: pula('usar o item fora da batalha: a luta de teste só usa item dentro dela'),
  renomearSelos: pula('renomear condições: só o catálogo do mestre'),
  selosComARegraDeAntes: pula('editar condições: só o catálogo do mestre'),
  atualizarSelosDaCondicao: pula('editar condições: só o catálogo do mestre'),
  passiva: SEMPRE,
  evoluir: pula('evoluir: o custo é digitado na tela, o robô não evolui'),
  motivoDoEvoluir: MOTOR,
  invocar: pelaOpcao('invocacao'),
  colocarInvocado: pelaOpcao('invocacao'),
  cancelarInvocacao: pula(SO_O_MESTRE_DESISTE),
  /**
   * B9b (e), B10g-2 (decisão 9): a forma do mestre com os números de partida (os modificadores que o cartão guarda) liga na
   * luta sem mestre com eles (`decisoesDasFormasDoMestre` em robo.ts, na luta de teste e na do site); sem eles, o robô não a
   * pede. Na Arena, quem decide é o mestre. O caso: `roboDasFormas.b10g.test.ts` (e2).
   */
  decidirForma: pelaOpcao('formas'),
  cancelarForma: pula(FORMA_DO_MESTRE),
  agirComInvocado: pelaOpcao('invocacao'),
  /** B8: antes da 1ª vez, cada dono leva a escolha de sempre da ficha (`levarOsCompanions` em lutaAutomatica.ts). */
  escolherCompanions: pelaOpcao('companions'),
  marcar: pelaOpcao('marca'),
  ajustar: pula(DO_MESTRE),
  contador: pula('contador manual: quem joga o mexe na mesa, o robô não'),
  ajuda: pula('pedir ajuda ao aliado: no treino fica "Só na mesa"'),
  responderQueda: pelaOpcao('queda'),
  vencerAjudas: MOTOR,
} satisfies Record<AcaoDaLoja, Cobertura>

/** O que a mesa da batalha oferece (`MesaDaBatalha`); a do teste (`mesaEmMemoria.ts`) oferece só as obrigatórias. */
export const COBERTURA_DA_MESA = {
  personagens: MOTOR,
  sistema: MOTOR,
  equipes: MOTOR,
  ajustarPersonagem: MOTOR,
  trocarEquipe: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  salvarEquipes: pula('trocar de equipe: as equipes da luta de teste são fixas'),
  criarInvocado: pelaOpcao('invocacao'),
  tirarInvocado: pelaOpcao('invocacao'),
  limparInvocados: pelaOpcao('invocacao'),
  /** O "nasce colado" sem mapa: o robô põe cada pendência na casa livre mais perto do dono (`casaParaOInvocado`). */
  casaAoLadoDoDono: pula('casa colada no dono pelo mapa do app: a luta de teste põe o invocado na casa livre mais perto do dono (`casaParaOInvocado`), que é o mesmo "colado"'),
  fotoDoInvocado: pula('foto do invocado no token: a luta de teste não desenha token (a foto não muda a luta)'),
  /** B8: o companion nasce como vaga (`a1c1`) na casa livre mais perto do dono (`criarMesaEmMemoria` com `comCompanions`). */
  porCompanionsAoLado: pelaOpcao('companions'),
  tirarTokensDosCompanions: pula('tirar os companions no fim da batalha: a luta de teste não desliga a batalha, acaba pelo próprio fim (vitória ou teto)'),
  posicaoDoToken: NO_MAPA,
  mapaDoAlcance: NO_MAPA,
  /**
   * L7h do laboratório (fila nº 14e (b)): os objetos Metálicos do mapa no "há metal ali?". A luta de teste os tem pela grade
   * de ferro da luta gravada (`LutaGravada.metal`, as casas de metal da mesa); o robô do Passo de Tração tenta também a casa
   * colada no objeto (`saltoDaVez` em robo.ts). Caso: roboDoMapa.test.ts (24).
   */
  casasDeMetal: NO_MAPA,
  naLuz: pula('luz e escuridão: a luta de teste não tem luz'),
  /** Mecânica 7: a chuva de fogo da cena aberta, com o dano dela no pedido (`OpcoesDoRobo.danoDoCeu`); a arena é a céu aberto. O raio do mestre cai pela mesma porta (`COBERTURA_DO_RAIO_DA_ATMOSFERA`). */
  danoDoCeu: pelaOpcao('chuvaDeFogo'),
  /** 31/12/2026: a lava que fere da cena aberta, um por rodada em média (`lavaDaLuta` em `ceuDaLuta.ts`). */
  danoDaLava: pelaOpcao('lava'),
  /** B26: com "Passivas e lembretes" desligada, o motor não deixa valer a que dispara sozinha (o "Anula o dano"). */
  semPassivasQueDisparam: pelaOpcao('passivas'),
  /** B26: o aviso que `lutaContada` ouve para contar a passiva que disparou; não muda a luta. */
  passivaDisparou: MOTOR,
  /** Sem mapa, a condição é selo da batalha, que conta o prazo sozinho: nada se perde. */
  fichaDaCena: MOTOR,
  fichasDaCena: MOTOR,
  mudarFichaDaCena: MOTOR,
  /** Sem mapa, a mochila que manda é a da ficha. */
  mochilaDoBoneco: MOTOR,
  gravarMochilaDoBoneco: MOTOR,
  /** Ausente: a condição do acerto vira selo da batalha (o treino não deixa marca na ficha). */
  condicoesCriadas: MOTOR,
  /** B4: o catálogo que o pedido do balanceador leva; desligada (ou sem catálogo), a condição criada vale só pelo nome. */
  catalogoDeCondicoes: pelaOpcao('condicoesDoMestre'),
  empurrarToken: NO_MAPA,
  deslocarToken: NO_MAPA,
  /** 28/12: só o pedido que vem da tela de uma jogadora pergunta (`motivoDaCasaDela`); o robô pede com o mapa inteiro, como o mestre. */
  soNaTelaDela: pula('a casa conferida pela tela da jogadora: a luta de teste não tem névoa nem tela de jogadora, e o robô joga com o mapa inteiro'),
  voltarEmpurrao: NO_MAPA,
  nuvemDoFrasco: pula('a nuvem do frasco de gás: é só desenho no mapa, e quem o golpe pegou já conta'),
} satisfies Record<keyof MesaDaBatalha, Cobertura>

/** 31/12/2026: o raio da atmosfera que o mestre solta com o dano ligado, uma vez por rodada em média, num combatente sorteado (`ceuDaLuta.ts`). O do relógio nunca fere. */
export const COBERTURA_DO_RAIO_DA_ATMOSFERA = {
  raioFere: pelaOpcao('raio'),
} satisfies Record<keyof Pick<JogoDaAtmosfera, 'raioFere'>, Cobertura>

/** 31/12/2026: a área em que fica caindo raio, com o dano ligado: um por rodada em média, com o sorteio dela (`ceuDaLuta.ts`). */
export const COBERTURA_DOS_RAIOS_NA_AREA = {
  fere: pelaOpcao('raiosNaArea'),
} satisfies Record<keyof Pick<AreaDeRaios, 'fere'>, Cobertura>

/**
 * Pedido de 30/11/2026 (P4, etapa AGR do laboratório): os botões do "Achar os números" (`BOTOES_DO_AJUSTE`). Cada um escala
 * números da ficha do inimigo numa cópia, e o robô luta de novo com ela: sempre, sem opção. O "Técnicas" escala o dano e o
 * custo de SP das técnicas montadas; não escala a técnica só de texto, o dano em "% da vida do alvo", o "soma +N" do
 * multiplicador extra nem o custo de HP (B9 do plano do balanceador, "Do pedido de 30/11, P4"). O caso do robô:
 * lib/treino/balanceadorTecnicas.test.ts (o Brutamontes de golpe fixo que só o Técnicas leva a 60% de vitória).
 */
export const COBERTURA_DOS_BOTOES_DO_ACHAR = {
  hp: SEMPRE,
  escudo: SEMPRE,
  dano: SEMPRE,
  atributos: SEMPRE,
  tecnicas: SEMPRE,
} satisfies Record<BotaoDoAjuste, Cobertura>
