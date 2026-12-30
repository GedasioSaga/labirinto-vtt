/** A névoa na cena do jogador: névoa, penumbra, perigos, gatilhos e áreas ocultas (saíram do `PlayerView.tsx`, Fase 3). */
import type { Graphics } from 'pixi.js'
import type { MapData, RegionPoint } from '../../types/map'
import type { OlharDaVisao } from '../../lib/fogFilter'
import { countExploredCells, forEachExploredNotch, forEachExploredRun } from '../../lib/exploration'
import type { Exploration } from '../../lib/exploration'
import { corposComTextura, espessuraDoMaterial, faixasDaParede, paredeComMaterial, type CorpoDaParede } from '../../lib/faixasDaParede'
import type { PlayerHazard } from '../../lib/hazards'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import { drawAreaTriggers } from '../../pixi/drawAreaTriggers'
import { wallLetsSightThrough } from '../../lib/visibility'
import { AJUSTE_DA_PENUMBRA, separarOlhares, type ParedeDaPenumbra } from '../../pixi/mapaDePenumbra'
import { anelNaBorda, bordaDoMapa } from '../../regras/bordaDoMapa'
import { paredesVisiveis } from '../../regras/camadas'
import { faixasDaBeira } from './alturasNaCena'
import { SEM_FAIXAS, desfazerPontas, facesConhecidas, faixasAVista, faixasDaRocha, type FaixaDaRocha } from './facesDaRocha'
import type { Scene } from './cena'
import { gasDaPenumbra } from './gasNaCena'

/**
 * As PAREDES COM TEXTURA que a névoa mostra inteiras (achado N1 da caça de
 * 12/11/2026): as mesmas do desenho (o recorte de `playerCulling.ts`, nas
 * camadas visíveis), como corpo. Memorizadas pela lista do recorte, pelas
 * camadas e pela grade: o zoom e o slider de brilho não refazem nada.
 */
export function corposDaNevoa(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined): CorpoDaParede[] {
  const fonte = scene.culler.cull(map, vision, explored).walls
  const memo = scene.corposDaNevoa
  if (memo !== null && memo.fonte === fonte && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.corpos
  const corpos = corposComTextura(paredesVisiveis(fonte, map.hiddenLayers), map.grid)
  scene.corposDaNevoa = { fonte, hidden: map.hiddenLayers, grid: map.grid, corpos }
  return corpos
}

/**
 * `corpos`: as paredes com textura do desenho (`corposDaNevoa`). A névoa corta
 * no EIXO da parede que barra a vista; sem as faixas do corpo, a metade de lá
 * da parede com textura ficava sob o preto (o print 21 do mestre). As faixas
 * da visão entram nas duas máscaras; as do contorno lembrado, só na do conhecido.
 *
 * `fundoNoEscuro` (26/12/2026): em vez de pintar o nunca visto, a névoa o APAGA do canvas transparente, com a mesma máscara,
 * e o que está atrás do mapa aparece ali (`pixi/pintarPorTras.ts`). Nada do que chegou sobra no ponto apagado: sala secreta,
 * sala por descobrir e lugar vazio dão a mesma cor, a do fundo. SÓ o nunca visto: o que ela vê ou lembra fica igual ao de
 * sempre, ponto a ponto (embaixo do mundo está o fundo de sempre). O véu do lembrado, que passa por cima do apagado, vira
 * multiply só para não tampar o buraco: em cima do mapa a conta é a mesma.
 *
 * `exploradoDeBaixo` (TERRENO ALTO): o que ela lembra do piso de baixo. Abre o nunca visto, para a tela de baixo aparecer ali; não é
 * visão, e quem escurece é a tela de baixo (`brilhoDoLembrado`). `rochaDeBaixo`: a face da pedra da caverna de lá, que abre como a daqui.
 */
export function redrawFog(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, brightness: number, corpos: readonly CorpoDaParede[], fundoNoEscuro = false, exploradoDeBaixo?: Exploration, rochaDeBaixo: readonly FaixaDaRocha[] = SEM_FAIXAS): void {
  // O MAPA ACABA NA BORDA: a névoa cobre até ela, e o que ela vê ou lembra abre só até ela.
  const borda = bordaDoMapa(map)
  const { largura: width, altura: height } = borda
  const penumbra = scene.penumbra
  // Com a penumbra, o nunca visto fica quase preto e frio, e o véu preto do
  // lembrado dá lugar à tinta fria dela (que mora debaixo desta camada).
  scene.fogUnknown.clear().rect(0, 0, width, height).fill({ color: penumbra === null ? 0x000000 : AJUSTE_DA_PENUMBRA.nuncaVisto, alpha: 1 })
  scene.fogDim.clear().rect(0, 0, width, height).fill({ color: 0x000000, alpha: 1 - brightness })
  scene.fogDim.visible = penumbra === null
  scene.fogUnknown.blendMode = fundoNoEscuro ? 'erase' : 'inherit'
  scene.fogDim.blendMode = fundoNoEscuro ? 'multiply' : 'inherit'
  penumbra?.definirBrilho(brightness)
  penumbra?.definirFundoNoEscuro(fundoNoEscuro)

  // As máscaras só mudam com snapshot novo, com paredes novas ou com a pedra do túnel; o slider de brilho só repinta a camada acima.
  const noTunel = scene.porCimaDoTunel.aberto
  const rocha = faixasDaRocha(map)
  const beira = faixasDaBeira(map)
  if (vision === scene.lastVision && explored === scene.lastExplored && exploradoDeBaixo === scene.lastExploradoDeBaixo && corpos === scene.lastFogCorpos && noTunel === scene.porCimaDoTunel.naNevoa && rocha === scene.caverna.naNevoa && beira === scene.alturas.naNevoa && rochaDeBaixo === (scene.caverna.deBaixoNaNevoa ?? SEM_FAIXAS)) return
  scene.caverna.naNevoa = rocha
  scene.caverna.deBaixoNaNevoa = rochaDeBaixo
  scene.alturas.naNevoa = beira
  scene.porCimaDoTunel.naNevoa = noTunel
  // A troca do passo da penumbra: a foto do escuro de agora, ANTES de as máscaras mudarem.
  penumbra?.guardarAntes(map.id, map.grid)
  scene.lastVision = vision
  scene.lastExplored = explored
  scene.lastExploradoDeBaixo = exploradoDeBaixo
  scene.lastFogCorpos = corpos
  scene.revisaoDaNevoa += 1

  const polygons = vision.map((poly) => anelNaBorda(borda, poly)).filter((poly) => poly.length >= 3)
  scene.visionMask.clear()
  scene.knownMask.clear()
  for (const poly of polygons) {
    scene.visionMask.poly(poly, true).fill({ color: 0xffffff })
    scene.knownMask.poly(poly, true).fill({ color: 0xffffff })
  }
  // O CORPO INTEIRO da parede com textura que encosta no que ele vê (`lib/faixasDaParede.ts`). No túnel a parede está em cima da pedra.
  for (const faixa of noTunel ? [] : faixasDaParede(polygons, corpos)) {
    scene.visionMask.poly(faixa, true).fill({ color: 0xffffff })
    scene.knownMask.poly(faixa, true).fill({ color: 0xffffff })
  }
  // CAVERNA E RELEVO: a face da pedra e a beira do chão alto. A que ela vê abre nas duas; a que só lembra, na do conhecido. No túnel, a
  // pedra dele é que está por cima.
  // Onde a beira da rocha acaba, a face se desfaz na névoa. As duas cavernas em separado: a beira de uma não emenda na da outra.
  const rochas = noTunel ? [] : [rocha, rochaDeBaixo].filter((lista) => lista.length > 0)
  for (const lista of rochas) {
    for (const { face } of desfazerPontas(faixasAVista(lista, polygons), width, height)) abrirAFace(scene.visionMask, anelNaBorda(borda, face))
    for (const { face } of facesConhecidas(lista, width, height)) abrirAFace(scene.knownMask, anelNaBorda(borda, face))
  }
  const beiras = noTunel ? [] : beira
  for (const { face } of faixasAVista(beiras, polygons)) abrirAFace(scene.visionMask, anelNaBorda(borda, face))
  for (const { face } of beiras) abrirAFace(scene.knownMask, anelNaBorda(borda, face))
  let runs = 0
  let memoryRings = rochas.length + beiras.length
  if (explored) {
    // O contorno lembrado vem com a MESMA borda que o jogador viu ao vivo; sem
    // ele a memória sairia recortada em degrau de célula, faltando a faixa que
    // o bitset perde por só marcar célula inteira (lib/exploration.ts).
    const contornos = explored.rings.map((ring) => anelNaBorda(borda, ring.points)).filter((ring) => ring.length >= 3)
    for (const ring of contornos) {
      scene.knownMask.poly(ring, true).fill({ color: 0xffffff })
      memoryRings += 1
    }
    // A parede com textura na borda do lembrado também sai inteira (escurecida, como o resto do lembrado).
    for (const faixa of faixasDaParede(contornos, corpos)) {
      scene.knownMask.poly(faixa, true).fill({ color: 0xffffff })
      memoryRings += 1
    }
    runs += abrirCasas(scene.knownMask, explored)
  }
  if (exploradoDeBaixo !== undefined) runs += abrirCasas(scene.knownMask, exploradoDeBaixo)
  scene.exploredCells = explored ? countExploredCells(explored) : 0

  if (polygons.length > 0) scene.fogDim.setMask({ mask: scene.visionMask, inverse: true })
  else scene.fogDim.mask = null
  scene.visionMask.visible = polygons.length > 0

  const hasKnown = polygons.length > 0 || runs > 0 || memoryRings > 0
  if (hasKnown) scene.fogUnknown.setMask({ mask: scene.knownMask, inverse: true })
  else scene.fogUnknown.mask = null
  scene.knownMask.visible = hasKnown
}

function abrirAFace(mascara: Graphics, face: readonly RegionPoint[]): void {
  if (face.length >= 3) mascara.poly([...face], true).fill({ color: 0xffffff })
}

/** As casas exploradas na máscara; devolve quantas formas entraram. */
function abrirCasas(mascara: Graphics, explorado: Exploration): number {
  const { cell } = explorado
  let formas = 0
  // colEnd exclusivo (lib/exploration.ts): largura = (colEnd - colStart) * cell.
  // Continua valendo: é a memória de "Revelar planta" e a de perto de área
  // proibida, que não tem contorno guardado.
  forEachExploredRun(explorado, (row, colStart, colEnd) => {
    mascara.rect(colStart * cell, row * cell, (colEnd - colStart) * cell, cell)
    formas += 1
  })
  // Sem contorno guardado (teto de vértices, área proibida, gravação antiga)
  // os retângulos saem em escadinha longe do jogador: tapa os dentes da
  // borda diagonal até as pontas das células vistas.
  forEachExploredNotch(explorado, (ax, ay, bx, by, cx, cy) => {
    mascara.poly([ax, ay, bx, by, cx, cy], true)
    formas += 1
  })
  if (formas > 0) mascara.fill({ color: 0xffffff })
  return formas
}

/**
 * O BRILHO DO LEMBRADO desta tela. TERRENO ALTO: o piso de baixo lembrado escurece uma vez só. Com a penumbra, na tela de baixo (na
 * de cima ela só multiplica o que está desenhado nela, e ali não há nada); no modo leve, quem escurece é o véu da tela de cima.
 */
export function brilhoDoLembrado(scene: Pick<Scene, 'penumbra'>, ajuste: number, eAVistaDeBaixo: boolean): number {
  return eAVistaDeBaixo && scene.penumbra === null ? 1 : ajuste
}

/**
 * As PAREDES DO PACOTE que barram a vista, para os traços brancos da penumbra
 * (sem eles a borda macia escurece o pé de toda parede). As mesmas do desenho
 * (o recorte de `playerCulling.ts`, nas camadas visíveis); a espessura é a do
 * corpo da parede com textura, 0 na de linha. Memorizadas como `corposDaNevoa`.
 */
export function paredesDaPenumbra(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined): ParedeDaPenumbra[] {
  const fonte = scene.culler.cull(map, vision, explored).walls
  const memo = scene.paredesDaPenumbra
  if (memo !== null && memo.fonte === fonte && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.paredes
  const paredes: ParedeDaPenumbra[] = []
  for (const w of paredesVisiveis(fonte, map.hiddenLayers)) {
    if (wallLetsSightThrough(w)) continue
    paredes.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, espessura: paredeComMaterial(w) ? espessuraDoMaterial(w, map.grid) : 0 })
  }
  scene.paredesDaPenumbra = { fonte, hidden: map.hiddenLayers, grid: map.grid, paredes }
  return paredes
}

/** Depois de `redrawFog`: a penumbra refaz os campos quando as máscaras (ou as paredes) mudaram. */
export function atualizarPenumbra(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, olhares: readonly OlharDaVisao[] | undefined, perigos: readonly PlayerHazard[]): void {
  const penumbra = scene.penumbra
  if (penumbra === null) return
  const memo = scene.olharesDaPenumbra
  const separados = memo !== null && memo.vision === vision && memo.olhares === olhares ? memo.separados : separarOlhares(vision, olhares)
  scene.olharesDaPenumbra = { vision, olhares, separados }
  penumbra.atualizar({
    mapaId: map.id,
    grid: map.grid,
    largura: map.width * map.grid,
    altura: map.height * map.grid,
    revisao: scene.revisaoDaNevoa,
    // Os traços de parede riscariam a pedra do túnel, que está embaixo deles.
    paredes: scene.porCimaDoTunel.aberto ? [] : paredesDaPenumbra(scene, map, vision, explored),
    temVisao: vision.some((poly) => poly.length >= 3),
    olhos: separados.olhos,
    luzes: separados.luzes,
    gas: gasDaPenumbra(scene, perigos, olhares),
  })
}

/**
 * ZONA DE PERIGO na tela do jogador. O host só manda a sala tomada que ele
 * enxerga agora; a máscara da visão ainda corta o desenho na borda do anel,
 * para o perigo aparecer SÓ onde ele enxerga — a parte da sala fora do alcance
 * da lanterna continua sem nada pintado. A exceção é a fumaça COM COR da sala
 * em que a ficha dele está (`pixi/gasDoPerigo.ts`, acima da penumbra): ela enche
 * a sala, escurece longe da ficha, e o nunca visto continua preto por cima dela.
 */
export function redrawHazards(
  scene: Scene,
  hazards: readonly PlayerHazard[],
  vision: RegionPoint[][],
  modo: { grid: number; olhares: readonly OlharDaVisao[] | undefined; animar: boolean; leve: boolean },
): void {
  const chaveDoModo = `${modo.grid}|${modo.animar}|${modo.leve}`
  if (hazards === scene.lastHazards && vision === scene.lastHazardsVision && chaveDoModo === scene.lastHazardsModo) return
  scene.lastHazards = hazards
  scene.lastHazardsVision = vision
  scene.lastHazardsModo = chaveDoModo
  scene.hazards.desenhar({ areas: hazards, grid: modo.grid, olhos: modo.olhares ?? [], animar: modo.animar, leve: modo.leve })
  scene.hazardsMask.clear()
  const rings = vision.filter((poly) => poly.length >= 3)
  for (const ring of rings) scene.hazardsMask.poly(ring, true).fill({ color: 0xffffff })
  scene.hazards.camada.visible = hazards.length > 0 && rings.length > 0
  scene.hazards.daSala.visible = scene.hazards.camada.visible
  scene.hazardsCount = scene.hazards.camada.visible ? hazards.length : 0
}

/**
 * GATILHO DE ÁREA na tela do jogador: só chega o que o mestre revelou numa
 * área que o jogador já conhece. É anotação da planta (como a própria sala),
 * então não é recortada pela visão — a névoa por cima escurece o que está
 * fora do alcance da lanterna, igual ao chão.
 */
export function redrawTriggers(scene: Scene, triggers: readonly PlayerAreaTrigger[]): void {
  if (triggers === scene.lastTriggers) return
  scene.lastTriggers = triggers
  drawAreaTriggers(scene.triggers, triggers)
  scene.triggersCount = triggers.filter((t) => t.points.length >= 3).length
}

/**
 * Preto opaco sobre cada zona oculta que veio no snapshot. Só um mestre
 * anterior à 0.6.39 manda alguma: desde então `concealed` sai sempre vazio,
 * porque o preto contava ao jogador onde estava o segredo.
 */
export function redrawConcealed(scene: Scene, concealed: RegionPoint[][]): void {
  if (concealed === scene.lastConcealed) return
  scene.lastConcealed = concealed
  const polygons = concealed.filter((poly) => poly.length >= 3)
  scene.concealed.clear()
  for (const poly of polygons) scene.concealed.poly(poly, true)
  if (polygons.length > 0) scene.concealed.fill({ color: 0x000000, alpha: 1 })
  scene.concealedCount = polygons.length
}
