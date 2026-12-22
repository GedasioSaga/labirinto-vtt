/**
 * ABRIR O MAPA DA JOGADORA sem uma tarefa longa só (goal de 22/12/2026, bugs 101 a 103).
 *
 * A entrada dela era UMA tarefa de 406 a 542 ms (`~/jogos/goal-2212/desempenho/antes.json`), com a página parada. O
 * perfil dizia onde: ~240 ms no contexto WebGL de teste que o Pixi cria no `init`, ~110 a 210 ms esperando a placa
 * compilar shader na primeira pintura (os dois do próprio Pixi e os da penumbra) e ~50 a 120 ms no contorno do chão.
 * Nada disso precisa travar a página nem sair na mesma tarefa: aqui cada parte sai antes da hora dela, e a primeira
 * pintura acha tudo pronto. As contas são as mesmas e o que sai na tela não muda.
 *
 * Quem chama é o `setup` do `PlayerView`: `esperarAVezDoPixi` antes do `app.init`, `compilarAntesDaCena` depois dele.
 */
import { Container, DefaultShader, GlGraphicsAdaptor, Graphics, GraphicsContext, RenderTexture, type GlProgram, type Renderer, type WebGLRenderer } from 'pixi.js'
import { buildFloorOutline, mapFloorClip } from '../../lib/floorContour'
import { chaoQueLimita } from '../../lib/offFloor'
import { pecasLisas } from '../../lib/terrenoDoChao'
import { esperarAGpuSossegar, proximaTarefa } from '../../pixi/aberturaDoEditor'
import { aquecerPrograma } from '../../pixi/aquecerPrograma'
import { tintaDoJogador } from '../../pixi/mapaDeLuz'
import { criarBorrao, penumbraCompila, programasDaPenumbra } from '../../pixi/mapaDePenumbra'
import { planoVisivel } from '../../regras/camadas'
import { efeitosDoMapaLigados } from '../painel/ajustes'
import { createPlayerCuller } from '../playerCulling'
import { isRasterMode } from './chaoDoMapa'
import type { UltimasDaVista } from './contexto'

/** O que a abertura lê da vista. */
export type VistaQueAbre = Pick<UltimasDaVista, 'map' | 'vision' | 'explored' | 'settings' | 'luz'>

/** A placa que não terminou de compilar até aqui: a cena monta assim mesmo, e espera do jeito de antes. */
const ESPERA_MAXIMA_DOS_SHADERS_MS = 1500

/** Sem WebGL (o teste sem placa; o navegador que vai à tela de erro) não há placa para esperar: a montagem segue como era. */
function temPlaca(): boolean {
  return typeof WebGL2RenderingContext !== 'undefined'
}

/**
 * Os contornos do chão que a primeira pintura vai pedir (`buildFloorOutline` os guarda pelo desenho das peças): o chão
 * pintado (`redrawFloor`, com o recorte da vizinhança conhecida) e, com luz ou escuro na cena, a borda que segura a luz
 * (`obstaculosDasLuzes`). Se a pintura pedir outro, ela calcula na hora, como antes.
 */
function contornosDaPrimeiraPintura({ map, vision, explored, settings, luz }: VistaQueAbre, modoLeve: boolean): Array<() => void> {
  const contornos: Array<() => void> = []
  if (!isRasterMode(map) && planoVisivel(map.hiddenLayers).salas) {
    const { floor } = createPlayerCuller().cull(map, vision, explored)
    const pecas = efeitosDoMapaLigados(settings) && !modoLeve ? pecasLisas(floor) : floor
    if (pecas.length > 0) contornos.push(() => buildFloorOutline(pecas, { step: map.floorStyle.sampleStep, clip: mapFloorClip(map) }))
  }
  if (map.lights.length > 0 || tintaDoJogador(luz) !== null) {
    const borda = chaoQueLimita(map)
    if (borda.length > 0) contornos.push(() => buildFloorOutline(borda))
  }
  return contornos
}

async function contornarEmTarefasProprias(lerVista: () => VistaQueAbre, modoLeve: boolean): Promise<void> {
  try {
    await proximaTarefa()
    for (const contornar of contornosDaPrimeiraPintura(lerVista(), modoLeve)) {
      await proximaTarefa()
      contornar()
    }
  } catch {
    // Mapa torto: a primeira pintura faz a mesma conta e trata o erro camada por camada (`naCamada`).
  }
}

/**
 * ANTES do `app.init`: espera a placa pintar a tela nova da mesa (senão a primeira pergunta do Pixi ao WebGL para a
 * página até ela acabar, `esperarAGpuSossegar`) e, nesse meio tempo, contorna o chão. Nunca rejeita.
 */
export async function esperarAVezDoPixi(lerVista: () => VistaQueAbre, modoLeve: boolean): Promise<void> {
  if (!temPlaca()) return
  await Promise.all([contornarEmTarefasProprias(lerVista, modoLeve), esperarAGpuSossegar()])
}

/** Os dois programas que o próprio Pixi compila na primeira pintura: o das formas (`Graphics`) e o do lote (imagens, textos). */
function programasDoPixi(renderer: WebGLRenderer): GlProgram[] {
  const lote = new DefaultShader(renderer.limits.maxBatchableTextures)
  const formas = new GlGraphicsAdaptor()
  formas.contextChange(renderer)
  const programas = [formas.shader.glProgram, lote.glProgram]
  // Só o texto interessa: solta os recursos divididos com os shaders de verdade, sem apagar o programa.
  formas.shader.destroy()
  lote.destroy()
  return programas
}

/**
 * Um desenho de 1 px, fora da tela, com os programas já compilados: no primeiro uso o Pixi religa cada um e faz duas
 * perguntas à placa que param a página até ela responder (1 ms com ela livre, 17 a 30 ms cada com a máquina cheia).
 */
function usarOsProgramasUmaVez(renderer: WebGLRenderer, modoLeve: boolean): void {
  // Uma forma pelo lote e uma por conta própria (`no-batch`, a grande): cada caminho do Pixi tem o seu programa.
  const sozinha = new GraphicsContext()
  sozinha.batchMode = 'no-batch'
  const palco = new Container()
  palco.addChild(new Graphics().rect(0, 0, 1, 1).fill(0xffffff), new Graphics(sozinha.rect(0, 0, 1, 1).fill(0xffffff)))
  const [alvo, temp, destino] = [0, 1, 2].map(() => RenderTexture.create({ width: 1, height: 1, resolution: 1 }))
  renderer.render({ container: palco, target: alvo })
  if (!modoLeve && penumbraCompila(renderer)) {
    const borrao = criarBorrao(renderer)
    borrao.borrar(alvo, temp, destino, 1)
    borrao.destruir()
  }
  palco.destroy({ children: true })
  sozinha.destroy()
  for (const t of [alvo, temp, destino]) t.destroy(true)
}

/**
 * DEPOIS do `app.init`: a placa compila em segundo plano os shaders da primeira pintura, com a página livre; o primeiro
 * uso deles sai numa tarefa própria, e a montagem da cena noutra. Navegador que não compila em paralelo segue direto.
 * Nunca rejeita.
 */
export async function compilarAntesDaCena(renderer: Renderer, modoLeve: boolean): Promise<void> {
  if (!temPlaca() || !('gl' in renderer)) return
  if (!renderer.gl.isContextLost() && renderer.gl.getExtension('KHR_parallel_shader_compile') !== null) {
    const programas = [...programasDoPixi(renderer), ...(modoLeve ? [] : programasDaPenumbra())]
    const compilados = Promise.all(programas.map((p) => aquecerPrograma(renderer, p, '[jogador] um shader da abertura não compilou nesta placa')))
    await Promise.race([compilados, new Promise((resolver) => setTimeout(resolver, ESPERA_MAXIMA_DOS_SHADERS_MS))])
    await proximaTarefa()
    try {
      if (!renderer.gl.isContextLost()) usarOsProgramasUmaVez(renderer, modoLeve)
    } catch (erro) {
      // Só adiantava o trabalho: a cena desenha com os mesmos programas e trata o que falhar camada por camada.
      console.warn('[jogador] o primeiro uso dos shaders falhou', erro)
    }
  }
  await proximaTarefa()
}
