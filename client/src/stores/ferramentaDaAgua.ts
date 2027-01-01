import { create } from 'zustand'
import type { CorProntaDaAgua, DanoDaLava, TipoDeAgua } from '../types/map'
import type { AguaViva } from '../lib/agua/viva'
import type { MatoDaBeira } from '../types/mapa/bordas'
import { AJUSTE_PADRAO, COR_PRONTA_DA_LAVA, COR_PRONTA_DO_TIPO, LARGURA_DO_RIO, corProntaDaAgua, corProntaDaLava, type CorProntaDaLava, type Liquido } from '../lib/agua/dados'

/**
 * ÁGUA: o que o PRÓXIMO traço da ferramenta Água faz (tipo, líquido, cor,
 * largura, ajustes, forma) e a água escolhida no mapa, com o jeito de mexer
 * nela (bolinhas ou um dos pincéis). Preferência da ferramenta, fora do mapa e
 * do desfazer, no molde do `pincelDaNeblina`.
 */

/** A cor pronta escolhida no painel: uma das da água ou uma das da lava. */
export type CorPronta = CorProntaDaAgua | CorProntaDaLava

/**
 * Como a água nasce (pedido "MAR MAIS FÁCIL", 13/11/2026). O retângulo é só do
 * lago e do mar; o CÍRCULO (08/12/2026) vale para os três: lago e mar redondos,
 * e o rio em anel. O PINCEL (31/12/2026) pinta a área do lago e do mar.
 */
export type FormaDaAgua = 'mao' | 'retangulo' | 'pontos' | 'circulo' | 'pincel'

/** Com uma água escolhida: `null` = bolinhas no contorno; `agua` = Mais/Menos água; `areia` = Pôr/Tirar areia (só mar). */
export type PincelDaAgua = 'agua' | 'areia'
export type ModoDoPincelDeAgua = 'mais' | 'menos'
export type ModoDoPincelDeAreia = 'tirar' | 'por'

/** Diâmetro dos pincéis, em casas. */
export const TAMANHO_DO_PINCEL_DA_AGUA = { min: 0.5, max: 12, padrao: 2 } as const

interface FerramentaDaAgua {
  tipo: TipoDeAgua
  /** LAVA (15/11/2026): água ou lava, para rio, lago e mar. */
  liquido: Liquido
  cor: string
  /** `null` = cor livre. */
  corPronta: CorPronta | null
  /** Casas, só rio. */
  largura: number
  velocidade: number
  ondas: number
  espuma: number
  /** As medidas da ÁGUA VIVA da próxima (`lib/agua/viva.ts`). Vazio = a água de sempre. */
  viva: AguaViva
  /** A chave "Esta lava fere" da próxima lava. Ausente = desligada. */
  dano?: DanoDaLava
  /** O mato na beira da próxima água. Ausente = o mestre não escolheu (`matoDaAguaNova`). */
  mato?: MatoDaBeira
  /** À mão, retângulo e pincel (lago e mar), ponto a ponto ou círculo. */
  forma: FormaDaAgua
  /** A água escolhida (clique numa água com a ferramenta), ou `null`. */
  escolhida: string | null
  /** O pincel na mão com a água escolhida, ou `null` (bolinhas). Volta a `null` a cada escolha nova. */
  pincel: PincelDaAgua | null
  modoDaAgua: ModoDoPincelDeAgua
  modoDaAreia: ModoDoPincelDeAreia
  /** O pincel de areia na mão para o mar do FUNDO DA CENA (28/12/2026), sem água escolhida. */
  areiaNoFundo: boolean
  /** Diâmetro dos dois pincéis, em casas. */
  tamanho: number
  setTipo: (tipo: TipoDeAgua) => void
  setLiquido: (liquido: Liquido) => void
  setCor: (cor: string, corPronta: CorPronta | null) => void
  setLargura: (largura: number) => void
  setAjuste: (qual: 'velocidade' | 'ondas' | 'espuma', valor: number) => void
  setViva: (viva: AguaViva) => void
  setDano: (dano: DanoDaLava) => void
  setMato: (mato: MatoDaBeira) => void
  /** Larga também o pincel da água escolhida: o próximo traço faz outra água. */
  setForma: (forma: FormaDaAgua) => void
  escolher: (id: string | null) => void
  setPincel: (pincel: PincelDaAgua | null) => void
  setModoDaAgua: (modo: ModoDoPincelDeAgua) => void
  setModoDaAreia: (modo: ModoDoPincelDeAreia) => void
  /** Ligar solta a água escolhida e começa pondo areia. */
  setAreiaNoFundo: (liga: boolean) => void
  setTamanho: (tamanho: number) => void
}

const limitar = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

export const useFerramentaDaAgua = create<FerramentaDaAgua>((set, get) => ({
  tipo: 'rio',
  liquido: 'agua',
  cor: corProntaDaAgua('rio'),
  corPronta: 'rio',
  largura: LARGURA_DO_RIO.padrao,
  velocidade: AJUSTE_PADRAO.velocidade,
  ondas: AJUSTE_PADRAO.ondas,
  espuma: AJUSTE_PADRAO.espuma,
  viva: {},
  forma: 'mao',
  escolhida: null,
  pincel: null,
  modoDaAgua: 'mais',
  modoDaAreia: 'por',
  areiaNoFundo: false,
  tamanho: TAMANHO_DO_PINCEL_DA_AGUA.padrao,
  setTipo: (tipo) => {
    // A cor pronta acompanha o tipo enquanto o mestre não escolheu outra (o mar nasce azul de mar fundo). A lava nasce
    // na mesma cor em todo tipo.
    const { corPronta, liquido } = get()
    const automatica = corPronta === null || liquido === 'lava' ? null : COR_PRONTA_DO_TIPO[tipo]
    set(automatica === null || (corPronta !== 'rio' && corPronta !== 'mar') ? { tipo } : { tipo, corPronta: automatica, cor: corProntaDaAgua(automatica) })
  },
  setLiquido: (liquido) => {
    if (liquido === get().liquido) return
    // Água para lava: a cor da lava; lava para água: a cor pronta do tipo (o mesmo da água escolhida no painel).
    const doTipo = COR_PRONTA_DO_TIPO[get().tipo]
    set(liquido === 'lava' ? { liquido, corPronta: COR_PRONTA_DA_LAVA, cor: corProntaDaLava(COR_PRONTA_DA_LAVA) } : { liquido, corPronta: doTipo, cor: corProntaDaAgua(doTipo) })
  },
  setCor: (cor, corPronta) => set({ cor: cor.toLowerCase(), corPronta }),
  setLargura: (largura) => {
    if (Number.isFinite(largura)) set({ largura: limitar(Math.round(largura * 4) / 4, LARGURA_DO_RIO.min, LARGURA_DO_RIO.max) })
  },
  setAjuste: (qual, valor) => {
    if (!Number.isFinite(valor)) return
    const v = limitar(Math.round(valor), 0, 100)
    if (qual === 'velocidade') set({ velocidade: v })
    else if (qual === 'ondas') set({ ondas: v })
    else set({ espuma: v })
  },
  setDano: (dano) => set({ dano }),
  setViva: (viva) => set({ viva: { ...get().viva, ...viva } }),
  setMato: (mato) => set({ mato }),
  setForma: (forma) => set({ forma, pincel: null }),
  // Escolher outra água volta às bolinhas: o pincel de antes não pinta a água nova sem o mestre pedir.
  escolher: (id) => set(id === get().escolhida ? { escolhida: id } : { escolhida: id, pincel: null, areiaNoFundo: false }),
  setPincel: (pincel) => set({ pincel }),
  setModoDaAgua: (modo) => set({ modoDaAgua: modo }),
  setModoDaAreia: (modo) => set({ modoDaAreia: modo }),
  setAreiaNoFundo: (liga) => set(liga ? { areiaNoFundo: true, escolhida: null, pincel: null, modoDaAreia: 'por' } : { areiaNoFundo: false }),
  setTamanho: (tamanho) => {
    if (Number.isFinite(tamanho)) set({ tamanho: limitar(Math.round(tamanho * 4) / 4, TAMANHO_DO_PINCEL_DA_AGUA.min, TAMANHO_DO_PINCEL_DA_AGUA.max) })
  },
}))
