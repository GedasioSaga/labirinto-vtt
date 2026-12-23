import { type FolegoNoFio, folegoParaOFio, type GastoDeFolego, casasGastas } from '../../regras/vida/folego'
import { folegoQueResta, folegoVale, furtividadeDe } from '../../regras/vida/furtividade'
import type { HostScene } from './mundoDaSessao'

// O FÔLEGO NA SESSÃO (23/12/2026): o passo que a jogadora pede (`token.move`) gasta; o arrasto do mestre, a escada, a
// passagem, a plataforma, a esteira e o empurrão não passam por aqui e não gastam. Guardado só na sessão, por ficha.

export interface FolegoDoPasso {
  /** Quantas casas a ficha ainda anda agora. */
  readonly resta: number
  gastar(casas: number): void
  /** O que ainda não voltou, para a tela dela. */
  noFio(): FolegoNoFio
}

export function criarFolegoNaSessao(now: () => number) {
  const andou = new Map<string, { casas: number; em: number }[]>()

  /**
   * O fôlego desta ficha agora; `null` = anda livre. Só quando a tela que ela recebe também conta (`fo`): o mestre nunca
   * segura por um limite que ela não tem como ver.
   */
  function folegoDoPasso(scene: HostScene, tokenId: string): FolegoDoPasso | null {
    const f = furtividadeDe(scene.map.vidaDaCena?.furtividade)
    if (!folegoVale(f) || !(scene.map.grid > 0) || scene.furtiva?.get(tokenId)?.fo === undefined) return null
    const agora = now()
    const janela = f.folego.segundos * 1000
    const gastos = (): GastoDeFolego[] => (andou.get(tokenId) ?? []).map((p) => ({ casas: p.casas, ate: p.em + janela })).filter((g) => g.ate > agora)
    return {
      resta: folegoQueResta(f, casasGastas(gastos(), agora)),
      gastar(casas) {
        if (casas > 0) andou.set(tokenId, [...(andou.get(tokenId) ?? []).filter((p) => p.em + janela > agora), { casas, em: agora }])
      },
      noFio: () => folegoParaOFio(gastos(), agora),
    }
  }

  return { folegoDoPasso }
}
