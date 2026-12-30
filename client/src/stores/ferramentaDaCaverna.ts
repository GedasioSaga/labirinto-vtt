import { create } from 'zustand'
import { AJUSTE_PADRAO, COR_PRONTA_DA_LAVA, LARGURA_DO_RIO, corProntaDaLava, type Liquido } from '../lib/agua/dados'
import { FORCA_DAS_BORDAS } from '../regras/bordas/limites'
import type { CaraDaAgua, PincelDaAgua } from '../regras/caverna/aguaDaCaverna'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { LARGURAS_DO_TUNEL, LARGURA_LIVRE_DO_TUNEL, PINCEL_DA_CAVERNA, ROCHA_EM_VOLTA, type ColunasDoSalao } from '../regras/caverna/gestos'
import type { DaCaverna, LuzNaMao, MudaNaLuz, TipoDeLuz } from '../regras/caverna/luzDaCaverna'
import type { RochaEmVolta } from '../regras/caverna/noMapa'
import type { MatoDaBeira } from '../types/mapa/bordas'
import type { AparenciaDaCaverna } from '../types/mapa/caverna'

/** O modo da ferramenta Caverna, o que a próxima pincelada, salão e túnel vão ter, e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type ModoDaCaverna = 'mover' | 'cavar' | 'encher' | 'salao' | 'tunel' | 'agua' | 'luz' | 'apagar'

/** A tecla de cada modo, com a ferramenta na mão. O 6, o 7 e o 8 esperam os andares, o abismo e a ponte. */
export const TECLA_DO_MODO_DA_CAVERNA: Readonly<Record<ModoDaCaverna, string>> = { mover: '1', cavar: '2', encher: '3', salao: '4', tunel: '5', agua: '9', luz: 'L', apagar: 'X' }

/** O que a próxima água vai ser: cada líquido lembra a cara dele. */
export interface AguaNaMaoDoMestre {
  readonly tipo: PincelDaAgua['tipo']
  readonly liquido: Liquido
  readonly caras: Readonly<Record<Liquido, CaraDaAgua>>
}

/** Dentro da rocha nada nasce na beira da água: o mato começa desligado, e o cartão da Água o liga. */
export const SEM_MATO: MatoDaBeira = { ligado: false, valor: FORCA_DAS_BORDAS.padrao }
const AGUA_DE_FABRICA: AguaNaMaoDoMestre = {
  tipo: 'lago',
  liquido: 'agua',
  caras: {
    agua: { cor: '#2f6670', largura: LARGURA_DO_RIO.padrao, velocidade: 30, ondas: 20, espuma: 15, margemMolhada: 60, mato: SEM_MATO },
    lava: { liquido: 'lava', barra: true, cor: corProntaDaLava(COR_PRONTA_DA_LAVA), largura: LARGURA_DO_RIO.padrao, velocidade: 25, ondas: AJUSTE_PADRAO.ondas, margemMolhada: 70, brilhoDaLava: 70, mato: SEM_MATO },
  },
}
const LUZ_DE_FABRICA: LuzNaMao = { tamanho: 1 }

/** `null` tira a escolha: a peça volta ao de fábrica. */
function comALuzDaMao(antes: LuzNaMao, muda: MudaNaLuz): LuzNaMao {
  const { tamanho = antes.tamanho, versao = antes.versao, grande = antes.grande, cor = antes.cor, forca = antes.forca, alcance = antes.alcance } = muda
  return { tamanho: tamanho ?? LUZ_DE_FABRICA.tamanho, versao: versao ?? undefined, grande: grande ?? undefined, cor: cor ?? undefined, forca: forca ?? undefined, alcance: alcance ?? undefined }
}

interface FerramentaDaCaverna {
  modo: ModoDaCaverna
  /** Diâmetro do pincel, em quadrados. */
  pincel: number
  colunas: ColunasDoSalao
  tunel: number
  /** Onde nasce rocha na primeira vez que se cava num andar; `null` = o mestre não escolheu, e quem diz é o mapa (`comoNasce`). */
  emVolta: RochaEmVolta | null
  /** Quadrados de rocha em volta do que se cava. */
  casca: number
  /** Quanto a beira do traço treme, de 0 (reta) a 1. */
  irregular: number
  /** A cara da caverna que ainda não existe. */
  aparencia: AparenciaDaCaverna
  agua: AguaNaMaoDoMestre
  tipoDeLuz: TipoDeLuz
  /** Cada tipo de luz lembra o jeito dele. */
  luzes: Readonly<Record<TipoDeLuz, LuzNaMao>>
  /** A água ou a luz da Caverna que o cartão está mudando. */
  tocada: DaCaverna | null
  /** O que o último gesto tem a dizer; vazio = nada. */
  recado: string
  /** Um traço ponto a ponto está aberto. */
  riscando: boolean
  /** A caverna do andar está escolhida com a Selecionar. */
  escolhida: boolean
  setModo: (modo: ModoDaCaverna) => void
  setPincel: (pincel: number) => void
  setColunas: (colunas: ColunasDoSalao) => void
  setTunel: (tunel: number) => void
  setEmVolta: (emVolta: RochaEmVolta | null) => void
  setCasca: (casca: number) => void
  setIrregular: (irregular: number) => void
  setAparencia: (muda: Partial<AparenciaDaCaverna>) => void
  setAgua: (muda: Partial<Pick<AguaNaMaoDoMestre, 'tipo' | 'liquido'>>) => void
  /** A cara da próxima água do líquido que está na mão. */
  setCaraDaAgua: (muda: Partial<CaraDaAgua>) => void
  setTipoDeLuz: (tipo: TipoDeLuz) => void
  setLuz: (tipo: TipoDeLuz, muda: MudaNaLuz) => void
  tocar: (tocada: DaCaverna | null) => void
  dizer: (recado: string) => void
  setRiscando: (riscando: boolean) => void
  escolher: (escolhida: boolean) => void
}

const noPasso = (valor: number, { min, max, passo }: { readonly min: number; readonly max: number; readonly passo: number }): number =>
  Math.min(max, Math.max(min, Math.round(valor / passo) * passo))

export const useFerramentaDaCaverna = create<FerramentaDaCaverna>((set) => ({
  modo: 'cavar',
  pincel: 3,
  colunas: 'poucas',
  tunel: LARGURAS_DO_TUNEL[1],
  emVolta: null,
  casca: 3,
  irregular: 1,
  aparencia: { ...APARENCIA_PADRAO },
  agua: AGUA_DE_FABRICA,
  tipoDeLuz: 'tocha',
  luzes: { tocha: LUZ_DE_FABRICA, lampiao: LUZ_DE_FABRICA, cristal: LUZ_DE_FABRICA, cogumelo: LUZ_DE_FABRICA, facho: LUZ_DE_FABRICA },
  tocada: null,
  recado: '',
  riscando: false,
  escolhida: false,
  setModo: (modo) => set({ modo, recado: '', tocada: null }),
  setPincel: (pincel) => set({ pincel: noPasso(pincel, PINCEL_DA_CAVERNA) }),
  setColunas: (colunas) => set({ colunas }),
  setTunel: (tunel) => set({ tunel: noPasso(tunel, LARGURA_LIVRE_DO_TUNEL) }),
  setEmVolta: (emVolta) => set({ emVolta }),
  setCasca: (casca) => set({ casca: noPasso(casca, ROCHA_EM_VOLTA) }),
  setIrregular: (irregular) => set({ irregular: Math.min(1, Math.max(0, irregular)) }),
  setAparencia: (muda) => set((s) => ({ aparencia: { ...s.aparencia, ...muda } })),
  setAgua: (muda) => set((s) => ({ agua: { ...s.agua, ...muda } })),
  setCaraDaAgua: (muda) => set((s) => ({ agua: { ...s.agua, caras: { ...s.agua.caras, [s.agua.liquido]: { ...s.agua.caras[s.agua.liquido], ...muda } } } })),
  setTipoDeLuz: (tipoDeLuz) => set({ tipoDeLuz, tocada: null }),
  setLuz: (tipo, muda) => set((s) => ({ luzes: { ...s.luzes, [tipo]: comALuzDaMao(s.luzes[tipo], muda) } })),
  tocar: (tocada) => set((s) => (s.tocada?.id === tocada?.id ? s : { tocada })),
  dizer: (recado) => set({ recado }),
  setRiscando: (riscando) => set({ riscando }),
  escolher: (escolhida) => set({ escolhida }),
}))
