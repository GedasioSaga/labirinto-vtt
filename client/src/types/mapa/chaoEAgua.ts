/** O chão (peças, ruído, estilo) e a água com o recorte e a areia (saíram do `types/map.ts`, Fase 3). */

import type { MatoDaBeira } from './bordas'
import type { NaCamada, PlayerSecret } from './camadas'
import type { ObraDaRua } from './cidadeDoMar'
import type { LargoDaCidade } from './formatoDaCidade'
import type { SomDoObjeto } from './objetos'
import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'

/**
 * Chão construído por peças geométricas (etapa 1 do plano "chão por peças").
 * Todas as coordenadas em px de mundo. `rect`/`ellipse`/`polygon` giram em
 * torno do próprio centro; `corridor` é um caminho em que cada ponto tem a
 * sua largura, interpolada ao longo do segmento.
 */
export type FloorShape =
  | { kind: 'rect'; cx: number; cy: number; w: number; h: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'polygon'; cx: number; cy: number; radius: number; sides: number }
  /**
   * `suave` (CHÃO E CAMINHO, 12/11/2026): o traço passa por uma curva suave
   * (Catmull-Rom) pelos pontos, em vez das retas entre eles
   * (`pontosDoCorredor`, `lib/floorSdf.ts`). Ausente = retas, como todo mapa
   * de antes; o app antigo abre a peça nova em retas.
   */
  | { kind: 'corridor'; points: { x: number; y: number; width: number }[]; suave?: true }
  /**
   * Blocos presos à grade (pincel de blocos e balde). Cada célula é um quadrado
   * de `cell` px alinhado à origem do mundo, e o que fica guardado é COLUNA e
   * LINHA, não px: assim a peça não sai da grade por arredondamento, nem quando
   * é movida. A borda externa da união das células é o contorno do chão — é ela
   * que vira parede (`lib/visibility.ts`) e limite de movimento
   * (`lib/moveValidation.ts`), sem nenhuma costura entre células vizinhas.
   */
  | { kind: 'blocos'; cell: number; cells: { col: number; row: number }[] }
  /** Polígono livre: vértices em px de mundo, gira em torno do centro do retângulo que o envolve. */
  | { kind: 'poly'; points: { x: number; y: number }[] }

/** Borda irregular determinística: mesma `seed` reabre idêntica. */
export interface FloorNoise {
  /** Desvio máximo da borda, em px de mundo. */
  amplitude: number
  /** Comprimento de onda do "dente", em px de mundo. */
  scale: number
  seed: number
}

export interface FloorModifiers {
  /** Raio de arredondamento dos cantos, em px de mundo. */
  rounding?: number
  noise?: FloorNoise
  /**
   * Engordar (positivo) ou emagrecer (negativo) a peça inteira, em px de
   * mundo — desloca a borda na direção da normal. `undefined` === 0.
   */
  grow?: number
}

/** PLATAFORMA NO AR (30/12/2026): a cara da moldura. A ponte, a passarela, a ilha de rocha e a pedra flutuante são a mesma peça. */
export type CaraDaPlataforma = 'ferro' | 'pedra' | 'rocha' | 'ponte' | 'passarela'
/** O metal da beira, dos rebites e do parapeito. */
export type MetalDaPlataforma = 'latao' | 'cobre' | 'ferro'
/** O que aparece pendurado na lateral de ferro. */
export type EmbaixoDaPlataforma = 'canos' | 'tanques' | 'ganchos' | 'nada'

/**
 * A MOLDURA DA PEÇA DE CHÃO QUE FLUTUA (`regras/ceu/plataforma.ts`): a beira, a lateral pendurada, a sombra solta na nuvem de baixo e a
 * beirada que derruba. Guarda só o que o mestre mudou da cara escolhida.
 */
export interface PlataformaNoAr {
  cara: CaraDaPlataforma
  metal?: MetalDaPlataforma
  /** Quanto a lateral desce, em casas (0 a 3). */
  lateral?: number
  embaixo?: EmbaixoDaPlataforma
  /** Quão alto ela parece estar (0 a 100): a sombra se afasta. Só aparência. */
  altura?: number
  parapeito?: boolean
  /** "Segura quem anda" desligado: a beira é só desenho. */
  semBeirada?: true
  balanco?: { desligado?: true; valor?: number }
  nuvens?: { desligado?: true; valor?: number; velocidade?: number }
}

/**
 * Uma peça do chão. A ordem em `MapData.floor` importa: cada peça se aplica
 * sobre o resultado das anteriores — 'add' soma chão, 'subtract' abre buraco.
 */
export interface FloorPiece extends NoPiso, NaCamada {
  id: string
  shape: FloorShape
  op: 'add' | 'subtract'
  /** Graus, sentido horário, em torno do centro. `undefined` === 0. */
  rotation?: number
  /**
   * Cor só desta peça — é o que faz um caminho ter cor diferente do chão em
   * volta. `undefined` === usa `MapData.floorStyle.fillColor`, a cor do chão do
   * mapa inteiro, que é como todo mapa salvo antes deste campo abre.
   */
  fillColor?: string
  modifiers: FloorModifiers
  locked?: boolean
  /** Escondida: some da tela do mestre E da do jogador (`lib/fogFilter.ts`). */
  hidden?: boolean
  /**
   * CAMADAS DO PINCEL (pedido de 03/10/2026) — nome que o mestre deu à peça
   * ("Água", "Camada 2"). Só do mestre: o recorte do jogador tira o campo.
   * `undefined` === nome automático (`lib/camadasDoChao.ts`), que é como todo
   * mapa salvo antes deste campo abre — a folha de pincel de hoje vira
   * "Camada 1".
   */
  nome?: string
  /**
   * TERRENO (pedido CHÃO E CAMINHO de 12/11/2026, `lib/terrenoDoChao.ts`): o
   * id da textura da biblioteca que a peça mostra (calçamento, terra,
   * cascalho, areia, tábuas, grama). Com material, a peça sai da cor lisa e é
   * desenhada ACIMA das Texturas; ausente = Liso, a cor de sempre, embaixo
   * delas (todo mapa de antes). O app antigo abre a peça nova lisa.
   */
  material?: string
  /** Borda irregular SÓ DE APARÊNCIA do terreno, 0 a 1 (pedras soltas, beira ondulada). Ausente = 0. Não muda o limite. */
  borda?: number
  /**
   * "Conta como Chão" desligado: a peça é só pintura, não limita a visão nem
   * o passo do jogador ("Fora do Chão", `chaoQueLimita`). Ausente = limita,
   * como toda peça de antes.
   */
  soPintura?: true
  /**
   * SÓ NO DESENHO, nunca no arquivo: a mancha de calor (`regras/calor/derrete.ts`), que é a neve deste material derretida. O terreno a pinta logo acima
   * dessa neve e só onde ela está.
   */
  derrete?: string
  /**
   * EMBAIXO DE TUDO (P35): o material desta peça é pintado embaixo do Liso, das salas, dos desenhos e das Texturas, e não acima
   * deles. É o chão de um mapa inteiro que não tapa o que já está nele. Só vale com material. Ausente = acima, como sempre.
   */
  noFundo?: true
  /**
   * RUA DA CIDADE (P45): quem desenha este caminho é o pintor da cidade, com a sarjeta e o meio gasto, e não o terreno.
   * Só a ferramenta Rua e o bairro marcam. Ausente = um Caminho como os de sempre (o app antigo abre a rua assim).
   */
  rua?: true
  /** A demão da pintura de cima que esta peça cobre, por ter vindo depois dela (`lib/pinturaDeCima.ts`). Ausente = embaixo de todas. */
  sobreAPintura?: number
  /** Posta em cima do piso da caverna, que não a cobre. Ausente = ele a cobre onde passa. */
  naCaverna?: true
  /** A rua da cidade que passa pela água, ou que é cais, píer ou quebra-mar (P46): onde ela é obra, e não chão. Ausente = chão inteiro. */
  obra?: ObraDaRua
  /** Esta rua fechada é a volta de uma praça, ou do parque grande: dentro dela o chão é de laje, ou gramado com trilhas. Só com `rua`. */
  largo?: LargoDaCidade
  /** O mato na beira só desta trilha. Só do mestre. Ausente = o da cena. */
  mato?: MatoDaBeira
  /** PLATAFORMA NO AR: a peça flutua, com a beira que segura quem joga. Ausente = um Chão como os de sempre. */
  flutua?: PlataformaNoAr
}

/** ÁGUA (`lib/agua/`): o rio é um traço; o lago e o mar, áreas fechadas. */
export type TipoDeAgua = 'rio' | 'lago' | 'mar'

/** As cores prontas da Água (`CORES_DA_AGUA` em `lib/agua/dados.ts`). */
export type CorProntaDaAgua = 'rio' | 'mar' | 'verde' | 'turquesa' | 'pantano' | 'esgoto' | 'barrenta'

/**
 * SÓ NO RECORTE DO JOGADOR (`lib/agua/recorte.ts`), nunca no arquivo: a água
 * cortada ao que ele conhece. Os `pontos` da água vão vazios; a forma de
 * verdade nunca sai.
 */
export interface RecorteDaAgua {
  /** Lado da célula do corte (px de mundo). */
  celula: number
  /** Lago e mar: as células conhecidas com água ("col,lin"). */
  celulas?: string[]
  /** O mar com terra (`Agua.ilhas`), no lugar das `celulas`: linha, primeira e última coluna de cada faixa (`lib/agua/celulasDoRecorte.ts`). */
  faixas?: number[]
  /** Lago e mar: os trechos da margem que ele conhece (x, y, x, y...), com a água à esquerda de quem anda neles. */
  margens?: number[][]
  /** O mar com terra (`Agua.ilhas`): as praias dele são só as pintadas; a beira não ganha areia sozinha. */
  semPraia?: true
  /**
   * Lago e mar com areia pintada (`Agua.bancos`): o pedaço dela que ele conhece, como o da água. As células com areia e
   * os trechos da borda da areia, com ela do lado em que a água fica nas `margens`.
   */
  areia?: { celulas?: string[]; faixas?: number[]; margens: number[][] }
  /** Rio: os trechos do traço perto do que ele conhece (x, y, x, y...) e a distância, ao longo do rio, do primeiro ponto. */
  trechos?: { s0: number; pontos: number[] }[]
  /**
   * Rio: o TRECHO SECO pela comporta fechada (14/12/2026, `lib/agua/comporta.ts`). `desde`: a distância, na mesma
   * medida do `s0`, de onde o rio fica seco até a foz (no anel, o anel inteiro seca; `desde` é de onde a água
   * começa a sair); `segundos`: quanto leva para esvaziar ou encher. Nada da comporta vem junto. A página antiga
   * ignora o campo (mostra o rio cheio).
   */
  seco?: { desde: number; segundos: number }
  /**
   * A SALA QUE INUNDA (6a, 15/12/2026, `lib/agua/enchente.ts`): o nível na hora do pacote e para onde ele vai. A tela
   * dele anda o nível sozinha, contada do instante do pacote (`em`), no mesmo relógio do mestre. `origem` só vai quando ele conhece a casa
   * dela; sem ela, a água aparece aos poucos, sem frente. Nunca vão a sala, o ralo escondido nem o nível guardado.
   */
  enchente?: RecorteDaEnchente
}

/** A enchente como o jogador a recebe (`RecorteDaAgua.enchente`). */
export interface RecorteDaEnchente {
  /** O nível (0 a 100) no instante `em` (parado: o de sempre). */
  nivel: number
  /** Para onde o nível vai (0 a 100). */
  alvo: number
  /** Quanto o nível anda por segundo (sempre positivo), quando corre. */
  porSegundo: number
  /** O nível está andando (ausente = parado). */
  correndo?: true
  /**
   * Com `correndo`: o instante do `nivel` (relógio de parede do mestre, ms). A tela dela conta dele, como o mestre
   * conta do `desde`, e não da chegada do pacote (volta 2 do conselho, 15/12/2026). Ausente = mestre antigo.
   */
  em?: number
  /** Por onde a água entra (px de mundo), só se ele conhece a casa. */
  origem?: { x: number; y: number }
}

/**
 * A SALA QUE INUNDA (6a, 15/12/2026, `docs/planos/mecanicas-novas/PLANO.md`): o lago desenhado no contorno da sala
 * enche no tempo. Os níveis vão de 0 a 100. Acima de `limiarBarra` vale a regra de hoje (`barra` com nível `'alta'`).
 * Ao pausar ou gravar, o nível de agora vai para `nivelGuardado`; `desde` e `esvaziando` só vivem no app aberto.
 */
export interface EnchenteDaAgua {
  /** A sala (id da região) em que a água sobe. Só do mestre: o recorte nunca leva. */
  sala: string
  /** O nível de partida (0 a 100). */
  de: number
  /** Até onde a água sobe (0 a 100). */
  ate: number
  /** Quanto leva de `de` a `ate` (10 s a 30 min). */
  segundos: number
  /** A partir de que nível a água barra a passagem. Ausente = 80. */
  limiarBarra?: number
  /** Por onde a água entra (px de mundo). Ausente = o meio da sala. */
  ralo?: { x: number; y: number }
  /** O nível de quando parou (pausa ou gravação). Ausente = `de`. */
  nivelGuardado?: number
  /** SÓ NO APP ABERTO: desde quando (relógio de parede, ms) o nível anda. Ausente = parado. Nunca vai ao arquivo. */
  desde?: number
  /** SÓ NO APP ABERTO: a água desce até 0 (o "Esvaziar"). Nunca vai ao arquivo. */
  esvaziando?: true
}

/**
 * Um traço do pincel "Tirar areia / Pôr areia" do mar (MAR MAIS FÁCIL,
 * 13/11/2026). Os traços valem na ordem da lista: o último que passa por um
 * trecho do contorno manda.
 */
export interface TracoDeAreia {
  modo: 'tirar' | 'por'
  /** Raio do pincel (px de mundo). */
  raio: number
  /** O traço (px de mundo). */
  pontos: RegionPoint[]
}

/**
 * ÁGUA (pedido de 12/11/2026, protótipo `docs/design/agua/`): um rio, um lago
 * ou um mar da ferramenta Água. A forma são os pontos de controle; a curva
 * suave sai deles (`lib/agua/forma.ts`). Campo novo e opcional: o app antigo
 * (0.5.61) ignora a lista e, se salvar, a perde.
 */
export interface DanoDaLava {
  readonly ligado: boolean
  /** Pontos de vida, de 1 a 20. */
  readonly quanto: number
  /** Fora da luta, de quantos em quantos segundos a Caixa do mestre pergunta de novo. */
  readonly aCadaS: number
}

export interface Agua extends PlayerSecret, NoPiso {
  id: string
  tipo: TipoDeAgua
  /** Pontos de controle (px de mundo). Rio: o traço, no sentido da correnteza; lago e mar: o contorno. */
  pontos: RegionPoint[]
  /** Base da cor (#rrggbb): o meio da profundidade; o raso e o fundo saem dela. */
  cor: string
  /** A cor pronta escolhida; ausente = cor livre. */
  corPronta?: CorProntaDaAgua
  /** Só rio: largura em casas (0,5 a 6). Ausente = 2. */
  largura?: number
  /** "Barra a passagem": a ficha do jogador não entra (a visão passa). Ausente = desligada; a lava nasce ligada. */
  barra?: true
  /** LAVA (pedido de 15/11/2026): o líquido do rio, lago ou mar. Ausente = água. */
  liquido?: 'lava'
  /** Correnteza do rio, 0 a 100. Ausente = 45. */
  velocidade?: number
  /** Tamanho das ondas, 0 a 100. Ausente = 50. */
  ondas?: number
  /** Espuma, 0 a 100. Ausente = 60. */
  espuma?: number
  /** Nome que o mestre deu ("Rio Grande"). Só do mestre: o recorte do jogador tira. */
  nome?: string
  /** Lago e mar: os traços do pincel de areia (13/11/2026). Ausente = a areia automática. Teto: 200 traços, 2000 pontos cada. */
  areia?: TracoDeAreia[]
  /**
   * AREIA NO MAR (28/12/2026, `lib/agua/bancos.ts`): a areia pintada, em qualquer lugar: a ilha, o banco de areia, a praia
   * mais larga. Cada anel é [x, y, x, y...] em px de mundo; o de fora anda num sentido, o buraco dele no outro, e nenhum
   * cruza outro. A água de verdade é o contorno menos esta areia. Pede o formato 22 do mapa. Ausente = nenhuma.
   */
  bancos?: number[][]
  /**
   * TERRA NO MAR (P46): as ilhas e a costa, em anéis como os de `bancos` ([x, y, x, y...] em px de mundo, a terra do lado de
   * dentro do de fora, e o anel dentro de outro é lagoa). Aqui aparece o chão do mapa; a areia de `bancos` pinta a praia por
   * cima. A água de verdade é o contorno, menos a terra, menos a areia. Pode passar do contorno. No mar pede o formato 48; no lago, onde é o
   * chão seco que a Caverna deixou cercado, pede o 73.
   */
  ilhas?: number[][]
  /** O rio da Caverna que cai: em cada degrau que ele atravessa há uma queda (`lib/agua/quedasDaCena.ts`). Ausente = passa liso, como antes. */
  cai?: true
  /** Lago e mar: o contorno liga os pontos por linhas retas (retângulo, ponto a ponto). Ausente = curva suave. */
  reto?: true
  /**
   * NÍVEL (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md`): na Alta a
   * água cobre a ponte e os degraus, e com "Barra a passagem" o jogador não
   * passa por cima deles (`lib/agua/regra.ts`). Ausente = Baixa. A 0.6.30
   * ignora o campo (mostra Baixa) e o perde se gravar.
   */
  nivel?: 'alta'
  /** Só rio: a margem do canal. Ausente = Natural. */
  beira?: 'pedra'
  /** Só lago: a água parada (não ondula). Ausente = correndo. */
  parada?: true
  /**
   * Só rio: o ANEL (pedido de 08/12/2026, "fazer um círculo com água"). O traço
   * fecha em volta: o último ponto repete o primeiro, para o app que não
   * conhece o campo (e a regra, o recorte e o campo de hoje) ver o anel
   * inteiro; com ele, a correnteza dá a volta sem nascente nem foz.
   */
  anel?: true
  /** Só lago: a SALA QUE INUNDA (6a, 15/12/2026). Ausente = a água de sempre. O app de antes do formato 3 perde o campo ao gravar. */
  enchente?: EnchenteDaAgua
  /** O mato na beira só desta água. Só do mestre. Ausente = o da cena. */
  mato?: MatoDaBeira
  /** A ferramenta Caverna pintou esta água (29/12/2026): é nela que o pincel dela junta, tira e apaga. SÓ DO MESTRE. Grava o formato 45. */
  daCaverna?: true
  /** A faixa de chão molhado (na lava, torrado) em volta desta água, 0 a 100. Ausente = nenhuma, como sempre. Grava o formato 45. */
  margemMolhada?: number
  /** Só na lava: o claro que ela joga em volta, 0 a 100. Ausente = nenhum, como sempre. Grava o formato 45. */
  brilhoDaLava?: number
  /** A ÁGUA VIVA (`lib/agua/viva.ts`), 0 a 100: quanto o fundo escurece, os veios de luz que andam, a beira torta e a névoa no pé da queda. Ausente = o desenho de sempre. */
  funda?: number
  veios?: number
  beiraQuebrada?: number
  nevoaDaQueda?: number
  /** SÓ NA LAVA, só do mestre (`regras/lavaQueFere.ts`): fere quem está nela. Ausente = não fere. Nunca vai à jogadora. */
  dano?: DanoDaLava
  /** O som das quedas deste rio no relevo (30/12/2026). Ausente = caladas, como sempre. Quem joga só o recebe se conhece uma queda. */
  som?: SomDoObjeto
  /** SÓ NO APP, nunca no arquivo: a água de mentira do mar do fundo da cena (`lib/agua/areiaDoFundo.ts`): só a areia e o raso em volta dela se desenham. */
  doFundo?: true
  /** SÓ NO RECORTE DO JOGADOR: a água cortada ao que ele conhece. */
  recorte?: RecorteDaAgua
}

export interface FloorStyle {
  fillColor: string
  /** `null` = sem contorno. */
  strokeColor: string | null
  strokeWidth: number
  /**
   * Precisão do contorno: distância entre amostras do campo, em px de mundo.
   * `undefined` === 2. Menor = detalhe de 1 px sobrevive, cálculo mais lento.
   */
  sampleStep?: number
  /**
   * 'raster' = render fiel de minimapa: chão, contorno, linhas e portas
   * rasterizados por software com antisserrilhado por cobertura
   * (lib/minimapRaster.ts). `undefined` === 'vector' (renderers do Pixi).
   */
  renderMode?: 'vector' | 'raster'
  /** Opacidade do contorno no render fiel. `undefined` === 1. */
  strokeAlpha?: number
  /** Opacidade das linhas no render fiel. `undefined` === 1. */
  lineAlpha?: number
}
