/**
 * QUADRO QUE NÃO PARA NO MEIO (bug do dono na 0.6.32, 09/12/2026: "do nada ficou assim").
 *
 * O desenho do Pixi é um só (`app.render()`), camada por camada, de baixo para cima. Se uma
 * camada lança no meio, o resto do quadro não é desenhado, e o desenho sob pedido
 * (`desenhoSobPedido.ts`) deixa a metade na tela: na tela do jogador ficaram só o chão e o
 * carimbo, sem móveis, paredes, portas, fichas nem penumbra.
 *
 * A causa conferida no Pixi 8: um objeto do palco que ainda aponta para uma textura cuja
 * fonte foi destruída (`TextureSource.destroy` zera o `style`) lança no desenho, em
 * `GlTextureSystem.updateStyle` -> `applyStyleParams(null)`. O aviso
 * "[BindGroup] a 'textureSource' was destroyed while still bound to a shader" sai na hora da
 * destruição (o cache global de grupos do batcher ouve toda fonte que já foi desenhada): ele
 * sozinho não derruba nada; derruba o objeto que continua na tela com a fonte morta.
 *
 * Aqui, só depois de um desenho que falhou (nada roda por quadro):
 * 1. `esconderTexturasMortas`: acha os objetos com fonte morta e os tira do desenho.
 * 2. `acharCamadasQueFalham`: sem fonte morta, acha por bisseção as camadas cujo desenho
 *    lança (desenhando só um grupo de camadas por vez) e as tira do desenho.
 * A quarentena sai na próxima mudança (`liberar`): a camada tenta de novo.
 */
import type { Container } from 'pixi.js'

/** Uma camada do quadro: o nó de cima e o nome que vai no aviso. */
export interface CamadaDoQuadro {
  readonly nome: string
  readonly no: Container
}

/** Teto de desenhos da bisseção: 1 camada culpada em 64 pede ~13; o resto fica para a próxima mudança. */
export const MAX_DESENHOS_DA_BISSECAO = 16

interface FonteLike {
  destroyed?: boolean
}
interface TexturaLike {
  source?: FonteLike | null
}
interface GrupoLike {
  resources?: Record<string, unknown> | null
}

/** A textura não tem mais fonte viva (destruída com `destroy(true)`): desenhar lança. */
function texturaMorta(t: unknown): boolean {
  if (t === null || typeof t !== 'object') return false
  const fonte = (t as TexturaLike).source
  return fonte === null || fonte?.destroyed === true
}

/** Uma fonte de textura (o que mora num grupo de shader) destruída. */
function fonteMorta(r: unknown): boolean {
  if (r === null || typeof r !== 'object') return false
  const f = r as { _resourceType?: string; destroyed?: boolean }
  return (f._resourceType === 'textureSource' || f._resourceType === 'textureView') && f.destroyed === true
}

/** O grupo de um shader com um recurso anulado (o BindGroup anula a fonte destruída) ou com fonte morta. */
function shaderMorto(shader: unknown): boolean {
  if (shader === null || typeof shader !== 'object') return false
  const grupos = (shader as { groups?: Record<string, GrupoLike | undefined> }).groups
  if (grupos === undefined || grupos === null) return false
  for (const chave in grupos) {
    const recursos = grupos[chave]?.resources
    if (recursos === undefined || recursos === null) continue
    for (const nome in recursos) {
      const r = recursos[nome]
      if (r === null || fonteMorta(r)) return true
    }
  }
  return false
}

/** O próprio nó (sem os filhos) aponta para uma textura morta: sprite, malha, desenho com imagem colada ou filtro. */
export function apontaParaTexturaMorta(no: Container): boolean {
  const n = no as Container & {
    texture?: unknown
    shader?: unknown
    context?: { instructions?: ReadonlyArray<{ action: string; data: { image?: unknown; style?: unknown } }> }
  }
  if ('texture' in n && texturaMorta(n.texture)) return true
  if ('shader' in n && shaderMorto(n.shader)) return true
  const instrucoes = n.context?.instructions
  if (instrucoes !== undefined) {
    for (const i of instrucoes) {
      if (i.action === 'texture' ? texturaMorta(i.data.image) : texturaMorta((i.data.style as { texture?: unknown } | undefined)?.texture)) return true
    }
  }
  const filtros = n.filters
  if (Array.isArray(filtros)) for (const f of filtros) if (shaderMorto(f)) return true
  return false
}

/**
 * Tira do desenho (`renderable = false`) todo nó com textura morta embaixo de cada camada e
 * devolve os nós tirados, com a camada de cada um. Os filhos do nó tirado não são visitados.
 */
export function esconderTexturasMortas(camadas: readonly CamadaDoQuadro[]): Array<{ camada: string; no: Container }> {
  const tirados: Array<{ camada: string; no: Container }> = []
  const visitar = (no: Container, camada: string): void => {
    if (no.destroyed) return
    if (no.renderable && apontaParaTexturaMorta(no)) {
      no.renderable = false
      tirados.push({ camada, no })
      return
    }
    for (const filho of no.children) visitar(filho, camada)
  }
  for (const { nome, no } of camadas) visitar(no, nome)
  return tirados
}

/**
 * Acha as camadas cujo desenho lança: desenha só um grupo por vez (as outras com
 * `renderable = false`) e parte o grupo que falha ao meio. `desenhar` devolve `false` se lançou.
 * Devolve as culpadas, já fora do desenho; as outras voltam como estavam. Só entram as camadas
 * que estavam no desenho. Passado o teto de desenhos, o grupo ainda não partido não é culpado.
 */
export function acharCamadasQueFalham(camadas: readonly CamadaDoQuadro[], desenhar: () => boolean, maxDesenhos = MAX_DESENHOS_DA_BISSECAO): CamadaDoQuadro[] {
  const ativas = camadas.filter((c) => !c.no.destroyed && c.no.renderable)
  let desenhos = 0
  const so = (grupo: readonly CamadaDoQuadro[]): void => {
    const dentro = new Set(grupo)
    for (const c of ativas) c.no.renderable = dentro.has(c)
  }
  const culpadas = (grupo: readonly CamadaDoQuadro[]): CamadaDoQuadro[] => {
    if (grupo.length === 0 || desenhos >= maxDesenhos) return []
    so(grupo)
    desenhos += 1
    if (desenhar()) return []
    if (grupo.length === 1) return [...grupo]
    const meio = Math.ceil(grupo.length / 2)
    return [...culpadas(grupo.slice(0, meio)), ...culpadas(grupo.slice(meio))]
  }
  const achadas = culpadas(ativas)
  const fora = new Set(achadas)
  for (const c of ativas) c.no.renderable = !fora.has(c)
  return achadas
}

/** O aviso uma vez por chave (camada + mensagem): o erro que se repete a cada pulso não enche o console. */
export function criarAvisoUnico(avisar: (...args: unknown[]) => void = console.error): (chave: string, ...args: unknown[]) => void {
  const vistos = new Set<string>()
  return (chave, ...args) => {
    if (vistos.has(chave)) return
    vistos.add(chave)
    avisar(...args)
  }
}

/** A mensagem curta de qualquer coisa lançada. */
export function mensagemDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/**
 * A quarentena das camadas: quem saiu do desenho por falha volta na próxima mudança
 * (`liberar`), e só se ainda está fora (quem outro código escondeu nesse meio tempo, fica).
 */
export function criarQuarentena(): { guardar(nos: Iterable<Container>): void; liberar(): number } {
  const presos = new Set<Container>()
  return {
    guardar(nos) {
      for (const no of nos) presos.add(no)
    },
    liberar() {
      let soltos = 0
      for (const no of presos) {
        if (!no.destroyed && !no.renderable) {
          no.renderable = true
          soltos += 1
        }
      }
      presos.clear()
      return soltos
    },
  }
}
