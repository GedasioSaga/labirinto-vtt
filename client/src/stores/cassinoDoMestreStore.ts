import { create } from 'zustand'
import type { HostBridge } from '../net/hostBridge'
import type { CassinoAoVivo } from '../net/cassinoNoHost'
import type { FestaNoMapaDoCassino } from '../net/sessao/cassinoNaSessao'
import { festaNoMapaMs } from '../regras/cassino/festa'
import { mochilaSemOPremioNoAr, type PuxadaNoAr } from '../regras/cassino/fichas'
import type { TamanhoDaFesta } from '../regras/cassino/maquinas'
import { useToastStore } from './toastStore'

/**
 * O CASSINO NA TELA DO MESTRE: quem está em cada peça (`onCassinoChange`) e a festa que o mapa dele mostra (`onFestaDoCassino`).
 * Nada daqui vai ao mapa nem ao disco.
 *
 * O MESTRE LÊ JUNTO COM ELA (26/12/2026): o mapa muda na hora da puxada, e nada se perde se a mesa fechar; mas o saldo, o prêmio
 * que a mesa juntou, a conta de giros e "levou o prêmio grande" só aparecem no painel quando os rolos dela já pararam. Com a VISÃO DE JOGADOR aberta vale o da ponte de teste, como nos jogos de mesa.
 */

type PonteDoCassino = Pick<HostBridge, 'chamarParaOCassino' | 'comandoNoBingo'>

let ponteDaSala: () => PonteDoCassino | null = () => null

/** O App liga a ponte uma vez: a de teste com a Visão de jogador aberta, senão a da sala. */
export function ligarSalaAoCassino(fonte: (() => PonteDoCassino | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** Lida na hora de cada comando: a sala pode ter fechado. */
export const ponteDoCassino = (): PonteDoCassino | null => ponteDaSala()

export type FestaNoMapaDoMestre = FestaNoMapaDoCassino & { id: number }

/** O que o painel já pode contar de uma peça aberta. */
export interface OQueJaSeViu {
  giros: number
  ultima: TamanhoDaFesta | null
}

/** Uma puxada paga que os rolos dela ainda não mostraram. `cena` = a cena em que ela foi. */
export type PuxadaEscondida = PuxadaNoAr & { id: number; cena: string | null }

/** Além do tempo dos rolos: a resposta que demorou a chegar atrasa a tela dela, e o painel nunca pode contar antes. */
const FOLGA_MS = 300
/** Tempo de ele largar o que faz e achar o globo. */
const AVISO_DE_CANTAR_MS = 9_000

interface EstadoDoCassinoDoMestre {
  /** O que a tela mostra: o do teste com a Visão de jogador aberta, senão o da sala. */
  pecas: readonly CassinoAoVivo[]
  daSala: readonly CassinoAoVivo[]
  doTeste: readonly CassinoAoVivo[] | null
  festas: readonly FestaNoMapaDoMestre[]
  /** Por sessão. Quem não está aqui ainda não mostrou nenhum giro. */
  vistas: Readonly<Record<string, OQueJaSeViu>>
  escondidas: readonly PuxadaEscondida[]
  /** Antes de o mapa mudar: o que esta puxada pagou fica fora do painel até os rolos pararem. Devolve como desistir, se o mapa não aceitar. */
  esconder: (puxada: PuxadaNoAr, cena: string | null) => () => void
  trocar: (pecas: readonly CassinoAoVivo[]) => void
  /** `null` = a Visão de jogador fechou. */
  trocarDoTeste: (pecas: readonly CassinoAoVivo[] | null) => void
  festejar: (festa: FestaNoMapaDoCassino) => void
}

let proximoId = 1

export const useCassinoDoMestreStore = create<EstadoDoCassinoDoMestre>((set, get) => {
  /** Cada giro novo entra no painel quando a tela dela acabar de mostrá-lo. */
  const mostrarDepois = (novas: readonly CassinoAoVivo[], antes: readonly CassinoAoVivo[]): void => {
    for (const { sessao, giros, ultima, ultimaMs } of novas) {
      if (giros === 0 || giros === antes.find((peca) => peca.sessao === sessao)?.giros) continue
      setTimeout(() => {
        const { vistas, daSala, doTeste } = get()
        // Ela parou os rolos e girou de novo: um giro curto pode acabar antes do comprido, e o velho não volta por cima.
        if (giros <= (vistas[sessao]?.giros ?? 0)) return
        const abertas = new Set([...daSala, ...(doTeste ?? [])].map((peca) => peca.sessao))
        set({ vistas: { ...Object.fromEntries(Object.entries(vistas).filter(([outra]) => abertas.has(outra))), [sessao]: { giros, ultima } } })
      }, ultimaMs + FOLGA_MS)
    }
  }
  /**
   * "EU CANTO": a venda fechou e a sala espera por ele, que pode estar longe do painel do globo. Um aviso por rodada; sentado para
   * jogar, o botão já está na frente dele. O do teste fica mudo, como o dos jogos de mesa.
   */
  const avisarQueEleCanta = (novas: readonly CassinoAoVivo[], antes: readonly CassinoAoVivo[]): void => {
    const jaCorriam = new Set(antes.flatMap(({ bingo }) => (bingo?.mesa.fase === 'cantando' ? [bingo.mesa.rodada] : [])))
    const espera = novas.some(({ bingo }) => bingo?.cantaDesde !== undefined && !bingo.sentado && bingo.mesa.sairam.length === 0 && !jaCorriam.has(bingo.mesa.rodada))
    if (espera) useToastStore.getState().push('info', 'Bingo: a venda fechou, e é você quem canta. O botão está no painel do globo.', AVISO_DE_CANTAR_MS)
  }
  return {
    pecas: [],
    daSala: [],
    doTeste: null,
    festas: [],
    vistas: {},
    escondidas: [],
    esconder: (puxada, cena) => {
      const id = proximoId++
      const mostrar = () => set({ escondidas: get().escondidas.filter((outra) => outra.id !== id) })
      set({ escondidas: [...get().escondidas, { ...puxada, id, cena }] })
      const relogio = setTimeout(mostrar, puxada.ms + FOLGA_MS)
      return () => {
        clearTimeout(relogio)
        mostrar()
      }
    },
    trocar: (daSala) => {
      mostrarDepois(daSala, get().daSala)
      avisarQueEleCanta(daSala, get().daSala)
      set({ daSala, pecas: get().doTeste ?? daSala })
    },
    trocarDoTeste: (doTeste) => {
      if (doTeste === get().doTeste) return
      if (doTeste !== null) mostrarDepois(doTeste, get().doTeste ?? [])
      set({ doTeste, pecas: doTeste ?? get().daSala })
    },
    festejar: (festa) => {
      const id = proximoId++
      set({ festas: [...get().festas, { ...festa, id }] })
      setTimeout(() => set({ festas: get().festas.filter((outra) => outra.id !== id) }), festa.emMs + festaNoMapaMs(festa.tamanho))
    },
  }
})

/** Os jogadores do Grupo, sem na mochila o prêmio que os rolos dela ainda não mostraram. O mapa já o tem. */
export function useMembrosSemOPremioNoAr<M extends { mochila: { id: string; tokenId: string; quantidade?: number }[] }>(membros: M[] | undefined): M[] | undefined {
  const noAr = useCassinoDoMestreStore((s) => s.escondidas)
  if (noAr.every(({ item }) => item === undefined)) return membros
  return membros?.map((membro) => ({ ...membro, mochila: mochilaSemOPremioNoAr(membro.mochila, noAr) }))
}

/** As máquinas em que alguém joga agora, nesta cena (`MapData.id`). Sem cena, as de todas. */
export const maquinasAcesas = ({ pecas }: Pick<EstadoDoCassinoDoMestre, 'pecas'>, cena?: string): ReadonlySet<string> =>
  new Set(pecas.flatMap(({ mapId, propId, status }) => (propId !== null && status === 'jogando' && (cena === undefined || cena === mapId) ? [propId] : [])))

/** As mesmas, em texto: igual = o mapa não precisa se repintar. */
export const acesasNoMapaDoMestre = (estado: Pick<EstadoDoCassinoDoMestre, 'pecas'>): string => [...maquinasAcesas(estado)].sort().join()
