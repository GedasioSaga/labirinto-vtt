/**
 * O DESENHO DOS TRILHOS (28/12/2026), o mesmo no editor, na tela da jogadora e na imagem: uma malha parada por bloco e por andar. Nada é
 * refeito por quadro; o bloco só muda quando os bytes dele mudam, e o que está fora da vista não é desenhado.
 */
import { Container, Mesh, MeshGeometry } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { CASAS_DO_BLOCO } from '../../regras/bordas/bloco'
import { lerBlocoDeTrilhos, lugarDoBloco } from '../../regras/ferrovia/blocoDeTrilhos'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'
import { pegarPinturas } from './atlasDosTrilhos'
import { ANDARES, LADRILHO_DO_ANDAR, malhaDoBloco } from './malhaDoBloco'

/** Quanto o desenho da beirada do bloco passa dele, em casas: meio leito largo e a sombra da ponte. */
const FOLGA_DO_BLOCO = 2.5
/** A beira do leito, na mesma brita, mais funda. */
const TOM_DA_BEIRA = 0xcdc3b2
const ALFA_DO_TUNEL = 0.5

interface BlocoNaTela {
  readonly texto: string
  readonly malhas: readonly { readonly malha: Mesh; readonly geometria: MeshGeometry }[]
  readonly caixa: Caixa
}

export interface DesenhoDosTrilhos {
  readonly no: Container
  /** Mostra estes blocos, e só eles. */
  atualizar: (blocos: readonly BlocoDeTrilhos[], grid: number) => void
  ajustarAVista: (vista: Caixa | null) => void
  quantos: () => number
  destruir: () => void
}

export function criarDesenhoDosTrilhos(): DesenhoDosTrilhos {
  const no = new Container()
  no.label = 'trilhos-pecas'
  const { pinturas, largar } = pegarPinturas()
  // Um andar da cena inteira por vez: o aço de um bloco nunca fica debaixo da brita do vizinho.
  const andares = ANDARES.map((andar) => {
    const camada = new Container({ label: `trilhos-${andar}` })
    if (andar === 'tunel') camada.alpha = ALFA_DO_TUNEL
    no.addChild(camada)
    return { andar, camada }
  })
  const naTela = new Map<string, BlocoNaTela>()
  let gradeDaTela = 0
  let vista: Caixa | null = null

  function soltar(id: string, bloco: BlocoNaTela): void {
    for (const { malha, geometria } of bloco.malhas) {
      // As pinturas são de todos; a geometria é só deste bloco, e a malha não a leva quando sai junto com a cena.
      if (!malha.destroyed) malha.destroy({ texture: false, textureSource: false })
      geometria.destroy(true)
    }
    naTela.delete(id)
  }

  function mostrar({ caixa, malhas }: BlocoNaTela): void {
    const aparece = vista === null || (caixa.minX <= vista.maxX && vista.minX <= caixa.maxX && caixa.minY <= vista.maxY && vista.minY <= caixa.maxY)
    for (const { malha } of malhas) malha.visible = aparece
  }

  function montar(bloco: BlocoDeTrilhos, grid: number): BlocoNaTela | null {
    const lugar = lugarDoBloco(bloco.id)
    if (lugar === null) return null
    const pecas = malhaDoBloco(lerBlocoDeTrilhos(bloco, grid), grid)
    const malhas = andares.flatMap(({ andar, camada }) => {
      const t = pecas[andar]
      if (t === undefined || pinturas === null) return []
      const ladrilho = LADRILHO_DO_ANDAR[andar]
      const geometria = new MeshGeometry({ positions: new Float32Array(t.posicoes), uvs: new Float32Array(t.uvs), indices: new Uint32Array(t.indices) })
      const malha = new Mesh({
        geometry: geometria,
        texture: ladrilho === undefined ? pinturas.pecas : pinturas[ladrilho](),
      })
      if (andar === 'beira') malha.tint = TOM_DA_BEIRA
      camada.addChild(malha)
      return [{ malha, geometria }]
    })
    const [lado, folga] = [CASAS_DO_BLOCO * grid, FOLGA_DO_BLOCO * grid]
    const [x, y] = [lugar[0] * lado, lugar[1] * lado]
    return { texto: bloco.p, malhas, caixa: { minX: x - folga, minY: y - folga, maxX: x + lado + folga, maxY: y + lado + folga } }
  }

  return {
    no,
    atualizar(blocos, grid) {
      const vivos = new Set(blocos.map((b) => b.id))
      for (const [id, antes] of naTela) if (grid !== gradeDaTela || !vivos.has(id)) soltar(id, antes)
      gradeDaTela = grid
      for (const bloco of blocos) {
        const antes = naTela.get(bloco.id)
        if (antes?.texto === bloco.p) continue
        if (antes !== undefined) soltar(bloco.id, antes)
        const novo = montar(bloco, grid)
        if (novo === null) continue
        naTela.set(bloco.id, novo)
        mostrar(novo)
      }
    },
    ajustarAVista(nova) {
      vista = nova
      for (const bloco of naTela.values()) mostrar(bloco)
    },
    quantos: () => naTela.size,
    destruir() {
      for (const [id, bloco] of [...naTela]) soltar(id, bloco)
      if (!no.destroyed) no.destroy({ children: true })
      largar()
    },
  }
}
