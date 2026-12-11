/** As leituras da Esperta (o robô que escolhe pela conta) e a cobertura delas, tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import { type Cobertura, SEMPRE, pelaOpcao } from './base'

/**
 * B10b do balanceador (o que o laboratório mandou, "Ficou da L9" do plano do laboratório): as leituras da ficha que a
 * Estratégia Esperta faz antes de escolher o golpe e o preparo. Não são peça nem opção de peça (a regra já as aplica no host);
 * a linha diz se o robô as olha ao escolher.
 */
export type LeituraDaEsperta =
  | 'requisitosNoMenu'
  | 'condicaoComoAStorePoe'
  | 'escudoQueSobra'
  | 'pagaVidaNoUmDestes'
  | 'posturaQueLibera'
  | 'preparoPeloGasto'
  | 'escudoEmQuemOInimigoMira'
  | 'saltoPeloQueRende'
  | 'escudoComoOMotor'
  | 'saltoNaOrdemDasCartas'
  | 'formaQueDaMais'
  | 'desfazFormaPeloCusto'
  | 'gastoNaHoraNoAbate'
  | 'abateNoPrincipal'
  | 'soSeNoAlvo'
  | 'apoioEmSiPeloGasto'

export const COBERTURA_DAS_LEITURAS_DA_ESPERTA = {
  /**
   * L9 (e): o requisito para usar que falta agora (como o menu do jogador o apaga, `barradoNoMenu` em robo.ts): o golpe
   * barrado vai depois dos que saem e não conta no abate. O caso: `roboEsperto.l9.test.ts`, B10b (e).
   */
  requisitosNoMenu: pelaOpcao('estrategia'),
  /**
   * L9 (d): o papel Debuff pelas peças lê a condição como a store a põe (`seloDaPeca` e `pedidoComACondicao` em
   * `soPoeNegativaNoInimigo`): a criada na técnica positiva sem natureza não vira Debuff. O caso: `roboEsperto.l9.test.ts`,
   * B10b (d).
   */
  condicaoComoAStorePoe: pelaOpcao('estrategia'),
  /**
   * L9 (f): a cura pelo recurso Escudo vai no aliado com o Escudo abaixo do que ela dá (`semEscudo` com o `quanto`), não só
   * no de 0 (1 de Escudo contava como "com Escudo"). Quem o inimigo mira de fato: `escudoEmQuemOInimigoMira` (B10e). O caso:
   * `roboEsperto.l9.test.ts`, B10b (f).
   */
  escudoQueSobra: pelaOpcao('estrategia'),
  /**
   * L9 (c), B10c: o "paga vida" dentro de um "Um destes" em que toda opção paga vida soma a menor no custo que derruba
   * (`hpQueATecnicaCusta` em robo.ts); o "% do máximo ao usar" já vinha no custo do menu. Vale nas duas estratégias, como o
   * resto do custo que derruba. O caso: `roboEsperto.l9.test.ts`, (c).
   */
  pagaVidaNoUmDestes: SEMPRE,
  /**
   * L9 (b), B10c: a postura (o golpe no inimigo cujo selo vai em quem usa, `em: 'quemUsa'`, com o nome que o golpe barrado
   * pede) vai na frente dos outros golpes (`comAPosturaNaFrente` em robo.ts). O caso: `roboEsperto.l9.test.ts`, (b).
   */
  posturaQueLibera: pelaOpcao('estrategia'),
  /**
   * L9 (a), B10e: o acumulador do golpe barrado que sobe "a cada N SP gastos" ou "ao gastar a reação": o golpe que sai e
   * gasta o SP que falta (o mais barato; nenhum gasta tudo, o que mais gasta) ou que pede a reação livre vai na frente
   * (`comOGastoNaFrente` e `comAReacaoGastaNaFrente` em robo.ts). As outras subidas (acerta, apanha, esquiva, derruba, começo
   * da vez) não pedem preparo: as de golpe já sobem batendo e as do inimigo não dependem de quem usa. O caso:
   * `roboEsperto.l9.test.ts`, B10e (a).
   */
  preparoPeloGasto: pelaOpcao('estrategia'),
  /**
   * L9 (f), a outra metade, B10e: a cura pelo recurso Escudo vai primeiro em quem o inimigo mira de fato: o que o provocou
   * ("Só mira quem pôs", `primeiroOsMirados` em robo.ts); sem provocação, o mais ferido, que é o alvo que o app sugere ao
   * inimigo. O caso: `roboEsperto.l9.test.ts`, B10e (b).
   */
  escudoEmQuemOInimigoMira: pelaOpcao('estrategia'),
  /**
   * B10e ("Ficou da B10c" (c) e "Ficou da B10-robô" (d)), com o mapa: o 1º alvo pelos saltos (`alvoPelosSaltos`) soma o que
   * os saltos rendem pelo peso da Esperta em cada um (o "toma 0" e o que passa da vida não contam) e, com "quem usa
   * escolhe", pela cadeia que ela manda (`valorDosSaltos` em roboDoTerreno.ts), não pela do motor com o dano cru. O caso:
   * `roboDoMapa.test.ts` (20).
   */
  saltoPeloQueRende: pelaOpcao('estrategia'),
  /**
   * B10f ("Ficou da B10e" (a)): o Escudo de agora como o motor o guarda (`escudoDeAgora` em roboEsperto.ts), o número da
   * ficha sem o limite do máximo: a Barreira soma sem teto (`curaDoRecurso.ts`, regra do motor) e o dano gasta o número
   * inteiro. Vale no "sem Escudo" da Barreira e no que falta para cair do abate. O caso: `roboEsperto.l9.test.ts`, B10f (a).
   * R1 do bloco 15: atrás da opção `escudoAcimaDoMaximo` ("Escudo acima do máximo", ligada por padrão; só a Esperta a lê),
   * para o hash antigo do guarda voltar a passar com ela desligada. O caso desligado: `roboEsperto.l9.test.ts`, B10f (a) R1.
   */
  escudoComoOMotor: pelaOpcao('escudoAcimaDoMaximo'),
  /**
   * B10f ("Ficou da B10e" (c)), com o mapa: no empate de distância, o salto que o motor dá vai no 1º das cartas
   * (`baseDosSaltos` em golpe.ts); o robô conta a cadeia do motor com os inimigos na mesma ordem (`naOrdemDasCartas` em
   * robo.ts), não do mais ferido ao menos. O caso: `roboDoMapa.test.ts` (23).
   */
  saltoNaOrdemDasCartas: pelaOpcao('estrategia'),
  /**
   * B9b (e), B10g-2 ("Ficou da B10f" (c)): a forma que troca a ligada do mesmo grupo sai quando a nova dá mais, pela prévia
   * da tira Transformação (`quantoAFormaDa` em robo.ts, a soma de "de → para"); a Simples segue sem trocar. O caso:
   * `roboDasFormas.b10g.test.ts` (e1).
   */
  formaQueDaMais: pelaOpcao('estrategia'),
  /**
   * B9b (e), B10g-2: a forma ligada cujo custo por turno em SP deixaria sem SP para o golpe (`formaQueTiraOSpDoGolpe` em
   * robo.ts): o lembrete do custo não é pago e a vez a desfaz (ação livre) antes do golpe. O caso: `roboDasFormas.b10g.test.ts` (e3).
   */
  desfazFormaPeloCusto: pelaOpcao('estrategia'),
  /**
   * B9b (f), B10g-2: o acumulador de gasto "na hora" (A4 com `gasta` e `ate`): o dano do golpe soma o que o gasto dá
   * (`danoDoGastoNaHora` em robo.ts, a conta do host, nas duas estratégias); a Esperta manda o teto só quando ele derruba o
   * principal e, senão, gasta o mínimo e guarda a carga (`gastoGuardado`). O caso: `roboDoAcumulador.b10g.test.ts` (f1) e (f2).
   */
  gastoNaHoraNoAbate: pelaOpcao('estrategia'),
  /**
   * B9b (j), B10g-2: o golpe de "vários (até N)" derruba pelo que chega no principal (`noPrincipal` em robo.ts), não pela
   * soma dos alvos; no abate, o que mais tira do principal vai primeiro (`pelaQuedaNoPrincipal`). O caso:
   * `roboDoAbate.b10g.test.ts` (j).
   */
  abateNoPrincipal: pelaOpcao('estrategia'),
  /**
   * B10h (B9b (j), a 2ª metade): o "Só se" (L4) de cada extra conferido em cada alvo no dano esperado (`soSeDoGolpe` e
   * `comOSoSe` em robo.ts, o retrato dos requisitos com aquele alvo só, como o host). O "pelas costas" fica de fora da conta
   * (a vista do mapa não tem a frente); o host o aplica. O caso: `roboDoSoSe.b10h.test.ts`.
   */
  soSeNoAlvo: pelaOpcao('estrategia'),
  /**
   * B10h ("Ficou da B10f" (e)): o acumulador que sobe ao gastar SP ou a reação, sem golpe que os gaste: a técnica de apoio
   * "em si" que os gasta prepara (`gastoEmSiQuePrepara` em robo.ts; a de ação que custa o golpe, só na vez de preparo). O
   * caso: `roboDoPreparo.b10h.test.ts` (a Meditação de 30 de SP sobe a Fúria e solta o Golpe Final).
   */
  apoioEmSiPeloGasto: pelaOpcao('estrategia'),
} satisfies Record<LeituraDaEsperta, Cobertura>
