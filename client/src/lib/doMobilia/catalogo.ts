import type { FogoDoMovel, FormaDoTapete, FormaDosPratos, MapData, Prop, TipoMobilia, VistaMobilia } from '../../types/map'
import { passagemAoNascer } from '../../regras/abreEFecha/estado'
import { CORTE_PADRAO } from '../agua/comporta'
import { STAIR_CURVE_MAX_TURN_DEGREES } from '../stairCurve'
import { TIPOS_MOBILIA } from '../mobilia/tipos'
import { construcaoBarraDeFabrica, ehConstrucao } from '../mobilia/construcoes'
import { ehMovelDaArteNova, MOVEIS_DA_ARTE_NOVA, moradaDaArteNova, nasceOculto } from '../mobilia/doMovelDaArteNova/moveis'
import {
  ehPecaNova,
  FICHAS_DAS_PECAS_NOVAS,
  PECAS_NOVAS_COM_VISTA,
  porPecaNova,
  TAMANHO_DE_LADO_DAS_PECAS_NOVAS,
} from '../mobilia/pecasNovas'
import { ehMovelQueAcende, FOGOS_DO_MOVEL } from '../mobilia/fogoDeCasa'
import { normalizarFormaDaPilha } from '../mobilia/pilhas'
import { normalizarFormaDoChafariz } from '../mobilia/chafariz'
import { normalizarFormaDoVento } from '../mobilia/cataVento'
import { normalizarFormaDaPonte } from '../mobilia/ponte'
import { normalizarFormaDaCova } from '../mobilia/cova'
import { normalizarNeveDaMontanha } from '../mobilia/montanha'
import { normalizarFormaDaPintura } from '../mobilia/pintura'
import { normalizarFormaDoDirigivel } from '../mobilia/dirigivel'
import { ehObjetoTracado } from '../mobilia/fio'
import { luzDeNascenca } from '../mobilia/moveisDeImagem'
import { moradaDaVersao } from '../mobilia/versoes'

/*
 * CATÁLOGO DA MOBÍLIA (saiu de `lib/mobilia.ts` na Fase 3 da arrumação): o
 * nome de cada móvel, a pegada de partida, as vistas, as formas, as
 * normalizações de cada campo do objeto e a curva da cerca. É a base de que o
 * glifo e as mudanças do móvel dependem; `mobilia.ts` continua exportando tudo.
 */

/** Nome que a setinha mostra em cada opção. */
export const ROTULO_MOBILIA: Readonly<Record<TipoMobilia, string>> = {
  barril: 'Barril',
  caixa: 'Caixa',
  bau: 'Baú',
  catre: 'Cama',
  mesa: 'Mesa',
  cadeira: 'Cadeira',
  cerca: 'Cerca',
  // Nome inteiro, como o mestre chama: "Armário" sozinho não diz que é o da cozinha.
  armario: 'Armário de cozinha',
  aparador: 'Aparador',
  fogueira: 'Fogueira',
  tapete: 'Tapete',
  // As peças novas do lote 1 (MT4): o registro mora em `mobilia/pecasNovas.ts`.
  ...porPecaNova((ficha) => ficha.rotulo),
}

/** Artigo + nome, para a dica de cada opção ("Clique no mapa para pôr uma cama."). */
export const NOME_COM_ARTIGO: Readonly<Record<TipoMobilia, string>> = {
  barril: 'um barril',
  caixa: 'uma caixa',
  bau: 'um baú',
  catre: 'uma cama',
  mesa: 'uma mesa',
  cadeira: 'uma cadeira',
  cerca: 'uma cerca',
  armario: 'um armário de cozinha',
  aparador: 'um aparador',
  fogueira: 'uma fogueira',
  tapete: 'um tapete',
  ...porPecaNova((ficha) => ficha.artigo),
}

/** Espessura padrão da cerca, em casas: é a régua dos mourões (`tracosDaCerca`). */
export const ESPESSURA_DA_CERCA_EM_CASAS = 0.25

/**
 * Tamanho padrão em CASAS da grade (largura x altura, sem giro). A cama é em
 * pé (uma pessoa deitada ocupa duas casas), a mesa deitada, o baú mais baixo
 * que uma casa; barril, caixa e cadeira cabem numa casa com folga; a cerca é
 * um trecho de 2 casas, fino como um mourão visto de cima; armário de cozinha
 * e aparador são rasos (meia casa de fundo, encostados na parede), o aparador
 * com o dobro da frente. O mestre
 * ajusta depois pelos controles de sempre do objeto. É o tamanho de FRENTE; o
 * de lado está em `TAMANHO_DE_LADO_EM_CASAS`. O tapete tem tamanho por forma
 * (`TAMANHO_DO_TAPETE_EM_CASAS`).
 */
const TAMANHO_EM_CASAS: Readonly<Record<Exclude<TipoMobilia, 'tapete'>, { largura: number; altura: number }>> = {
  barril: { largura: 0.7, altura: 0.7 },
  caixa: { largura: 0.8, altura: 0.8 },
  bau: { largura: 1, altura: 0.6 },
  catre: { largura: 1, altura: 2 },
  mesa: { largura: 2, altura: 1 },
  cadeira: { largura: 0.5, altura: 0.5 },
  cerca: { largura: 2, altura: ESPESSURA_DA_CERCA_EM_CASAS },
  armario: { largura: 1, altura: 0.5 },
  aparador: { largura: 2, altura: 0.5 },
  fogueira: { largura: 1, altura: 1 },
  ...porPecaNova((ficha) => ficha.tamanho),
}

export function ehTipoMobilia(valor: unknown): valor is TipoMobilia {
  return TIPOS_MOBILIA.some((tipo) => tipo === valor)
}

/** Móvel que tem vista de lado. */
export type TipoComVista = Extract<TipoMobilia, 'cadeira' | 'bau' | 'armario' | 'aparador' | 'fogueira' | 'tapete' | 'barraca' | 'carroca'>

/**
 * Tipos com "Vista" (Frente | Lado). Lista, não `if` espalhado: outro móvel
 * entra acrescentando o tipo aqui, o tamanho de lado dele
 * (`TAMANHO_DE_LADO_EM_CASAS`) e o desenho de lado (`contornoDeLado` e
 * `tracosDeLado`) — o compilador cobra os três. O tapete de lado é a faixa
 * deitada no chão, com o tamanho por forma (`TAMANHO_DO_TAPETE_EM_CASAS`).
 */
export const TIPOS_COM_VISTA: readonly TipoComVista[] = ['cadeira', 'bau', 'armario', 'aparador', 'fogueira', 'tapete', ...PECAS_NOVAS_COM_VISTA]

/** O tipo tem vista de lado. Tipo ausente (objeto comum) não tem. */
export function aceitaVista(tipo: TipoMobilia | undefined): tipo is TipoComVista {
  return TIPOS_COM_VISTA.some((comVista) => comVista === tipo)
}

/** Ordem em que o painel oferece as vistas. */
export const VISTAS_MOBILIA: readonly VistaMobilia[] = ['frente', 'lado']

/** Nome de cada vista no painel. */
export const ROTULO_VISTA: Readonly<Record<VistaMobilia, string>> = {
  frente: 'Frente',
  lado: 'Lado',
}

/**
 * Pegada de LADO em casas (largura x altura, sem giro). O baú de lado é mais
 * estreito que de frente (a profundidade da caixa é menor que o comprimento),
 * com a mesma altura; a cadeira de lado é mais alta que larga, porque o encosto
 * sobe acima do assento. Armário de cozinha e aparador de lado mostram a FRENTE
 * do móvel em pé: a mesma largura de cima e a altura do móvel (o armário, com o
 * de cima, vai a uma casa e meia).
 */
const TAMANHO_DE_LADO_EM_CASAS: Readonly<Record<Exclude<TipoComVista, 'tapete'>, { largura: number; altura: number }>> = {
  bau: { largura: 0.6, altura: 0.6 },
  cadeira: { largura: 0.5, altura: 0.75 },
  armario: { largura: 1, altura: 1.5 },
  aparador: { largura: 2, altura: 0.9 },
  // Mais alta que larga: a chama e as fagulhas cabem dentro do objeto.
  fogueira: { largura: 1, altura: 1.25 },
  ...TAMANHO_DE_LADO_DAS_PECAS_NOVAS,
}

/**
 * Tamanho padrão do TAPETE em casas (largura x altura, sem giro). O retangular
 * cabe uma mesa de 2 x 1 com as cadeiras em volta; o redondo é o círculo de 2
 * (esticado, vira oval). De lado é a faixa deitada no chão: a mesma largura e
 * 1/4 de casa de altura (a da cerca), para o clique ainda pegar.
 */
const TAMANHO_DO_TAPETE_EM_CASAS: Readonly<Record<FormaDoTapete, Readonly<Record<VistaMobilia, { largura: number; altura: number }>>>> = {
  retangular: { frente: { largura: 3, altura: 2 }, lado: { largura: 3, altura: 0.25 } },
  redondo: { frente: { largura: 2, altura: 2 }, lado: { largura: 2, altura: 0.25 } },
}

/**
 * Tamanho padrão do tipo na vista, em px de mundo. Vista de lado num tipo sem
 * vista vale como frente. `forma` só vale no tapete.
 */
export function tamanhoPadrao(tipo: TipoMobilia, vista: VistaMobilia, grade: number, forma: FormaDoTapete = 'retangular'): { width: number; height: number } {
  const tamanho =
    tipo === 'tapete'
      ? TAMANHO_DO_TAPETE_EM_CASAS[forma][vista]
      : vista === 'lado' && aceitaVista(tipo)
        ? TAMANHO_DE_LADO_EM_CASAS[tipo]
        : TAMANHO_EM_CASAS[tipo]
  return { width: tamanho.largura * grade, height: tamanho.altura * grade }
}

/**
 * A pegada de partida do tipo, em casas, de frente (o tapete, retangular). Os destroços do minigame
 * (`lib/conteudoDoObjeto.ts`) leem a do objeto e a dos destroços para manter a proporção entre os dois.
 */
export function pegadaDePartidaEmCasas(tipo: TipoMobilia): { largura: number; altura: number } {
  return tipo === 'tapete' ? TAMANHO_DO_TAPETE_EM_CASAS.retangular.frente : TAMANHO_EM_CASAS[tipo]
}

/** Ordem em que o painel oferece as formas do tapete. */
export const FORMAS_DO_TAPETE: readonly FormaDoTapete[] = ['retangular', 'redondo']

/** Nome de cada forma no painel. */
export const ROTULO_FORMA: Readonly<Record<FormaDoTapete, string>> = {
  retangular: 'Retangular',
  redondo: 'Redondo',
}

/**
 * A forma do tapete na forma única que o mapa guarda: só `'redondo'`, e só no
 * tapete; qualquer outra coisa (`'retangular'`, que é o padrão, texto torto,
 * outro tipo) vira `undefined`. É a mesma porta na leitura do arquivo, na
 * edição, na travessia para o jogador e no desenho.
 */
export function normalizarFormaDoTapete(tipo: TipoMobilia | undefined, valor: unknown): 'redondo' | undefined {
  return tipo === 'tapete' && valor === 'redondo' ? 'redondo' : undefined
}

/** A forma que vale para o objeto: `'redondo'` só no tapete redondo; o resto é `'retangular'`. */
export function formaDoTapete(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): FormaDoTapete {
  return normalizarFormaDoTapete(prop.mobilia, prop.mobiliaForma) ?? 'retangular'
}

/** Ordem em que o painel oferece as formas dos pratos (a mesa posta). */
export const FORMAS_DOS_PRATOS: readonly FormaDosPratos[] = ['cheio', 'vazio', 'pilha']

/** Nome de cada forma dos pratos no painel. */
export const ROTULO_FORMA_DOS_PRATOS: Readonly<Record<FormaDosPratos, string>> = {
  cheio: 'Prato cheio',
  vazio: 'Prato vazio',
  pilha: 'Pilha',
}

/**
 * A forma dos PRATOS na forma única que o mapa guarda: só `'vazio'` e
 * `'pilha'`, e só nos pratos; o resto (o prato cheio, que é o padrão, texto
 * torto, outro tipo) vira `undefined`. A mesma porta da forma do tapete.
 */
export function normalizarFormaDosPratos(tipo: TipoMobilia | undefined, valor: unknown): 'vazio' | 'pilha' | undefined {
  return tipo === 'pratos' && (valor === 'vazio' || valor === 'pilha') ? valor : undefined
}

/** A forma que vale para os pratos: a gravada ou o prato cheio. */
export function formaDosPratos(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): FormaDosPratos {
  return normalizarFormaDosPratos(prop.mobilia, prop.mobiliaForma) ?? 'cheio'
}

/** A forma dos pratos como o desenho com textura a lê (a `variante`, como a da lápide): 0 cheio, 1 vazio, 2 pilha. */
export function varianteDosPratos(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): number {
  return FORMAS_DOS_PRATOS.indexOf(formaDosPratos(prop))
}

/**
 * O FOGO da lareira e da fornalha (29/10/2026) na forma única que o mapa
 * guarda: só `'apagado'`, e só nos móveis que acendem (os de fogo de casa e,
 * desde 14/11/2026, o holofote, `ehMovelQueAcende`); o resto (o aceso, que é
 * o padrão, texto torto, outro tipo) vira `undefined`. A mesma porta da forma
 * dos pratos.
 */
export function normalizarFogoDoMovel(tipo: TipoMobilia | undefined, valor: unknown): 'apagado' | undefined {
  return ehMovelQueAcende(tipo) && valor === 'apagado' ? valor : undefined
}

/** O fogo que vale para a lareira e a fornalha: o gravado ou o aceso. */
export function fogoDoMovel(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): FogoDoMovel {
  return normalizarFogoDoMovel(prop.mobilia, prop.mobiliaForma) ?? 'aceso'
}

/** O fogo como o desenho com textura o lê (a `variante`, como a dos pratos): 0 aceso, 1 apagado. */
export function varianteDoFogo(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): number {
  return FOGOS_DO_MOVEL.indexOf(fogoDoMovel(prop))
}

/**
 * A forma gravada que o tipo aceita: a do tapete, a dos pratos, o fogo apagado
 * ou a segunda forma dos troncos e do feno (a lenha empilhada, o monte) — a
 * mesma porta da leitura, da edição e da travessia.
 */
export function normalizarFormaDoMovel(tipo: TipoMobilia | undefined, valor: unknown): Prop['mobiliaForma'] {
  return (
    normalizarFormaDoTapete(tipo, valor) ??
    normalizarFormaDosPratos(tipo, valor) ??
    normalizarFogoDoMovel(tipo, valor) ??
    normalizarFormaDaPilha(tipo, valor) ??
    // O chafariz (02/11/2026): a forma e a água num campo só (`'quadrado'`, `'desligada'`, `'quadrado-desligada'`).
    normalizarFormaDoChafariz(tipo, valor) ??
    // Os objetos de vento (02/11/2026): o Parado; no moinho, também a Torre (03/11/2026).
    normalizarFormaDoVento(tipo, valor) ??
    // A ponte (03/11/2026): a pedra, a corda ou a laje (08/12/2026; ausente = madeira).
    normalizarFormaDaPonte(tipo, valor) ??
    // A cova (07/11/2026): a antiga ou a com pedras (ausente = fresca).
    normalizarFormaDaCova(tipo, valor) ??
    // A montanha (16/11/2026): com neve (ausente = sem neve).
    normalizarNeveDaMontanha(tipo, valor) ??
    // A pintura (28/11/2026): a moldura e o tamanho (ausente = madeira e médio).
    normalizarFormaDaPintura(tipo, valor) ??
    // Os dirigíveis (30/12/2026): os gomos, as hélices, a escada e o emblema (ausente = os de fábrica).
    normalizarFormaDoDirigivel(tipo, valor)
  )
}

/** `prop` com a forma na forma que o mapa guarda: o campo só existe no tapete redondo e nos pratos vazio ou em pilha. Mesma referência se nada muda. */
export function comFormaGravada(prop: Prop, forma: Prop['mobiliaForma']): Prop {
  if (prop.mobiliaForma === forma) return prop
  const { mobiliaForma: _forma, ...semForma } = prop
  return forma === undefined ? semForma : { ...semForma, mobiliaForma: forma }
}

/**
 * Ordem de desenho: o tapete fica no CHÃO, por baixo de todo objeto (os
 * tapetes na ordem da lista, depois o resto na ordem de sempre). Sem tapete,
 * devolve a mesma lista.
 */
export function emOrdemDeDesenho<T extends PecaNoLugar>(props: readonly T[]): readonly T[] {
  if (!props.some((p) => moraNoChao(p) || ficaEmCima(p))) return props
  // A mesa posta (os Pratos, e a peça posta em cima de outra) vai por último: por cima da mesa ou do balcão, posta antes ou
  // depois deles. O tapete é sempre do chão, mesmo marcado como em cima.
  const noMeio = props.filter((p) => !moraNoChao(p) && !ficaEmCima(p))
  return [...props.filter(moraNoChao), ...noMeio, ...props.filter((p) => !moraNoChao(p) && ficaEmCima(p))]
}

/**
 * A vista na forma única que o mapa guarda: só `'lado'`, e só num tipo com
 * vista; qualquer outra coisa (`'frente'`, que é o padrão, texto torto, tipo
 * sem vista) vira `undefined`. É a mesma porta na leitura do arquivo, na
 * edição, na travessia para o jogador e no desenho.
 */
export function normalizarVistaDoMovel(tipo: TipoMobilia | undefined, valor: unknown): 'lado' | undefined {
  return valor === 'lado' && aceitaVista(tipo) ? 'lado' : undefined
}

/** A vista que vale para o objeto: `'lado'` só num tipo com vista; o resto é `'frente'`. */
export function vistaDoMovel(prop: Pick<Prop, 'mobilia' | 'mobiliaVista'>): VistaMobilia {
  return normalizarVistaDoMovel(prop.mobilia, prop.mobiliaVista) ?? 'frente'
}

/**
 * O DESENHO do móvel (`Prop.mobiliaDesenho`, Meio-Termo) na forma única que o
 * mapa guarda: só `'linhas'`, e só num tipo do catálogo; o resto vira
 * `undefined` (o desenho do estilo da casa). Mesma porta na leitura do arquivo
 * e na travessia para o jogador.
 */
export function normalizarDesenhoDoMovel(tipo: unknown, valor: unknown): 'linhas' | undefined {
  return valor === 'linhas' && ehTipoMobilia(tipo) ? 'linhas' : undefined
}

/** `prop` com o desenho na forma que o mapa guarda. Mesma referência se nada muda. */
export function comDesenhoGravado(prop: Prop, desenho: 'linhas' | undefined): Prop {
  if (prop.mobiliaDesenho === desenho) return prop
  const { mobiliaDesenho: _desenho, ...semDesenho } = prop
  return desenho === undefined ? semDesenho : { ...semDesenho, mobiliaDesenho: desenho }
}

/**
 * A VISTA 3/4 DESTE MÓVEL (`Prop.mobiliaTresQuartos`, pedido de 15/11/2026) na
 * forma única que o mapa guarda: só `true` ou `false`, e só num tipo do
 * catálogo; o resto (texto, número, arquivo editado à mão) vira `undefined`,
 * e o móvel segue o mapa. Mesma porta na leitura do arquivo e na travessia
 * para o jogador.
 */
export function normalizarTresQuartosDoMovel(tipo: unknown, valor: unknown): boolean | undefined {
  return typeof valor === 'boolean' && ehTipoMobilia(tipo) ? valor : undefined
}

/** `prop` com a vista 3/4 dele na forma que o mapa guarda (`undefined` = sem o campo, segue o mapa). Mesma referência se nada muda. */
export function comTresQuartosGravado(prop: Prop, tresQuartos: boolean | undefined): Prop {
  if (prop.mobiliaTresQuartos === tresQuartos) return prop
  const { mobiliaTresQuartos: _tresQuartos, ...semTresQuartos } = prop
  return tresQuartos === undefined ? semTresQuartos : { ...semTresQuartos, mobiliaTresQuartos: tresQuartos }
}

/**
 * A VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo) na forma
 * única que o mapa guarda: só `'tres-quartos'`; o resto (o padrão "de cima",
 * texto torto, arquivo editado à mão) vira `undefined`.
 */
export function lerVistaDosMoveis(valor: unknown): MapData['vistaDosMoveis'] {
  return valor === 'tres-quartos' ? 'tres-quartos' : undefined
}

/**
 * A vista dos móveis como o jogador a recebe: só quando o recorte dele leva
 * algum móvel (é o único desenho que a lê). Sem móvel à vista, ou com a camada
 * dos objetos escondida, o campo nem sai. A escolha de cada móvel
 * (`Prop.mobiliaTresQuartos`) vai com o próprio móvel (`mobiliaParaJogador`).
 */
export function vistaDosMoveisParaJogador(valor: unknown, propsDoRecorte: readonly Pick<Prop, 'mobilia'>[]): MapData['vistaDosMoveis'] {
  const vista = lerVistaDosMoveis(valor)
  return vista !== undefined && propsDoRecorte.some((p) => ehTipoMobilia(p.mobilia)) ? vista : undefined
}

/**
 * Móvel de silhueta redonda (a elipse dentro do retângulo), visto de cima: o
 * barril e a fogueira. De lado a fogueira é o perfil das pedras
 * (`contornoDeLado`), não a elipse.
 */
export function ehMovelRedondo(tipo: TipoMobilia | undefined, vista: VistaMobilia = 'frente'): boolean {
  // Peças novas redondas (a mesa redonda, o vaso e o poço) não têm vista de lado.
  if (ehPecaNova(tipo)) return FICHAS_DAS_PECAS_NOVAS[tipo].redonda
  return tipo === 'barril' || (tipo === 'fogueira' && vista === 'frente')
}

/**
 * Móvel VAZADO: sem a caixa chapada da silhueta atrás, só o glifo. É a cerca —
 * mourões e fio, com o chão aparecendo entre eles (`pixi/drawPropSilhouettes.ts`).
 */
export function ehMovelVazado(tipo: TipoMobilia | undefined): boolean {
  // A sebe (MT5) também: o provisório dela é só a faixa (`tracosDoGlifo`), sem a caixa reta atrás da curva.
  // O muro de fogo (15/11/2026) também: a caixa dele é a do traço inteiro, e o muro é só a faixa em volta da linha.
  return tipo === 'cerca' || tipo === 'sebe' || ehObjetoTracado(tipo)
}

/**
 * Tipos com a geometria da cerca e a VOLTA (`Prop.mobiliaCurva`): a cerca e a
 * sebe (MT5). A alça de curvar, o arrasto, a leitura do arquivo, a travessia
 * para o jogador e o desenho leem esta lista.
 */
export function aceitaCurva(tipo: TipoMobilia | undefined): boolean {
  return tipo === 'cerca' || tipo === 'sebe'
}

/**
 * Móveis que moram no CHÃO, por baixo de todo objeto: o tapete e o tapete
 * longo (MT5), a ponte (03/11/2026: o caminho em que se anda, com o barril
 * e a carroça por cima dela), o campinho de futebol (10/11/2026: o gramado em
 * que se joga), a horta e o canteiro de flores (11/11/2026: o pedaço de chão
 * em que o mestre põe o espantalho, a estátua ou o lampião, que ficam por
 * cima; os dois não são rentes, mas o que está dentro deles conta mais que o
 * que está encostado atrás), o palco de bardo (11/11/2026: a banqueta, o baú
 * ou o token em cima do tablado saem por cima dele; como objeto comum, a 3/4
 * ordena pela base, e a banqueta no meio do tablado sairia por baixo), a
 * plantação em fileiras (11/11/2026: o pedaço de roça, rente como o campinho,
 * em que o mestre põe o espantalho, o arado ou as fichas, que ficam por cima),
 * o ringue de luta (11/11/2026: como o palco, a ficha no meio da lona sai
 * por cima da corda da frente e dos postes, que são altos mas não a tapam), o
 * píer (11/11/2026: como a ponte, o token anda no tabuado e o que o mestre põe
 * em cima sai por cima; as estacas sobem, mas ficam nas bordas compridas, fora
 * da faixa em que se anda), a cela com grade (11/11/2026: como o palco, o catre,
 * o balde ou o baú que o mestre põe dentro saem por cima das lajes; o preço é
 * o mesmo, o que está dentro também sai por cima da grade da frente), a
 * armadilha de espinhos (11/11/2026: como a horta, o que o mestre põe em cima
 * dela, os ossos ou a armadura despedaçada, sai por cima dos espinhos), o
 * círculo mágico (11/11/2026: o giz no chão, rente como o campinho, em que o
 * mestre põe o altar, o braseiro ou as fichas) e o sangue no chão (11/11/2026:
 * a poça e o rastro, rentes como o círculo; o potro, a cadeira ou a ficha que
 * o mestre põe em cima saem por cima da mancha) e os quatro montes do tesouro
 * (12/11/2026: o de ouro, o de moedas, o de diamantes e o de joias, chão COM
 * altura, como a armadilha; o baú, o trono ou a ficha que o mestre põe em cima
 * saem por cima do monte) e a ponte levadiça (14/11/2026: como a ponte, o
 * token anda no tabuleiro e o que o mestre põe em cima sai por cima; as
 * correntes sobem até o eixo, mas ficam nas beiras) e a prancha do navio
 * (14/11/2026: como o píer, o token anda por cima das tábuas), a arquibancada
 * de torneio (14/11/2026: como o palco, a ficha sentada nos degraus sai por
 * cima das tábuas), o bueiro (14/11/2026: rente como o círculo, o token pisa
 * na grade) e o tapete de banheiro (15/11/2026: como o tapete, o token pisa no
 * pelo e o vaso, a banheira ou o box que o mestre põe em cima sai por cima), o
 * alçapão (16/11/2026: rente como o bueiro, o token pisa na tampa e chega ao
 * pino de viagem de mão única que ele marca) e o deck de madeira (16/11/2026:
 * como o píer, o token anda nas tábuas; os pilares sobem, mas ficam nas beiras). O píer, a ponte
 * levadiça e a prancha não são a ponte: o que é só da ponte (as
 * formas Madeira, Pedra e Corda, o material de cada forma) pergunta por
 * `'ponte'` pelo nome. A teia de aranha é rente, mas NÃO mora aqui: fica por
 * cima do móvel em que o mestre a encosta.
 * A ordem de desenho, o contêiner do chão do editor e o clique (que pega o
 * tapete, a ponte, o campinho, a horta, o canteiro, o palco, a plantação, o
 * ringue, o píer, a cela, a armadilha, o círculo, o sangue, os montes, a
 * ponte levadiça, a prancha, a arquibancada, o bueiro, o tapete de banheiro, o
 * alçapão e o deck por último) leem esta lista. Os degraus para o canal e a
 * cisterna (08/12/2026, o esgoto) moram aqui como o bueiro e o fosso: descem
 * do chão, nada deles sobe. O lance de degraus (14/12/2026) também: a ficha
 * sobe por cima dele. Os da arte nova (22/12/2026, os tapetes e a pele) dizem na ficha deles onde moram.
 */
export function ehMovelDoChao(tipo: TipoMobilia | undefined): boolean {
  return tipo === 'tapete' || tipo === 'tapeteLongo' || tipo === 'tapeteDeBanheiro' ||tipo === 'ponte' || tipo === 'campinho' || tipo === 'horta' || tipo === 'canteiroDeFlores' || tipo === 'palcoDeBardo' || tipo === 'plantacaoEmFileiras' || tipo === 'ringueDeLuta' || tipo === 'pier' || tipo === 'celaComGrade' || tipo === 'armadilhaDeEspinhos' || tipo === 'circuloMagico' || tipo === 'sangueNoChao' || tipo === 'monteDeOuro' || tipo === 'monteDeMoedasDeOuro' || tipo === 'monteDeDiamantes' || tipo === 'monteDeJoias' || tipo === 'ponteLevadica' || tipo === 'pranchaDoNavio' || tipo === 'arquibancadaDeTorneio' || tipo === 'bueiro' || tipo === 'alcapao' || tipo === 'deckDeMadeira' || tipo === 'esteiraDePalha' || tipo === 'latrinaDeCela' || tipo === 'raloDeMasmorra' || tipo === 'fossoDoSalao' || tipo === 'seloDeOrbitas' || tipo === 'plataformaDeRitual' || tipo === 'ponteDeCorrente' || tipo === 'lajeTumular' || tipo === 'lajeTumularAcesa' || tipo === 'seloDeCristal' || tipo === 'ponteDePedraQuebrada' || tipo === 'ponteDeTabuasQuebrada' || tipo === 'calcadaSobreAgua' || tipo === 'tanqueComBorda' || tipo === 'passarelaDeTabuas' || tipo === 'fossoDeArena' || tipo === 'placaDePressao' || tipo === 'trilhoDeMina' || tipo === 'degrausParaOCanal' || tipo === 'cisterna' || tipo === 'lanceDeDegraus' || tipo === 'estradoDeDossel' || tipo === 'estradoDeDosselGrande' || moradaDaArteNova(tipo) === 'chao'
}

/**
 * Móveis que BARRAM A PASSAGEM da ficha do jogador de saída (pedido do mestre
 * de 12/11/2026: "esse tipo de construto mais grande como o cata-vento e
 * alguns outros tem que ter uma colisão para os jogadores não passarem por
 * dentro"): as construções e os objetos grandes de rua. O resto (móvel de
 * sala, cerca, tenda em que se entra) não barra. Quem monta o obstáculo e
 * decide o que nunca barra (objeto de chão, item, secreto, escondido) é
 * `lib/obstaculosDeObjeto.ts`; o mestre atravessa sempre.
 * As duas torres do lote 17 (12/11/2026: "tem que ter um colisão para os
 * jogadores não passarem por dentro") barram: a de vigia com o quadrado da
 * caixa; a de pedra com a elipse encolhida à parede desenhada (0,8 da caixa,
 * `PEGADA_SOLIDA` em `lib/obstaculosDeObjeto.ts`).
 * A TENDA de acampamento (`tenda`) NÃO barra de saída, como a tenda de
 * adivinha: dá para entrar, e o mestre liga "Barra a passagem" se quiser.
 * CONSTRUÇÕES (12/11/2026): o padrão das 19 construções vem da regra de
 * fábrica delas (`lib/mobilia/construcoes.ts`; a antena parabólica passou a
 * barrar); aqui ficam só os 7 obstáculos grandes do Objeto que barram.
 * O CERCO de 14/11/2026: a catapulta e a balista barram, como a carroça (são
 * máquinas cheias, sobre rodas ou num pé em X). O aríete com teto não barra
 * de saída, como a tenda: a tartaruga é feita para se entrar debaixo dela; a
 * escada de cerco também não, deitada no chão passa-se por cima.
 * O MURO DE FOGO (15/11/2026) barra de saída, por decisão do mestre: é para
 * isso que ele serve; a chave do painel o deixa atravessável.
 * O CARRO ANTIGO (16/11/2026, lote L2 das referências) barra como a carroça:
 * um veículo cheio de 3 casas. O elevador antigo NÃO barra: a ficha tem de
 * pisar no pino da cabine de transporte que ele cobre.
 * A LEVA DE 14/12/2026: barram as peças cheias ou mais altas que uma pessoa (o
 * tubulão, o tubulão em pé, a chaminé, a caldeira colossal, a grua, os canhões com
 * berço, escudo ou carreta, a torreta, o parapeito, a fachada, o prédio e a
 * estufa). A grua barra
 * com a caixa inteira, lança e tudo: a chave do painel a deixa atravessável. Não
 * barram o feixe de canos, a viga, o tambor, o respiro e o guarda-corpo, que são
 * baixos ou de uma casa, nem o canhão visto de frente, que é pintura de fundo.
 * A LEVA DE 15/12/2026: barram as máquinas e os canhões cheios, as bússolas de
 * pedestal e a estante, o mastro (só pela sapata, em `obstaculosDeObjeto.ts`),
 * o relógio, o sobrado e o tanque. Não barram as bússolas de mesa, a mesa de
 * calibragem, a escada de marinheiro, o quadro de disjuntores (ficam na parede ou
 * em cima de outra peça) nem a roda de empurrar, que se anda por dentro.
 */
export function ehMovelQueBarra(tipo: TipoMobilia | undefined): boolean {
  if (ehConstrucao(tipo)) return construcaoBarraDeFabrica(tipo)
  return tipo === 'muroDeFogo' || tipo === 'pedrasERochas' || tipo === 'arvoreSeca' || tipo === 'carroca' || tipo === 'carrocaQuebrada' || tipo === 'tonelDeAdega' || tipo === 'catapulta' || tipo === 'balista' || tipo === 'carroAntigo' || tipo === 'jaulaDeChao' || tipo === 'gradeDeCorredor' || tipo === 'pilarComBraseiro' || tipo === 'colunaLisa' || tipo === 'pilastraQuadrada' || tipo === 'cabecaColossal' || tipo === 'cercaDeAlambrado' || tipo === 'balaustradaDeCamarote' || tipo === 'pocoDeSangue' || tipo === 'tubulao' || tipo === 'tubulaoVertical' || tipo === 'chamineIndustrial' || tipo === 'caldeiraColossal' || tipo === 'guindasteDeTorre' || tipo === 'canhaoColossal' || tipo === 'canhaoDeCasamata' || tipo === 'canhaoDeMuralha' || tipo === 'torretaEmDomo' || tipo === 'parapeitoComAmeias' || tipo === 'frontaoDeTemplo' || tipo === 'predioDeJanelas' || tipo === 'estufaDeVidro' || tipo === 'bombaDePistao' || tipo === 'cadinhoDeFundicao' || tipo === 'colunaDeDescarga' || tipo === 'cubaDeComposto' || tipo === 'destiladorIndustrial' || tipo === 'dinamoGigante' || tipo === 'ventiladorGigante' || tipo === 'canhaoAntiaereo' || tipo === 'canhaoDeJato' || tipo === 'canhaoLongo' || tipo === 'canhaoOrgao' || tipo === 'cupulaBlindada' || tipo === 'morteiroDeCerco' || tipo === 'prateleiraDeCanos' || tipo === 'bussolaDePedestal' || tipo === 'estanteDeBussolas' || tipo === 'mastroDeSinais' || tipo === 'relogioEmblema' || tipo === 'sobradoDeArdosia' || tipo === 'tanqueDeVidro' || (ehMovelDaArteNova(tipo) && MOVEIS_DA_ARTE_NOVA[tipo].barra === true)
}

/**
 * As peças de móvel que são parede, grade, coluna ou prédio. Só elas (e a
 * construção de `construcoes.ts`) já NASCEM barrando a passagem.
 */
const PAREDES_ENTRE_OS_MOVEIS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'muroDeFogo', 'gradeDeCorredor', 'cercaDeAlambrado', 'balaustradaDeCamarote', 'parapeitoComAmeias', 'colunaLisa', 'pilastraQuadrada',
  'pilarComBraseiro', 'pilarComTampa', 'palicadaDeToras', 'pedraDesabada', 'frontaoDeTemplo', 'predioDeJanelas', 'sobradoDeArdosia',
  'estufaDeVidro', 'chamineIndustrial', 'mastroDeSinais', 'tapume', 'antenaGiratoria', 'torreDeHastes', 'colunaDeCaverna', 'torreDeResfriamento', 'torreDeAtracar',
  'cupulaDeCobre', 'predioRedondo', 'campanario', 'torreFarol', 'torreaoComFaixa', 'guaritaDePedra', 'muretaDaBase',
  // Os brinquedos, a bilheteria e a fonte (30/12/2026): ninguém passa por dentro deles.
  'montanhaRussa', 'barcoQueBalanca', 'bilheteria', 'fonteDancante',
  // As máquinas, a chaminé e os veículos do dieselpunk (31/12/2026).
  'chamineDeFabrica', 'turbogerador', 'motorADiesel', 'prensaHidraulica', 'fornoDeFundicao', 'bombaDePetroleo', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice',
  // O vulcão (30/12/2026): a fileira de basalto e a casa soterrada.
  'colunaDeBasalto', 'casaNaCinza',
  // A Marinha de guerra (31/12/2026): os dois prédios e a estátua. A muralha não: quem segura a ficha é a altura dela.
  'casamata', 'torreDeComando', 'estatuaDoAlmirante',
  // A 2ª parte (31/12/2026): a torre do relógio, a de luz, o quiosque e o abrigo do bicho.
  'torreDoRelogio', 'torreDeLuz', 'quiosqueDePalha', 'abrigoDoBicho',
  // O frostpunk (31/12/2026). O tubo gigante, o sino e o gelo não: passa-se por eles.
  'geradorCentral', 'torreDeCalor', 'siloComFaixa', 'portaoDeEngrenagem', 'postoDeCarvao', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata', 'panelaoDoRefeitorio', 'automatoDeQuatroPatas',
])

/**
 * O objeto NOVO deste tipo já nasce barrando? (pedido do dono, 24/12/2026: "coloque essa opção por padrão desligada").
 * `ehMovelQueBarra` continua sendo o padrão de quem não tem a escolha gravada: é ele que mantém barrando a carroça já
 * posta nos mapas de antes. A nova grava `barraPassagem: false` ao nascer (`criarMovel`).
 */
export function nasceBarrando(tipo: TipoMobilia | undefined): boolean {
  return ehMovelQueBarra(tipo) && (ehConstrucao(tipo) || (tipo !== undefined && PAREDES_ENTRE_OS_MOVEIS.has(tipo)))
}

/** O tipo que barrava sozinho e agora nasce solto: a carroça, a máquina, o canhão. */
export function nasceSoltoPorEscolha(tipo: TipoMobilia | undefined): boolean {
  return ehMovelQueBarra(tipo) && !nasceBarrando(tipo)
}

/**
 * Móveis que moram EM CIMA da mesa, por cima de todo objeto: os Pratos (a mesa
 * posta, 28/10/2026) e o prato de carne no osso (14/11/2026: mesa posta como
 * os pratos, com o mesmo perfil da 3/4, que sobe a altura do tampo), e a
 * máquina de escrever e o centro de mesa (16/11/2026, lotes L1 e L2 das
 * referências: mesa posta, com o mesmo perfil). O avesso
 * do tapete: a ordem de desenho (de cima e 3/4), o contêiner da mesa posta do
 * editor e o clique (que pega os pratos primeiro) leem esta lista.
 */
export function ehMovelDeCimaDaMesa(tipo: TipoMobilia | undefined): boolean {
  return tipo === 'pratos' || tipo === 'pratoDeCarne' || tipo === 'maquinaDeEscrever' || tipo === 'centroDeMesa' || tipo === 'velaNoPires' || tipo === 'canecasEJarro' || (tipo !== undefined && PECAS_POR_CIMA_DOS_MOVEIS.has(tipo)) || moradaDaArteNova(tipo) === 'cima'
}

/** O que diz em que altura a peça se desenha. */
type PecaNoLugar = Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'emCima'>

/** Esta peça mora no chão, por baixo das outras: pelo tipo, ou pela versão (a dinamite estourada é só a marca queimada). */
export function moraNoChao(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): boolean {
  return ehMovelDoChao(prop.mobilia) || moradaDaVersao(prop.mobilia, prop.mobiliaVersao) === 'chao'
}

/** Esta peça mora em cima de outra: pelo tipo, ou porque o mestre a pôs lá (`Prop.emCima`, 22/12/2026, item 15). A marca no chão, nunca. */
export function ficaEmCima(prop: PecaNoLugar): boolean {
  return moradaDaVersao(prop.mobilia, prop.mobiliaVersao) !== 'chao' && (ehMovelDeCimaDaMesa(prop.mobilia) || prop.emCima === true)
}

/**
 * As peças de imagem das salas que moram POR CIMA de outro móvel e não têm chão próprio (21/12/2026, o fim da rodada
 * dos objetos de imagem das 8 salas: cada arrumação deixou estas de fora porque o catálogo as desenhava por baixo ou
 * as contava como sobrepostas): o rádio com porta-retratos, a balança de mostrador e o fatiador (em cima do balcão),
 * os dois espelhos do banheiro (acima da pia), o espeto da lareira, o aro de caça e o suporte de funis (pendurados no
 * teto) e a vara de pendurar da loja. Valem como as canecas: desenhadas por último, sem conta de sobreposição.
 */
const PECAS_POR_CIMA_DOS_MOVEIS: ReadonlySet<string> = new Set([
  'radioComRetratos', 'balancaDeMostrador', 'fatiador', 'espelhoRedondo', 'espelhoRetangular', 'espetoDaLareira', 'aroDeCaca',
  'suporteDeFunis', 'varaDePendurar',
])

/**
 * As CAMAS, com as TRÊS cores (madeira, cobertor e travesseiro): a de solteiro
 * (o id antigo `catre`) e a de casal (11/11/2026). As cores de tecido moram em
 * `Prop.mobiliaCorDoCobertor` e `mobiliaCorDoTravesseiro` e só valem nelas: a
 * porta dessas cores (`normalizarCorDeTecido`: arquivo, edição e travessia),
 * a troca de tipo (`semTecidoForaDaCama`), o painel de materiais
 * (`components/MaterialDaPeca.tsx`) e a imagem (`pixi/rasterDosMoveis.ts`)
 * leem esta lista. As áreas de tecido do desenho em LINHAS (`regioesDaCama`)
 * continuam só da cama de solteiro: a de casal é peça nova, sai sempre com
 * textura, e o provisório dela são só os traços.
 */
export function ehCama(tipo: TipoMobilia | undefined): boolean {
  return tipo === 'catre' || tipo === 'camaDeCasal'
}

/** Lados do polígono que imita a elipse: redondo a olho no zoom máximo, poucos pontos. */
export const LADOS_DA_ELIPSE = 32

/**
 * Pontos da elipse inscrita no retângulo `largura` x `altura`, centro na
 * origem, sem giro, a partir do ponto mais à direita no sentido horário da tela.
 */
export function pontosDaElipse(largura: number, altura: number, lados = LADOS_DA_ELIPSE): { x: number; y: number }[] {
  const pontos: { x: number; y: number }[] = []
  for (let i = 0; i < lados; i += 1) {
    const angulo = (2 * Math.PI * i) / lados
    pontos.push({ x: (largura / 2) * Math.cos(angulo), y: (altura / 2) * Math.sin(angulo) })
  }
  return pontos
}

/** O móvel pronto para `addProp`: objeto sem imagem, com o tipo, centrado em `centro`. */
export function criarMovel(tipo: TipoMobilia, centro: { x: number; y: number }, grade: number, id: string): Prop {
  const luz = luzDeNascenca(tipo)
  return {
    id,
    src: '',
    x: centro.x,
    y: centro.y,
    ...tamanhoPadrao(tipo, 'frente', grade),
    linkedMapPath: null,
    mobilia: tipo,
    ...(nasceSoltoPorEscolha(tipo) ? { barraPassagem: false } : {}),
    // A mancha de luminol nasce Oculta (28/12/2026): só aparece para a jogadora quando o mestre revelar.
    ...(nasceOculto(tipo) ? { secret: true } : {}),
    // A torre, a boia e a lanterna já nascem com a luz delas; na ficha o mestre muda ou apaga.
    ...(luz === undefined ? {} : { brilho: luz }),
    // A COMPORTA nova já corta a água (14/12/2026, `lib/agua/comporta.ts`), mas nasce ABERTA: posta num rio, não seca
    // nada até o mestre fechar. A de antes, sem o campo, não corta até ser aberta ou fechada pelo menu ou pela ficha.
    ...(tipo === 'comporta' ? { cortaAgua: { ...CORTE_PADRAO }, mobiliaVersao: 'aberta' } : {}),
    // A placa de pressão nova já funciona "enquanto há peso" (29/12/2026), sem nada ligado a ela; a de antes, só quando o mestre ligar.
    ...(tipo === 'placaDePressao' ? { placa: {} } : {}),
    // A grade, a jaula e o portão novos já abrem e fecham (26/12/2026); os de antes, só quando o mestre ligar.
    ...passagemAoNascer(tipo),
  }
}


/** Maior volta da cerca curva, em graus: meia volta, o mesmo limite da escada. */
export const CERCA_VOLTA_MAXIMA = STAIR_CURVE_MAX_TURN_DEGREES

/**
 * A volta da cerca na forma única que o mapa guarda: número finito, limitado a
 * meia volta, e só na cerca; zero (a reta) e qualquer outra coisa viram
 * `undefined`. É a mesma porta na leitura do arquivo, na edição, na travessia
 * para o jogador e no desenho.
 */
export function normalizarCurvaDaCerca(tipo: TipoMobilia | undefined, valor: unknown): number | undefined {
  if (!aceitaCurva(tipo) || typeof valor !== 'number' || !Number.isFinite(valor) || valor === 0) return undefined
  return Math.max(-CERCA_VOLTA_MAXIMA, Math.min(CERCA_VOLTA_MAXIMA, valor))
}

/** A volta que vale para o objeto, em graus: 0 fora da cerca, sem curva ou com valor torto. */
export function voltaDaCerca(prop: Pick<Prop, 'mobilia' | 'mobiliaCurva'>): number {
  return normalizarCurvaDaCerca(prop.mobilia, prop.mobiliaCurva) ?? 0
}

/** `prop` com a volta na forma que o mapa guarda: o campo só existe na cerca curva. Mesma referência se nada muda. */
export function comCurvaGravada(prop: Prop, volta: number | undefined): Prop {
  if (prop.mobiliaCurva === volta) return prop
  const { mobiliaCurva: _curva, ...semCurva } = prop
  return volta === undefined ? semCurva : { ...semCurva, mobiliaCurva: volta }
}
