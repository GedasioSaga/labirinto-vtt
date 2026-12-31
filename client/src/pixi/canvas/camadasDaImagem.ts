import { abismosDoMapa } from '../../lib/abismoPintado'
import { chaoPintadoDoPiso } from '../../lib/materialDoBarranco'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { vistaNoPiso } from '../../regras/plataforma'
import type { MapData } from '../../types/map'
import { criarDesenhoDoAbismo } from '../drawAbismo'
import { criarDesenhoDoBarranco } from '../drawBarranco'
import { criarPerigosDasSalas, type DependenciasDoGas, malhasDoGas } from '../gasDoPerigo'
import { desenharPlataformas } from '../plataformasDoMapa'
import { desenharPocas } from '../pocasDoMapa'
import { type Container, Graphics, Ticker } from 'pixi.js'

/**
 * AS CAMADAS QUE SEGUEM A STORE, NA IMAGEM DOS JOGADORES (23/12/2026): a poça, a plataforma, o gás, o abismo e o barranco
 * desenham o mapa da store, e não o da imagem. Trocar a cena por `exportScene` não as alcançava: a imagem dos jogadores
 * saía com o ácido escondido e a plataforma da sala secreta, e a miniatura de outra cena, com as poças da aberta.
 *
 * Aqui as do mestre se escondem e, no mesmo lugar da pilha, entram as do mapa DA IMAGEM, desenhadas na hora.
 */
export interface NosDasCamadasDaImagem {
  readonly baseDaFaixa: (faixa: string) => Container
  readonly desenhoDoAbismo: { readonly camada: Container }
  readonly desenhoDoBarranco: { readonly camada: Container }
}

/** Troca as camadas do mestre pelas de `mapa` no `piso`. Devolve a função que põe tudo de volta (chame no `finally`). */
export function porCamadasDaImagem(nos: NosDasCamadasDaImagem, renderer: DependenciasDoGas['renderer'], mapa: MapData, piso: number): () => void {
  const desfazer: (() => void)[] = []
  const esconder = (no: Container): void => {
    const visivel = no.visible
    no.visible = false
    desfazer.push(() => {
      no.visible = visivel
    })
  }
  /** Dentro do nó da faixa: a opacidade e o olho da camada, que a pilha põe nele, valem para o desenho da imagem também. */
  const trocarDentro = (no: Container, daImagem: Container, soltar: () => void): void => {
    for (const filho of no.children) esconder(filho)
    no.addChild(daImagem)
    desfazer.push(soltar)
  }
  /** Ao lado do nó do mestre: o relevo é um contêiner só, e a cachoeira mora entre os dois. */
  const trocarAoLado = (no: Container, daImagem: Container, soltar: () => void): void => {
    esconder(no)
    no.parent?.addChildAt(daImagem, no.parent.getChildIndex(no) + 1)
    desfazer.push(soltar)
  }
  const trocarDesenho = (faixa: string, desenhar: (g: Graphics) => void): void => {
    const g = new Graphics()
    desenhar(g)
    trocarDentro(nos.baseDaFaixa(faixa), g, () => g.destroy())
  }
  const { grid } = mapa

  trocarDesenho('pocasDoMapa', (g) => desenharPocas(g, mapa.pocas?.filter((p) => pisoDe(p) === piso), { grid }))
  // Parada no lugar: a viagem é um instante da sessão.
  const agora = Date.now()
  trocarDesenho('plataformasDoMapa', (g) => {
    desenharPlataformas(g, (mapa.plataformas ?? []).flatMap((p) => vistaNoPiso(p, piso, agora, p.id) ?? []), { grid, agora, animar: false })
  })

  // O gás não anda na imagem: o relógio só dele nunca começa.
  const gas = criarPerigosDasSalas({ renderer, ticker: new Ticker(), pedir: () => undefined, reducedMotion: () => true })
  gas.desenhar({ areas: [], malhas: malhasDoGas(mapa.gas, piso), grid, animar: false })
  trocarDentro(nos.baseDaFaixa('gasPintadoDoMapa'), gas.camada, () => gas.destruir())

  const abismo = criarDesenhoDoAbismo()
  abismo.atualizar({ abismos: abismosDoMapa(mapa), paredes: mapa.walls, piso, grid })
  trocarAoLado(nos.desenhoDoAbismo.camada, abismo.camada, () => abismo.destroy())
  const barranco = criarDesenhoDoBarranco()
  barranco.atualizar({ barranco: mapa.barranco, piso, grid, chao: mapa.barranco === undefined ? null : chaoPintadoDoPiso(mapa, piso) })
  trocarAoLado(nos.desenhoDoBarranco.camada, barranco.camada, () => barranco.destroy())

  return () => {
    for (const volta of desfazer.reverse()) volta()
  }
}

/** O que é da sessão de agora, e não do mapa: a gente andando, as marcas "?" e "!", as pegadas e as áreas presas às fichas. */
export const FAIXAS_DA_SESSAO = ['genteDaVida', 'marcasDaVida', 'rastrosDoMapa', 'areasPresasDoMapa'] as const

/** Os trens do palco andam e levam os do mestre: na imagem entram os parados, gerados à parte (`pixi/ferrovia/trensNaImagem.ts`). */
export const FAIXAS_DOS_TRENS = ['trensDoMapa', 'fumacaDosTrens'] as const

/** A erupção é do instante: a imagem do mapa sai com o vulcão e a lava, sem a pedra que passava. */
export const FAIXAS_DA_ERUPCAO = ['erupcaoNoChao', 'erupcaoNoAr', 'claraoDaErupcao'] as const
