/**
 * A ALTURA DE CADA PEÇA NA PILHA DE CAMADAS (22/12/2026, item 1): a sombra do chão é uma faixa fixa, e o mestre pode pôr
 * a parede (ou o móvel) numa camada desenhada ABAIXO dela, ou baixar a opacidade da camada. Sem saber disto, a sombra
 * escureceria o topo da parede por cima, ou apareceria através dela. Vale igual no editor e na tela da jogadora: só
 * mudam as faixas e o nome delas (`lib/camadas/ordem.ts`).
 */
import type { Container } from 'pixi.js'
import type { ContextoDeCamadas } from '../../lib/camadas/consulta'
import { FAIXAS_EDITOR, FAIXAS_JOGADOR, type Faixa } from '../../lib/camadas/ordem'
import type { CamadaId, Prop, Wall } from '../../types/map'
import { planejarPilha, type EntradaDaPilha, type NoPlanejado } from '../pilhaDeCamadas'

export interface LugarDaPeca {
  /** A opacidade da camada dela: a sombra some junto com a peça. */
  readonly alfa: number
  /** Desenhada abaixo da faixa da sombra: ela não a cobre, e a sombra dela vai para a altura dela. */
  readonly deBaixo: boolean
  /** Desenhada abaixo dos tapetes (as paredes, no editor): o que passa por baixo de um tapete não o escurece. */
  readonly sobOsTapetes: boolean
}

export interface LugaresDaCena {
  readonly plano: readonly NoPlanejado[]
  /** O índice, no plano, do primeiro nó que desenha peça de baixo; `null` = nenhuma (o mapa comum). */
  readonly maisBaixo: number | null
  daParede(w: Wall): LugarDaPeca
  doObjeto(p: Prop): LugarDaPeca
}

export interface TelaDasCamadas {
  readonly faixas: readonly Faixa[]
  readonly paredes: string
  readonly objetos: string
}

export const NO_EDITOR: TelaDasCamadas = { faixas: FAIXAS_EDITOR, paredes: 'wallsGraphics', objetos: 'propsContainer' }
export const NO_JOGADOR: TelaDasCamadas = { faixas: FAIXAS_JOGADOR, paredes: 'walls', objetos: 'props' }

const FAIXA_DA_SOMBRA = 'sombrasDoChao'

export function lugaresDaCena(
  tela: TelaDasCamadas,
  entrada: EntradaDaPilha,
  camadaDe: ContextoDeCamadas['camadaDe'],
  paredes: readonly Wall[],
  objetos: readonly Prop[],
): LugaresDaCena {
  const plano = planejarPilha(tela.faixas, entrada)
  const daSombra = plano.findIndex((p) => p.faixa === FAIXA_DA_SOMBRA)
  const daBase = (faixa: string): number => plano.findIndex((p) => p.faixa === faixa && p.base)
  const dosTapetes = daBase(tela.objetos)
  const prontos = new Map<string, LugarDaPeca>()
  let maisBaixo: number | null = null

  function lugarDe(faixa: string, camada: CamadaId): LugarDaPeca {
    const chave = `${faixa}|${camada}`
    const pronto = prontos.get(chave)
    if (pronto !== undefined) return pronto
    const doPar = plano.findIndex((p) => p.faixa === faixa && p.camadas.includes(camada))
    const onde = doPar >= 0 ? doPar : daBase(faixa)
    const deBaixo = onde < daSombra
    if (deBaixo && (maisBaixo === null || onde < maisBaixo)) maisBaixo = onde
    const lugar: LugarDaPeca = { alfa: entrada.alfa(camada), deBaixo, sobOsTapetes: onde < dosTapetes }
    prontos.set(chave, lugar)
    return lugar
  }

  const daParede = (w: Wall): LugarDaPeca => lugarDe(tela.paredes, camadaDe('parede', w))
  const doObjeto = (p: Prop): LugarDaPeca => lugarDe(tela.objetos, camadaDe('objeto', p))
  // Uma volta por todas: `maisBaixo` só conta a camada que tem peça.
  for (const w of paredes) daParede(w)
  for (const p of objetos) doObjeto(p)
  return { plano, maisBaixo, daParede, doObjeto }
}

export interface LugarDeBaixo {
  /** Põe `no` logo abaixo da primeira peça de baixo (ou o tira, com `lugares` nulo). Barato com ele já no lugar. */
  por(no: Container, mundo: Container | null, lugares: LugaresDaCena | null): void
}

/** O nó que a pilha criou leva a chave dele no nome: `faixa|camada+camada`. */
function ehONoCriado(no: Container, { faixa, camadas }: NoPlanejado): boolean {
  const [daFaixa, dasCamadas] = (no.label ?? '').split('|')
  if (daFaixa !== faixa || dasCamadas === undefined) return false
  const doNo = dasCamadas.split('+')
  return camadas.some((c) => doNo.includes(c))
}

/**
 * Onde a sombra das peças de baixo entra no mundo. `chao` é a faixa da sombra: é por ela que se confere que os filhos
 * do mundo seguem o plano, e, se um dia não seguirem, a sombra fica logo embaixo dela.
 */
export function criarLugarDeBaixo(chao: Container): LugarDeBaixo {
  /** O contêiner de hoje de cada faixa, da última vez em que o mundo seguia o plano: a imagem exportada põe nele nós de passagem. */
  const deHoje = new Map<string, Container>()

  function acharNo(no: Container, mundo: Container, { plano }: LugaresDaCena, onde: number): Container {
    const planejado = plano[onde]
    if (!planejado.base) return mundo.children.find((f) => ehONoCriado(f, planejado)) ?? chao
    // Só os de hoje: os criados mudam com o que há em cada camada, e o plano daqui só olha a parede e o objeto.
    const planejados = plano.filter((p) => p.base)
    const filhos = mundo.children.filter((f) => f !== no && !(f.label ?? '').includes('|'))
    if (filhos.indexOf(chao) === planejados.findIndex((p) => p.faixa === FAIXA_DA_SOMBRA)) deHoje.set(planejado.faixa, filhos[planejados.indexOf(planejado)])
    return deHoje.get(planejado.faixa) ?? chao
  }

  return {
    por(no, mundo, lugares) {
      if (no.destroyed) return
      if (mundo === null || lugares === null || lugares.maisBaixo === null) {
        no.parent?.removeChild(no)
        return
      }
      const alvo = acharNo(no, mundo, lugares, lugares.maisBaixo)
      const onde = mundo.children.indexOf(alvo)
      if (no.parent === mundo && onde > 0 && mundo.children[onde - 1] === no) return
      no.parent?.removeChild(no)
      mundo.addChildAt(no, Math.max(0, mundo.children.indexOf(alvo)))
    },
  }
}
