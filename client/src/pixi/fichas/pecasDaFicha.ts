import { Assets, Graphics, Sprite, Texture } from 'pixi.js'
import type { WatchAlert } from '../../types/map'
import type { HealthAmount } from '../../lib/tokenHealth'
import { drawTokenHealthBar, HEALTH_BAR_LABEL } from '../drawTokenHealth'
import { WATCH_ALERT_LABEL, drawWatchAlert } from '../drawNpcWatch'
import type { TokenEntry } from './entradaDaFicha'
import { soltarMoldura } from './moldura/vistaDaMoldura'

/*
 * AS PEÇAS DA ENTRADA DA FICHA (saíram de dentro do `createTokensRenderer`,
 * em `tokensRenderer.ts`, na Fase 3 da arrumação, 11/12/2026): o balão do
 * guarda, o sprite da foto com a máscara, a barra de vida, o círculo
 * desenhado e a textura do arquivo. Nenhuma lê o estado do renderer: só a
 * entrada que recebem. Teste: os `tokensRenderer.*.test.ts`.
 */

/**
 * OLHOS DO GUARDA: o balão do guarda, logo acima das marcas de condição. Sem
 * animação de propósito: a marca troca a cada passo do arrasto de uma ficha,
 * e é o mesmo balão parado que o jogador vê (`player/PlayerView.tsx`).
 */
export function syncAlerta(entry: TokenEntry, alerta: WatchAlert | null, outlineRadius: number): void {
  if (alerta === null) {
    if (entry.alerta) {
      entry.wrapper.removeChild(entry.alerta)
      entry.alerta.destroy()
      entry.alerta = null
    }
    return
  }
  if (!entry.alerta) {
    const balao = new Graphics()
    balao.label = WATCH_ALERT_LABEL
    entry.wrapper.addChildAt(balao, entry.wrapper.getChildIndex(entry.marks) + 1)
    entry.alerta = balao
  }
  drawWatchAlert(entry.alerta, alerta, outlineRadius)
}

export function ensureSprite(entry: TokenEntry): Sprite {
  if (entry.graphics) {
    // A moldura do disco sai com ele: a da foto nasce com as peças dela.
    entry.moldura = soltarMoldura(entry.moldura)
    entry.wrapper.removeChild(entry.graphics)
    entry.graphics.destroy()
    entry.graphics = null
  }
  if (!entry.sprite) {
    const sprite = new Sprite(Texture.EMPTY)
    sprite.anchor.set(0.5)
    // A máscara precisa estar na árvore de exibição para o Pixi renderizá-la
    // como máscara; ela não aparece por si, só recorta o sprite.
    const photoMask = new Graphics()
    sprite.mask = photoMask
    entry.sprite = sprite
    entry.photoMask = photoMask
    entry.wrapper.addChildAt(sprite, 0)
    // A máscara entra no FIM, e não no começo: o índice 0 do wrapper é o
    // visual do token (Sprite ou Graphics do círculo) e o 1 é o anel, tanto
    // aqui quanto em ensureGraphics. Máscara não é desenhada, então a
    // posição dela na lista não muda nada na tela — e mudar os índices
    // mudaria o significado de "o visual é o filho 0".
    entry.wrapper.addChild(photoMask)
  }
  return entry.sprite
}

/**
 * Barra de vida da ficha: cria na primeira vida, redesenha a MESMA quando a
 * vida muda e destrói quando a vida sai. Entra logo antes do nome, para o
 * nome continuar por cima de tudo que é da ficha. Destruir Graphics é seguro
 * aqui — o cuidado de nunca destruir no meio da sessão é do `Text`.
 */
export function syncHealthBar(entry: TokenEntry, health: HealthAmount | null, radius: number): void {
  if (health === null) {
    if (entry.bar) {
      entry.wrapper.removeChild(entry.bar)
      entry.bar.destroy()
      entry.bar = null
    }
    return
  }
  if (!entry.bar) {
    const bar = new Graphics()
    bar.label = HEALTH_BAR_LABEL
    entry.wrapper.addChildAt(bar, entry.wrapper.getChildIndex(entry.label))
    entry.bar = bar
  }
  drawTokenHealthBar(entry.bar, radius, health)
}

export function ensureGraphics(entry: TokenEntry): Graphics {
  if (entry.sprite) {
    entry.moldura = soltarMoldura(entry.moldura)
    entry.reencaixar = null
    entry.porNoAlto = null
    entry.wrapper.removeChild(entry.sprite)
    entry.sprite.destroy()
    entry.sprite = null
    if (entry.photoMask) {
      entry.wrapper.removeChild(entry.photoMask)
      entry.photoMask.destroy()
      entry.photoMask = null
    }
    // Imagem removida do token (voltou a ser círculo): esquece a imagem
    // carregada, senão reatribuir a MESMA imagem depois não dispara reload
    // (o guard de loadedSrc abaixo compara contra este campo).
    entry.loadedSrc = null
    entry.loadedData = null
    entry.loadedUrl = null
  }
  if (!entry.graphics) {
    const graphics = new Graphics()
    entry.graphics = graphics
    entry.wrapper.addChildAt(graphics, 0)
  }
  return entry.graphics
}

/**
 * Textura de um arquivo do disco do mestre, ignorando a cópia que o Pixi
 * guardou para aquela URL quando o ARQUIVO mudou embaixo dela.
 *
 * `Assets.load` é um cache por URL, e a URL de uma foto de token não muda
 * quando a pessoa troca a foto: `lib/imageImport.ts` grava sempre por cima
 * de `token_<id>_original.<ext>`. Sem descarregar, o `load` devolveria a
 * textura velha sem chegar a tocar no disco — a pessoa escolhe uma cara nova
 * e continua vendo a antiga.
 *
 * Descarrega SÓ quando esta mesma URL já tinha sido carregada por ESTE token:
 * quem chama já só entra aqui quando o conteúdo mudou (nunca por quadro), e
 * descarregar uma URL que este token nunca carregou destruiria a textura de
 * outro dono (o fundo do mapa, uma peça) sem motivo. `Assets.unload` de uma
 * URL fora do cache é operação nula, então o caminho comum não paga nada.
 *
 * O sprite volta para `Texture.EMPTY` ANTES do `unload`: `unload` destrói a
 * textura, e deixar o sprite apontando para textura destruída é erro de
 * render até a foto nova chegar.
 */
export async function textureDoArquivo(entry: TokenEntry, url: string): Promise<Texture> {
  if (entry.loadedUrl === url) {
    if (entry.sprite) entry.sprite.texture = Texture.EMPTY
    entry.loadedUrl = null
    await Assets.unload(url)
  }
  entry.loadedUrl = url
  return Assets.load<Texture>(url)
}
