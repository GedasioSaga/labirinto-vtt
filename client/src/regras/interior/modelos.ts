import type { LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ESTABULO, PAIOL, QUINTAL } from './modelos/anexos'
import { BANHEIRO, COZINHA, QUARTO, SALA_DE_ESTAR } from './modelos/casa'
import { CASA_INTEIRA } from './modelos/casaInteira'
import { DEPOSITO, LOJA, TAVERNA } from './modelos/comercio'
import { HOSPITAL } from './modelos/hospital'
import { CELA, DELEGACIA } from './modelos/misterio'
import { SALA_DE_RADIO } from './modelos/salaDeRadio'
import { ESCRITORIO, FERRARIA, TEMPLO } from './modelos/trabalho'

/**
 * O MODELO DE INTERIOR (Cidade viva, parte 4, decisões 4 e 5): o modelo é dado, a colocação é regra. Um modelo é uma
 * lista de peças; cada peça diz o papel, onde fica, quantas, se é obrigatória e os candidatos do catálogo por época e
 * padrão. Quem põe as peças na sala, com uma semente, é o arranjo (`arranjo.ts`). O modelo não vai ao arquivo do mapa
 * nem à rede: os móveis postos viram `Prop` com `mobilia`, como os postos à mão.
 */

/** A época de um modelo ou de um candidato: a da cena, ou `ambas` (serve nas duas; a etiqueta da parte 3). */
export type EpocaDoModelo = Epoca | 'ambas'

/**
 * Para que a peça serve no cômodo. `mesaComCadeiras` põe a mesa e as cadeiras em volta (`conjunto.ts`); `enfeite`
 * (tapete, quadro, vaso) sai quando a opção Enfeites está desligada.
 */
export type PapelDaPeca =
  | 'cama'
  | 'armario'
  | 'estante'
  | 'guarda'
  | 'mesaComCadeiras'
  | 'assento'
  | 'balcao'
  | 'bancada'
  | 'fogo'
  | 'altar'
  | 'banheiro'
  | 'enfeite'

/**
 * Onde a peça fica no cômodo.
 * - `parede`: as costas encostadas numa parede (`costas` é o lado da peça, sem giro, que encosta; ausente = `norte`, o
 *   fundo do desenho). `canto`: encostada em duas paredes. `meio`: longe das paredes. `fileira`: em fileiras viradas
 *   para a peça principal, com o corredor do meio livre (os bancos do templo).
 *   A `porta` é a preferência: `longe` (o balcão da taverna, o altar no fundo), `perto` (o balcão da loja); ausente =
 *   tanto faz.
 * - `junto`: ao lado de outra peça do modelo (`de` é o `id` dela): o criado-mudo da cama, os barris atrás do balcão.
 *   O `lado` é o da outra peça, sem giro (ausente = qualquer um).
 */
export type OndeFica =
  | {
      readonly em: 'parede' | 'canto' | 'meio' | 'fileira'
      readonly porta?: 'longe' | 'perto'
      readonly costas?: LadoDoObjeto
      /**
       * Na parede oposta: à da porta (`porta`) ou à parede de outra peça do modelo (o `id` dela), e de frente para ela
       * (a pia diante do fogão, a lareira diante da cama, a estante diante do sofá). É preferência, não obrigação.
       */
      readonly oposta?: string
    }
  /**
   * Frente a frente com outra peça (`de`): na frente dela, a `folga` casas (ausente = 1), virada para ela e no eixo
   * dela (o sofá diante da lareira, a poltrona diante do fogo, a família diante do caixão).
   */
  | { readonly em: 'defronte'; readonly de: string; readonly folga?: number }
  | {
      readonly em: 'junto'
      readonly de: string
      readonly lado?: LadoDoObjeto
      /** Um de cada lado da outra (os dois criados-mudos da cama): leste e oeste dela, o lado vazio primeiro. */
      readonly cadaLado?: boolean
      /**
       * Com `lado`: sem lugar desse lado, a peça vai a um dos dois lados que o ladeiam (o lojista atrás do balcão; o balcão
       * sem corredor, encostado na parede, deixa o lojista ao lado dele, na mesma parede). O lado pedido vem sempre antes.
       */
      readonly senaoAoLado?: boolean
      /**
       * EM LINHA (P4 da parte 5, 18/12/2026: a bancada da cozinha): de costas na parede, colada à outra (`de`) ou a uma
       * peça já posta que a segue (esta, ou outra `emLinha` da mesma `de`), na mesma parede (em linha) ou, no canto, na
       * parede do lado (em L). O `lado` e o `cadaLado` não valem aqui. A cópia que precisa entrar e não acha lugar na
       * linha vai a qualquer parede (`encostado.ts`).
       */
      readonly emLinha?: boolean
    }
  /**
   * SOB outra peça (P4 da parte 5, 18/12/2026: o tapete embaixo da cama ou do sofá). Centrado no eixo da outra (`de`),
   * com o lado comprido ao longo da parede dela; `cobre` (0 a 1) é quanto da fundura do tapete fica embaixo dela, e o
   * resto sai pela frente (ausente = `COBRE_DO_TAPETE`). Divide casa só com ela e com as que ficam junto ou defronte
   * dela; é posto depois de todas e, sem a outra, não entra (nunca solto no chão). Só peça de chão (`ehDeChao`).
   * `guardaOLugar`: entra na vez dela na lista, e o que vem depois não pisa o tapete. Sem isto, na sala cheia sobra pouco chão para ele.
   */
  | { readonly em: 'sob'; readonly de: string; readonly cobre?: number; readonly guardaOLugar?: true }

/**
 * Quantas peças entram por cômodo: `min` sempre (se couberem), mais uma a cada `porCasas` casas de chão do cômodo, até
 * `max`. Ausente `porCasas` = só o `min`. A quantidade da escolha (Pouca, Média, Cheia) e o padrão escalam por cima.
 */
export interface QuantasDaPeca {
  readonly min: number
  readonly max: number
  readonly porCasas?: number
}

/**
 * Um tipo do catálogo que serve à peça. `epoca` ausente = `ambas`; `padroes` ausente = os três. O arranjo escolhe o
 * candidato da época e do padrão pedidos; falta o da época, vale o `ambas`; falta tudo, a peça sai e entra em
 * `faltou`.
 */
export interface CandidatoDaPeca {
  readonly tipo: TipoMobilia
  readonly epoca?: EpocaDoModelo
  readonly padroes?: readonly PadraoDaZona[]
}

/** As cadeiras em volta da mesa (só do papel `mesaComCadeiras`): de `min` a `max`, pelo tamanho da mesa e o espaço. */
export interface CadeirasDaMesa {
  readonly candidatos: readonly CandidatoDaPeca[]
  readonly min: number
  readonly max: number
}

/** Uma peça do modelo. */
export interface PecaDoModelo {
  /** O nome da peça dentro do modelo, único nele: o `junto` e o `faltou` falam por ele. */
  readonly id: string
  readonly papel: PapelDaPeca
  readonly onde: OndeFica
  readonly quantas: QuantasDaPeca
  /** Obrigatória entra primeiro (das maiores para as menores); a que não couber vai ao `faltou`. */
  readonly obrigatoria: boolean
  /** Os padrões em que a peça entra; ausente = os três. Fora deles ela não entra e não conta como falta. */
  readonly padroes?: readonly PadraoDaZona[]
  readonly candidatos: readonly CandidatoDaPeca[]
  /** Só do papel `mesaComCadeiras`. */
  readonly cadeiras?: CadeirasDaMesa
  /**
   * Os candidatos na ordem do modelo, sem sorteio: o primeiro da época (ou `ambas`) que cabe. Para quando um é o certo e
   * o outro só tapa buraco (o banco de capela antes do banco corrido; o balcão de taverna antes do de loja).
   */
  readonly ordem?: boolean
  /**
   * A peça se repete na sala grande até dar a densidade da sala ideal (`salaGrande.ts`). Ausente = pelo papel: a mesa
   * com cadeiras, a cama, a estante e o que fica em fileira se repetem; o resto não.
   */
  readonly repetivel?: boolean
  /**
   * Só do papel `cama`: as cópias ficam lado a lado na mesma parede (o Dormitório, o Alojamento, a cela coletiva, a
   * enfermaria). Ausente = uma cama por parede, e numa zona da Casa inteira no meio da parede dela (`arranjo.ts`).
   */
  readonly emFila?: boolean
  /** Só da peça de parede que se usa ou se lê de frente (o radar, o arquivo): nada entra na frente dela. Ausente = basta alcançar um dos lados. */
  readonly frenteLivre?: true
}

/**
 * Uma zona da CASA INTEIRA (18/12/2026): um pedaço retangular da sala grande sem divisões, arrumado por um modelo comum
 * como se fosse uma sala. `onde` diz a faixa da casa: `entrada` (a zona da porta), `frente` (perto da porta) ou
 * `fundo` (longe dela). A ordem da lista do plano é a prioridade: a sala pequena fica só com as primeiras.
 */
export interface ZonaDoPlano {
  readonly modelo: string
  readonly onde: 'entrada' | 'frente' | 'fundo'
  /** As variantes do modelo de preferência, na ordem: a primeira que serve à zona. Nenhuma serve: a da vez. */
  readonly variantes?: readonly string[]
  /** O tamanho da zona perto das outras da mesma faixa (1 = comum). */
  readonly peso?: number
  /** Só nestes padrões; ausente = os três. */
  readonly padroes?: readonly PadraoDaZona[]
  /** Só nesta época; ausente = as duas. */
  readonly epoca?: Epoca
  /** A zona fica compacta num canto, sem repetir nada (`OpcoesDaSalaGrande.repetir`): o canto da comida da casa pobre. */
  readonly compacta?: boolean
}

/**
 * A ARRUMAÇÃO DO SALÃO (20/12/2026, a taverna): o jeito típico de arrumar o salão inteiro, das referências vistas
 * (`docs/design/referencias-casas/taverna.md` §2), em vez do sorteio peça a peça. Quem arruma é `arrumacaoTaverna.ts`.
 */
export type ArrumacaoDoSalao = 'balcao' | 'fileiras' | 'fogoCentral' | 'reservados'

/**
 * A ARRUMAÇÃO DA SALA DE ESTAR (20/12/2026): as 4 típicas de `docs/design/referencias-casas/sala-de-estar.md` §2, uma
 * por época e riqueza: A `fogoPobre` (medieval pobre), B `solar` (medieval médio e rico), C `modernaPobre` e D
 * `conversa` (moderna média e rica). Quem arruma é `arrumacaoSala.ts`.
 */
export type ArrumacaoDaSala = 'fogoPobre' | 'solar' | 'modernaPobre' | 'conversa'

/**
 * A ARRUMAÇÃO DO QUARTO (20/12/2026): as 4 típicas de `docs/design/referencias-casas/quarto.md` §2, uma por época e
 * riqueza: A `catreNoCanto` (medieval pobre), B `dossel` (medieval médio e rico), C `ferroPobre` (moderna pobre) e D
 * `casalComCriados` (moderna média e rica). Quem arruma é `arrumacaoQuarto.ts`.
 */
export type ArrumacaoDoQuarto = 'catreNoCanto' | 'dossel' | 'ferroPobre' | 'casalComCriados'

/**
 * A ARRUMAÇÃO DA COZINHA (20/12/2026): as 4 típicas de `docs/design/referencias-casas/cozinha.md` §2: A `fogoDeCanto`
 * (medieval pobre), B `lareiraEMesa` (medieval média), C `fogoLargo` (medieval rica) e D `bancadaEmLinha` (moderna, nas
 * 3 riquezas). Quem arruma é `arrumacaoCozinha.ts`.
 */
export type ArrumacaoDaCozinha = 'fogoDeCanto' | 'lareiraEMesa' | 'fogoLargo' | 'bancadaEmLinha'

/**
 * A ARRUMAÇÃO DO BANHEIRO (20/12/2026): as 4 típicas de `docs/design/referencias-casas/banheiro.md` §2: A `tinaELatrina`
 * (medieval pobre e médio), B `coletivo` (a casa de banhos e o coletivo, só na variante que o pede), C `quartoDeBanho`
 * (medieval rico, o quarto de banho de época) e D `moderno` (moderno, nas 3 riquezas). Quem arruma é `arrumacaoBanheiro.ts`.
 */
export type ArrumacaoDoBanheiro = 'tinaELatrina' | 'coletivo' | 'quartoDeBanho' | 'moderno'

/**
 * A ARRUMAÇÃO DA LOJA (20/12/2026): as 4 típicas de `docs/design/referencias-casas/loja.md` §2: A `janela` (medieval
 * pobre, a loja pequena: o balcão é o peitoril da fachada), B `armazem` (o balcão comprido paralelo à parede de trás, a
 * faixa do dono e as prateleiras atrás: o medieval médio e o moderno pobre), C `rica` (o balcão e as paredes vestidas de
 * estante, o centro aberto: o rico) e D `autosservico` (moderno médio: o caixa junto da porta, as gôndolas em fileira e as
 * geladeiras no fundo). Quem arruma é `arrumacaoLoja.ts`.
 */
export type ArrumacaoDaLoja = 'janela' | 'armazem' | 'rica' | 'autosservico'

/**
 * A ARRUMAÇÃO DA ADEGA (20/12/2026): as 4 típicas de `docs/design/referencias-casas/adega.md` §2: A `porao` (o porão
 * pobre: os barris no cavalete numa parede, os potes e sacos num canto, a prateleira e a escada de mão), B `fileiras` (a
 * fileira de barris deitados em cada parede comprida e o corredor da porta ao fundo: o médio), C `caveRica` (o tonel
 * grande no fundo, as fileiras dos lados, a mesa de provar diante do tonel e a tina no canto: o medieval rico) e D
 * `garrafas` (as garrafeiras de parede e a mesa de provar no centro: o moderno rico). Quem arruma é `arrumacaoAdega.ts`.
 */
export type ArrumacaoDaAdega = 'porao' | 'fileiras' | 'caveRica' | 'garrafas'

/**
 * A ARRUMAÇÃO DA OFICINA (20/12/2026): as 4 típicas de `docs/design/referencias-casas/oficina.md` §2: A `ferraria` (a
 * ferraria de vila: a forja de costas no fundo com o fole colado, a bigorna diante da boca, a água junto e o meio
 * livre: o medieval pobre e médio), B `banca` (a carpintaria: as bancas compridas de costas nas paredes com os
 * banquinhos, a madeira encostada e a máquina na parede; a banca do meio só na sala grande), C `mestre` (dois ofícios:
 * o canto do fogo e a linha de bancas com os assentos: o medieval rico) e D `garagem` (o carro no meio da baia com folga
 * dos lados, a banca e as prateleiras no fundo: o moderno). Quem arruma é `arrumacaoOficina.ts`.
 */
export type ArrumacaoDaOficina = 'ferraria' | 'banca' | 'mestre' | 'garagem'

/** Um tamanho de sala em casas, um lado e o outro (a sala vale girada também). */
export type TamanhoEmCasas = readonly [number, number]

/**
 * Uma variante do modelo (a pesquisa de 17-18/12, `docs/planos/cidade-viva/variacoes/`): um arranjo com conceito
 * próprio (a taverna de porto, a estalagem de fogo central). O arranjo escolhe a variante pela semente, entre as que
 * servem à época, ao padrão e ao tamanho da sala (`variantes.ts`).
 */
export interface VarianteDoInterior {
  readonly id: string
  /** O código da pesquisa (Q1, T1, R2...). */
  readonly codigo: string
  readonly nome: string
  readonly epoca: EpocaDoModelo
  /** Os padrões em que a variante serve; ausente = os três. */
  readonly padroes?: readonly PadraoDaZona[]
  /** A menor sala em que a principal e as obrigatórias cabem, e a sala em que ela fica melhor. */
  readonly minimo: TamanhoEmCasas
  readonly ideal: TamanhoEmCasas
  readonly principal: string
  readonly pecas: readonly PecaDoModelo[]
  /**
   * `true` = não sai no sorteio da vez (item 17, 22/12/2026: a sala dela não passa na régua do Mobiliar); segue na lista
   * de versões da sala, à escolha do mestre (`varianteDaVez` e `variantesQueServem` em `variantes.ts`).
   */
  readonly foraDoSorteio?: true
  /** O meio vazio: nenhuma peça que barra pisa casa a esta folga da parede ou mais (a nave da capela sem bancos). */
  readonly meioLivre?: number
  /** Só da Casa inteira: as zonas da casa, na ordem da prioridade (`casaInteira.ts`). As `pecas` ficam vazias. */
  readonly zonas?: readonly ZonaDoPlano[]
  /**
   * Só da Casa inteira: o teto de peças de cada zona nesta versão (a casa pobre tem pouca mobília); vale o menor entre
   * ele e o teto escolhido (`OpcoesDoArranjo.teto`). Ausente = só o escolhido.
   */
  readonly tetoDaZona?: number
  /** As arrumações do salão em que a variante sai (sorteada pela semente); ausente = o arranjo peça a peça. */
  readonly arrumacao?: readonly ArrumacaoDoSalao[]
  /** As arrumações da sala de estar que a variante aceita (vale a da época e da riqueza); ausente = peça a peça. */
  readonly arrumacaoDaSala?: readonly ArrumacaoDaSala[]
  /** As arrumações do quarto que a variante aceita (vale a da época e da riqueza); ausente = peça a peça. */
  readonly arrumacaoDoQuarto?: readonly ArrumacaoDoQuarto[]
  /** As arrumações da cozinha que a variante aceita (vale a da época e da riqueza); ausente = peça a peça. */
  readonly arrumacaoDaCozinha?: readonly ArrumacaoDaCozinha[]
  /** As arrumações do banheiro que a variante aceita (o `coletivo` manda; senão, a da época e da riqueza); ausente = peça a peça. */
  readonly arrumacaoDoBanheiro?: readonly ArrumacaoDoBanheiro[]
  /** As arrumações da loja que a variante aceita (vale a da época e da riqueza; senão, a primeira); ausente = peça a peça. */
  readonly arrumacaoDaLoja?: readonly ArrumacaoDaLoja[]
  /**
   * As arrumações da adega que a variante aceita (vale a da época e da riqueza; senão, a seguinte); ausente = peça a
   * peça. Só as variantes de adega do Depósito a têm (a adega, a despensa e o porão de raízes): o resto segue como antes.
   */
  readonly arrumacaoDaAdega?: readonly ArrumacaoDaAdega[]
  /**
   * As arrumações da oficina que a variante aceita (vale a da época e da riqueza; senão, a seguinte); ausente = peça a
   * peça. Só a Ferraria (a Oficina no moderno) e as variantes dela as têm, menos a fundição anã (F5).
   */
  readonly arrumacaoDaOficina?: readonly ArrumacaoDaOficina[]
}

/** Um modelo de interior pronto (Quarto, Taverna, Templo...). */
export interface ModeloDeInterior {
  readonly id: string
  readonly nome: string
  /** O nome quando a época é a moderna e ele muda (a Taverna vira Bar; o Templo, Capela). */
  readonly nomeNoModerno?: string
  /** `medieval` só serve à cena medieval; `ambas`, às duas (a Ferraria vira Oficina no moderno, pela variante F6). */
  readonly epoca: EpocaDoModelo
  /** O `id` da peça que diz o que o cômodo é (a cama, o balcão, a bigorna, o altar): sai ou é nomeada em `faltou`. */
  readonly principal: string
  readonly pecas: readonly PecaDoModelo[]
  /** O `id` do modelo das sub-salas, quando o modelo tem um (a cela da delegacia, o quarto da estalagem). */
  readonly subSala?: string
  /**
   * A sala ideal da variante de base (a sala grande e a folha das variantes medem por ela); ausente = 6x5. Os anexos do
   * P4b (`modelos/anexos.ts`) são maiores: o estábulo de 8x6 com a regra de 6x5 virava sala grande a partir de 61 casas.
   */
  readonly ideal?: TamanhoEmCasas
  /** As variantes da pesquisa (`modelos/variantes/`). As `pecas` e a `principal` daqui são a variante de base. */
  readonly variantes?: readonly VarianteDoInterior[]
  /**
   * A Casa inteira (`modelos/casaInteira.ts`): não tem peças nem base; cada versão (`variantes`) é um plano de zonas,
   * e quem a arruma é `casaInteira.ts`. Fica fora de `MODELOS_DE_INTERIOR` (os cartões e os testes dos 12).
   */
  readonly casaInteira?: boolean
  /** A mesa que não coube na conferência leva as cadeiras dela (`semCadeiraPerdida`, em `naFace.ts`). */
  readonly cadeiraSaiComAMesa?: true
  /** As arrumações do salão da variante de base (`VarianteDoInterior.arrumacao`). */
  readonly arrumacao?: readonly ArrumacaoDoSalao[]
  /** As arrumações da sala de estar da variante de base (`VarianteDoInterior.arrumacaoDaSala`). */
  readonly arrumacaoDaSala?: readonly ArrumacaoDaSala[]
  /** As arrumações do quarto da variante de base (`VarianteDoInterior.arrumacaoDoQuarto`). */
  readonly arrumacaoDoQuarto?: readonly ArrumacaoDoQuarto[]
  /** As arrumações da cozinha da variante de base (`VarianteDoInterior.arrumacaoDaCozinha`). */
  readonly arrumacaoDaCozinha?: readonly ArrumacaoDaCozinha[]
  /** As arrumações do banheiro da variante de base (`VarianteDoInterior.arrumacaoDoBanheiro`). */
  readonly arrumacaoDoBanheiro?: readonly ArrumacaoDoBanheiro[]
  /** As arrumações da loja da variante de base (`VarianteDoInterior.arrumacaoDaLoja`). */
  readonly arrumacaoDaLoja?: readonly ArrumacaoDaLoja[]
  /** As arrumações da oficina da variante de base (`VarianteDoInterior.arrumacaoDaOficina`). */
  readonly arrumacaoDaOficina?: readonly ArrumacaoDaOficina[]
}

/**
 * Os modelos, na ordem dos cartões: os 12 da primeira leva (I2), a Sala de rádio (29/12/2026), o Hospital (28/12/2026) e os 3 anexos da casa grande (P4b
 * da parte 5: Estábulo, Paiol e Quintal). Os dados moram em `modelos/`.
 */
export const MODELOS_DE_INTERIOR: readonly ModeloDeInterior[] = [
  QUARTO,
  SALA_DE_ESTAR,
  COZINHA,
  BANHEIRO,
  TAVERNA,
  LOJA,
  FERRARIA,
  ESCRITORIO,
  DELEGACIA,
  CELA,
  TEMPLO,
  SALA_DE_RADIO,
  HOSPITAL,
  DEPOSITO,
  ESTABULO,
  PAIOL,
  QUINTAL,
]

/** O modelo pelo `id` (a Casa inteira também), ou `undefined`. */
export function modeloDeInterior(id: string): ModeloDeInterior | undefined {
  return id === CASA_INTEIRA.id ? CASA_INTEIRA : MODELOS_DE_INTERIOR.find((m) => m.id === id)
}

export { CASA_INTEIRA }

/** O nome do modelo na época (a Taverna vira Bar no moderno). */
export function nomeDoModelo(modelo: ModeloDeInterior, epoca: Epoca): string {
  return epoca === 'moderno' && modelo.nomeNoModerno !== undefined ? modelo.nomeNoModerno : modelo.nome
}
