import type { MaterialDaParede } from '../../types/map'

/**
 * O CATÁLOGO DOS MATERIAIS DA PAREDE (pedido de 07/11/2026) e o LUGAR ÚNICO das
 * imagens deles: `texturas/paredes/imagens/<material>.png`. Material novo é uma
 * linha no catálogo abaixo e um PNG com o id dele.
 *
 * A PAREDE EM PEÇAS (pedido de 10/11/2026: "parece mais chão do que uma parede"):
 * a imagem deixou de ser um desenho de fachada esticado na tira. Agora o app
 * monta a parede vista de cima peça por peça (`pixi/paredeEmPecas.ts`: blocos em
 * fiadas ao longo da parede, pilar no canto, tampa na ponta, luz e sombra na
 * direção do mapa) e a imagem é a FOLHA DE PEÇAS do material: só a matéria de
 * cada peça e as cores dele. A RECEITA de cada material (quantas fiadas, o
 * tamanho do bloco, a junta, o bisel) mora aqui, no catálogo.
 *
 * O formato da folha (`FORMATO_DA_IMAGEM`), PNG de 512 x 512 px com alfa, 1 texel
 * = 1 px do mundo a 64 px por casa:
 *  - 7 FAIXAS de tom de 40 px (linhas 0 a 279): a face de um bloco é uma janela
 *    numa faixa; o x repete (a janela começa em qualquer x);
 *  - 12 TAMPAS de 40 x 40 (linhas 280 a 319): a peça do canto e da ponta (laje,
 *    pilar, esteio, mourão, chapa);
 *  - RAMPAS de 64 px (linhas 320 a 383): cor fixa com o alfa de 0 (em cima) a 1
 *    (embaixo), para a luz, o escuro do bisel, a sombra no chão e os detalhes;
 *  - CORES chapadas (linhas 384 a 447): contorno, junta, detalhe claro e escuro;
 *  - PONTOS (linhas 448 a 511): disco de borda macia (prego, rebite).
 * O gerador (Python, determinístico) fica no estúdio, como o das texturas de
 * 07/11: `jogos/texturas-labirinto/prova/paredes/gerar_paredes_v2.py`.
 *
 * As imagens vão dentro do app pelo Vite (arquivo próprio em `assets/` com hash
 * no nome), como as do Desenhado: o jogador as recebe pela mesma rota.
 */
export const FORMATO_DA_IMAGEM = {
  /** Lado da folha em texels. */
  lado: 512,
  /** A casa em que 1 texel vale 1 px do mundo; noutra grade a peça escala junto. */
  casa: 64,
  /** Altura de uma faixa de tom e lado de uma tampa, em texels. */
  faixa: 40,
  faixas: 7,
  /** A sobra de cada lado da faixa: a face usa no máximo o miolo (`faixa - 2 * sobra`). */
  sobraDaFaixa: 4,
  tampasY: 280,
  tampas: 12,
  /** As células de 64 px das rampas, das cores e dos pontos. */
  cela: 64,
  rampasY: 320,
  /** Dentro da célula da rampa, o alfa vai de 0 (nesta linha) a 1 (em `rampaFim`). */
  rampaInicio: 8,
  rampaFim: 56,
  coresY: 384,
  pontosY: 448,
} as const

/** As colunas das rampas (alfa de 0 a 1 numa cor fixa). */
export const RAMPA = { luz: 0, bisel: 1, sombra: 2, junta: 3, claro: 4, escuro: 5, contorno: 6 } as const
/** As colunas das cores chapadas. */
export const COR = { contorno: 0, junta: 1, claro: 2, escuro: 3 } as const
/** As colunas dos pontos (discos). */
export const PONTO = { claro: 0, escuro: 1, luz: 2 } as const

/** O enfeite por cima dos blocos: nenhum, pregos na ponta da tábua, rebites na chapa, nós e amarras no bambu, barbante no feixe. */
export type DetalheDaParede = 'nenhum' | 'pregos' | 'rebites' | 'amarras' | 'barbante'

/** Como a parede do material é montada. Medidas em px do mundo a 64 px por casa. */
export interface ReceitaDaParede {
  /** A espessura a partir da qual entra mais uma fiada: `[15, 44]` = 1 até 15 px, 2 até 44, 3 acima. */
  readonly fiadasAte: readonly number[]
  /** O comprimento médio do bloco: a fundura da fiada vezes isto, dentro de `[min, max]`. */
  readonly passo: { readonly porFundura: number; readonly min: number; readonly max: number }
  /** Quanto a junta sai do lugar (fração do passo, até 0,4: acima disso a amarração entre fiadas se perde). */
  readonly varia: number
  /** A chance de uma junta sumir e os dois blocos virarem um mais comprido. */
  readonly funde: number
  /** A largura da junta entre as peças. */
  readonly junta: number
  /** Quanto a pedra irregular come da junta, peça a peça (0 = aparelhada). */
  readonly tremor: number
  /** A largura do bisel e a força da luz e do escuro nele (0 a 1). */
  readonly bisel: number
  readonly luz: number
  readonly sombra: number
  /** `reta`: a face é a matéria na escala do mundo. `rolica`: a faixa inteira atravessa a peça (colmo, feixe). */
  readonly face: 'reta' | 'rolica'
  /** A tampa (canto e ponta) leva bisel nas arestas? A redonda (mourão, feixe) não. */
  readonly tampaComBisel: boolean
  readonly detalhe: DetalheDaParede
  /**
   * O passo do desenho pintado na faixa (a janela da Parede de janelinhas), em texels da folha: a peça começa e acaba no meio
   * de um vão, e a janela não sai cortada. Ausente: a faixa começa em qualquer ponto da folha.
   */
  readonly modulo?: number
}

export interface MaterialDoCatalogo {
  readonly id: MaterialDaParede
  readonly nome: string
  readonly descricao: string
  readonly receita: ReceitaDaParede
  /** Já tem outro no lugar: segue desenhando a parede que o usa, e só aparece na lista para ela. */
  readonly antiga?: true
  /**
   * A FAIXA PINTADA ao comprido, por cima das peças (30/12/2026), na cor da parede (`Wall.color`): a `cor` é a de quem não escolheu, e a
   * `largura`, a fração da espessura. Não está na imagem: quem a pinta é `pixi/faixaDaParede.ts`.
   */
  readonly faixa?: { readonly cor: string; readonly largura: number }
}

/** A rocha enrugada, nas cores da rocha do subsolo (`ROCHAS` de `texturas/meioTermo/materiais.ts`). */
const ROCHAS_ENRUGADAS: readonly (readonly [MaterialDaParede, string, string])[] = [
  ['rocha-enrugada-cinza', 'Rocha enrugada cinza (antiga)', 'Rocha bruta de caverna, partida em pedaços tortos, sem fiada nem junta.'],
  ['rocha-enrugada-parda', 'Rocha enrugada parda (antiga)', 'A rocha enrugada na cor de terra das minas.'],
  ['rocha-enrugada-vulcanica', 'Rocha enrugada vulcânica (antiga)', 'A rocha enrugada escura e arroxeada do vulcão.'],
  ['rocha-enrugada-gelo', 'Rocha enrugada de gelo (antiga)', 'A rocha enrugada azul e clara da caverna de gelo.'],
  ['rocha-enrugada-arenito', 'Rocha enrugada de deserto (antiga)', 'A rocha enrugada cor de areia do deserto.'],
  ['rocha-enrugada-cristal', 'Rocha enrugada de cristal (antiga)', 'A rocha enrugada lilás da gruta de cristal.'],
]
/** A rocha enrugada pintada pela mesma conta da caverna cavada, nas seis cores dela. */
const PEDRAS_DA_CAVERNA: readonly (readonly [MaterialDaParede, string, string])[] = [
  ['pedra-da-caverna-cinza', 'Rocha enrugada cinza', 'A mesma pedra da caverna, numa parede fina: uma massa só, dobrada, sem fiada nem junta.'],
  ['pedra-da-caverna-parda', 'Rocha enrugada parda', 'A pedra da caverna na cor de terra das minas.'],
  ['pedra-da-caverna-vulcanica', 'Rocha enrugada vulcânica', 'A pedra da caverna escura e arroxeada do vulcão.'],
  ['pedra-da-caverna-gelo', 'Rocha enrugada de gelo', 'A pedra azul e clara da caverna de gelo.'],
  ['pedra-da-caverna-arenito', 'Rocha enrugada de deserto', 'A pedra da caverna cor de areia do deserto.'],
  ['pedra-da-caverna-cristal', 'Rocha enrugada de cristal', 'A pedra lilás da gruta de cristal.'],
]
const DA_ROCHA_ENRUGADA: ReceitaDaParede = {
  fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 0, tremor: 0, bisel: 0, luz: 0.26, sombra: 0.42, face: 'rolica', tampaComBisel: false, detalhe: 'nenhum',
}

/** As três paredes da casa de máquinas: a montagem da Parede de canos, com o desenho a cada 128 texels da folha. */
const DA_CASA_DE_MAQUINAS: ReceitaDaParede = {
  fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 0, tremor: 0, bisel: 1.4, luz: 0.14, sombra: 0.26, face: 'rolica', tampaComBisel: true, detalhe: 'nenhum', modulo: 128,
}

/**
 * A ordem é a da tela: o castelo primeiro (o pedido do usuário), as pedras, o barro, as madeiras (a nova, a velha e
 * os troncos), as fibras, o metal e, no fim, a base militar (concreto e sacos de areia). As quatro de 14/11/2026 (a
 * pedra com musgo, a madeira velha, os troncos e as duas da base militar) são do pedido "texturas novas de madeira,
 * pedra, base militar". As três do lote L3 das referências de 15/11/2026 (o mármore preto, a rocha de caverna e o
 * azulejo de hospital) entram no FIM, e não junto das pedras e do barro: a posição do material na lista entra na
 * semente das juntas (`pixi/paredeEmPecas.ts`, `topoDoTrecho`), e um material no meio mudaria os blocos de toda
 * parede já desenhada dos que vêm depois dele.
 */
export const MATERIAIS_DA_PAREDE: readonly MaterialDoCatalogo[] = [
  {
    id: 'castelo',
    nome: 'Castelo',
    descricao: 'Pedra aparelhada em fiadas, com pilar nos cantos.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 2.2, min: 16, max: 40 }, varia: 0.4, funde: 0.2, junta: 1.4, tremor: 0, bisel: 2.2, luz: 0.46, sombra: 0.4, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  {
    id: 'pedra-rustica',
    nome: 'Pedra rústica',
    descricao: 'Pedras irregulares, fenda escura entre elas.',
    receita: { fiadasAte: [15, 36], passo: { porFundura: 1.5, min: 11, max: 30 }, varia: 0.4, funde: 0.12, junta: 1.6, tremor: 1.7, bisel: 2.4, luz: 0.4, sombra: 0.44, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Pedra com musgo (14/11/2026) parte da Pedra rústica: a laje é mais chata, a pedra um pouco maior e menos torta.
  {
    id: 'pedra-musgo',
    nome: 'Pedra com musgo',
    descricao: 'Pedras cinza e frias, com musgo nas juntas e em manchas no topo.',
    receita: { fiadasAte: [15, 36], passo: { porFundura: 1.7, min: 13, max: 34 }, varia: 0.4, funde: 0.15, junta: 1.8, tremor: 1.3, bisel: 2.2, luz: 0.38, sombra: 0.42, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  {
    id: 'tijolo',
    nome: 'Tijolo',
    descricao: 'Tijolos de barro em fiadas amarradas, pilar de pedra nos cantos.',
    receita: { fiadasAte: [15, 27, 44], passo: { porFundura: 2.05, min: 14, max: 26 }, varia: 0.16, funde: 0, junta: 1.2, tremor: 0, bisel: 1.4, luz: 0.32, sombra: 0.34, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  {
    id: 'madeira',
    nome: 'Madeira',
    descricao: 'Tábuas ao longo da parede, com emendas, pregos e esteio nos cantos.',
    receita: { fiadasAte: [15, 27], passo: { porFundura: 0, min: 118, max: 118 }, varia: 0.4, funde: 0.25, junta: 0.9, tremor: 0, bisel: 1.2, luz: 0.3, sombra: 0.32, face: 'reta', tampaComBisel: true, detalhe: 'pregos' },
  },
  // A Madeira velha (14/11/2026, a parede do chão `madeira-gasta`) parte da Madeira: as mesmas tábuas com pregos e o
  // esteio serrado no canto, a tábua um pouco mais curta e mais desencontrada (a parede remendada de celeiro e ruína).
  {
    id: 'madeira-gasta',
    nome: 'Madeira velha',
    descricao: 'Tábuas acinzentadas pelo tempo, com rachas, nós escuros e uma ou outra úmida.',
    receita: { fiadasAte: [15, 27], passo: { porFundura: 0, min: 96, max: 96 }, varia: 0.4, funde: 0.2, junta: 1, tremor: 0, bisel: 1.2, luz: 0.28, sombra: 0.32, face: 'reta', tampaComBisel: true, detalhe: 'pregos' },
  },
  // Os Troncos (14/11/2026, a parede do chão `troncos`): a cabana de TRONCOS DEITADOS, vista de cima. Roliça como o
  // bambu, mas um tronco só na grossura toda, comprido e emendado de ponta a ponta; na ponta e no canto, a tampa é o
  // topo serrado (o corte com os anéis e o anel de casca), sem bisel. A paliçada em pé lia como lajota sem um detalhe
  // novo na montagem, e detalhe novo não entra (briefing do integrador de texturas).
  {
    id: 'troncos',
    nome: 'Troncos',
    descricao: 'Troncos deitados com casca, a ponta serrada à mostra nos cantos.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 170, max: 250 }, varia: 0.25, funde: 0.1, junta: 1.2, tremor: 0, bisel: 0, luz: 0.3, sombra: 0.36, face: 'rolica', tampaComBisel: false, detalhe: 'nenhum' },
  },
  {
    id: 'bambu',
    nome: 'Bambu',
    descricao: 'Colmos de bambu deitados lado a lado, com os nós e as amarras.',
    receita: { fiadasAte: [9, 15, 23, 29], passo: { porFundura: 0, min: 42, max: 42 }, varia: 0.4, funde: 0.1, junta: 1, tremor: 0, bisel: 0, luz: 0.22, sombra: 0.26, face: 'rolica', tampaComBisel: false, detalhe: 'amarras' },
  },
  {
    id: 'palha',
    nome: 'Palha',
    descricao: 'Feixes de palha amarrados com barbante.',
    receita: { fiadasAte: [15, 36], passo: { porFundura: 0, min: 40, max: 40 }, varia: 0.3, funde: 0, junta: 1.2, tremor: 0, bisel: 0, luz: 0.16, sombra: 0.22, face: 'rolica', tampaComBisel: false, detalhe: 'barbante' },
  },
  {
    id: 'ferro',
    nome: 'Ferro',
    descricao: 'Chapas de ferro rebitadas.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 78, max: 78 }, varia: 0.35, funde: 0.15, junta: 1, tremor: 0, bisel: 1.3, luz: 0.4, sombra: 0.46, face: 'reta', tampaComBisel: true, detalhe: 'rebites' },
  },
  // O Concreto (14/11/2026) parte do Ferro: uma fiada de painéis compridos, sem enfeite por cima.
  {
    id: 'concreto',
    nome: 'Concreto',
    descricao: 'Painéis de concreto moldado, junta fina e pilar de concreto nos cantos.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 72, max: 72 }, varia: 0.2, funde: 0.1, junta: 1, tremor: 0, bisel: 1.2, luz: 0.32, sombra: 0.38, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // Os Sacos de areia (14/11/2026) partem da Palha (face roliça, sem bisel), com um pouco de tremor porque o saco não
  // assenta reto; o amarrado das pontas é o barbante, o detalhe mais parecido que existe.
  {
    id: 'sacos-de-areia',
    nome: 'Sacos de areia',
    descricao: 'Sacos de juta cor de areia empilhados em fiadas desencontradas, amarrados nas pontas.',
    receita: { fiadasAte: [15, 36], passo: { porFundura: 0, min: 32, max: 32 }, varia: 0.3, funde: 0, junta: 1.4, tremor: 1, bisel: 0, luz: 0.2, sombra: 0.26, face: 'rolica', tampaComBisel: false, detalhe: 'barbante' },
  },
  // O Mármore preto (lote L3, 15/11/2026) parte do Castelo: blocos aparelhados, o bloco um pouco mais comprido (o
  // mármore é serrado em placa), a junta fina e o bisel curto e brilhante da pedra polida.
  {
    id: 'marmore-preto',
    nome: 'Mármore preto',
    descricao: 'Blocos de mármore negro polido, com veios claros e junta fina.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 2.4, min: 18, max: 44 }, varia: 0.35, funde: 0.15, junta: 1, tremor: 0, bisel: 1.4, luz: 0.42, sombra: 0.3, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Rocha de caverna (lote L3, 15/11/2026, a parede do chão `rocha-de-caverna`) parte da Pedra rústica, mas em
  // massas maiores: menos fiadas, a pedra mais comprida e mais fundida com a vizinha, torta, e a luz mais fraca da
  // rocha escura. Com a pedra menor e a fenda mais larga (a primeira folha, 16/11/2026) a parede lia como cascalho
  // assentado, não como rocha.
  {
    id: 'rocha-de-caverna',
    nome: 'Rocha de caverna',
    descricao: 'Rocha bruta e escura, em massas tortas com fendas fundas entre elas.',
    receita: { fiadasAte: [18, 44], passo: { porFundura: 2, min: 16, max: 44 }, varia: 0.4, funde: 0.3, junta: 1.6, tremor: 1.8, bisel: 2.6, luz: 0.3, sombra: 0.5, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // O Azulejo de hospital (lote L3, 15/11/2026): azulejo de metro, peças pequenas de 2 por 1 em fiadas desencontradas
  // (como o Bambu, até cinco fiadas na parede grossa), junta fina e reta, sem tremor, e o vidrado que brilha no bisel.
  {
    id: 'azulejo-de-hospital',
    nome: 'Azulejo de hospital',
    descricao: 'Azulejos verde-claros e gastos, com rejunte branco.',
    receita: { fiadasAte: [9, 17, 26, 35], passo: { porFundura: 2, min: 12, max: 22 }, varia: 0.03, funde: 0, junta: 1, tremor: 0, bisel: 0.9, luz: 0.5, sombra: 0.3, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A leva de 24/11/2026 (docs/design/objetos-24-11/LISTA.md). Os três no fim, na ordem da lista.
  {
    id: 'tijolo-com-chapas',
    nome: 'Tijolo com chapas',
    descricao: 'Tijolo cor de vinho encardido, com chapa de ferro aparafusada nas quinas e nas pontas e cinta de ferro atravessando a parede.',
    receita: { fiadasAte: [15, 27, 44], passo: { porFundura: 2.05, min: 14, max: 26 }, varia: 0.16, funde: 0, junta: 1.2, tremor: 0, bisel: 1.4, luz: 0.3, sombra: 0.36, face: 'reta', tampaComBisel: true, detalhe: 'amarras' },
  },
  {
    id: 'tabuas-remendadas',
    nome: 'Tábuas remendadas',
    descricao: 'Tábuas de reaproveitamento, cada uma de uma cor e largura, com remendos e pregos à vista.',
    receita: { fiadasAte: [15, 27], passo: { porFundura: 0, min: 64, max: 64 }, varia: 0.4, funde: 0.2, junta: 1.1, tremor: 0, bisel: 1.2, luz: 0.28, sombra: 0.32, face: 'reta', tampaComBisel: true, detalhe: 'pregos' },
  },
  {
    id: 'pedra-de-fortaleza',
    nome: 'Pedra de fortaleza',
    descricao: 'Blocos de basalto quase preto, aparelhados, de junta fina.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 7, min: 40, max: 70 }, varia: 0.4, funde: 0, junta: 1, tremor: 0, bisel: 2, luz: 0.48, sombra: 0.34, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // O plano de arte por tema de 28/11/2026 (L02 e L03), no FIM pela semente das juntas. O Ossuário, com a receita do
  // desenhista: uma fiada só até 24 px, para os crânios saírem 1:1.
  {
    id: 'ossuario',
    nome: 'Ossuário',
    descricao: 'Ossos e crânios empilhados, a parede das catacumbas vista de cima, com um crânio sobre os ossos nas pontas.',
    receita: { fiadasAte: [24, 48], passo: { porFundura: 0, min: 90, max: 140 }, varia: 0.3, funde: 0.3, junta: 1, tremor: 1.2, bisel: 0, luz: 0.2, sombra: 0.3, face: 'reta', tampaComBisel: false, detalhe: 'nenhum' },
  },
  // A muralha de calcário do L03. As AMEIAS (o merlão e a seteira alternados na fiada de fora) são geometria de
  // `pixi/paredeEmPecas.ts` que ainda não existe: até lá ela é a muralha lisa, e o nome não promete as ameias. O id já
  // é o da muralha com ameias, para o mapa salvo ganhar as ameias quando elas chegarem. Receita das medidas da amostra
  // do estúdio (`prova/paredes/materiais/muralha-com-ameias.py`), em blocos de muralha.
  {
    id: 'muralha-com-ameias',
    nome: 'Muralha de calcário',
    descricao: 'Calcário cinza-mel gasto pela chuva, em fiadas aparelhadas de blocos grandes, com líquen nas juntas.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 2.5, min: 22, max: 48 }, varia: 0.36, funde: 0.2, junta: 1.5, tremor: 0, bisel: 2.2, luz: 0.44, sombra: 0.38, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A onda 2 do plano (28/11/2026, L04 a L06), no FIM pela semente das juntas, cada uma com a montagem que o desenhista
  // apontou no estúdio. A Rocha com veios (L04) monta como a Rocha de caverna: a mesma pedra, com o veio de minério.
  {
    id: 'rocha-com-veios',
    nome: 'Rocha com veios',
    descricao: 'Rocha bruta e escura da mina, em massas tortas, cortada por veios de minério.',
    receita: { fiadasAte: [18, 44], passo: { porFundura: 2, min: 16, max: 44 }, varia: 0.4, funde: 0.3, junta: 1.6, tremor: 1.8, bisel: 2.6, luz: 0.3, sombra: 0.5, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // O Tijolo com limo (L05) é uma versão do Tijolo: a mesma amarração, a junta tomada pelo limo.
  {
    id: 'tijolo-com-limo',
    nome: 'Tijolo com limo',
    descricao: 'Tijolo velho e molhado do esgoto, encardido de verde, com limo nas juntas.',
    receita: { fiadasAte: [15, 27, 44], passo: { porFundura: 2.05, min: 14, max: 26 }, varia: 0.16, funde: 0, junta: 1.2, tremor: 0, bisel: 1.4, luz: 0.32, sombra: 0.34, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Parede caiada (L06) monta como o Concreto: uma fiada de painéis compridos (o reboco é corrido), sem enfeite.
  {
    id: 'parede-caiada',
    nome: 'Parede caiada',
    descricao: 'Reboco branco de cal, gasto, com a pedra aparecendo onde a cal caiu.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 72, max: 72 }, varia: 0.2, funde: 0.1, junta: 1, tremor: 0, bisel: 1.2, luz: 0.32, sombra: 0.38, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Taipa (L07, a onda 3) monta como a Parede caiada: uma fiada de panos compridos, emenda fraca, e o esteio de
  // madeira nas tampas dos cantos.
  {
    id: 'taipa',
    nome: 'Taipa',
    descricao: 'Pau a pique: barro com palha alisado à mão, rachado, com a trama de varas onde o barro caiu e esteio de madeira nos cantos.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 72, max: 72 }, varia: 0.2, funde: 0.1, junta: 1, tremor: 0, bisel: 1.2, luz: 0.3, sombra: 0.36, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Pedra nevada (L08) monta como a Pedra com musgo: a mesma receita, a neve em colchão no meio de cada faixa.
  {
    id: 'pedra-nevada',
    nome: 'Pedra nevada',
    descricao: 'Pedras de granito frio com neve no alto de cada bloco.',
    receita: { fiadasAte: [15, 36], passo: { porFundura: 1.7, min: 13, max: 34 }, varia: 0.4, funde: 0.15, junta: 1.8, tremor: 1.3, bisel: 2.2, luz: 0.38, sombra: 0.42, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Obsidiana (L09) monta como o Mármore preto, com o bloco mais curto e mais variado (obsidiana se lasca em bloco,
  // não se serra em placa) e a junta, o bisel, a luz e a sombra da amostra do estúdio (`prova/paredes/materiais/obsidiana.py`).
  {
    id: 'obsidiana',
    nome: 'Obsidiana',
    descricao: 'Vidro vulcânico negro-violeta em blocos lascados, com a fratura em conchas e o brilho frio do polido.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 1.9, min: 15, max: 34 }, varia: 0.45, funde: 0.15, junta: 1, tremor: 0, bisel: 1.6, luz: 0.5, sombra: 0.32, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A Chapa de latão (L10, a onda 4) é irmã do Ferro: chapas rebitadas, o passo um pouco mais curto e a luz do latão
  // fosco, com a receita do desenhista (`prova/paredes/materiais/chapa-de-latao.py`).
  {
    id: 'chapa-de-latao',
    nome: 'Chapa de latão',
    descricao: 'Chapas de latão fosco rebitadas, com pátina e um verdete ralo nas emendas.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 64, max: 64 }, varia: 0.3, funde: 0.12, junta: 1, tremor: 0, bisel: 1.4, luz: 0.42, sombra: 0.44, face: 'reta', tampaComBisel: true, detalhe: 'rebites' },
  },
  // Os Blocos de arenito (L12) montam como o Castelo, com a junta um nada mais larga da argamassa de areia; o Adobe
  // (L12) monta como a Parede caiada, porque o reboco é corrido. As duas com a montagem que o desenhista apontou no
  // estúdio (`prova/paredes/materiais/blocos-de-arenito.py` e `adobe.py`).
  {
    id: 'blocos-de-arenito',
    nome: 'Blocos de arenito',
    descricao: 'Blocos de arenito cor de mel em fiadas, com a argamassa de areia, a pátina do deserto e os alvéolos do vento.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 2.2, min: 16, max: 40 }, varia: 0.4, funde: 0.2, junta: 1.6, tremor: 0, bisel: 2.2, luz: 0.46, sombra: 0.4, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  {
    id: 'adobe',
    nome: 'Adobe',
    descricao: 'Reboco de barro claro alisado à mão, rachado, com os tijolos de adobe aparecendo onde o reboco caiu.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 72, max: 72 }, varia: 0.2, funde: 0.1, junta: 1, tremor: 0, bisel: 1.2, luz: 0.32, sombra: 0.38, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // A leva de 14/12/2026, com a montagem que o desenhista apontou no estúdio. O Ferro remendado é irmão do Ferro, de chapa
  // mais comprida e de comprimentos desiguais.
  {
    id: 'ferro-remendado',
    nome: 'Ferro remendado',
    descricao: 'Chapas de ferro velho de comprimentos desiguais, rebitadas, com cintas de remendo aparafusadas e ferrugem nas juntas.',
    receita: { fiadasAte: [], passo: { porFundura: 5.5, min: 78, max: 140 }, varia: 0.4, funde: 0.2, junta: 1.5, tremor: 0, bisel: 1.3, luz: 0.4, sombra: 0.5, face: 'reta', tampaComBisel: true, detalhe: 'rebites' },
  },
  // A Parede de janelinhas é um muro corrido: a fileira de nichos está pintada na faixa, doze por folha (o `modulo`).
  {
    id: 'parede-de-janelas',
    nome: 'Parede de janelinhas',
    descricao: 'Muro de pedra azulada com uma fileira de nichos de vidro no topo, uns acesos e outros escuros.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 1, tremor: 0, bisel: 1.3, luz: 0.3, sombra: 0.46, face: 'reta', tampaComBisel: true, detalhe: 'nenhum', modulo: 512 / 12 },
  },
  // A leva de 15/12/2026: o casco vinho rebitado e a parede de canos, de passo certo como a de janelinhas (a cobre-junta e
  // a braçadeira caem na dobra, com junta 0).
  {
    id: 'casco-vinho',
    nome: 'Casco vinho rebitado',
    descricao: 'Chapa grossa e curva, cor de vinho escuro, com cobre-junta de ferro a cada duas casas e fiada dupla de rebites.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 0, tremor: 0, bisel: 1.4, luz: 0.2, sombra: 0.46, face: 'rolica', tampaComBisel: true, detalhe: 'nenhum', modulo: 128 },
  },
  {
    id: 'parede-de-canos',
    nome: 'Parede de canos',
    descricao: 'Três canos deitados lado a lado, de cobre, de ferro e de aço arroxeado, presos por braçadeiras, com uma válvula de latão aqui e ali.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 0, tremor: 0, bisel: 1.4, luz: 0.1, sombra: 0.22, face: 'rolica', tampaComBisel: true, detalhe: 'nenhum', modulo: 512 / 5 },
  },
  // A Sebe de folhas (20/12/2026, pedido do dono: "uma parede de folhas"; o desenho A da folha de prova, a sebe aparada, aprovado
  // por ele; `prova/paredes/materiais/sebe.py` no estúdio). Entra no FIM da lista: a posição do material entra na semente das juntas.
  // Monta como a de canos: uma peça só por trecho, sem junta nem enfeite (a folha é um grão corrido), a face roliça e a tampa redonda,
  // para o canto fechar contínuo e meio redondo. Não confundir com o OBJETO `sebe` (móvel de 2 x 0,5 casa): este é a parede.
  {
    id: 'sebe',
    nome: 'Sebe de folhas',
    descricao: 'Cerca viva aparada, de folha miúda e densa, com o ombro escuro e a borda reta.',
    receita: { fiadasAte: [], passo: { porFundura: 0, min: 512, max: 512 }, varia: 0, funde: 1, junta: 0, tremor: 0, bisel: 0, luz: 0.22, sombra: 0.32, face: 'rolica', tampaComBisel: false, detalhe: 'nenhum' },
  },
  // O subsolo (29/12/2026; `prova/paredes/materiais/rocha-enrugada.py` no estúdio), no FIM pela semente das juntas. A Rocha de
  // caverna de antes é um muro de blocos; a enrugada é uma massa só, e monta como a sebe: uma peça por trecho, sem junta, com o
  // ombro roído pintado na faixa. As seis cores são as mesmas da rocha das peças e do carimbo, com o mesmo desenho: trocar a cor
  // não troca as frestas.
  ...ROCHAS_ENRUGADAS.map(([id, nome, descricao]): MaterialDoCatalogo => ({ id, nome, descricao, receita: DA_ROCHA_ENRUGADA, antiga: true })),
  // A escorada tem o travessão de madeira pintado na faixa a cada 128 texels (o `modulo`): a peça começa e acaba no meio do vão.
  {
    id: 'rocha-escorada',
    nome: 'Rocha escorada',
    descricao: 'Rocha parda da mina entre pranchas, com um travessão de madeira aparafusado a cada duas casas e esteio nos cantos.',
    receita: { ...DA_ROCHA_ENRUGADA, modulo: 128 },
  },
  // A casa de máquinas (29/12/2026; `prova/paredes/materiais/casa-de-maquinas.py` no estúdio), no FIM pela semente das juntas. As três
  // montam como a Parede de canos, com o desenho a cada 128 texels: o cobre-junta, a braçadeira e a roda caem no meio da peça.
  {
    id: 'ferro-com-friso',
    nome: 'Ferro com friso de latão',
    descricao: 'Chapa de ferro quase preta, rebitada, com um friso de latão aparafusado de cada lado e cobre-junta a cada duas casas.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  {
    id: 'ferro-com-canos',
    nome: 'Ferro com canos',
    descricao: 'Chapa de ferro com um cano grosso de cobre e um fino de latão correndo por ela, presos por braçadeiras.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  {
    id: 'vitral-de-engrenagem',
    nome: 'Vitral de engrenagem',
    descricao: 'Vidro azul-esverdeado em moldura de latão, com engrenagens de vidro âmbar presas no chumbo.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  // A pedra da caverna (29/12/2026; `prova/paredes/materiais/pedra-da-caverna.ts` no estúdio, que chama o pintor da caverna daqui), no
  // FIM pela semente das juntas. Monta como a rocha enrugada antiga, que ela substitui na lista.
  ...PEDRAS_DA_CAVERNA.map(([id, nome, descricao]): MaterialDoCatalogo => ({ id, nome, descricao, receita: DA_ROCHA_ENRUGADA })),
  // As bases no céu (30/12/2026), no FIM pela semente das juntas. Montam como as da casa de máquinas: a janela acesa e o balaústre caem no meio
  // da peça.
  {
    id: 'ferro-com-vitral-ambar',
    nome: 'Ferro com vitral âmbar',
    descricao: 'Chapa de ferro rebitada com janelas compridas de vidro âmbar aceso, em losangos, na moldura de latão.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  {
    id: 'parapeito-de-latao',
    nome: 'Parapeito de latão',
    descricao: 'Corrimão grosso de latão em cima de balaústres, com um remate redondo a cada casa.',
    receita: { ...DA_CASA_DE_MAQUINAS, modulo: 64 },
  },
  // A base de transmissão (30/12/2026), no FIM pela semente das juntas: a montagem do Castelo, com o bloco mais comprido e a junta rasa.
  {
    id: 'pedra-branca-com-faixa',
    nome: 'Pedra branca com faixa',
    descricao: 'Pedra clara aparelhada, com uma faixa pintada ao comprido na cor que você escolher.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 2.6, min: 20, max: 48 }, varia: 0.3, funde: 0.2, junta: 1, tremor: 0, bisel: 1.8, luz: 0.42, sombra: 0.28, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
    faixa: { cor: '#35618f', largura: 0.36 },
  },
  // O vulcão (30/12/2026), no FIM pela semente das juntas. As colunas montam corridas, como a rocha enrugada: o corte dos prismas está pintado
  // na faixa. A obsidiana com brasa é a Obsidiana de cima, com a rachadura acesa em umas pedras e a junta vermelha de quem tem fogo por dentro.
  {
    id: 'basalto-em-colunas-com-brasa',
    nome: 'Basalto em colunas com brasa',
    descricao: 'Prismas de basalto encostados uns nos outros, vistos pela ponta, com o fogo aparecendo entre alguns deles.',
    receita: { ...DA_ROCHA_ENRUGADA, luz: 0.16, sombra: 0.34 },
  },
  {
    id: 'obsidiana-com-brasa',
    nome: 'Obsidiana com brasa',
    descricao: 'Vidro vulcânico negro-violeta em blocos lascados, com rachaduras acesas em algumas pedras.',
    receita: { fiadasAte: [15, 44], passo: { porFundura: 1.9, min: 15, max: 34 }, varia: 0.45, funde: 0.15, junta: 1.2, tremor: 0, bisel: 1.6, luz: 0.5, sombra: 0.32, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
  },
  // O dieselpunk (31/12/2026), depois das de antes pela semente das juntas. As cinco têm a faixa pintada, que é a cor do mestre: fina no caixilho e na chapa, mais
  // larga no capeamento do tijolo. O tijolo monta como o Tijolo; as outras, como as da casa de máquinas, com o desenho a cada 128 texels.
  {
    id: 'concreto-rebitado',
    nome: 'Concreto com chapas',
    descricao: 'Concreto manchado de óleo, com chapa de aço rebitada a cada duas casas e uma faixa pintada na cor que você escolher.',
    receita: DA_CASA_DE_MAQUINAS,
    faixa: { cor: '#b08a3a', largura: 0.2 },
  },
  {
    id: 'aco-rebitado',
    nome: 'Aço rebitado',
    descricao: 'Chapa de aço escuro com cobre-junta, duas fiadas de rebites, ferrugem e uma faixa pintada na cor que você escolher.',
    receita: DA_CASA_DE_MAQUINAS,
    faixa: { cor: '#7e3e30', largura: 0.2 },
  },
  {
    id: 'tijolo-com-fuligem',
    nome: 'Tijolo com fuligem',
    descricao: 'Tijolo de fábrica encardido de fumaça, com o capeamento de pedra em cima na cor que você escolher.',
    receita: { fiadasAte: [15, 27, 44], passo: { porFundura: 2.05, min: 14, max: 26 }, varia: 0.16, funde: 0, junta: 1.2, tremor: 0, bisel: 1.4, luz: 0.28, sombra: 0.34, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
    faixa: { cor: '#5c564e', largura: 0.26 },
  },
  {
    id: 'vidro-aramado',
    nome: 'Vidro aramado',
    descricao: 'Caixilho de aço com vidro esverdeado e tela de arame dentro, e a travessa do meio na cor que você escolher.',
    receita: { ...DA_CASA_DE_MAQUINAS, modulo: 64 },
    faixa: { cor: '#3e584a', largura: 0.14 },
  },
  {
    id: 'fachada-deco',
    nome: 'Fachada art déco',
    descricao: 'Pedra clara em degraus, com pilastras caneladas, losangos e um friso na cor que você escolher.',
    receita: DA_CASA_DE_MAQUINAS,
    faixa: { cor: '#a07e42', largura: 0.2 },
  },
  // As bases da Marinha (31/12/2026), no FIM pela semente das juntas. Montam como as da casa de máquinas: a almofada, a emenda da chapa e o dente
  // da ameia caem inteiros na peça.
  {
    id: 'azul-marinho-com-rodape',
    nome: 'Azul-marinho com rodapé',
    descricao: 'Parede de dentro pintada de azul-marinho, com almofadas rasas, friso de latão e rodapé branco dos dois lados.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  {
    id: 'casco-rebitado',
    nome: 'Casco rebitado',
    descricao: 'Chapa cinza de costado de navio, com fiadas de rebite, emendas aparafusadas e um pouco de ferrugem.',
    receita: DA_CASA_DE_MAQUINAS,
  },
  {
    id: 'pedra-com-ameias-brancas',
    nome: 'Pedra com ameias brancas',
    descricao: 'Muro de laje com um dente branco a cada meia casa, dos dois lados, e a seteira entre eles.',
    receita: { ...DA_CASA_DE_MAQUINAS, modulo: 32 },
  },
  // O frostpunk (31/12/2026), no FIM pela semente das juntas. As cinco têm a faixa na cor do mestre. O tijolo e a muralha montam por fiadas; as outras,
  // corridas, como as da casa de máquinas, com o desenho a cada 128 texels. O vidro aceso é só pintura: ele não ilumina o chão.
  {
    id: 'ferro-com-gelo',
    nome: 'Ferro com gelo',
    descricao: 'Chapa de ferro rebitada e enferrujada, com gelo pendurado, neve encostada e uma faixa pintada na cor que você escolher.',
    receita: DA_CASA_DE_MAQUINAS,
    faixa: { cor: '#7e422e', largura: 0.18 },
  },
  {
    id: 'madeira-com-neve',
    nome: 'Madeira com neve no pé',
    descricao: 'Tábuas cinzentas presas em esteios de ferro, com a neve encostada dos dois lados e uma faixa na cor que você escolher.',
    receita: DA_CASA_DE_MAQUINAS,
    faixa: { cor: '#546270', largura: 0.14 },
  },
  {
    id: 'tijolo-congelado',
    nome: 'Tijolo congelado',
    descricao: 'Tijolo com geada nas juntas e restos de neve, e o capeamento em cima na cor que você escolher.',
    receita: { fiadasAte: [15, 27, 44], passo: { porFundura: 2.05, min: 14, max: 26 }, varia: 0.16, funde: 0, junta: 1.2, tremor: 0, bisel: 1.4, luz: 0.28, sombra: 0.34, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
    faixa: { cor: '#605c5c', largura: 0.24 },
  },
  {
    id: 'vidro-embacado',
    nome: 'Vidro embaçado aceso',
    descricao: 'Caixilho de ferro com vidro embaçado e luz laranja por dentro, geada nos cantos e a travessa do meio na cor que você escolher.',
    receita: { ...DA_CASA_DE_MAQUINAS, modulo: 64 },
    faixa: { cor: '#68422e', largura: 0.14 },
  },
  {
    id: 'muralha-de-gelo',
    nome: 'Muralha de gelo',
    descricao: 'Blocos grandes de gelo azul com rachas claras e neve nas quinas, presos por uma cinta na cor que você escolher.',
    receita: { fiadasAte: [22, 48], passo: { porFundura: 1.7, min: 22, max: 46 }, varia: 0.34, funde: 0.12, junta: 1.1, tremor: 0.4, bisel: 2.2, luz: 0.42, sombra: 0.28, face: 'reta', tampaComBisel: true, detalhe: 'nenhum' },
    faixa: { cor: '#5c8096', largura: 0.12 },
  },
]

/** O que a lista mostra: os antigos, só para a parede que ainda os usa. */
export const materiaisParaEscolher = (atual: MaterialDaParede | null | undefined): readonly MaterialDoCatalogo[] => MATERIAIS_DA_PAREDE.filter((m) => m.antiga !== true || m.id === atual)

/** O material que a ferramenta lembra antes de qualquer escolha. */
export const MATERIAL_PADRAO: MaterialDaParede = 'castelo'

const POR_ID = new Map<string, MaterialDoCatalogo>(MATERIAIS_DA_PAREDE.map((m) => [m.id, m]))

/** Texto do map.json (editado à mão, versão nova com material que esta não conhece) é material do catálogo? */
export function ehMaterialDaParede(valor: unknown): valor is MaterialDaParede {
  return typeof valor === 'string' && POR_ID.has(valor)
}

export function materialDoCatalogo(material: MaterialDaParede): MaterialDoCatalogo {
  return POR_ID.get(material) ?? MATERIAIS_DA_PAREDE[0]
}
