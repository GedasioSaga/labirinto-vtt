import { create } from 'zustand'
import { AJUSTE_PADRAO, COR_PRONTA_DA_LAVA, corProntaDaAgua, corProntaDaLava, LARGURA_DO_RIO, type Liquido } from '../lib/agua/dados'
import { LAVA_VIVA_DE_FABRICA, VIVA_DE_FABRICA } from '../lib/agua/viva'
import type { CaraDaAgua } from '../regras/caverna/aguaDaCaverna'
import type { Ponto } from '../regras/cidade/contas'
import type { FormaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import type { Volta } from '../regras/formaDoTraco/voltas'
import type { ParteDaForma } from '../regras/relevo/aMao/contorno'
import type { PlantaDoRelevo } from '../regras/relevo/plantas'
import type { EscolhasDaMontanha, EscolhasDoPenhasco, QuePassagem } from '../regras/relevo/gestos'
import { MONTANHA_PADRAO, PENHASCO_PADRAO } from '../regras/relevo/medidas'
import { VULCAO_NOVO, type PedidoDoVulcao } from '../regras/relevo/vulcao'
import type { MaterialDoRelevo } from '../types/mapa/relevo'

/** O modo da ferramenta Relevo, o que a próxima forma vai ter, a forma escolhida e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type ModoDoRelevo = 'mover' | 'montanha' | 'altura' | 'penhasco' | 'passagem' | 'material' | 'apagar' | 'agua' | 'vulcao' | 'plantas'

/** A tecla de cada modo, com a ferramenta na mão. */
export const TECLA_DO_MODO_DO_RELEVO: Readonly<Record<ModoDoRelevo, number>> = { mover: 1, montanha: 2, altura: 3, penhasco: 4, passagem: 5, material: 6, apagar: 7, agua: 8, vulcao: 9, plantas: 0 }

export const PINCEL_DO_RELEVO = { min: 1, max: 8, passo: 1 } as const
/** O pincel que soma e tira chão de uma forma pronta: maior, porque a forma também é. */
export const PINCEL_DA_FORMA = { min: 1, max: 16, passo: 1 } as const
export const PINCEL_DE_PLANTAS = { min: 1, max: 12, passo: 1 } as const
/** Um passo de cada vez no rio; o teto é o da água do mapa. */
export const LARGURA_DO_RIO_NO_RELEVO = { min: 1, max: LARGURA_DO_RIO.max, passo: 0.5 } as const

export interface MontanhaNova extends Omit<EscolhasDaMontanha, 'x' | 'y' | 'semente'> {
  readonly altura: number
  readonly andares: number
  readonly irregular: number
  readonly beira: NonNullable<EscolhasDaMontanha['beira']>
  readonly escadas: boolean
}
export interface PenhascoNovo extends Omit<EscolhasDoPenhasco, 'lado'> {
  readonly altura: number
  readonly fundo: number
  readonly beira: NonNullable<EscolhasDoPenhasco['beira']>
}
/** `semente` ausente = cada vulcão novo sai diferente. */
export interface VulcaoNovo extends PedidoDoVulcao {
  readonly semente?: number
}
export interface PlantasNoPincel {
  readonly tira: boolean
  readonly quais: PlantaDoRelevo | 'tudo'
  readonly tamanho: number
}
export interface NovoNoRelevo {
  readonly montanha: MontanhaNova
  readonly penhasco: PenhascoNovo
  /** `degrau`: quanto cada passada sobe ou desce. */
  readonly altura: { readonly desce: boolean; readonly tamanho: number; readonly degrau: number }
  readonly passagem: { readonly que: QuePassagem; readonly largura: number }
  /** `material` ausente = Automático. */
  readonly material: { readonly material?: MaterialDoRelevo; readonly tamanho: number }
  /** `largura` é do rio, e `tamanho`, do pincel do lago. A água e a lava guardam a cara cada uma. */
  readonly agua: { readonly tipo: 'rio' | 'lago'; readonly largura: number; readonly tamanho: number; readonly liquido: Liquido; readonly caras: Readonly<Record<Liquido, CaraDaAgua>> }
  readonly vulcao: VulcaoNovo
  readonly plantas: PlantasNoPincel
}

/** Com que forma a mão cria em cada modo. `sorteada` e `beira` são os jeitos de sempre: a montanha que se puxa do meio e o penhasco que se puxa pela beira. */
export interface FormaPara {
  readonly montanha: FormaDoTraco | 'sorteada'
  readonly penhasco: FormaDoTraco | 'beira'
  readonly altura: FormaDoTraco
  readonly material: FormaDoTraco
  readonly lago: FormaDoTraco
}

/** De qual das formas de criar este modo usa; `null` = nenhuma: ele cria de um jeito só. */
export function ondeAFormaVale(modo: ModoDoRelevo, { agua }: Pick<NovoNoRelevo, 'agua'>): keyof FormaPara | null {
  if (modo === 'agua') return agua.tipo === 'lago' ? 'lago' : null
  return modo === 'montanha' || modo === 'penhasco' || modo === 'altura' || modo === 'material' ? modo : null
}

/** A área que a mão vai traçar agora. `null` = o modo cria do jeito dele, e o pincel da altura, do material e do lago é o de sempre. */
export function formaDeCriar({ modo, novo, formaPara }: { readonly modo: ModoDoRelevo; readonly novo: NovoNoRelevo; readonly formaPara: FormaPara }): FormaDoTraco | null {
  const onde = ondeAFormaVale(modo, novo)
  if (onde === null) return null
  const forma = formaPara[onde]
  if (forma === 'sorteada' || forma === 'beira' || (forma === 'pincel' && onde !== 'montanha' && onde !== 'penhasco')) return null
  return forma
}

/** A cara do próximo rio ou lago. */
export const caraDaProxima = ({ caras, liquido }: Pick<NovoNoRelevo['agua'], 'caras' | 'liquido'>): CaraDaAgua => caras[liquido]

/** A lava que se puxa à mão nasce como a da Caverna: devagar, com a beira queimada, clareando e barrando a passagem. */
export const LAVA_DO_RELEVO: CaraDaAgua = { liquido: 'lava', cor: corProntaDaLava(COR_PRONTA_DA_LAVA), velocidade: 25, ondas: AJUSTE_PADRAO.ondas, margemMolhada: 70, brilhoDaLava: 70, barra: true, ...LAVA_VIVA_DE_FABRICA }

/** Como a mão muda a forma escolhida: pelos pontos do contorno, ou com o pincel que soma ou tira. */
export type ModoDeMexer = 'pontos' | 'somar' | 'tirar'

/** O que o arrasto de agora faria com a escolhida: só os riscos seguem isto, e o mapa muda ao soltar. */
export type NaMao =
  | { readonly tipo: 'leva'; readonly leva: (p: Ponto) => Ponto }
  | { readonly tipo: 'voltas'; readonly voltas: readonly Volta[] }
  | { readonly tipo: 'linha'; readonly linha: readonly Ponto[] }

interface FerramentaDoRelevo {
  modo: ModoDoRelevo
  novo: NovoNoRelevo
  /** Um número por andar, por cima do mapa, com a ferramenta na mão. Só o mestre vê, e não vai para o arquivo. */
  alturaEscrita: boolean
  escolhido: string | null
  /** As outras que o Shift somou. */
  junto: readonly string[]
  /** O andar da montanha, ou a boca do vulcão, que os pontos e o pincel mudam. `null` = o pé. */
  parte: ParteDaForma
  mexer: ModoDeMexer
  /** O tamanho do pincel que soma e tira, e do que cria montanha e penhasco. */
  pincelDaForma: number
  formaPara: FormaPara
  /** No modo Escolher, o que o arrasto no vazio faz. */
  arrastoNoVazio: 'andar' | 'caixa'
  naMao: NaMao | null
  /** O cursor da alça debaixo do mouse. */
  cursorDaAlca: string | null
  /** O rio ou o lago do mapa que o clique pegou e que não é do relevo: só para o cartão poder ligar "Desce pelo relevo". */
  aguaTocada: string | null
  /** O que o último gesto tem a dizer; vazio = nada. */
  recado: string
  /** Enquanto ele puxa: como terminar, ou por que não cabe. */
  puxando: { readonly texto: string; readonly ruim: boolean } | null
  setModo: (modo: ModoDoRelevo) => void
  mudarNovo: <T extends keyof NovoNoRelevo>(tipo: T, muda: Partial<NovoNoRelevo[T]>) => void
  setAlturaEscrita: (sim: boolean) => void
  escolher: (id: string | null) => void
  /** O Shift+clique: soma a forma às escolhidas, ou tira a que já estava. */
  somar: (id: string) => void
  escolherVarias: (ids: readonly string[]) => void
  setParte: (parte: ParteDaForma) => void
  setMexer: (mexer: ModoDeMexer) => void
  setPincelDaForma: (tamanho: number) => void
  setFormaPara: <K extends keyof FormaPara>(onde: K, forma: FormaPara[K]) => void
  setArrastoNoVazio: (faz: 'andar' | 'caixa') => void
  setNaMao: (naMao: NaMao | null) => void
  setCursorDaAlca: (cursor: string | null) => void
  tocarAgua: (id: string | null) => void
  dizer: (recado: string) => void
  setPuxando: (puxando: { readonly texto: string; readonly ruim: boolean } | null) => void
}

/** Todas as escolhidas, a principal primeiro. */
export const idsEscolhidos = ({ escolhido, junto }: Pick<FerramentaDoRelevo, 'escolhido' | 'junto'>): readonly string[] => (escolhido === null ? [] : [escolhido, ...junto])

/** Outra escolha começa do zero: o andar na mão e o pincel eram da forma de antes. */
const DO_ZERO = { junto: [], parte: null, mexer: 'pontos', naMao: null, cursorDaAlca: null } satisfies Partial<FerramentaDoRelevo>

export const useFerramentaDoRelevo = create<FerramentaDoRelevo>((set) => ({
  modo: 'montanha',
  novo: {
    // Com 18 de raio cabem os três andares em quase todo sorteio (199 de 200); com 12, só dois.
    montanha: { ...MONTANHA_PADRAO, raio: 18 },
    penhasco: { ...PENHASCO_PADRAO },
    altura: { desce: false, tamanho: 4, degrau: 2 },
    passagem: { que: 'escada', largura: 2 },
    material: { material: 'terra', tamanho: 3 },
    agua: { tipo: 'rio', largura: 4, tamanho: 5, liquido: 'agua', caras: { agua: { cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa', barra: true, ...VIVA_DE_FABRICA }, lava: LAVA_DO_RELEVO } },
    vulcao: VULCAO_NOVO,
    plantas: { tira: true, quais: 'tudo', tamanho: 3 },
  },
  alturaEscrita: false,
  escolhido: null,
  ...DO_ZERO,
  pincelDaForma: 4,
  formaPara: { montanha: 'sorteada', penhasco: 'beira', altura: 'pincel', material: 'pincel', lago: 'pincel' },
  arrastoNoVazio: 'andar',
  aguaTocada: null,
  recado: '',
  puxando: null,
  // O modo Escolher é para mexer no que já existe: quem vai para ele com uma forma na mão fica com ela.
  setModo: (modo) => set(modo === 'mover' ? { modo, recado: '', aguaTocada: null } : { modo, recado: '', escolhido: null, ...DO_ZERO, aguaTocada: null }),
  mudarNovo: (tipo, muda) => set((s) => ({ novo: { ...s.novo, [tipo]: { ...s.novo[tipo], ...muda } } })),
  setAlturaEscrita: (alturaEscrita) => set({ alturaEscrita }),
  escolher: (escolhido) => set((s) => (s.escolhido === escolhido && s.junto.length === 0 && s.aguaTocada === null ? s : { escolhido, aguaTocada: null, ...DO_ZERO })),
  somar: (id) => set((s) => {
    const antes = idsEscolhidos(s)
    const [escolhido = null, ...junto] = antes.includes(id) ? antes.filter((v) => v !== id) : [...antes, id]
    return { ...DO_ZERO, escolhido, junto, aguaTocada: null }
  }),
  escolherVarias: ([escolhido = null, ...junto]) => set({ ...DO_ZERO, escolhido, junto, aguaTocada: null }),
  setParte: (parte) => set({ parte }),
  setMexer: (mexer) => set({ mexer, recado: '' }),
  setPincelDaForma: (pincelDaForma) => set({ pincelDaForma }),
  setFormaPara: (onde, forma) => set((s) => ({ formaPara: { ...s.formaPara, [onde]: forma } })),
  setArrastoNoVazio: (arrastoNoVazio) => set({ arrastoNoVazio }),
  setNaMao: (naMao) => set((s) => (s.naMao === naMao ? s : { naMao })),
  setCursorDaAlca: (cursorDaAlca) => set((s) => (s.cursorDaAlca === cursorDaAlca ? s : { cursorDaAlca })),
  tocarAgua: (aguaTocada) => set((s) => (s.aguaTocada === aguaTocada && s.escolhido === null ? s : { aguaTocada, escolhido: null, ...DO_ZERO })),
  dizer: (recado) => set({ recado }),
  setPuxando: (puxando) => set((s) => (s.puxando?.texto === puxando?.texto && s.puxando?.ruim === puxando?.ruim ? s : { puxando })),
}))
