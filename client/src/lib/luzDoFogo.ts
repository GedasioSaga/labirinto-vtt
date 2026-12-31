import type { Carimbo, Prop, TipoMobilia } from '../types/map'
import type { FachoQueGira } from './fachoDoFarol'
import { rotationToRadians } from './itemTransform'
import { CASA_DO_FOGO_PX } from './mobilia/fogo'
import { corDaChamaDoMovel, TONS_DA_CHAMA } from './mobilia/corDaChama'
import { estaDestruido } from './mobilia/destrocos'
import { luzDosEfeitos, vezesDoGiro } from './mobilia/efeitosDaPeca'
import { FORCA_DAS_LUZES, forcaEVelocidade, forcaQueSeVe } from './mobilia/luminosos'
import { versaoEmVigor, versaoSemLuz } from './mobilia/versoes'

/**
 * A LUZ DOS OBJETOS DO MAPA (pedidos do mestre de 09/11/2026: "na gameplay
 * isso não ilumina nada os jogadores" e "coloque o sistema iluminação"). O
 * fogo, a fogueira, a lareira, a fornalha, o forno de pão (11/11/2026), o
 * braseiro (11/11/2026), as tochas de parede e de pé (12/11/2026) e o lampião
 * são fontes de luz de verdade: o MESMO
 * alcance vale para o desenho (`pixi/mapaDeLuz.ts`, o claro quente que treme)
 * e para a visão do jogador no escuro (`lib/fogFilter.ts`, o claro na linha de
 * visão chega como o de um ponto de luz). As velas (11/11/2026: a do
 * criado-mudo, as cinco do candelabro de chão e as sete das velas e oferendas
 * do cemitério) também: só iluminam em volta, com a chama pintada no desenho,
 * sem animação e sem Aceso/Apagado (decisão do mestre).
 *
 * Antes disto a luz desses objetos era só desenho: fora do raio curto da
 * noite nem chegavam ao jogador, e o claro era cortado na borda da visão dele.
 *
 * RASCUNHO: a tabela e o teto abaixo são os números que o mestre ajusta.
 */

/**
 * O que a luz lê do objeto. A versão (I0-c, 28/11/2026) dá a cor da chama, e a luz vai no tom dela. O `luminoso` é a chave e a força
 * da peça de hoje (28/12/2026): as mesmas do brilho dela, então apagar a luminária na ficha escurece a sala. Os `efeitos` são os da máquina
 * (29/12/2026): a fornalha e a luz dela apagam e enfraquecem o claro, e o giro do objeto diz para onde o holofote aponta. A `luz` é a cor, o
 * alcance e a força que o mestre escolheu para a peça (`mobilia/luzDaPeca.ts`).
 */
export type FogoQueIlumina = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'mobilia' | 'mobiliaForma' | 'mobiliaVersao' | 'hidden' | 'luminoso' | 'efeitos' | 'luz' | 'rotation'>

export interface LuzDoObjeto {
  /** Até onde a luz vai além da pegada do objeto, em casas do mapa. */
  alcanceEmCasas: number
  /**
   * O tom do claro. A luz entra multiplicando o mapa, então só tons claros:
   * laranja forte apagaria o verde do chão e o azul das fichas no breu (medido
   * em 09/11/2026: chão verde sob `#ffa24d` virava marrom escuro). O laranja
   * fica por conta do brilho e das chamas do próprio objeto.
   */
  cor: number
  /** Quanto do claro entra no centro (0 a 1). */
  forca: number
  /** Solta a fumaça preta e as brasas da cena (`pixi/particulasDoMapa.ts`). */
  fumacaEBrasas: boolean
  /** Os fachos que giram por cima do claro redondo (só o farol, `lib/fachoDoFarol.ts`); ausente = luz parada. */
  facho?: FachoQueGira
  /** Lâmpada elétrica: a luz não crepita como a do fogo. */
  semTremer?: true
  /** O tom de cada VERSÃO, pelo id dela (o portal mágico: cada redemoinho com a sua luz); versão fora = `cor`. */
  corDaVersao?: Readonly<Record<string, number>>
  /** Só acende nestas versões (o caldeirão: só o Verde borbulhando tem fogo); ausente = acende em todas. */
  soNasVersoes?: readonly string[]
}

/** O holofote de vigia varre 50 graus para cada lado do rumo; a cabeça desenhada anda o mesmo (`moveis/basePorFora/energia.ts`). */
const MEIA_VARREDURA = rotationToRadians(50)
const LANTERNAS_DO_CASCO: LuzDoObjeto = { alcanceEmCasas: 4, cor: 0xffe4b0, forca: 0.75, fumacaEBrasas: false, semTremer: true }
const LANTERNAS_DO_PEQUENO: LuzDoObjeto = { ...LANTERNAS_DO_CASCO, alcanceEmCasas: 3 }

/**
 * Os objetos que são fonte de luz, cada um com o seu alcance e o seu tom.
 * Objeto fora desta tabela não ilumina. Os alcances seguem os da ferramenta
 * Luz (`lib/presetsDeLuz.ts`: fogueira 5 casas e lampião 3,5 a partir do
 * centro; aqui a conta parte da borda da pegada).
 *
 * `fumacaEBrasas` também responde "a cena tem fogo?" (`lib/particulasDaCena.ts`):
 * tudo que queima à vista solta, e só o lampião, de chama fechada, as velas,
 * de chama pequena, e a tocha de parede, que vai às dezenas num corredor (a
 * fuligem pintada na parede já conta a fumaça), não. Com a fogueira de fora, a
 * cena só com ela contava como sem fogo e a fumaça nascia espalhada pela tela
 * toda.
 *
 * A luz nasce sempre do MEIO do objeto (`x`, `y`): a tabela não tem como pôr a
 * origem em outro ponto da pegada.
 */
export const LUZ_DOS_OBJETOS: Readonly<Partial<Record<TipoMobilia, LuzDoObjeto>>> = {
  fogo: { alcanceEmCasas: 4, cor: 0xffdca6, forca: 0.95, fumacaEBrasas: true },
  fogueira: { alcanceEmCasas: 4.5, cor: 0xffd9a0, forca: 0.95, fumacaEBrasas: true },
  lareira: { alcanceEmCasas: 3.5, cor: 0xffd8a4, forca: 0.9, fumacaEBrasas: true },
  fornalha: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: true },
  // O forno de pão (11/11/2026), com o fogo aceso: a luz da lareira, o outro fogo de lenha de dentro de casa.
  fornoDePao: { alcanceEmCasas: 3.5, cor: 0xffd8a4, forca: 0.9, fumacaEBrasas: true },
  // O braseiro (11/11/2026), com o fogo aceso: a luz da fornalha, o outro fogo de carvão em brasa. O fogo fica
  // no meio da pegada, de onde a luz nasce.
  braseiro: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: true },
  // As tochas (12/11/2026), com o fogo aceso, no tom do braseiro. A de pé tem a luz dele. A de parede, presa na
  // parede e feita para ir às dezenas num corredor, alcança menos e não solta fumaça nem brasa; a cabeça dela
  // fica a 0,07 casa do meio da pegada no tamanho de partida, mas a luz sai do meio: a diferença some no alcance.
  tochaDeParede: { alcanceEmCasas: 2.5, cor: 0xffd29c, forca: 0.8, fumacaEBrasas: false },
  tochaDePe: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: true },
  lampiao: { alcanceEmCasas: 3, cor: 0xffe8c4, forca: 0.85, fumacaEBrasas: false },
  // As velas (11/11/2026), no tom do lampião e mais curtas que ele. A do criado-mudo é uma vela só: metade do
  // alcance. Ela fica fora do meio do móvel (a 0,15 casa dele no tamanho de partida, `CHAMA_DO_CRIADO_MUDO`
  // em `texturas/meioTermo/moveis/criadoMudo.ts`), mas a luz sai do meio: a diferença some no alcance.
  criadoMudo: { alcanceEmCasas: 1.5, cor: 0xffe8c4, forca: 0.7, fumacaEBrasas: false },
  // O candelabro de chão: cinco velas em anel em volta do mastro, que é o meio da pegada.
  candelabroDeChao: { alcanceEmCasas: 2.5, cor: 0xffe8c4, forca: 0.8, fumacaEBrasas: false },
  // As velas e oferendas do cemitério: sete velas em roda do pano, a luz do candelabro de chão. O centro dos
  // pavios (`LUZ_DAS_VELAS` em `texturas/meioTermo/moveis/velasEOferendas.ts`) fica a 0,01 da largura do meio.
  velasEOferendas: { alcanceEmCasas: 2.5, cor: 0xffe8c4, forca: 0.8, fumacaEBrasas: false },
  // O lustre de velas (14/11/2026): oito velas na roda pendurada, a luz do candelabro de chão com mais alcance. A roda
  // fica em volta do meio da pegada, de onde a luz nasce. A chama é pintada, sem animação, como a das outras velas.
  lustreDeVelas: { alcanceEmCasas: 3.5, cor: 0xffe8c4, forca: 0.85, fumacaEBrasas: false },
  // O holofote (14/11/2026): luz branca fria de lâmpada, sem fumaça. A lente aponta para a frente, mas a luz nasce
  // redonda do meio, como a de toda peça. Acende e apaga como a tocha: o painel dá "Luz" (Aceso | Apagado,
  // `ehMovelQueAcende` em `lib/mobilia/fogoDeCasa.ts`), e apagado ele sai desta conta (`luzDoObjeto`) e o desenho
  // troca para a lente escura (variante 1).
  holofote: { alcanceEmCasas: 5, cor: 0xfff6e6, forca: 0.9, fumacaEBrasas: false },
  // A luminária articulada (16/11/2026, lote L1 das referências): lâmpada de mesa, luz amarelada e curta, sem fumaça.
  // Acende e apaga como o holofote (`ehMovelQueAcende`); a cúpula fica no meio da pegada, de onde a luz nasce.
  luminariaArticulada: { alcanceEmCasas: 3, cor: 0xfff2dc, forca: 0.85, fumacaEBrasas: false },
  // O altar redondo (16/11/2026, lote L2): o brilho verde dos cristais no meio da laje, fraco e curto, sem fumaça (as
  // cinco velas são pintadas, como as do lustre). O cacho fica no meio da pegada, de onde a luz nasce.
  altarRedondo: { alcanceEmCasas: 2.5, cor: 0xc6f2d2, forca: 0.7, fumacaEBrasas: false },
  // O varal de lanternas de papel (14/11/2026): uma fila de lanternas acesas entre dois mastros, luz quente e fraca de
  // papel, sem fumaça. A fila tem 4 casas no tamanho de partida; a luz nasce do meio dela, e o alcance cobre as pontas.
  // O brilho do papel é pintado, sem chama animada.
  varalDeLanternas: { alcanceEmCasas: 3, cor: 0xffdcb0, forca: 0.7, fumacaEBrasas: false },
  // O farol (14/11/2026, construção): a lanterna acesa no alto, luz quente de longe, sem fumaça, com o alcance que o
  // desenhista propôs. A "luz que gira" da lista são os dois FACHOS opostos que dão a volta em 10 s por cima do claro
  // redondo (correção da auditoria de 14/11/2026, `lib/fachoDoFarol.ts`); o claro redondo ficou mais fraco (0,55) para
  // o facho se ver passando, e os dois somados no centro chegam perto do 1 de antes. A torre fica no meio da pegada,
  // de onde a luz nasce. RASCUNHO, como o resto da tabela: a abertura, a volta e as forças são números para o mestre.
  farol: {
    alcanceEmCasas: 9,
    cor: 0xffe6b0,
    forca: 0.55,
    fumacaEBrasas: false,
    facho: { fachos: 2, abertura: 0.42, voltaEmSegundos: 10, forca: 0.6 },
  },
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md). As luzes que os desenhistas propuseram; a
  // do cristal é fria e parada.
  braseiroComFerros: { alcanceEmCasas: 2.5, cor: 0xffd29c, forca: 0.8, fumacaEBrasas: false },
  fossoDeBrasas: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: true },
  pilarComBraseiro: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: true },
  lanternaGradeada: { alcanceEmCasas: 2.5, cor: 0xffe2a0, forca: 0.8, fumacaEBrasas: false },
  globoDeLuzRubra: { alcanceEmCasas: 3, cor: 0xff6a5c, forca: 0.75, fumacaEBrasas: false },
  sarcofagoDeCristais: { alcanceEmCasas: 2.5, cor: 0xd2f0f6, forca: 0.7, fumacaEBrasas: false },
  relicarioDeCristal: { alcanceEmCasas: 2, cor: 0xd2f0f6, forca: 0.65, fumacaEBrasas: false },
  lajeTumularAcesa: { alcanceEmCasas: 1.5, cor: 0xd2f0f6, forca: 0.55, fumacaEBrasas: false },
  pedestalComCristal: { alcanceEmCasas: 3, cor: 0xd2f0f6, forca: 0.75, fumacaEBrasas: false },
  arandelaDeCristal: { alcanceEmCasas: 2.5, cor: 0xd2f0f6, forca: 0.75, fumacaEBrasas: false },
  braseiroDeChamaFria: { alcanceEmCasas: 3, cor: 0xd2f0f6, forca: 0.8, fumacaEBrasas: false },
  arcossolio: { alcanceEmCasas: 2, cor: 0xd2f0f6, forca: 0.6, fumacaEBrasas: false },
  seloDeCristal: { alcanceEmCasas: 2.5, cor: 0xd2f0f6, forca: 0.7, fumacaEBrasas: false },
  idoloDourado: { alcanceEmCasas: 1.5, cor: 0xffe9c0, forca: 0.5, fumacaEBrasas: false },
  velaNoPires: { alcanceEmCasas: 1.5, cor: 0xffe8c4, forca: 0.7, fumacaEBrasas: false },
  salamandra: { alcanceEmCasas: 2.5, cor: 0xffd29c, forca: 0.75, fumacaEBrasas: true },
  // A onda 3 do plano de arte por tema (28/11/2026). L08: o bafo quente da lamparina na porta do iglu, curto e fraco (o
  // desenhista sugeriu #e8b070; aqui o tom claro dele, porque a luz multiplica o mapa). O Em ruína apaga (`semLuz`).
  iglu: { alcanceEmCasas: 1.5, cor: 0xffdcb0, forca: 0.5, fumacaEBrasas: false },
  // L09. Os tons que o desenhista sugeriu (#d08a58, #b8a6e0, #a9cfe0 no portal; #c87848 no respiradouro), clareados pela
  // regra do `cor`. O portal apagado e o respiradouro adormecido apagam (`semLuz`); o caldeirão só acende no Verde
  // borbulhando, e o verde vem da chama colorida (o id da versão é a cor, `corDaChama.ts`).
  portalMagico: { alcanceEmCasas: 2, cor: 0xf6c8a8, forca: 0.7, fumacaEBrasas: false, corDaVersao: { arcano: 0xdcd0f0, gelo: 0xd0e6f0 } },
  respiradouroVulcanico: { alcanceEmCasas: 1.5, cor: 0xffc8b0, forca: 0.6, fumacaEBrasas: false },
  caldeirao: { alcanceEmCasas: 2, cor: 0xd4ecb4, forca: 0.6, fumacaEBrasas: false, soNasVersoes: ['verde'] },
  // A onda 4. L10: a fornalha da caldeira ligada, laranja fraca e baixa (o desenhista sugeriu #d08a50, clareado pela
  // regra do `cor`); a Fria apaga (`semLuz`). O planetário e o autômato a vapor ficam sem luz (opcionais no relatório).
  caldeiraAVapor: { alcanceEmCasas: 2, cor: 0xf6cca8, forca: 0.5, fumacaEBrasas: false },
  // L11: o branco frio do poste (#e2e1d6 do desenhista) e o foco aceso do semáforo, curto e fraco, na cor de cada
  // versão (#8ac8a8, #dcac5e, #d86e60, clareados). O Ciclo fica sem luz: o `piscar` ainda não está na tela.
  posteDeLuzModerno: { alcanceEmCasas: 3, cor: 0xf2f2ea, forca: 0.7, fumacaEBrasas: false },
  semaforo: { alcanceEmCasas: 1, cor: 0xc8ead6, forca: 0.45, fumacaEBrasas: false, corDaVersao: { amarelo: 0xf4dcae, vermelho: 0xf4c0b6 }, soNasVersoes: ['verde', 'amarelo', 'vermelho'] },
  // A leva de 14/12/2026: a fornalha da caldeira colossal, quente e larga, e a estufa acesa por dentro, no claro do vidro. A
  // Fria e a Rachada da caldeira e a estufa quebrada apagam (`semLuz`).
  caldeiraColossal: { alcanceEmCasas: 4, cor: 0xffcf9e, forca: 0.8, fumacaEBrasas: false },
  estufaDeVidro: { alcanceEmCasas: 5, cor: 0xf4e6b8, forca: 0.8, fumacaEBrasas: false },
  // A leva de 15/12/2026: a bússola de pedestal, o cadinho cheio, a coluna de descarga ativa, o dínamo girando, a lâmpada
  // da mesa de calibragem, o relógio andando e o tanque de vidro. As versões apagadas apagam (`semLuz` ou `soNasVersoes`).
  bussolaDePedestal: { alcanceEmCasas: 4, cor: 0xfff0d2, forca: 0.7, fumacaEBrasas: false },
  cadinhoDeFundicao: { alcanceEmCasas: 4, cor: 0xffc98f, forca: 0.9, fumacaEBrasas: false },
  colunaDeDescarga: { alcanceEmCasas: 4, cor: 0xcfe3ff, forca: 0.8, fumacaEBrasas: false },
  dinamoGigante: { alcanceEmCasas: 3, cor: 0xffe2b0, forca: 0.6, fumacaEBrasas: false, soNasVersoes: ['girando'] },
  mesaDeCalibragem: { alcanceEmCasas: 2.5, cor: 0xffd9a0, forca: 0.7, fumacaEBrasas: false },
  relogioEmblema: { alcanceEmCasas: 4, cor: 0xfff0d2, forca: 0.6, fumacaEBrasas: false, soNasVersoes: ['andando'] },
  tanqueDeVidro: { alcanceEmCasas: 3, cor: 0xdcc8f0, forca: 0.5, fumacaEBrasas: false },
  // A arte nova (22/12/2026, item 16): o lampião de mesa (a versão apagada não ilumina) e a vela em cima da pilha de livros.
  lampiaoDeMesa: { alcanceEmCasas: 3, cor: 0xffe2a0, forca: 0.75, fumacaEBrasas: false },
  // A mesa de alquimia (22/12/2026): só o fogareiro da "Em uso" está aceso, e o fio de vapor já está no desenho.
  mesaDeAlquimia: { alcanceEmCasas: 2, cor: 0xffdca6, forca: 0.7, fumacaEBrasas: false, soNasVersoes: ['emUso'] },
  pilhaDeLivros: { alcanceEmCasas: 1.5, cor: 0xffe8c4, forca: 0.7, fumacaEBrasas: false, soNasVersoes: ['vela'] },
  // As velas e a lareira de cima (22/12/2026), no tom das de sempre. As versões apagadas, tombada e em ruína não iluminam (`semLuz`).
  velasEmPunhado: { alcanceEmCasas: 1.5, cor: 0xffe8c4, forca: 0.7, fumacaEBrasas: false },
  casticalDeTresVelas: { alcanceEmCasas: 2, cor: 0xffe8c4, forca: 0.75, fumacaEBrasas: false },
  lareiraDeCima: { alcanceEmCasas: 3.5, cor: 0xffd8a4, forca: 0.9, fumacaEBrasas: true },
  // A casa de hoje e o hospital (28/12/2026): luz de lâmpada, quente na sala e branca na cirurgia. A chave e a força são as da ficha
  // (`luzesDosModernos.ts`). A mesa sem o foco não ilumina.
  luminariaDeChao: { alcanceEmCasas: 3.5, cor: 0xffecc8, forca: 0.85, fumacaEBrasas: false, semTremer: true },
  mesaDeCirurgia: { alcanceEmCasas: 3, cor: 0xf4faff, forca: 0.9, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['comFoco'] },
  // O laboratório (28/12/2026): curtas e fracas, clareiam a bancada e quem está nela.
  mesaDeLuz: { alcanceEmCasas: 1.5, cor: 0xf3f9ff, forca: 0.6, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['comNegativos', 'limpa'] },
  capelaDeExaustao: { alcanceEmCasas: 2, cor: 0xeef7f4, forca: 0.6, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['acesa', 'vidroFechado', 'derramada'] },
  // A sala de rádio (29/12/2026): lâmpadas quentes e o verde claro das telas, todas paradas. As versões sem luz dizem isso na ficha delas (`semLuz`).
  luminariaDeLatao: { alcanceEmCasas: 2, cor: 0xffe8bc, forca: 0.7, fumacaEBrasas: false, semTremer: true },
  lustreDeLanternas: { alcanceEmCasas: 4, cor: 0xffe6b4, forca: 0.85, fumacaEBrasas: false, semTremer: true },
  lanternaDeLatao: { alcanceEmCasas: 2.5, cor: 0xffe4b0, forca: 0.75, fumacaEBrasas: false, semTremer: true },
  radarDeParede: { alcanceEmCasas: 1.5, cor: 0xd8f6e0, forca: 0.5, fumacaEBrasas: false, semTremer: true },
  bancadaDeRadio: { alcanceEmCasas: 1.2, cor: 0xdcf6e0, forca: 0.45, fumacaEBrasas: false, semTremer: true },
  // A mina e a caverna (29/12/2026): o que brilha sozinho e a luz que desce do teto, paradas, e as duas luzes de mineiro. O verde sai da cor
  // da chama (o id da versão é a cor, `corDaChama.ts`); as versões apagadas apagam (`semLuz`).
  cristaisQueBrilham: { alcanceEmCasas: 2.5, cor: 0xcfe6fa, forca: 0.7, fumacaEBrasas: false, semTremer: true, corDaVersao: { lilas: 0xe2d8fa, ambar: 0xffe6bc, brasa: 0xffb48a } },
  cogumeloGigante: { alcanceEmCasas: 3, cor: 0xcfe6fa, forca: 0.7, fumacaEBrasas: false, semTremer: true, corDaVersao: { rosado: 0xfcdae6 } },
  cogumelosQueBrilham: { alcanceEmCasas: 1.5, cor: 0xcfe6fa, forca: 0.55, fumacaEBrasas: false, semTremer: true, corDaVersao: { rosa: 0xfcdae6 } },
  // A casa de máquinas (29/12/2026): a boca da fornalha, os vidros âmbar, a faísca azul e o holofote, que gira com a cabeça dele. Quem apaga e
  // enfraquece a luz na ficha é o efeito dela (`mobilia/efeitosDaPeca.ts`).
  caldeiraDeFornalha: { alcanceEmCasas: 3, cor: 0xffd29c, forca: 0.75, fumacaEBrasas: false },
  mesaDeComando: { alcanceEmCasas: 1.2, cor: 0xffe6b4, forca: 0.45, fumacaEBrasas: false, semTremer: true },
  bobinaDeCobre: { alcanceEmCasas: 2, cor: 0xd8ecff, forca: 0.6, fumacaEBrasas: false },
  paraRaios: { alcanceEmCasas: 1.5, cor: 0xd8ecff, forca: 0.5, fumacaEBrasas: false, soNasVersoes: ['comGlobo'] },
  holofoteGiratorio: { alcanceEmCasas: 7, cor: 0xfff0d0, forca: 0.4, fumacaEBrasas: false, semTremer: true, facho: { fachos: 1, abertura: 0.5, voltaEmSegundos: 10, forca: 0.75 } },
  bancadaDeInventor: { alcanceEmCasas: 2, cor: 0xffe8bc, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  // As bases no céu (30/12/2026): as janelas em volta e a água que brilha, no azul claro dela.
  cupulaDeCobre: { alcanceEmCasas: 2, cor: 0xffe4b0, forca: 0.7, fumacaEBrasas: false, semTremer: true },
  predioRedondo: { alcanceEmCasas: 2.5, cor: 0xffe4b0, forca: 0.75, fumacaEBrasas: false, semTremer: true },
  campanario: { alcanceEmCasas: 1.5, cor: 0xffe4b0, forca: 0.55, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['comSino', 'gasto'] },
  cascataDoCeu: { alcanceEmCasas: 1.5, cor: 0xc8ecff, forca: 0.65, fumacaEBrasas: false, semTremer: true, corDaVersao: { deLava: 0xffb070 } },
  // O vulcão (30/12/2026): a lava acesa, que treme como o fogo. A chave e a força são as da lava na ficha.
  pocaDeLava: { alcanceEmCasas: 3, cor: 0xffc890, forca: 0.8, fumacaEBrasas: false },
  bombaVulcanica: { alcanceEmCasas: 1.8, cor: 0xffc890, forca: 0.6, fumacaEBrasas: false },
  colunaDeBasalto: { alcanceEmCasas: 2, cor: 0xffc890, forca: 0.55, fumacaEBrasas: false, soNasVersoes: ['comBrasa'] },
  pedraEmCorda: { alcanceEmCasas: 2, cor: 0xffc890, forca: 0.5, fumacaEBrasas: false, soNasVersoes: ['comBrasa'] },
  ponteDeCorrente: { alcanceEmCasas: 2, cor: 0xffc890, forca: 0.55, fumacaEBrasas: false, soNasVersoes: ['emBrasa'] },
  ossadaGigante: { alcanceEmCasas: 2, cor: 0xffc890, forca: 0.55, fumacaEBrasas: false, soNasVersoes: ['emBrasa'] },
  altarDeLava: { alcanceEmCasas: 2.5, cor: 0xffc890, forca: 0.7, fumacaEBrasas: false },
  forjaDeLava: { alcanceEmCasas: 3.5, cor: 0xffcc94, forca: 0.8, fumacaEBrasas: false },
  canalDeLava: { alcanceEmCasas: 2.5, cor: 0xffc890, forca: 0.7, fumacaEBrasas: false },
  estatuaDePedraNegra: { alcanceEmCasas: 1.2, cor: 0xffc890, forca: 0.45, fumacaEBrasas: false, soNasVersoes: ['olhosAcesos'] },
  // O dieselpunk (31/12/2026): o metal derretido, a lâmpada amarela dos letreiros e dos faróis, a vermelha da sirene. O quebrado não acende (`semLuz`).
  fornoDeFundicao: { alcanceEmCasas: 4, cor: 0xffd29c, forca: 0.85, fumacaEBrasas: false },
  letreiroDeco: { alcanceEmCasas: 3, cor: 0xffe6b8, forca: 0.75, fumacaEBrasas: false, semTremer: true },
  sirene: { alcanceEmCasas: 2.5, cor: 0xffd0c4, forca: 0.6, fumacaEBrasas: false, semTremer: true },
  bombaDeGasolina: { alcanceEmCasas: 2.2, cor: 0xffecc8, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  caminhaoAntigo: { alcanceEmCasas: 2.5, cor: 0xffecc8, forca: 0.45, fumacaEBrasas: false, semTremer: true },
  meiaLagarta: { alcanceEmCasas: 2.5, cor: 0xffecc8, forca: 0.45, fumacaEBrasas: false, semTremer: true },
  tanqueDeGuerra: { alcanceEmCasas: 2.5, cor: 0xffecc8, forca: 0.45, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['medio'] },
  // O frostpunk (31/12/2026): o laranja das fornalhas, a janela da casa e o azul das lanternas do portão. O congelado e o quebrado não acendem (`semLuz`).
  geradorCentral: { alcanceEmCasas: 13, cor: 0xffb878, forca: 0.95, fumacaEBrasas: false, soNasVersoes: ['medio', 'baixo', 'alto'] },
  torreDeCalor: { alcanceEmCasas: 5, cor: 0xffc08a, forca: 0.85, fumacaEBrasas: false, soNasVersoes: ['nova', 'gasta'] },
  portaoDeEngrenagem: { alcanceEmCasas: 4, cor: 0xbfe2f6, forca: 0.6, fumacaEBrasas: false, semTremer: true },
  serrariaAVapor: { alcanceEmCasas: 2.5, cor: 0xffc08a, forca: 0.5, fumacaEBrasas: false, soNasVersoes: ['serrando', 'gasta'] },
  trenoAVapor: { alcanceEmCasas: 3, cor: 0xffe0b0, forca: 0.55, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['novo', 'gasto'] },
  casaDeLata: { alcanceEmCasas: 3.5, cor: 0xffcf96, forca: 0.7, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['nova', 'gasta', 'soterrada'] },
  panelaoDoRefeitorio: { alcanceEmCasas: 2.5, cor: 0xffc890, forca: 0.6, fumacaEBrasas: false, soNasVersoes: ['cheio'] },
  automatoDeQuatroPatas: { alcanceEmCasas: 3, cor: 0xffc08a, forca: 0.6, fumacaEBrasas: false, soNasVersoes: ['andando', 'parado'] },
  // A cidade que anda (31/12/2026): as janelas dela clareiam em volta do casco. Em ruína e queimada, está às escuras.
  cidadeQueAnda: { alcanceEmCasas: 13, cor: 0xffdca4, forca: 0.5, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['deEsteiras', 'dePernas'] },
  // A base de transmissão por fora (30/12/2026): a lanterna da torre dá a volta devagar, com um facho de cada lado; o holofote varre de um lado ao
  // outro. Nos dois, o facho e a peça desenhada andam pela mesma conta (`fachoDoFarol.ts`).
  torreFarol: { alcanceEmCasas: 10, cor: 0xfff0d0, forca: 0.7, fumacaEBrasas: false, semTremer: true, facho: { fachos: 2, abertura: 0.4, voltaEmSegundos: 12, forca: 0.75 } },
  guaritaDePedra: { alcanceEmCasas: 2, cor: 0xffe4b0, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  antenaMastro: { alcanceEmCasas: 1.2, cor: 0xffd8cc, forca: 0.4, fumacaEBrasas: false, semTremer: true },
  caixaDeForca: { alcanceEmCasas: 1.2, cor: 0xd8ecff, forca: 0.5, fumacaEBrasas: false, soNasVersoes: ['queimada'] },
  holofoteDeVigia: { alcanceEmCasas: 8, cor: 0xfff0d0, forca: 0.35, fumacaEBrasas: false, semTremer: true, facho: { fachos: 1, abertura: 0.46, voltaEmSegundos: 9, forca: 0.8, varre: MEIA_VARREDURA } },
  circuloDePouso: { alcanceEmCasas: 3.6, cor: 0xffecc4, forca: 0.55, fumacaEBrasas: false, semTremer: true },
  radiografia: { alcanceEmCasas: 1.2, cor: 0xdceef6, forca: 0.45, fumacaEBrasas: false, semTremer: true },
  // A Marinha de guerra (31/12/2026): as lanternas do pórtico e dos portões, as janelas da torre de comando e a luz vermelha da sirene.
  muralhaPortao: { alcanceEmCasas: 4, cor: 0xffe4b0, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  porticoDeEntrada: { alcanceEmCasas: 3.5, cor: 0xffe4b0, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  portaoDoMar: { alcanceEmCasas: 3.5, cor: 0xffe4b0, forca: 0.65, fumacaEBrasas: false, semTremer: true },
  torreDeComando: { alcanceEmCasas: 3.5, cor: 0xffe4b0, forca: 0.65, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['nova', 'comEmblema'] },
  sireneDeAlarme: { alcanceEmCasas: 3, cor: 0xff6a54, forca: 0.6, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['tocando'] },
  // Os pontos turísticos (30/12/2026): as lâmpadas dos brinquedos novos, da beira do palco e do portal. Os de madeira de antes seguem sem luz.
  rodaGigante: { alcanceEmCasas: 6, cor: 0xffe6b8, forca: 0.75, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['deFerro', 'colorida'] },
  carrossel: { alcanceEmCasas: 5, cor: 0xffe6b8, forca: 0.75, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['grande', 'doisAndares'] },
  montanhaRussa: { alcanceEmCasas: 6, cor: 0xffe6b8, forca: 0.6, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['madeira', 'ferro'] },
  portalDoPasseio: { alcanceEmCasas: 4, cor: 0xffe6b8, forca: 0.75, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['comLuzes'] },
  palcoDeTeatro: { alcanceEmCasas: 5, cor: 0xffe6b8, forca: 0.7, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['cortinaAberta', 'cortinaFechada'] },
  // A 2ª parte (31/12/2026): curtas, para a rua da feira e o campo ficarem claros por partes, e não o chão inteiro.
  torreDoRelogio: { alcanceEmCasas: 3, cor: 0xffe8c4, forca: 0.6, fumacaEBrasas: false, semTremer: true },
  arcoDeLanternas: { alcanceEmCasas: 3.4, cor: 0xffd8a0, forca: 0.7, fumacaEBrasas: false, semTremer: true },
  barracaDaFeira: { alcanceEmCasas: 2.4, cor: 0xffd8a0, forca: 0.7, fumacaEBrasas: false, semTremer: true },
  torreDeLuz: { alcanceEmCasas: 18, cor: 0xfff6e0, forca: 0.8, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['quatro', 'aro'] },
  placarDoEstadio: { alcanceEmCasas: 2.4, cor: 0xffe6b8, forca: 0.6, fumacaEBrasas: false, semTremer: true, soNasVersoes: ['eletrico'] },
  lampiaoDeMineiro: { alcanceEmCasas: 3, cor: 0xffe2b4, forca: 0.8, fumacaEBrasas: false, semTremer: true },
  capaceteDeMineiro: { alcanceEmCasas: 2, cor: 0xffe2b4, forca: 0.7, fumacaEBrasas: false, semTremer: true },
  buracoComLuz: { alcanceEmCasas: 3, cor: 0xfff0cc, forca: 0.85, fumacaEBrasas: false, semTremer: true, corDaVersao: { luar: 0xd6e4fa } },
  // Os que voam (30/12/2026): as lanternas do casco, no tom da de latão. A chave e a força são as do efeito "Lanternas"; andando, a luz vai presa
  // à ficha (`luzDoVeiculo.ts`).
  dirigivelDeGomos: LANTERNAS_DO_CASCO,
  dirigivelDeCarga: LANTERNAS_DO_CASCO,
  dirigivelDeGuerra: LANTERNAS_DO_CASCO,
  dirigivelPequeno: LANTERNAS_DO_PEQUENO,
  balaoDeCesto: LANTERNAS_DO_PEQUENO,
  planadorAVapor: LANTERNAS_DO_PEQUENO,
}

/** A luz de um CARIMBO: a do objeto, sem fumaça nem brasas, e se ela treme como a do fogo. */
export type LuzDoCarimbo = Omit<LuzDoObjeto, 'fumacaEBrasas'> & {
  /** Treme como o fogo (o tremor de `pixi/mapaDeLuz.ts`); senão, fica parada. */
  treme: boolean
}

// A arte nova vista de cima (22/12/2026, item 16), toda parada: pedra, fungo e inseto não tremem como o fogo.
const LUZ_DO_AMBAR: LuzDoCarimbo = { alcanceEmCasas: 2, cor: 0xf6e2b0, forca: 0.6, treme: false }
const LUZ_DO_FUNGO: LuzDoCarimbo = { alcanceEmCasas: 1.3, cor: 0xd8f2ea, forca: 0.5, treme: false }
/** Fraca de propósito: é uma luzinha no ar, não uma lâmpada. */
const LUZ_DO_VAGA_LUME: LuzDoCarimbo = { alcanceEmCasas: 1.9, cor: 0xf0f4d0, forca: 0.3, treme: false }

/**
 * OS CARIMBOS QUE ILUMINAM (lote C6 de 14/11/2026), por id do carimbo da
 * biblioteca. Carimbo fora desta tabela não ilumina, e o do PACOTE nunca (o id
 * dele não pode ser um da biblioteca: o contrato do pacote não muda, como a
 * sombra `deitada`). Os alcances contam do ponto de luz da célula (abaixo).
 */
export const LUZ_DOS_CARIMBOS: Readonly<Record<string, LuzDoCarimbo>> = {
  // Os cogumelos que brilham: claro frio de musgo aceso, curto e parado. A luz multiplica o mapa (o tom claro acima).
  'cogumelos-que-brilham': { alcanceEmCasas: 1.5, cor: 0xdcf2ea, forca: 0.55, treme: false },
  // A rocha vulcânica: o tom do braseiro, curto, tremendo como brasa (a brasa do desenho pulsa no palco).
  'rocha-vulcanica': { alcanceEmCasas: 1.5, cor: 0xffd29c, forca: 0.6, treme: true },
  // Lote L3 das referências de 15/11/2026. Os cristais verdes: verde-claro de pedra acesa, parado (luz de cristal
  // não treme), um tanto mais longe que o cogumelo (são a luz da caverna nas referências). Só tom claro: a luz
  // multiplica o mapa.
  'cristais-verdes': { alcanceEmCasas: 2, cor: 0xd4f4d8, forca: 0.6, treme: false },
  // A fenda em brasa: o claro quente puxado para o vermelho (o pedido é o brilho VERMELHO), tremendo como a rocha.
  // Mais vermelho que isto apagaria o verde do chão no breu (o recado do `cor` acima).
  'fenda-em-brasa': { alcanceEmCasas: 1.5, cor: 0xffc8b0, forca: 0.6, treme: true },
  // O veio de lava (30/12/2026): riscado em fila, mais fraco que a fenda; as luzes vizinhas já se somam.
  'veio-de-lava': { alcanceEmCasas: 1.2, cor: 0xffd29c, forca: 0.35, treme: true },
  'veio-de-lava-largo': { alcanceEmCasas: 1.5, cor: 0xffd29c, forca: 0.45, treme: true },
  'veio-de-lava-no': { alcanceEmCasas: 1.2, cor: 0xffd29c, forca: 0.35, treme: true },
  // Lote L02 do plano de arte por tema (28/11/2026): as runas no chão acendem com o claro frio da chama azul (I0-c),
  // curto e fraco, parado (o brilho delas já pulsa no palco).
  'runas-no-chao': { alcanceEmCasas: 1.5, cor: 0xc4dcf0, forca: 0.45, treme: false },
  // Lote L03: a luz de vitral é a do sol pelo vidro, quente e parada; sem brilho que pulse (o de carimbo pulsa como brasa).
  'luz-de-vitral': { alcanceEmCasas: 1.5, cor: 0xfff0d8, forca: 0.4, treme: false },
  // Lote L04 (a onda 2): os cristais vermelhos acendem como os verdes, parados (luz de pedra não treme), no claro rosado
  // da granada, mais fraco que o vermelho da fenda em brasa para não tingir o chão.
  'cristais-vermelhos': { alcanceEmCasas: 2, cor: 0xf6d6d0, forca: 0.55, treme: false },
  // A leva de 14/12/2026: o clarão de janela no chão, a luz quente de uma sala acesa, parada e mais fraca que a de vitral.
  'clarao-de-janela': { alcanceEmCasas: 1.5, cor: 0xffe6bc, forca: 0.35, treme: false },
  // A leva de 15/12/2026: a faísca elétrica, fria e trêmula.
  'faisca-eletrica': { alcanceEmCasas: 2, cor: 0xcfe3ff, forca: 0.5, treme: true },
  // Os vistos de cima (22/12/2026): só o cristal de âmbar acende (os outros são pedra fria); a poeira dourada não é inseto.
  'cristais-em-roseta-ambar': LUZ_DO_AMBAR,
  'cristal-deitado-ambar': { ...LUZ_DO_AMBAR, alcanceEmCasas: 3 },
  'fungo-aceso': LUZ_DO_FUNGO,
  'fungo-aceso-um': LUZ_DO_FUNGO,
  'fungo-aceso-cacho': LUZ_DO_FUNGO,
  'fungo-aceso-planta': LUZ_DO_FUNGO,
  'fungo-aceso-tapete': { ...LUZ_DO_FUNGO, alcanceEmCasas: 2 },
  'fungo-aceso-ciano': { ...LUZ_DO_FUNGO, cor: 0xd2ecf6 },
  'fungo-aceso-rosa': { ...LUZ_DO_FUNGO, cor: 0xf6dcea },
  // A árvore que o vulcão deixou queimando (30/12/2026): o tom da rocha vulcânica, um pouco mais longe porque ela é maior.
  'arvore-em-brasa': { alcanceEmCasas: 2.5, cor: 0xffd29c, forca: 0.5, treme: true },
  'vaga-lumes': LUZ_DO_VAGA_LUME,
  'vaga-lumes-poucos': LUZ_DO_VAGA_LUME,
  'vaga-lumes-nuvem': LUZ_DO_VAGA_LUME,
  'vaga-lumes-em-voo': LUZ_DO_VAGA_LUME,
  'vaga-lumes-ambar': { ...LUZ_DO_VAGA_LUME, cor: 0xf6e2b0 },
  'vaga-lumes-ciano': { ...LUZ_DO_VAGA_LUME, cor: 0xd2ecf6 },
  'vaga-lumes-violeta': { ...LUZ_DO_VAGA_LUME, cor: 0xe2d6f6 },
}

/** O carimbo do tipo ilumina? `Object.hasOwn`: o tipo vem do mapa, e `constructor` também tem a forma de um id. */
export function luzDoCarimbo(tipo: string): LuzDoCarimbo | null {
  return Object.hasOwn(LUZ_DOS_CARIMBOS, tipo) ? LUZ_DOS_CARIMBOS[tipo] : null
}

/** O que a luz lê do carimbo. */
export type CarimboQueIlumina = Pick<Carimbo, 'tipo' | 'x' | 'y'>

/** Um ponto de luz dos carimbos: os do mesmo tipo numa célula, somados. */
export interface LuzDosCarimbosNaCelula extends LuzDoCarimbo {
  /** `carimbos:<tipo>:<coluna>,<linha>`: o mesmo enquanto a célula tiver carimbo do tipo (o tremor e a cache leem). */
  id: string
  /** O centro de massa dos pés dos carimbos da célula, em px de mundo. */
  x: number
  y: number
  /** Quantos carimbos a célula juntou. */
  quantos: number
}

/** O lado da célula que junta os carimbos que iluminam, em casas do mapa. */
export const CELULA_DA_LUZ_DOS_CARIMBOS_EM_CASAS = 3
/**
 * Teto de pontos de luz de carimbo por tela. O spray solta centenas, e cada
 * luz custa um polígono de visibilidade (`computeVisibility`); acima do teto,
 * as células com mais carimbos ganham.
 */
export const TETO_DE_LUZES_DE_CARIMBO = 32
/** Cada carimbo a mais na célula reforça a força nisto (até 1). */
const REFORCO_POR_CARIMBO = 0.25
/** Cada vez que a célula dobra de carimbos, o alcance cresce isto, até `ALCANCE_A_MAIS_MAX`. */
const ALCANCE_A_MAIS_POR_DOBRA = 0.5
const ALCANCE_A_MAIS_MAX = 1.5

/**
 * As luzes dos carimbos que iluminam, JUNTAS por célula de 3 x 3 casas e por
 * tipo (o cogumelo e a rocha têm tom e tremor diferentes): um ponto de luz por
 * célula, no centro de massa dos pés, com a força `min(1, força x (1 + 0,25 x
 * (n - 1)))` e o alcance + 0,5 casa a cada vez que n dobra (até + 1,5). No
 * máximo `TETO_DE_LUZES_DE_CARIMBO`, as células mais cheias primeiro (no
 * empate, pela chave, para as duas telas escolherem as mesmas). `grade` = a
 * casa do mapa em px; sem ela (ou torta), a de referência dos móveis.
 */
export function luzesDosCarimbos(carimbos: readonly CarimboQueIlumina[] | undefined, grade?: number): LuzDosCarimbosNaCelula[] {
  if (carimbos === undefined || carimbos.length === 0) return []
  const casa = grade !== undefined && Number.isFinite(grade) && grade > 0 ? grade : CASA_DO_FOGO_PX
  const lado = CELULA_DA_LUZ_DOS_CARIMBOS_EM_CASAS * casa
  const celulas = new Map<string, { luz: LuzDoCarimbo; somaX: number; somaY: number; quantos: number }>()
  for (const c of carimbos) {
    const luz = luzDoCarimbo(c.tipo)
    if (luz === null || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue
    const chave = `${c.tipo}:${Math.floor(c.x / lado)},${Math.floor(c.y / lado)}`
    const celula = celulas.get(chave)
    if (celula === undefined) celulas.set(chave, { luz, somaX: c.x, somaY: c.y, quantos: 1 })
    else {
      celula.somaX += c.x
      celula.somaY += c.y
      celula.quantos += 1
    }
  }
  const ordem = [...celulas].sort(([chaveA, a], [chaveB, b]) => b.quantos - a.quantos || (chaveA < chaveB ? -1 : chaveA > chaveB ? 1 : 0))
  return ordem.slice(0, TETO_DE_LUZES_DE_CARIMBO).map(([chave, { luz, somaX, somaY, quantos }]) => ({
    id: `carimbos:${chave}`,
    x: somaX / quantos,
    y: somaY / quantos,
    quantos,
    alcanceEmCasas: luz.alcanceEmCasas + Math.min(ALCANCE_A_MAIS_MAX, ALCANCE_A_MAIS_POR_DOBRA * Math.floor(Math.log2(quantos))),
    cor: luz.cor,
    forca: Math.min(1, luz.forca * (1 + REFORCO_POR_CARIMBO * (quantos - 1))),
    treme: luz.treme,
  }))
}

/** O alcance do ponto de luz dos carimbos em px de mundo: as casas dele, a partir do ponto (o carimbo é pequeno). */
export function raioDaLuzDosCarimbos(luz: Pick<LuzDoCarimbo, 'alcanceEmCasas'>, casa?: number): number {
  const grade = casa !== undefined && Number.isFinite(casa) && casa > 0 ? casa : CASA_DO_FOGO_PX
  return luz.alcanceEmCasas * grade
}

/**
 * TETO DA LUZ DOS OBJETOS na visão do jogador, em "visões cheias do dia": o
 * claro de um objeto só revela chão e fichas até esta distância de quem olha.
 * Com 1, de noite (e na cena escura) o jogador nunca recebe mais do que
 * receberia de dia na mesma cena; sem teto, um mapa aberto cheio de fogos
 * entregava o mapa inteiro de noite (medido em 09/11/2026: 44 a 55 fogos e
 * fichas a 80 casas, contra 3 fogos de dia).
 */
export const TETO_DA_LUZ_EM_VISOES_DO_DIA = 1

/** Quanto a força da ficha enfraquece a luz da peça: a de fábrica e as mais fortes dão a luz inteira da tabela. Onde ela é a velocidade, nada. */
const partePelaForca = (f: FogoQueIlumina): number =>
  forcaEVelocidade(f.mobilia, f.mobiliaVersao) ? 1 : Math.min(1, forcaQueSeVe(f.luminoso?.forca ?? FORCA_DAS_LUZES.padrao) / FORCA_DAS_LUZES.padrao)

/** O holofote desenhado aponta para a frente da peça, embaixo dela. */
const RUMO_DO_HOLOFOTE = Math.PI / 2

/** O facho do objeto como está agora: o do farol é o da tabela; o da máquina com chave segue o giro do objeto e a ficha. */
export function fachoDoObjeto(f: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'efeitos' | 'rotation'>): FachoQueGira | undefined {
  const facho = f.mobilia === undefined ? undefined : LUZ_DOS_OBJETOS[f.mobilia]?.facho
  const vezes = vezesDoGiro(f)
  return facho === undefined || vezes === null ? facho : { ...facho, vezes, rumo: rotationToRadians(f.rotation) + RUMO_DO_HOLOFOTE }
}

/** Quanto de branco entra na cor livre: o claro multiplica o mapa, e uma cor cheia apagaria o chão e as fichas (o recado do `cor`, acima). */
const BRANCO_NA_COR_LIVRE = 0.5

/** O tom com que uma cor escolhida (`#rrggbb`) clareia o mapa. */
export function tomDaCorLivre(cor: string): number {
  const cheia = Number.parseInt(cor.slice(1), 16)
  const clarear = (canal: number): number => Math.round(canal + (255 - canal) * BRANCO_NA_COR_LIVRE)
  return (clarear((cheia >> 16) & 255) << 16) | (clarear((cheia >> 8) & 255) << 8) | clarear(cheia & 255)
}

/** A luz com o que o mestre escolheu na peça; sem escolha, a mesma. */
function comAEscolha(luz: LuzDoObjeto, escolha: Prop['luz']): LuzDoObjeto {
  if (escolha === undefined) return luz
  const vezes = escolha.forca === undefined || luz.forca === 0 ? 1 : escolha.forca / luz.forca
  return {
    ...luz,
    cor: escolha.cor === undefined ? luz.cor : tomDaCorLivre(escolha.cor),
    alcanceEmCasas: escolha.alcance ?? luz.alcanceEmCasas,
    forca: luz.forca * vezes,
    ...(luz.facho === undefined ? {} : { facho: { ...luz.facho, forca: Math.min(1, luz.facho.forca * vezes) } }),
  }
}

/** O fogo nos destroços do dirigível, no tom da fogueira: a nave inteira não tem esta luz, então ela fica fora da tabela do tipo. */
const LUZ_DOS_DESTROCOS: LuzDoObjeto = { alcanceEmCasas: 3, cor: 0xffd9a0, forca: 0.9, fumacaEBrasas: false }

/** A luz que o objeto acende; `null` = nenhuma (tipo sem luz, `hidden` do mestre, fogo ou lâmpada apagados, ou medida torta). */
export function luzDoObjeto(f: FogoQueIlumina): LuzDoObjeto | null {
  if (f.mobilia === undefined || f.hidden === true || f.mobiliaForma === 'apagado' || f.luminoso?.desligado === true) return null
  // A versão que apaga (o lustre apagado e o caído, L03 do plano de arte por tema): o mesmo tipo, sem luz.
  if (versaoSemLuz(f.mobilia, f.mobiliaVersao)) return null
  if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || !(f.width > 0) || !(f.height > 0)) return null
  const luz = estaDestruido(f) ? LUZ_DOS_DESTROCOS : LUZ_DOS_OBJETOS[f.mobilia]
  if (luz === undefined) return null
  // A luz que é só de algumas versões (o caldeirão verde) e o tom de cada versão (o portal), L09 do plano de arte.
  const versao = versaoEmVigor(f.mobilia, f.mobiliaVersao)
  if (luz.soNasVersoes !== undefined && (versao === undefined || !luz.soNasVersoes.includes(versao))) return null
  const tomDaVersao = versao !== undefined && luz.corDaVersao !== undefined && Object.hasOwn(luz.corDaVersao, versao) ? luz.corDaVersao[versao] : undefined
  // A CHAMA COLORIDA (I0-c): a versão azul, verde ou roxa troca só o tom; a laranja é a luz de sempre, o mesmo objeto.
  const tomDaChama = TONS_DA_CHAMA[corDaChamaDoMovel(f)].luz ?? tomDaVersao
  const daMaquina = luzDosEfeitos(f)
  if (daMaquina === 0) return null
  const parte = partePelaForca(f) * (daMaquina ?? 1)
  const facho = fachoDoObjeto(f)
  if (tomDaChama === undefined && parte === 1 && facho === luz.facho) return comAEscolha(luz, f.luz)
  // A força da ficha é a da lâmpada: enfraquece o claro redondo e o facho juntos.
  return comAEscolha({ ...luz, cor: tomDaChama ?? luz.cor, forca: luz.forca * parte, ...(facho === undefined ? {} : { facho: { ...facho, forca: facho.forca * parte } }) }, f.luz)
}

/** O objeto ilumina? */
export function fogoAcendeLuz(f: FogoQueIlumina): boolean {
  return luzDoObjeto(f) !== null
}

/** O objeto solta a fumaça e as brasas da cena? */
export function soltaFumacaEBrasas(f: FogoQueIlumina): boolean {
  return luzDoObjeto(f)?.fumacaEBrasas === true
}

/**
 * O alcance da luz do objeto em px de mundo: meia diagonal da pegada mais as
 * casas da tabela. `casa` é a grade do mapa; sem ela (ou torta), a grade de
 * referência dos móveis.
 */
export function raioDaLuzDoObjeto(f: Pick<Prop, 'width' | 'height'>, luz: LuzDoObjeto, casa?: number): number {
  const grade = casa !== undefined && Number.isFinite(casa) && casa > 0 ? casa : CASA_DO_FOGO_PX
  return 0.5 * Math.hypot(f.width, f.height) + luz.alcanceEmCasas * grade
}
