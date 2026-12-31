import { IDS_DOS_MOVEIS_DAS_SALAS } from './doMovelDeImagem/ids'
import { MOVEIS_DAS_SALAS } from './doMovelDeImagem/todos'
import type { TipoMobilia } from './tipos'

/**
 * PARA QUE SERVE O OBJETO quando alguém senta ou se apoia (Cidade viva, parte 1, decisão 5 e etapa C1): o papel de
 * cada tipo do catálogo (`assento`, `mesa` ou `balcao`), quantos sentam no assento e a frente da peça. É dado do
 * catálogo, não regra pela forma: pela forma, um caixote viraria cadeira. No molde de `GRUPO_DO_OBJETO`
 * (`gruposDoObjeto.ts`): um registro parcial por `TipoMobilia`, e tipo fora da tabela não senta nem apoia.
 *
 * Quem lê: os interiores prontos (`regras/interior/`, a mesa com cadeiras e o balcão), a lista do `conversa` e do
 * balcão do `atende` do palpite (`lib/vida/jeitos/moveis.ts`) e, na V2, o assento (`regras/vida/assentos.ts`). Peça
 * nova que senta ou apoia ganha uma linha aqui pelo integrador da parte 3. Os papéis `atende` (as barracas),
 * `trabalha` e `deita` ficam em `lib/vida/jeitos/moveis.ts` até alguém precisar deles nesta tabela.
 */

/**
 * Um lado da pegada do objeto SEM giro, como o desenho sai: `sul` é a beira de baixo na tela (o y cresce para baixo),
 * `norte` a de cima. O giro do objeto (`Prop.rotation`, graus no sentido do relógio) roda o lado junto: girado 90°, o
 * `sul` olha para o oeste.
 */
export type LadoDoObjeto = 'norte' | 'sul' | 'leste' | 'oeste'

/** Os quatro lados, na ordem do relógio a partir do norte (o assento e a mesa que servem de todo lado). */
export const LADOS_DO_OBJETO: readonly LadoDoObjeto[] = ['norte', 'leste', 'sul', 'oeste']

/** O papel do objeto: onde se senta, onde se apoia para comer ou jogar, onde se é atendido. */
export type PapelDoUso = 'assento' | 'mesa' | 'balcao'

/**
 * O uso de um tipo do catálogo. A `frente` é a lista de lados (sem giro) que servem, e cada papel lê assim:
 * - `assento`: o lado para onde olha quem senta. A cadeira tem o encosto em cima e olha para o `sul`; o banco sem
 *   encosto serve dos dois lados compridos; a banqueta redonda, de todos.
 * - `mesa`: os lados em que cabe gente sentada (a mesa encostada na parede só tem a frente livre).
 * - `balcao`: o lado do freguês (quem serve fica do lado oposto).
 * A frente é a da vista de cima. A cadeira de vista `lado` é desenhada de perfil e a tabela não diz o lado dela.
 * Os `lugares` contam na pegada de partida (`tamanhoPadrao`); o banco esticado senta mais.
 */
export type UsoDoObjeto =
  | {
      readonly papel: 'assento'
      /** Quantos sentam lado a lado; mais de 1 é banco (o sofá, o banco corrido, a fileira da capela). */
      readonly lugares: number
      readonly frente: readonly LadoDoObjeto[]
      /** As versões em que o lugar do meio é uma mesinha, e não assento: ninguém senta ali. */
      readonly mesinhaNoMeio?: readonly string[]
    }
  | {
      readonly papel: 'mesa' | 'balcao'
      readonly frente: readonly LadoDoObjeto[]
      /**
       * Quantos sentam nos assentos que já vêm desenhados na peça (os banquinhos da mesa de jogo, os bancos da mesa
       * de pátio, as banquetas do balcão de taverna), na `frente`. Ausente = nenhum: a mesa pede cadeiras em volta.
       */
      readonly lugares?: number
      /**
       * A ponta aberta por onde se entra nos bancos desenhados e se escorrega até o lugar (a cabine, de encosto alto por fora e a
       * outra ponta na parede). Ausente = chega-se pela `frente`.
       */
      readonly entrada?: LadoDoObjeto
    }

const SUL: readonly LadoDoObjeto[] = ['sul']
const NORTE_E_SUL: readonly LadoDoObjeto[] = ['norte', 'sul']
const LESTE_E_OESTE: readonly LadoDoObjeto[] = ['leste', 'oeste']

/** Assento de um lugar com o encosto em cima (a cadeira e as irmãs): olha para o sul. */
const CADEIRA: UsoDoObjeto = { papel: 'assento', lugares: 1, frente: SUL }
/** Mesa solta no chão, sem assento desenhado: senta-se de todo lado. */
const MESA_SOLTA: UsoDoObjeto = { papel: 'mesa', frente: LADOS_DO_OBJETO }

/**
 * A tabela: uma linha por tipo que senta ou apoia, os 28 tipos numerados da parte 1 (C1). A frente de cada um saiu do
 * desenho (`texturas/meioTermo/moveis/<tipo>.ts`): o encosto e o espaldar ficam em cima, a frente do balcão é a beira
 * de baixo. A `mesaComComputador` continua `trabalha` (`lib/vida/jeitos/moveis.ts`) e entra aqui só com o lote M1.
 */
export const USO_DO_OBJETO: Readonly<Partial<Record<TipoMobilia, UsoDoObjeto>>> = {
  // Assentos (1 a 16).
  cadeira: CADEIRA,
  cadeiraDeEspaldarAlto: CADEIRA,
  cadeiraRemendada: CADEIRA,
  cadeiraDePlastico: CADEIRA,
  cadeiraGiratoria: CADEIRA,
  cadeiraDeFerro: CADEIRA,
  // Os postes e o encosto em cima, a gaveta das brasas na frente.
  cadeiraDeInterrogatorio: CADEIRA,
  // O disco de três pés, sem encosto.
  banqueta: { papel: 'assento', lugares: 1, frente: LADOS_DO_OBJETO },
  poltrona: CADEIRA,
  tronoReal: CADEIRA,
  sofa: { papel: 'assento', lugares: 2, frente: SUL },
  // Sem encosto: senta-se de um lado ou do outro, de costas para a mesa.
  bancoCorrido: { papel: 'assento', lugares: 3, frente: NORTE_E_SUL },
  bancoDePraca: { papel: 'assento', lugares: 2, frente: SUL },
  bancoDeTronco: { papel: 'assento', lugares: 2, frente: NORTE_E_SUL },
  // A laje sem encosto, mas o desenho diz que a frente é a beira de baixo (o lugar gasto de sentar).
  bancoDePedra: { papel: 'assento', lugares: 2, frente: SUL },
  // A fileira inteira olha para baixo, onde fica o altar.
  bancosDeCapela: { papel: 'assento', lugares: 3, frente: SUL },
  // Mesas (17 a 26).
  mesa: MESA_SOLTA,
  mesaQuadrada: MESA_SOLTA,
  mesaRedonda: MESA_SOLTA,
  mesaDeCaixote: MESA_SOLTA,
  mesaDeFerro: MESA_SOLTA,
  // Os dois bancos presos à armação, um em cima e um embaixo.
  mesaDePatio: { papel: 'mesa', frente: NORTE_E_SUL, lugares: 4 },
  // Os dois banquinhos desenhados, a oeste e a leste.
  mesaDeJogo: { papel: 'mesa', frente: LESTE_E_OESTE, lugares: 2 },
  // Os lugares postos correm pelos dois lados compridos.
  mesaDeBanquete: { papel: 'mesa', frente: NORTE_E_SUL },
  // A mesa do rancho (31/12/2026): os dois bancos compridos presos a ela, quatro de cada lado.
  bancadaDeRancho: { papel: 'mesa', frente: NORTE_E_SUL, lugares: 8 },
  // A escrivaninha: o livro aberto se lê de baixo, e o carcereiro senta ao sul.
  mesaDoCarcereiro: { papel: 'mesa', frente: SUL },
  // Presa na parede do fundo (em cima), com o banquinho chumbado na frente.
  mesinhaDeCela: { papel: 'mesa', frente: SUL, lugares: 1 },
  // Balcões (27 e 28): o freguês fica embaixo.
  balcao: { papel: 'balcao', frente: SUL },
  // O guichê (30/12/2026, os pontos turísticos): o freguês fica embaixo, na janelinha.
  bilheteria: { papel: 'balcao', frente: SUL },
  // A 2ª parte (31/12/2026): a barraca da feira e o quiosque da praia atendem embaixo.
  barracaDaFeira: { papel: 'balcao', frente: SUL },
  quiosqueDePalha: { papel: 'balcao', frente: SUL },
  // A fila de três da plateia: o encosto embaixo, e todos olham para o palco, em cima.
  poltronasDeTeatro: { papel: 'assento', lugares: 3, frente: ['norte'] },
  // As banquetas altas na frente, uma por casa.
  balcaoDeTaverna: { papel: 'balcao', frente: SUL, lugares: 3 },
  // Os móveis de imagem da taverna, lote 1 (20/12/2026). O banco encosta na parede em cima e olha para o sul.
  bancoDeEncosto: { papel: 'assento', lugares: 2, frente: SUL },
  // A mesa vem com as 6 cadeiras desenhadas, em volta.
  mesaRedondaDeSeis: { papel: 'mesa', frente: LADOS_DO_OBJETO, lugares: 6 },
  // O escritório e a delegacia (28/12/2026). A `mesaDeEscritorio` é lugar de trabalhar, como a do computador, e não está aqui.
  bancoDeEspera: { papel: 'assento', lugares: 3, frente: SUL, mesinhaNoMeio: ['comMesinha'] },
  mesaDeInterrogatorio: MESA_SOLTA,
  // O público fica embaixo, do lado da testeira.
  balcaoDeAtendimento: { papel: 'balcao', frente: SUL },
  // A loja e a lanchonete (28/12/2026): quem paga fica embaixo; a cabine já vem com os dois bancos, como o reservado,
  // e se entra nela por baixo, pela ponta que não encosta na parede.
  balcaoComCaixa: { papel: 'balcao', frente: SUL },
  mesaDeLanchonete: { papel: 'mesa', frente: LESTE_E_OESTE, lugares: 4, entrada: 'sul' },
  // A casa de hoje e o hospital (28/12/2026): os três têm o encosto em cima. A mesinha de vidro fica na frente do sofá.
  sofaModerno: { papel: 'assento', lugares: 3, frente: SUL },
  poltronaReclinavel: CADEIRA,
  cadeiraDeRodas: CADEIRA,
  mesaDeCentroDeVidro: { papel: 'mesa', frente: NORTE_E_SUL },
  // A sala de rádio (29/12/2026): o operador senta embaixo, de frente para o visor.
  bancadaDeRadio: { papel: 'mesa', frente: SUL },
  consoleDeControle: { papel: 'mesa', frente: SUL },
  // A casa de máquinas (29/12/2026): o maquinista e o inventor trabalham embaixo, de frente para as alavancas.
  mesaDeComando: { papel: 'mesa', frente: SUL },
  bancadaDeInventor: { papel: 'mesa', frente: SUL },
  // Os móveis de imagem das 8 salas (20/12/2026) que sentam ou apoiam: o uso vem da curadoria (`doMovelDeImagem/`).
  ...usosDosMoveisDasSalas(),
}

/** Só os móveis das 8 salas COM uso: quem não senta nem apoia fica fora da tabela, como os outros tipos. */
function usosDosMoveisDasSalas(): Partial<Record<TipoMobilia, UsoDoObjeto>> {
  const usos: Partial<Record<TipoMobilia, UsoDoObjeto>> = {}
  for (const id of IDS_DOS_MOVEIS_DAS_SALAS) {
    const uso = MOVEIS_DAS_SALAS[id].uso
    if (uso !== undefined) usos[id] = uso
  }
  return usos
}

/** O uso do tipo, ou `undefined` quando ele não senta nem apoia (a maioria do catálogo). */
export function usoDoObjeto(tipo: TipoMobilia): UsoDoObjeto | undefined {
  return USO_DO_OBJETO[tipo]
}
