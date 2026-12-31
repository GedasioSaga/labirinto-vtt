/** Os telhados na cena do jogador e a foto do telhado que fecha (saíram do `PlayerView.tsx`, Fase 3). */
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { MapData, Region, RegionPoint } from '../../types/map'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import type { RoofPeek } from '../../lib/fogFilter'
import { roomHasRoof } from '../../lib/roomOps'
import { telhadosDaSala } from '../../pixi/predios/prediosDaCena'
import { telhadoParaDesenhar, type TelhadoParaDesenhar } from '../../pixi/telhadosRenderer'
import { visibleRegions } from '../../lib/layers'
import type { Scene } from './cena'
import { chaveDosPredios } from './prediosNaCena'
import { ajustarTetosDeDentro, idDoTetoDeDentro, salasDeDentro, type PedidoDosTetosDeDentro } from './tetosDeDentro'

/**
 * TETO DE CONSTRUÇÃO — o telhado do prédio, desenhado (telha ou madeira, na
 * cor da Sala) acima da névoa por `pixi/telhadosRenderer.ts`.
 *
 * Sala com `room.roof` só chega aqui quando o teto está FECHADO para este
 * jogador: o recorte do mestre (`lib/fogFilter.ts`) manda o polígono, o modelo
 * e a cor, e mais nada de dentro — prop, desenho, escada, pino, luz, token
 * alheio e o chão do interior nem entram no pacote. Então o telhado não está
 * ESCONDENDO nada: debaixo dele não existe nada para esconder. Ele fica acima
 * da névoa de propósito, porque um prédio não some quando a lanterna não
 * alcança o telhado: quem está na rua vê a construção inteira.
 *
 * Teto que sai do pacote (a ficha entrou) desbota; o que volta aparece, com a
 * foto da sala por baixo (`fotografarTelhadosQueFecham`).
 *
 * `dentro`: a casa em que ela está (`RoomMeta.tetoAberto`) segue coberta no que ela não enxerga (`tetosDeDentro.ts`).
 *
 * PRÉDIO POR FORA (27/12/2026): o telhado da sala que é prédio pousa na camada que o prédio dela dá, já na altura da parede; a
 * espiada fura os dois do mesmo jeito.
 */
export function redrawRoofs(scene: Scene, regions: Region[], peek: RoofPeek | undefined, mapa: Pick<MapData, 'id' | 'grid' | 'walls' | 'predios' | 'epoca'>, dentro?: PedidoDosTetosDeDentro): void {
  const { id: mapaId, grid } = mapa
  const roofs = regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3)
  const peekedIds = new Set(peek?.roofIds ?? [])
  const peekVision = (peek?.vision ?? []).filter((poly) => poly.length >= 3)
  // Sem visão de quem espia não há o que recortar: o telhado sai inteiro.
  const peeked = peekVision.length === 0 ? [] : roofs.filter((r) => peekedIds.has(r.id))
  const whole = peeked.length === 0 ? roofs : roofs.filter((r) => !peekedIds.has(r.id))
  // A chaminé (Meio-Termo) entra na chave: ligar ou desligar repinta o telhado.
  const estilo = (r: Region) => [r.room?.modeloDoTeto ?? null, r.room?.corDoTeto ?? null, r.room?.chamine ?? null, r.room?.telhado ?? null, r.room?.telhado === undefined ? 0 : (r.room.rotation ?? 0)]
  const deDentro = salasDeDentro(regions, dentro)
  // Fora da chave: a máscara é a geometria da névoa e acompanha a visão sozinha; aqui entra só ter ou não visão.
  ajustarTetosDeDentro(scene.tetosDeDentro, deDentro, dentro, grid)
  const peekedSet = new Set(peeked.map((r) => r.id))
  const camadaDe = (r: Region) => (peekedSet.has(r.id) ? scene.peekedRoofs : scene.roofs)
  const predios = scene.predios.juntar(mapa, roofs, camadaDe)
  // O Desenhado (e a grade, a escala da arte dele) também: virar Desenhado repinta os telhados.
  const key = JSON.stringify([mapaId, desenhadoLigado(), grid, whole.map((r) => [r.id, r.points, estilo(r)]), peeked.map((r) => [r.id, r.points, estilo(r)]), peeked.length === 0 ? [] : peekVision, deDentro.map((r) => [r.id, r.points, estilo(r)]), chaveDosPredios(predios, mapa.predios)])
  if (key === scene.lastRoofsKey) return
  scene.lastRoofsKey = key
  // Antes dos telhados: é ele que diz onde o de cada prédio pousa.
  scene.predios.desenhar(mapa, predios)
  scene.telhados.desenhar(
    [
      ...roofs.flatMap((r) => telhadosDaSala(r, scene.predios, predios, camadaDe(r), grid)),
      // Na hora: ele já estava lá, e só a parte que ela vê some (o telhado fechado desbota por cima dele).
      ...deDentro.map((r): TelhadoParaDesenhar => ({ ...telhadoParaDesenhar(r, scene.tetosDeDentro.miolo), id: idDoTetoDeDentro(r.id), naHora: true })),
    ],
    mapaId,
    grid,
  )
  // VER PELA PORTA ABERTA: o telhado do prédio espiado continua lá, com um
  // buraco no formato da visão de quem está no vão — máscara INVERSA pelo
  // mesmo motivo da névoa (`redrawFog`): `cut` falha com buraco saindo da forma.
  scene.peekMask.clear()
  for (const poly of peeked.length === 0 ? [] : peekVision) scene.peekMask.poly(poly, true).fill({ color: 0xffffff })
  if (peeked.length > 0) scene.peekedRoofs.setMask({ mask: scene.peekMask, inverse: true })
  else scene.peekedRoofs.mask = null
  scene.peekMask.visible = peeked.length > 0
  scene.roofsCount = roofs.length
  scene.peekedRoofsCount = peeked.length
}

/** Folga da foto em volta do polígono: o beiral e a sombra do telhado (px do mapa). */
export const FOLGA_DA_FOTO = 24
/** Lado máximo da foto da sala, em pixels da textura. */
export const LADO_MAXIMO_DA_FOTO = 2048

/**
 * FOTO DA SALA. Quando a ficha sai, o host para de mandar o interior no mesmo
 * pacote que fecha o teto: sem nada por baixo, o telhado apareceria sobre a
 * névoa preta. Antes de qualquer camada mudar, fotografa-se o que está na tela
 * na área de cada teto que vai fechar (as fichas ficam de fora: elas já estão
 * em outro lugar), recortada pelo polígono, e o renderer a deixa debaixo do
 * telhado até ele terminar de aparecer.
 */
export function fotografarTelhadosQueFecham(scene: Scene, map: MapData): void {
  const roofs = visibleRegions(map.regions, map.hiddenLayers).filter((r) => roomHasRoof(r.room) && r.points.length >= 3)
  const fechando = scene.telhados.vaoAparecer(
    roofs.map((r) => r.id),
    map.id,
  )
  for (const id of fechando) {
    const region = roofs.find((r) => r.id === id)
    const foto = region === undefined ? null : fotografarArea(scene, region.points)
    if (foto !== null) (region?.room?.predio === undefined ? scene.telhados : scene.predios).guardarFoto(id, foto)
  }
}

export function fotografarArea(scene: Scene, points: readonly RegionPoint[]): Container | null {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.floor(Math.min(...xs) - FOLGA_DA_FOTO)
  const y = Math.floor(Math.min(...ys) - FOLGA_DA_FOTO)
  const w = Math.ceil(Math.max(...xs) + FOLGA_DA_FOTO) - x
  const h = Math.ceil(Math.max(...ys) + FOLGA_DA_FOTO) - y
  if (!(w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h))) return null
  const resolution = Math.min(scene.app.renderer.resolution * scene.camera.scale, LADO_MAXIMO_DA_FOTO / Math.max(w, h))
  const { world, tokens, lastSeen } = scene
  const posicao = { x: world.position.x, y: world.position.y }
  const escala = { x: world.scale.x, y: world.scale.y }
  // O CORPO NA TELA gira o mundo (o balanço do bêbado, `efeitosDaTela/corpoNaCamera.ts`): a foto sai sem o giro.
  const giro = world.rotation
  const fichasVisiveis = tokens.visible
  const lembrancaVisivel = lastSeen.visible
  let textura: Texture | null = null
  try {
    // O mundo sem a câmera: o recorte é em px do mapa, seja qual for o zoom.
    world.position.set(0, 0)
    world.scale.set(1)
    world.rotation = 0
    tokens.visible = false
    lastSeen.visible = false
    textura = scene.app.renderer.generateTexture({ target: world, frame: new Rectangle(x, y, w, h), resolution })
  } catch {
    // Sem GPU (contexto perdido) não há foto: o telhado aparece mesmo assim, só que sobre a névoa.
    textura = null
  } finally {
    world.position.set(posicao.x, posicao.y)
    world.scale.set(escala.x, escala.y)
    world.rotation = giro
    tokens.visible = fichasVisiveis
    lastSeen.visible = lembrancaVisivel
  }
  if (textura === null) return null
  const naArea = (daFoto: Texture): Sprite => {
    const imagem = new Sprite(daFoto)
    imagem.position.set(x, y)
    imagem.scale.set(w / daFoto.width, h / daFoto.height)
    return imagem
  }
  // O contorno já sai recortado na textura. Máscara na foto não serve: ela mora dentro de `peekedRoofs`, que tem a máscara INVERSA do
  // espiar, e o Pixi 8.20 vira a de fora ao avesso depois de fechar a de dentro (com a porta aberta, o telhado só aparecia no cone).
  const crua = new Container()
  const imagem = naArea(textura)
  const recorte = new Graphics().poly(points.map((p) => ({ x: p.x, y: p.y })), true).fill({ color: 0xffffff })
  crua.addChild(imagem, recorte)
  imagem.mask = recorte
  const foto = new Container()
  try {
    foto.addChild(naArea(scene.app.renderer.generateTexture({ target: crua, frame: new Rectangle(x, y, w, h), resolution })))
  } catch {
    return null
  } finally {
    crua.destroy({ children: true })
    textura.destroy(true)
  }
  return foto
}
