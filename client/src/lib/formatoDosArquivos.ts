import { ErroQueEnsina } from './erroQueEnsina'

/**
 * DADO SALVO COM VERSÃO DE VERDADE (docs/planos/arrumacao-2026-12/PLANO.md,
 * Fase 2, item 3): o número de formato de cada arquivo que o app grava, num
 * lugar só, e as duas regras que valem para todos eles.
 *
 * 1. Arquivo gravado por um app MAIS NOVO abre, mas não se grava por cima: a
 *    gravação apagaria o que esta versão não conhece (o "downgrade" que apaga
 *    dado). Quem grava lança `GravacaoRecusada` e o arquivo fica intacto.
 * 2. Leitura que FALHOU (o disco recusou, JSON quebrado, forma que não é a do
 *    arquivo) barra a gravação seguinte daquele arquivo: gravar o que sobrou da
 *    leitura (uma lista vazia) apagaria o de verdade.
 *
 * Onde cada arquivo guarda o número:
 * - `adventure.json`: `version` (`lib/adventure.ts`), sempre gravado;
 * - `map.json`: `versaoDoFormato` (`lib/versaoDoFormato.ts`), gravado só quando
 *   o mapa usa campo novo (mapa sem campo novo continua byte a byte o de antes;
 *   ausente = formato conhecido);
 * - `rpg.json` e `indice.json` das pastas de mapas: `versao` (`lib/pastasDeMapas.ts`);
 * - `acervo.json` do acervo de tokens: `versao` (`lib/tokenLibrary.ts`).
 *
 * Puro: sem disco e sem store. O estado para a tela avisar mora em
 * `stores/soLeituraStore.ts`.
 */

export type ArquivoComFormato = 'aventura' | 'mapa' | 'rpg' | 'indiceDePastas' | 'indiceDeFichas'

/** O maior formato que ESTA versão do app sabe ler e gravar sem perder nada. */
export const FORMATO_CONHECIDO: Readonly<Record<ArquivoComFormato, number>> = {
  aventura: 1,
  /** 1 = nível e anel da água, alavanca ligada; 2 = a chuva de fogo do Ambiente; 3 = a sala que inunda; 4 = o gás pintado; 5 = os rastros; 6 = a automação dos acionáveis; 7 = o ralo que suga o gás; 8 = o visual novo, o movimento e os campos das peças de 22/12/2026; 9 = o som do YouTube na sala e no objeto e o aviso de que dá para usar (`lib/versaoDoFormato.ts`).; 10 = o que se colhe do objeto; 11 = o veículo com mapa de dentro ou de mais de 12 lugares; 12 = o cassino da cena; 13 = os fundos da cena, com cor e hora; 14 = o objeto que virou veículo; 15 = a grade, a jaula e o portão que abrem e fecham; 16 = o painel de keno; 17 = o eco do mecanismo; 18 = o pôquer do cassino; 19 = o fundo que se mexe e a viagem do veículo; 20 = a placa do prédio; 21 = o globo de bingo; 22 = a areia pintada no mar; 23 = a gente na rua pintada; 24 = os trilhos; 25 = as falas do guarda; 26 = a época da cena e as paredes de hoje; 27 = a máquina de pachinko; 28 = o tempo, a luz e o volume do pórtico detector; 29 = os trens; 30 = o nome da rua pintada e as fileiras da feira nela; 31 = o trem que avisa quem está no trilho; 32 = a placa de rua (outro ramo); 33 = o metrô; 34 = a fechadura que chama o minigame quando a ficha encosta; 35 = a cidade de casas leves; 36 = o quadro de investigação, o extintor que apaga, o pórtico que só apita com metal e os móveis de escritório que guardam; 37 = a placa de pressão, e a cancela e a ponte levadiça que abrem; 38 = a casa aberta da cidade; 39 = a muralha, a praça e os moradores da cidade; 40 = entra por outro ramo; 41 = a caverna cavada na rocha; 42 = o relevo com altura e a ficha em cima da ponte; 43 = os efeitos das máquinas; 44 = a cidade pronta, a de mais de 3.000 casas, o Chão embaixo de tudo e a pintura do mapa acima de 500 de lado; 45 = a água, a luz e o escuro da caverna, e a luz escolhida em cada peça; 46 = entra por outro ramo; 47 = os dirigíveis e o voo do veículo; 48 = a cidade com mar; 49 = os níveis, o abismo e as pontes da caverna; 50 = as plataformas no ar, o telhado de cúpula e a água e a nuvem do céu; 51 e 54 = entram por outros ramos; 52 = as ilhas e as luzes da cidade; 53 = os enfeites da festa, a arrumação guardada da feira e da festa e a gente só num pedaço da Sala; 55 = o dirigível destruído; 56 = a forma do telhado da Sala; 57 = entra por outro ramo; 58 = a cor e o vento da fumaça; 59 = o vulcão e o chão de cinza do relevo; 60 = a capital do império, o deserto e a areia de ferro em volta da cidade e a tempestade de ferro; 61 = os lugares prontos, o telhado de lona e as peças dos pontos turísticos; 62 = a vitrine da loja (`doMapFile/formato62.ts`); 64 = a parede curva (`doMapFile/formato64.ts`); 65 = as bases da Marinha e a muralha com andar (`doMapFile/formato65.ts`); 66 = os lugares e as peças do dieselpunk (`doMapFile/formato66.ts`); 67 = os pinos por intenção, as camadas e os caminhos deles (`doMapFile/formato67.ts`); 68 = a atmosfera da cena (`doMapFile/formato68.ts`); 69 = os formatos da cidade, a água, o terreno em volta e as ruas acesas (`doMapFile/formato69.ts`); 71 = os lugares e as peças do frostpunk e a neve no telhado (`doMapFile/formato71.ts`); 73 = a lava que fere, o vulcão ao acionar, a erupção solta à mão, o rio da caverna que cai e a ilha no lago (`doMapFile/formato73.ts`); 74 = as regras da casa e o livro da loja (`doMapFile/formato74.ts`); 75 = as megaestruturas (`doMapFile/formato75.ts`); 76 = o mapa do mundo (`doMapFile/formato76.ts`); 77 = a animação de lugar no pino (`doMapFile/formato77.ts`); 78 = as árvores e as pedras do relevo com a régua delas (`doMapFile/formato78.ts`); 79 = os raios numa área (`doMapFile/formato79.ts`); 80 = o relevo editado à mão (`doMapFile/formato80.ts`); 81 = a caverna que se edita depois de criada (`doMapFile/formato81.ts`); 82 = o Construtor de cidade e a casa de medida, telhado ou cor livres (`doMapFile/formato82.ts`); 84 = as plantas que o mestre tirou da cidade e o moinho com lado ou pás próprios (`doMapFile/formato84.ts`); 85 = entra por outro ramo; 86 = a gente do Construtor de cidade (`doMapFile/formato86.ts`); 87 = a estrada do mapa do mundo mexida à mão (`doMapFile/formato87.ts`); 90 = a água e os muros do Construtor de cidade (`doMapFile/formato90.ts`); 91 = a planta ou pedra do relevo e da caverna que o mestre pegou (`doMapFile/formato91.ts`); 92 = entra por outro ramo; 93 = o mato da beira tirado à mão (`doMapFile/formato93.ts`); 94 = a força do gás pintado (`doMapFile/formato94.ts`). */
  mapa: 94,
  rpg: 1,
  indiceDePastas: 1,
  /** 2 = pastas; 3 = ficha, mochila e tochas da peça; 4 = subpasta (ver `lib/tokenLibrary.ts`). */
  indiceDeFichas: 4,
}

/**
 * Os números do `map.json` abaixo do conhecido que ESTA versão não sabe ler: cada recurso reserva o dele antes de entrar, e entram fora
 * de ordem. O mapa gravado com um deles abre só para leitura, como o de número maior. Quem traz o recurso tira o número daqui, e
 * quem reserva um mais alto põe os que faltam: `versaoDoFormato.automacao.test.ts` confere pelos arquivos `doMapFile/formatoN.ts`.
 * O 18 ficou guardado para o pôquer, que entrou sem campo novo no mapa. O 32 é o da placa de rua, e o 40, o 46, o 51, o 54, o 57, o 70, o 72, o 83, o 88 e o 92 são de recursos que entram por outros ramos.
 */
export const FORMATOS_DO_MAPA_QUE_FALTAM: readonly number[] = [18, 32, 40, 46, 51, 54, 57, 70, 72, 83, 88, 92]

/** Gravar por cima de um arquivo com este número apagaria o que esta versão não conhece. */
export function formatoDesconhecido(arquivo: ArquivoComFormato, formato: number): boolean {
  return formato > FORMATO_CONHECIDO[arquivo] || (arquivo === 'mapa' && FORMATOS_DO_MAPA_QUE_FALTAM.includes(formato))
}

/** Como a frase da tela chama cada arquivo. */
const NOME_NA_TELA: Readonly<Record<ArquivoComFormato, string>> = {
  aventura: 'A aventura (adventure.json)',
  mapa: 'O mapa (map.json)',
  rpg: 'O arquivo dos personagens da pasta (rpg.json)',
  indiceDePastas: 'O arquivo das pastas de mapas (indice.json)',
  indiceDeFichas: 'O índice do acervo de tokens (acervo.json)',
}

export type MotivoDaRecusa = { tipo: 'formato-mais-novo'; formato: number } | { tipo: 'leitura-falhou'; detalhe: string }

/** O número gravado no arquivo, quando é inteiro e positivo; ausente ou torto = `null` (vale o conhecido). */
export function formatoGravado(bruto: unknown): number | null {
  return typeof bruto === 'number' && Number.isSafeInteger(bruto) && bruto > 0 ? bruto : null
}

/** A frase pronta para a tela, para o aviso ao abrir e para o erro da gravação recusada. */
export function avisoDeSoLeitura(arquivo: ArquivoComFormato, motivo: MotivoDaRecusa): string {
  const nome = NOME_NA_TELA[arquivo]
  if (motivo.tipo === 'formato-mais-novo') {
    return `${nome} foi gravado por uma versão mais nova do app (formato ${motivo.formato}, que esta versão não conhece). Ele abre só para leitura: gravar por cima apagaria o que esta versão não conhece, então nada foi gravado nele. Atualize o app.`
  }
  return `${nome} não pôde ser lido (${motivo.detalhe}). Para não gravar por cima do que está no disco, nada foi gravado nele. Conserte o arquivo, ou tire-o da pasta, e abra de novo.`
}

/**
 * A gravação que foi recusada para não apagar dado. `ErroQueEnsina`: a frase
 * termina numa tarefa da pessoa (atualizar o app, consertar o arquivo), e o
 * aviso espera ela dispensar.
 */
export class GravacaoRecusada extends ErroQueEnsina {
  readonly arquivo: ArquivoComFormato
  readonly motivo: MotivoDaRecusa

  constructor(arquivo: ArquivoComFormato, motivo: MotivoDaRecusa) {
    super(avisoDeSoLeitura(arquivo, motivo))
    this.name = 'GravacaoRecusada'
    this.arquivo = arquivo
    this.motivo = motivo
  }
}

/** A recusa que a gravação de um arquivo com este número levaria; `null` = pode gravar. */
export function recusaDoFormato(arquivo: ArquivoComFormato, bruto: unknown): GravacaoRecusada | null {
  const gravado = formatoGravado(bruto)
  return gravado !== null && formatoDesconhecido(arquivo, gravado) ? new GravacaoRecusada(arquivo, { tipo: 'formato-mais-novo', formato: gravado }) : null
}

/** Lança `GravacaoRecusada` quando o número é de um formato que esta versão não conhece. */
export function exigirFormatoConhecido(arquivo: ArquivoComFormato, bruto: unknown): void {
  const recusa = recusaDoFormato(arquivo, bruto)
  if (recusa !== null) throw recusa
}
