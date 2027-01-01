/**
 * O RELEVO (29/12/2026): o chão com altura, de -5 a +20. O andar guarda as RECEITAS do mestre (montanha, penhasco, pincelada,
 * tinta, passagem, ponte, rio e lago), e as contas de `regras/relevo/` tiram delas a malha de meio quadrado que segura o passo, o
 * olhar e a luz e que o pintor desenha. 1 de altura é 1 quadrado. Medido em quadrados do mapa em que nasceu (`grade`), como a caverna.
 *
 * O campo do mapa chama-se `alturas`: `map.relevo` já é outra coisa (o continente desenhado com relevo).
 */
import type { NoPiso } from './pisos'
import type { VulcaoDaMontanha } from './vulcao'

export type MaterialDoRelevo = 'grama' | 'terra' | 'pedra' | 'areia' | 'neve' | 'vulcanica' | 'gelo' | 'cinza'
export type BeiraDoRelevo = 'rochosa' | 'aPique' | 'emDegraus'
export type PontoDoRelevo = readonly [x: number, y: number]

/** Células de meio quadrado dentro de uma caixa que começa em `i,j` e tem `w` de largura. `p` = as corridas em base64 (`regras/relevo/celulas.ts`). */
export interface ManchaDeCelulas {
  i: number
  j: number
  w: number
  p: string
}

/** O mestre trancou a forma: ela não anda, não muda e não sai enquanto ele não a destrancar. */
interface Trancavel {
  trancada?: true
}

/** As árvores, o mato e as pedras desta forma e do chão em volta dela, de 0 a 1. A que falta segue a régua do andar. */
export type PlantasDaForma = Partial<Record<'arvores' | 'mato' | 'pedras', number>>

/** Um andar da montanha com contorno próprio. A lista vai do pé ao topo, com a altura sempre crescendo. */
export interface AndarDaMao {
  /** Os contornos, pela borda exata das células; o de dentro de outro é um buraco. */
  voltas: PontoDoRelevo[][]
  /** Acima do chão em que a montanha nasceu. */
  altura: number
  /** O meio e o raio com que ele nasceu do sorteio: é por eles que a escada sobe. Ausente = o meio do contorno. */
  meio?: readonly [x: number, y: number, raio: number]
  /** O mestre mexeu neste: o sorteio não o troca. */
  daMao?: true
}

export interface MontanhaDoRelevo extends Trancavel {
  id: string
  tipo: 'montanha'
  x: number
  y: number
  raio: number
  altura: number
  andares: number
  /** 0 = redonda, 1 = bem torta. */
  irregular: number
  beira: BeiraDoRelevo
  /** Ausente = Automático: o chão que o mestre pintou continua aparecendo em cima dela. */
  material?: MaterialDoRelevo
  escadas: boolean
  semente: number
  /** Ausente = montanha comum. */
  vulcao?: VulcaoDaMontanha
  /** Os andares, um por um, depois que o mestre mexeu em algum. Ausente = todos saem do sorteio. */
  andaresDaMao?: AndarDaMao[]
  plantas?: PlantasDaForma
}

export interface PenhascoDoRelevo extends Trancavel {
  id: string
  tipo: 'penhasco'
  linha: PontoDoRelevo[]
  /** De que lado do traço fica o alto. */
  lado: 1 | -1
  altura: number
  /** Quantos quadrados o alto entra para longe da beira. */
  fundo: number
  beira: BeiraDoRelevo
  material?: MaterialDoRelevo
  /** O contorno da parte alta, redesenhado à mão ou feito por uma forma. Ausente = sai da `linha`, do `lado` e do `fundo`. */
  area?: PontoDoRelevo[][]
  plantas?: PlantasDaForma
}

export interface PinceladaDoRelevo extends Trancavel {
  id: string
  tipo: 'pincel'
  sobe: number
  celulas: ManchaDeCelulas
  plantas?: PlantasDaForma
}

export interface TintaDoRelevo extends Trancavel {
  id: string
  tipo: 'tinta'
  /** Ausente = volta ao Automático. */
  material?: MaterialDoRelevo
  celulas: ManchaDeCelulas
}

/** `a` é o pé e `b`, o topo. */
export interface PassagemDoRelevo extends Trancavel {
  id: string
  tipo: 'passagem'
  que: 'escada' | 'rampa'
  a: PontoDoRelevo
  b: PontoDoRelevo
  largura: number
  de: number
  para: number
}

export interface PonteDoRelevo extends Trancavel {
  id: string
  tipo: 'ponte'
  que: 'pedra' | 'corda'
  a: PontoDoRelevo
  b: PontoDoRelevo
  largura: number
}

/**
 * O rio que desce pelo relevo. A água é uma `Agua` comum do mapa (`agua` = o id dela), e é lá que moram a cor, a correnteza, o som e
 * "Barra a passagem". Aqui fica só a cópia da linha e da largura, para a malha cortar a garganta.
 */
export interface RioDoRelevo extends Trancavel {
  id: string
  tipo: 'rio'
  agua: string
  /** Os pontos de controle. */
  linha: PontoDoRelevo[]
  largura: number
}

/** O lago num andar só, também ligado a uma `Agua`. */
export interface LagoDoRelevo extends Trancavel {
  id: string
  tipo: 'lago'
  agua: string
  celulas: ManchaDeCelulas
  /** O que o mestre pintou, enquanto uma Sala ou a pedra cobre parte dele: o lago volta para cá quando o chão deixar. Ausente = `celulas`. */
  pintado?: ManchaDeCelulas
}

/** Uma faixa reta em que se anda: a escada da torre (`a` embaixo) ou a passarela do portão. */
export interface FaixaDaMuralha {
  readonly a: PontoDoRelevo
  readonly b: PontoDoRelevo
  readonly largura: number
}

/**
 * A muralha com andar em cima (31/12/2026). A altura nasce da peça (`objeto`) e a segue: quem a refaz é `regras/muralha/seguir.ts`. Ausente o
 * `objeto`, ela vale sozinha.
 */
export interface MuralhaDoRelevo extends Trancavel {
  id: string
  tipo: 'muralha'
  /** `Prop.id`. */
  objeto?: string
  /** Os contornos do chão andável lá em cima. */
  altos: PontoDoRelevo[][]
  altura: number
  escadas?: FaixaDaMuralha[]
  passarela?: FaixaDaMuralha
}

export type FormaDoRelevo = MontanhaDoRelevo | PenhascoDoRelevo | PinceladaDoRelevo | TintaDoRelevo | PassagemDoRelevo | PonteDoRelevo | RioDoRelevo | LagoDoRelevo | MuralhaDoRelevo

/** O que os controles do andar mudam. Os números vão de 0 a 1. */
export interface CaraDoRelevo {
  sombra: number
  beiraClara: number
  mato: number
  /** As árvores e as pedras, cada uma com a régua dela. Ausente = o tanto do `mato`. */
  arvores?: number
  pedras?: number
  nevoa: number
  /** Desta altura para cima o chão é neve. Ausente = sem neve sozinha. */
  neveAcimaDe?: number
  /** Do alto se vê mais longe, de dia. */
  veLonge: boolean
  /** `#rrggbb`: a pedra tingida de outra cor. Ausente = a do material. */
  corDaPedra?: string
}

/** A Sala, o cômodo ou a casa em que a pedra de fora não entra. O que a beira cortaria fica inteiro na altura `h`. */
export interface PatamarDoRelevo {
  /** Ausente = ninguém o cortou: o chão dele é o de sempre, e só a pedra ao lado recua. */
  h?: number
  /** Um rio passaria por dentro dele: a garganta para na parede, e o chão segue na altura que já tinha. */
  semRio?: true
  celulas: ManchaDeCelulas
  /** As formas que o mestre fez lá dentro (`FormaDoRelevo.id`): sobem a partir do chão da sala. */
  dentro?: string[]
  /** A Sala (`Region.id`) de onde saiu; ausente = cômodo só de paredes ou casa do bairro. */
  sala?: string
}

/**
 * O que o pincel "Plantas e pedras" fez, lugar por lugar: uma mancha de quadrados por planta. Mora no lugar do mapa, e não na forma: refazer a
 * montanha não traz de volta a árvore que o mestre tirou.
 */
export interface PlantasDaMao {
  poe?: Partial<Record<'arvores' | 'mato' | 'pedras', ManchaDeCelulas>>
  tira?: Partial<Record<'arvores' | 'mato' | 'pedras', ManchaDeCelulas>>
}

/** O relevo de um andar. */
export interface AlturasDoPiso extends NoPiso {
  /** O quadrado do relevo, em px de mundo. */
  grade: number
  /** O número da próxima forma. */
  proximo: number
  formas: FormaDoRelevo[]
  patamares?: PatamarDoRelevo[]
  plantasDaMao?: PlantasDaMao
  /** O chão do andar inteiro. Ausente = o que o mapa já tem. */
  base?: MaterialDoRelevo
  cara: CaraDoRelevo
}

// ---------------------------------------------------------------- só no recorte de quem joga

/** 16 x 16 quadrados do que ela já viu. `id` = `coluna,linha`; `p` = as células em base64 (`regras/relevo/celulas.ts`). */
export interface BlocoDoRelevo {
  id: string
  p: string
  /** As plantas próprias das células que ela conhece, como as viu (`regras/relevo/plantasNaMalha.ts`). Ausente = todas seguem a régua do andar. */
  v?: string
}

/** O pedaço visto de uma escada, rampa ou ponte: `za` e `zb` são as alturas das duas pontas dele. */
export interface TrechoDePassagem {
  id: string
  /** A tábua e a ponte de madeira são só da caverna. */
  que: 'escada' | 'rampa' | 'pedra' | 'corda' | 'tabua' | 'madeira'
  a: PontoDoRelevo
  b: PontoDoRelevo
  largura: number
  za: number
  zb: number
  /** A ponta de verdade da passagem está neste pedaço. */
  comeca: boolean
  acaba: boolean
  /** `#rrggbb`. Ausente = a cor do material. */
  cor?: string
}

export interface CaraDasAlturas {
  grade: number
  cara: Pick<CaraDoRelevo, 'sombra' | 'beiraClara' | 'mato' | 'arvores' | 'pedras' | 'nevoa' | 'corDaPedra'>
  base?: MaterialDoRelevo
  /** De que altura a névoa conta, de 3 em 3. */
  nevoaDe: number
  passagens: TrechoDePassagem[]
}
