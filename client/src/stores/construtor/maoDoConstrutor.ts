/** O QUE ESTÁ NA MÃO NO CONSTRUTOR: a gaveta aberta e o jeito de cada uma. Não se grava no mapa: é o que o próximo traço vai fazer. */
import { create } from 'zustand'
import type { Ponto } from '../../regras/cidade/contas'
import { paletaPadrao } from '../../regras/construtor/catalogo'
import type { VistaDaCidade } from '../../regras/construtor/vistas'
import type { EstiloDaCasa, GrupoDePlanta, TipoDeArea, TipoDeLote, TipoDeZona, Tracado, TravessiaPedida } from '../../regras/construtor/tipos'
import type { GrupoDoLugar } from '../../types/mapa/tiradoDaCidade'
import { useConstrutorStore } from './construtorStore'

export type GavetaDoConstrutor = 'selecionar' | 'zonas' | 'ruas' | 'predios' | 'gente' | 'agua' | 'verde' | 'chao' | 'apagar' | 'vistas'
/** As que têm o que pôr ou pintar. Selecionar e Vistas só olham. */
export type GavetaQuePoe = Exclude<GavetaDoConstrutor, 'selecionar' | 'vistas'>
export type FormaDoTraco = 'mao' | 'curva' | 'reta' | 'grade' | 'circulo' | 'pincel' | 'quarteirao' | 'retangulo' | 'poligono' | 'laco'
export type OQueNasce = TipoDeZona | TipoDeArea
/** O que sai do lugar com o pincel de Verde: um grupo só, ou todos. */
export type OQueSai = Exclude<GrupoDoLugar, 'coisas'> | 'tudo'
/** O que a gaveta Água e muros põe no mapa. O canal é o rio de beira de pedra. */
export type PecaDaAgua = 'rio' | 'canal' | 'lago' | 'mar' | 'terra' | 'quebramar' | 'pier' | 'cais' | 'muro'
/** O que vai em cima do muro, um a um. */
export type PecaDoMuroNaMao = 'torre' | 'portao' | 'canhao'
export const ehArea = (tipo: OQueNasce): tipo is TipoDeArea => tipo === 'praca' || tipo === 'plantacao'

interface JeitoDeCadaGaveta {
  readonly ruas: { readonly forma: FormaDoTraco; readonly tipo: string; /** 0 = a do tipo. */ readonly largura: number; readonly nascem: TipoDeLote | null; readonly lados: 'ed' | 'e' | 'd'; readonly quarteirao: Ponto; readonly travessia: TravessiaPedida }
  /** `zona`: o bairro que o pincel aumenta ou diminui; 0 = nenhum. */
  readonly zonas: { readonly forma: FormaDoTraco; readonly tipo: OQueNasce; readonly raio: number; readonly modo: 'por' | 'pintar' | 'tirar' | 'refazer' | 'aumentar' | 'diminuir'; readonly zona: number; readonly tracado: Tracado; readonly torto: number; readonly curva: boolean }
  /** `girado`: ele girou à mão, e a casa não vira mais sozinha para a rua. `loja`: `null` = a de costume. */
  readonly predios: { readonly grupo: 'predio' | 'solta'; readonly peca: string; readonly giro: number; readonly girado: boolean; readonly loja: string | null }
  /** `sai`: o que o pincel de tirar leva, e o que o de devolver traz. */
  readonly verde: { readonly forma: FormaDoTraco; readonly grupo: GrupoDePlanta; readonly faz: 'planta' | 'tira' | 'devolve'; readonly sai: OQueSai; readonly raio: number; readonly quanto: number }
  /** `plantas`: as de baixo do chão novo saem. */
  readonly chao: { readonly forma: FormaDoTraco; readonly faz: 'poe' | 'tira'; readonly material: string; readonly plantas: boolean; readonly raio: number }
  /** Cada peça guarda a forma e a medida dela: voltar ao cais depois do rio não muda o cais. `largo`: de beira a beira, em casas; no mar e na terra, o pincel. */
  readonly agua: { readonly peca: PecaDaAgua; readonly forma: Readonly<Record<PecaDaAgua, FormaDoTraco>>; readonly largo: Readonly<Record<PecaDaAgua, number>>; readonly beira: 'praia' | 'falesia'; readonly cadaTorre: number; readonly paraNaAgua: boolean }
  /** `quanto`: moradores por passada do pincel. `nome`: o do próximo NPC. */
  readonly gente: { readonly faz: 'ver' | 'poe' | 'tira' | 'npc'; readonly forma: FormaDoTraco; readonly raio: number; readonly quanto: number; readonly nome: string }
  readonly apagar: { readonly forma: FormaDoTraco; readonly oQue: 'plantas' | 'casas' | 'tudo'; readonly raio: number }
}
/** O que a ficha pediu e só termina com um clique no mapa. */
export type PedidoDoConstrutor =
  | { readonly tipo: 'levarMorador'; readonly casa: number; readonly chave: string }
  | { readonly tipo: 'moverNpc' | 'casaDoNpc'; readonly ficha: string }
  /** Pôr ou tirar uma torre, um portão ou um canhão no muro: fica na mão até Esc. */
  | { readonly tipo: 'noMuro'; readonly id: number; readonly oQue: PecaDoMuroNaMao; readonly faz: 'por' | 'tirar' }
  | { readonly tipo: 'colar' } | { readonly tipo: 'mover' } | { readonly tipo: 'dividir' | 'juntar'; readonly id: number } | { readonly tipo: 'trecho'; readonly id: number; readonly de: Ponto | null }

/** O pedaço da costa que já foi pedido e ainda está na conta. */
export interface RascunhoDaCosta {
  readonly traco: readonly Ponto[]
  readonly faz: 'agua' | 'terra'
}

/** O que a ficha da Seta pediu para abrir aqui: a peça de chão ou a água do mapa, ou a muralha. */
export type PecaDaSeta = { readonly peca: string } | { readonly muro: number }

interface EstadoDaMao extends JeitoDeCadaGaveta {
  readonly gaveta: GavetaDoConstrutor
  readonly fechada: boolean
  readonly estilo: EstiloDaCasa
  readonly cores: string
  /** Terminado o traço, a ferramenta continua na mão. */
  readonly fica: Readonly<Record<GavetaQuePoe, boolean>>
  /** As cores por cima da cidade; `null` = o mapa como ele é. */
  readonly vista: VistaDaCidade | null
  readonly pedido: PedidoDoConstrutor | null
  /** Onde ele clicou por último: é lá que a rua se divide, e que a recusa aparece. */
  readonly clicou: Ponto | null
  readonly temCopia: boolean
  /** O quarteirão que ele mandou refazer continua escolhido quando a conta volta. */
  readonly voltarAo: Ponto | null
  readonly costa: RascunhoDaCosta | null
  /** Mexer na costa relê a cidade: a terra deste ponto volta a ficar escolhida. */
  readonly voltarATerra: Ponto | null
  readonly daSeta: PecaDaSeta | null
  readonly abrir: (gaveta: GavetaDoConstrutor) => void
  readonly recolher: () => void
  readonly mexer: <G extends keyof JeitoDeCadaGaveta>(gaveta: G, partes: Partial<JeitoDeCadaGaveta[G]>) => void
  readonly vestir: (estilo: EstiloDaCasa, cores?: string) => void
  readonly ficar: (gaveta: GavetaQuePoe, fica: boolean) => void
  readonly verCom: (vista: VistaDaCidade | null) => void
  readonly pedir: (pedido: PedidoDoConstrutor | null) => void
  readonly mexerNaBeira: (zona: number, mais: boolean) => void
  /** Larga o pincel da beira, e diz se havia um. */
  readonly largarABeira: () => boolean
}

/** A forma que estava na gaveta antes do pincel da beira. */
let formaDeAntes: FormaDoTraco = 'laco'
const soltarABeira = ({ zonas }: EstadoDaMao): Pick<EstadoDaMao, 'zonas'> | null => (zonas.zona === 0 ? null : { zonas: { ...zonas, zona: 0, modo: 'por', forma: formaDeAntes } })

export const useMaoDoConstrutor = create<EstadoDaMao>()((set, get) => ({
  gaveta: 'selecionar',
  fechada: false,
  estilo: 'medieval',
  cores: paletaPadrao('medieval'),
  ruas: { forma: 'mao', tipo: 'pedra', largura: 0, nascem: 'simples', lados: 'ed', quarteirao: [44, 24], travessia: 'auto' },
  zonas: { forma: 'laco', tipo: 'simples', raio: 9, modo: 'por', zona: 0, tracado: 'torto', torto: 0.3, curva: true },
  predios: { grupo: 'predio', peca: 'casinha', giro: 0, girado: false, loja: null },
  verde: { forma: 'pincel', grupo: 'arvore', faz: 'planta', sai: 'tudo', raio: 8, quanto: 0.8 },
  chao: { forma: 'pincel', faz: 'poe', material: 'terra', plantas: true, raio: 6 },
  agua: {
    peca: 'rio', beira: 'praia', cadaTorre: 20, paraNaAgua: true,
    forma: { rio: 'mao', canal: 'reta', lago: 'laco', mar: 'pincel', terra: 'pincel', quebramar: 'mao', pier: 'reta', cais: 'mao', muro: 'circulo' },
    largo: { rio: 12, canal: 5, lago: 0, mar: 24, terra: 20, quebramar: 4, pier: 2.6, cais: 5, muro: 2.4 },
  },
  apagar: { forma: 'pincel', oQue: 'plantas', raio: 6 },
  gente: { faz: 'ver', forma: 'pincel', raio: 10, quanto: 1, nome: '' },
  vista: null,
  fica: { ruas: true, zonas: true, predios: true, gente: true, agua: true, verde: true, chao: true, apagar: true },
  pedido: null,
  clicou: null,
  temCopia: false,
  voltarAo: null,
  costa: null,
  voltarATerra: null,
  daSeta: null,
  abrir: (gaveta) => {
    set((s) => ({ ...soltarABeira(s), gaveta, fechada: false, pedido: null }))
    if (gaveta !== 'selecionar') useConstrutorStore.getState().escolher([])
  },
  recolher: () => set(({ fechada }) => ({ fechada: !fechada })),
  mexer: (gaveta, partes) => set((s) => ({ [gaveta]: { ...s[gaveta], ...partes } })),
  vestir: (estilo, cores = paletaPadrao(estilo)) => set({ estilo, cores }),
  ficar: (gaveta, fica) => set((s) => ({ fica: { ...s.fica, [gaveta]: fica } })),
  verCom: (vista) => set({ vista }),
  pedir: (pedido) => set({ pedido }),
  mexerNaBeira: (zona, mais) => set((s) => {
    if (s.zonas.zona === 0) formaDeAntes = s.zonas.forma
    return { gaveta: 'zonas', fechada: false, pedido: null, zonas: { ...s.zonas, zona, modo: mais ? 'aumentar' : 'diminuir', forma: s.zonas.zona === 0 ? 'pincel' : s.zonas.forma } }
  }),
  largarABeira: () => {
    const solta = soltarABeira(get())
    if (solta !== null) set({ ...solta, gaveta: 'selecionar' })
    return solta !== null
  },
}))
