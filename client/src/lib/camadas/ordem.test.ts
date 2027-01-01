import { describe, expect, it } from 'vitest'
import type { CamadaId, CamadaPadraoId, ModeloDeCamadas } from '../../types/map'
import { FAIXAS_EDITOR, FAIXAS_JOGADOR, faixaPrincipal, ordemDeRender, type EntradaDaOrdem, type Faixa, type ParDeFaixa } from './ordem'
import { CAMADAS_PADRAO, MODELO_PADRAO, ehCamadaPadrao } from './padrao'

/**
 * A ordem de `world.addChild` de hoje, ESCRITA POR EXTENSO a partir do código
 * (`pixi/PixiCanvas.tsx` ~1257-1330), de baixo para cima. Lista vazia = faixa
 * fixa (fundo, grade, zona oculta, edição). Se alguém mexer na ordem do
 * PixiCanvas, esta lista e `FAIXAS_EDITOR` precisam mudar juntas.
 */
const EDITOR_HOJE: [string, string[]][] = [
  ['backgroundSprite', []],
  // TERRENO ALTO: a planta borrada do piso de baixo (`pixi/pisoDeBaixoNoEditor.ts`), logo acima do fundo.
  ['pisoDeBaixoContainer', []],
  ['mapBoundsGraphics', []],
  ['mapFrameContainer', []],
  ['areiaDoFundo', []],
  // 29/12/2026: o relevo com altura, em cinco faixas: o chão do andar aqui, e as outras quatro mais abaixo.
  ['relevoBase', ['terreno']],
  ['mapRasterSprite', ['chao']],
  ['floorGraphics', ['chao']],
  ['mapLinesGraphics', ['paredes', 'portas']],
  ['regionsContainer', ['salas']],
  ['perigosGraphics', ['salas']],
  ['drawingsGraphics', ['desenhos']],
  ['secretDrawingsGraphics', ['desenhos']],
  ['texturas', ['terreno']],
  // 12/11/2026: o TERRENO DO CHÃO (`b5c3469d`, peça com material acima das Texturas), o CHÃO MOLHADO (`58354715`,
  // clima, fixa) e a ÁGUA (`306f4bcb`, em Chão), nessa ordem, acima das Texturas e abaixo da luz do relevo.
  ['terrenoDoChao', ['chao']],
  // 29/12/2026: a pintura e a caverna por cima do Chão com material (o piso cavado sumia embaixo da grama); a pedra, por cima dos trilhos.
  ['pinturaSobreOChao', ['terreno']],
  // 30/12/2026: a neve e o material do relevo também, pelo mesmo motivo.
  ['relevoChao', ['terreno']],
  ['cavernaChao', ['terreno']],
  ['pinturaNaCaverna', ['terreno']],
  ['chaoMolhado', []],
  ['aguaDoMapa', ['chao']],
  ['pocasDoMapa', ['chao']],
  ['plataformasDoMapa', ['chao']],
  ['relevoContainer', ['terreno']],
  // 28/12/2026: os trilhos, por cima da água e do abismo.
  ['trilhosDoMapa', ['terreno']],
  ['cavernaRocha', ['terreno']],
  ['relevoPedra', ['terreno']],
  // 30/12/2026: a cachoeira do relevo, por cima da pedra e embaixo das pontes.
  ['cachoeiraDoRelevo', ['chao']],
  ['relevoPontes', ['terreno']],
  // 22/12/2026 (item 13): o claro da janela, a luz do sol no chão.
  ['claroDasJanelas', ['chao']],
  // 27/12/2026: as marcas do mestre no chão passaram para cima dele (a textura as cobria).
  ['areaTriggersGraphics', ['salas']],
  ['faccoesGraphics', []],
  ['conveyorsGraphics', ['salas']],
  ['terrenoDificilGraphics', ['salas']],
  // 26/11/2026: a grade passou para cima de todo o chão (o chão com material a cobria).
  ['gridFloorMask', []],
  ['gridOutsideMask', []],
  ['gridOutsideGraphics', []],
  ['gridGraphics', []],
  ['gridAlignOverlayGraphics', []],
  ['regionStrokesContainer', ['salas']],
  ['pathsGraphics', ['anotacoes']],
  ['secretPathsGraphics', ['anotacoes']],
  // 22/12/2026 (itens 1, 2, 6 e 7): as sombras no chão e as bordas vivas, embaixo de carimbo, parede e móvel.
  ['sombrasDoChao', []],
  ['bordasDoMapa', ['terreno']],
  // 28/12/2026: a cidade de casas leves, em dois andares.
  ['cidadeQuintal', ['terreno']],
  ['carimbos', ['terreno']],
  ['wallsGraphics', ['paredes', 'portas']],
  ['doorsGraphics', ['portas']],
  ['stairsGraphics', ['escadas']],
  ['secretStairsGraphics', ['escadas']],
  // 28/12/2026: a linha da borda do mapa, por cima do chão que a cobria. 29/12/2026: e das paredes e portas da sala encostada na beira.
  ['linhaDaBorda', []],
  ['nuvensContainer', ['terreno']],
  ['textLabelsContainer', ['anotacoes']],
  ['propsContainer', ['objetos', 'decoracao']],
  ['aguaSobreAsPontes', []],
  ['roomNamesContainer', ['salas']],
  ['lightsContainer', ['iluminacao']],
  // 19/12/2026: o gás da sala e o gás pintado passaram para cima do chão, da água e das poças (sobre ladrilho sumiam).
  // 20/12/2026: e para cima dos objetos, das paredes, das portas e das luzes, como no jogador (pedido do dono).
  ['hazardsGraphics', ['salas']],
  ['gasPintadoDoMapa', ['salas']],
  ['watchConesGraphics', []],
  ['patrolRoutesGraphics', []],
  ['rastrosDoMapa', []],
  // 22/12/2026 (itens 32, 20 e 4): as áreas presas às fichas, as copas das árvores e a sombra das fichas.
  ['areasPresasDoMapa', []],
  ['genteDaVida', []],
  // 28/12/2026: os vagões do trem, faixa fixa.
  ['trensDoMapa', []],
  // 31/12/2026: a névoa baixa da atmosfera, embaixo dos telhados, faixa fixa.
  ['nevoaBaixa', []],
  ['cidadeTelhados', ['telhados']],
  ['copasDoMapa', ['terreno']],
  ['gradeDaBatalha', []],
  ['nomesDosLugaresContainer', ['salas']],
  ['sombrasDasFichas', []],
  // 30/12/2026: o que a erupção deixa no chão, embaixo das fichas, faixa fixa.
  ['erupcaoNoChao', []],
  ['tokensContainer', ['tokens']],
  ['relevoPontesPorCima', ['terreno']],
  // 27/12/2026: as barras da jaula, por cima da ficha presa nela, faixa fixa.
  ['barrasDasJaulas', []],
  // 30/12/2026: as marcas "?" e "!" da vida, por cima de todas as fichas, faixa fixa.
  ['marcasDaVida', []],
  // 28/12/2026: a fumaça do trem, por cima das fichas que vão nele.
  ['fumacaDosTrens', []],
  ['prediosDoMapa', ['telhados']],
  ['concealZonesContainer', []],
  ['pinsContainer', ['anotacoes']],
  ['telhadosContainer', ['telhados']],
  ['fogosContainer', []],
  // BATALHA F3 (Q7): o Judge por cima das fichas, dos telhados e dos fogos, abaixo das alças do editor.
  // QUEM ESTÁ NO AR (30/12/2026): o veículo que voa e quem vai nele, por cima dos telhados e do fogo.
  ['fichasNoAr', []],
  // 30/12/2026: a coluna, as pedras e o clarão do vulcão, por cima de tudo o que é do mapa, faixas fixas.
  ['erupcaoNoAr', []],
  ['claraoDaErupcao', []],
  ['judgeContainer', []],
  ['fantasmaDeTesteContainer', []],
  ['straightenGhostGraphics', []],
  ['floorSelectionGraphics', []],
  ['handlesGraphics', []],
  ['contornoDaSolta', []],
  ['contornoDaMancha', []],
  ['contornoDaForma', []],
  ['contornoDaParte', []],
  ['hoverGraphics', []],
  ['areaSelectionOutlineGraphics', []],
  ['draftGraphics', []],
  ['anelDoPincelGraphics', []],
  ['areaMarqueeGraphics', []],
  ['guidesGraphics', []],
  ['angleIndicatorContainer', []],
  ['guideLabelsContainer', []],
]

/** A ordem de hoje do jogador (`player/PlayerView.tsx` ~3055-3138): planta sob a névoa, névoa, e o que fica por cima dela. */
const JOGADOR_HOJE: [string, string[]][] = [
  ['mapBackground', []],
  ['areiaDoFundo', []],
  // 29/12/2026: o relevo com altura, em cinco faixas como no editor, cada uma com a sua máscara.
  ['relevoBaseMask', ['terreno']],
  ['relevoBase', ['terreno']],
  ['raster', ['chao']],
  ['floor', ['chao']],
  ['mapLines', ['paredes', 'portas']],
  ['regions', ['salas']],
  ['perigos', ['salas']],
  ['drawings', ['desenhos']],
  ['texturasMask', ['terreno']],
  ['texturasContainer', ['terreno']],
  // 12/11/2026: o terreno do chão (`a996b022`), o chão molhado (`05835764`) e a água parada (lembrada) e viva
  // (`fbe828ab`), cada um com a máscara do conhecido, todos sob a névoa.
  ['terrenoMask', ['chao']],
  ['terrenoContainer', ['chao']],
  // 29/12/2026: a pintura e a caverna por cima do Chão com material, como no editor.
  ['pinturaSobreOChaoMask', ['terreno']],
  ['pinturaSobreOChao', ['terreno']],
  ['relevoChaoMask', ['terreno']],
  ['relevoChao', ['terreno']],
  ['cavernaChaoMask', ['terreno']],
  ['cavernaChao', ['terreno']],
  ['pinturaNaCavernaMask', ['terreno']],
  ['pinturaNaCaverna', ['terreno']],
  ['chaoMolhadoMask', []],
  ['chaoMolhadoContainer', []],
  ['aguaParadaMask', ['chao']],
  ['aguaParadaContainer', ['chao']],
  ['aguaVivaMask', ['chao']],
  ['aguaContainer', ['chao']],
  ['pocasMask', ['chao']],
  ['pocasContainer', ['chao']],
  ['plataformasMask', ['chao']],
  ['plataformasContainer', ['chao']],
  ['relevoMask', ['terreno']],
  ['relevoContainer', ['terreno']],
  // BARRANCO (28/10): logo acima do relevo, com a máscara do conhecido.
  ['barrancoMask', ['terreno']],
  ['barrancoContainer', ['terreno']],
  // 28/12/2026: os trilhos, com a máscara do conhecido.
  ['trilhosMask', ['terreno']],
  ['trilhosContainer', ['terreno']],
  ['cavernaRochaMask', ['terreno']],
  ['cavernaRocha', ['terreno']],
  ['relevoPedraMask', ['terreno']],
  ['relevoPedra', ['terreno']],
  ['cachoeiraDoRelevoMask', ['chao']],
  ['cachoeiraDoRelevo', ['chao']],
  ['relevoPontesMask', ['terreno']],
  ['relevoPontes', ['terreno']],
  ['cidadeQuintalMask', ['terreno']],
  ['cidadeQuintal', ['terreno']],
  // 22/12/2026 (item 13): o claro da janela, com a máscara do conhecido.
  ['claroDasJanelasMask', ['chao']],
  ['claroDasJanelas', ['chao']],
  // 26/11/2026: a grade por cima de todo o chão, como no editor.
  ['gridMask', []],
  ['grid', []],
  ['regionStrokes', ['salas']],
  ['paths', ['anotacoes']],
  // 22/12/2026 (itens 1, 2, 6 e 7): as sombras no chão e as bordas vivas, cada uma com a máscara do conhecido.
  ['sombrasDoChaoMask', []],
  ['sombrasDoChao', []],
  ['bordasMask', ['terreno']],
  ['bordasContainer', ['terreno']],
  ['carimbosMask', ['terreno']],
  ['carimbosContainer', ['terreno']],
  // 09/12/2026: as máscaras do retângulo do mapa para o objeto que passa da borda (`player/recorteDosMoveis.ts`). Fixa.
  ['mascarasDosMoveis', []],
  // 30/12/2026: os móveis na lembrança, embaixo dos que ela vê agora (`player/vista/moveisLembrados.ts`). Fixa.
  ['moveisLembrados', []],
  ['props', ['objetos', 'decoracao']],
  ['chamasCamada', ['objetos', 'decoracao']],
  ['propImages', ['objetos', 'decoracao']],
  ['aguaSobreAsPontes', []],
  ['stairs', ['escadas']],
  ['walls', ['paredes', 'portas']],
  ['doorHints', ['portas']],
  ['doors', ['portas']],
  // OBJETO PRESO NA PAREDE (caça de 12/11/2026, N4, decisão 20, `1ed102ea`): logo acima das paredes, ainda sob a névoa.
  ['objetosNaParede', []],
  // L7 (MUR, 01/12/2026): a Muralha da batalha, sob a névoa como as paredes. Fixa.
  ['muralhasDaBatalha', []],
  ['nuvens', ['terreno']],
  // OLHAR PARA BAIXO (A VISTA DO JOGADOR, 16/12/2026): as aberturas logo abaixo dos nomes das salas, sob a névoa. Fixa.
  ['aberturasDaVista', []],
  ['roomNames', ['salas']],
  ['textLabels', ['anotacoes']],
  ['propLabels', ['objetos', 'decoracao']],
  ['lights', ['iluminacao']],
  // A VIDA (R0.3 da rotina de NPC, 15/12/2026): a gente de fundo na faixa dela, como `genteDaVida` no editor, e não
  // dentro do último avistamento. Desde o R1.3, sob a névoa: embaixo do gás, da penumbra e dos telhados.
  ['rastrosDoMapa', []],
  // 22/12/2026 (itens 32 e 20): as áreas presas às fichas e as copas das árvores.
  ['areasPresasDoMapa', []],
  ['genteDaVida', []],
  // 28/12/2026: os vagões do trem, sob a visão de agora.
  ['trensMask', []],
  ['trensDoMapa', []],
  ['copasDoMapa', ['terreno']],
  ['hazardsMask', ['salas']],
  ['hazards', ['salas']],
  ['gasPintadoMask', ['salas']],
  ['gasPintadoContainer', ['salas']],
  ['triggers', ['salas']],
  // 28/12/2026: a pedra do túnel e os carros com a passageira dentro dele, por cima do perigo e do gás, ainda sob a névoa.
  ['tunelMask', []],
  ['tunelDoTrem', []],
  // PENUMBRA (sombras da caça de 12/11/2026, `3733856b`): só escurece, DEBAIXO do nunca visto e da zona oculta.
  ['penumbra', []],
  ['fogUnknown', []],
  ['knownMask', []],
  ['fogDim', []],
  ['visionMask', []],
  ['concealed', []],
  // 31/12/2026: a névoa baixa da atmosfera, embaixo das construções e dos telhados, faixa fixa.
  ['nevoaBaixa', []],
  // CONSTRUÇÕES (12/11/2026, `dff4162e`): a torre vista sai inteira e lembrada ACIMA da névoa, como o telhado. Fixa.
  ['construcoes', []],
  ['farLights', ['iluminacao']],
  ['cidadeTelhados', ['telhados']],
  ['roofCut', ['telhados']],
  ['roofs', ['telhados']],
  ['peekedRoofs', ['telhados']],
  ['peekMask', ['telhados']],
  // 22/12/2026 (item 20): o telhado por dentro, no que a ficha não vê.
  ['tetosDeDentro', ['telhados']],
  ['portasNoTelhado', ['portas']],
  ['fogos', []],
  ['gradeDaBatalha', []],
  ['nomesDosLugares', ['salas']],
  ['marks', []],
  ['pins', ['anotacoes']],
  ['lastSeen', ['tokens']],
  // 30/12/2026: o que a erupção deixa no chão, embaixo das fichas, faixas fixas.
  ['erupcaoNoChaoMask', []],
  ['erupcaoNoChao', []],
  // 22/12/2026 (item 4): a sombra das fichas, logo embaixo delas.
  ['sombrasDasFichas', []],
  ['tokens', ['tokens']],
  // 29/12/2026: a ponte por cima de quem passa embaixo dela. Fixa: não sai de cima das fichas.
  ['relevoPontesPorCimaMask', []],
  ['relevoPontesPorCima', []],
  // 27/12/2026: as barras da jaula, por cima da ficha presa nela, faixa fixa.
  ['barrasDasJaulas', []],
  // 30/12/2026: as marcas "?" e "!" da vida, por cima de todas as fichas, faixa fixa.
  ['marcasDaVida', []],
  // 28/12/2026: a fumaça do trem, por cima das fichas que vão nele.
  ['fumacaMask', []],
  ['fumacaDosTrens', []],
  // 30/12/2026: a coluna, as pedras e o clarão do vulcão, por cima das fichas, faixas fixas.
  ['erupcaoNoArMask', []],
  ['erupcaoNoAr', []],
  ['claraoDaErupcao', []],
  // A PORTA DO VEÍCULO (26/12/2026): por cima do casco, faixa fixa.
  ['portasDosVeiculos', []],
  // FECHADURAS G3b: o selo da porta trancada acima da névoa e das fichas, faixa fixa.
  ['selosDasPortas', []],
  // BATALHA F3 (Q7): o Judge por cima das fichas e da névoa, faixa fixa.
  ['judge', []],
]

function pares(ordem: readonly EntradaDaOrdem[]): [string, string[]][] {
  return ordem.map((e) => [e.faixa, [...e.camadas]])
}

function modelo(ids: readonly CamadaId[]): ModeloDeCamadas {
  return { ordem: ids.map((id) => ({ id })) }
}

/** A lista padrão com `id` tirado e posto logo acima de `acimaDe` (ou no fundo, com null). */
function moverPara(id: CamadaId, acimaDe: CamadaId | null, base: readonly CamadaId[] = CAMADAS_PADRAO): CamadaId[] {
  const sem = base.filter((c) => c !== id)
  const onde = acimaDe === null ? 0 : sem.indexOf(acimaDe) + 1
  return [...sem.slice(0, onde), id, ...sem.slice(onde)]
}

describe('FAIXAS de hoje', () => {
  it('copiam fielmente a ordem do editor e do jogador, com a camada padrão de cada faixa', () => {
    expect(FAIXAS_EDITOR.map((f) => [f.id, [...f.camadas]])).toEqual(EDITOR_HOJE)
    expect(FAIXAS_JOGADOR.map((f) => [f.id, [...f.camadas]])).toEqual(JOGADOR_HOJE)
  })

  it('no jogador, tudo da planta fica sob a névoa e só luz de longe, telhado, porta no telhado, pílula, marca, pino, ficha e o Judge ficam por cima', () => {
    const sobre = FAIXAS_JOGADOR.filter((f) => f.zona === 'sobre-a-nevoa').map((f) => f.id)
    const semZona = FAIXAS_JOGADOR.filter((f) => f.zona === undefined).map((f) => f.id)
    // As construções (12/11/2026) também, logo abaixo dos telhados: o telhado da casa cobre o pilar de dentro dela.
    expect(sobre).toEqual(['nevoaBaixa', 'construcoes', 'farLights', 'cidadeTelhados', 'roofCut', 'roofs', 'peekedRoofs', 'peekMask', 'tetosDeDentro', 'portasNoTelhado', 'fogos', 'gradeDaBatalha', 'nomesDosLugares', 'marks', 'pins', 'lastSeen', 'erupcaoNoChaoMask', 'erupcaoNoChao', 'sombrasDasFichas', 'tokens', 'relevoPontesPorCimaMask', 'relevoPontesPorCima', 'barrasDasJaulas', 'marcasDaVida', 'fumacaMask', 'fumacaDosTrens', 'erupcaoNoArMask', 'erupcaoNoAr', 'claraoDaErupcao', 'portasDosVeiculos', 'selosDasPortas', 'judge'])
    // E nada novo de Chão (terreno, chão molhado, água) escapa da névoa.
    for (const id of ['terrenoMask', 'terrenoContainer', 'chaoMolhadoMask', 'chaoMolhadoContainer', 'aguaParadaMask', 'aguaParadaContainer', 'aguaVivaMask', 'aguaContainer']) {
      expect(FAIXAS_JOGADOR.find((f) => f.id === id)?.zona, id).toBe('sob-a-nevoa')
    }
    // A penumbra (sombras, `3733856b`) é fixa e sem zona como a névoa: só escurece, debaixo do nunca visto e da zona oculta.
    expect(semZona).toEqual(['penumbra', 'fogUnknown', 'knownMask', 'fogDim', 'visionMask', 'concealed'])
    // E o objeto preso na parede (N4) continua sob a névoa, logo acima das portas.
    expect(FAIXAS_JOGADOR.find((f) => f.id === 'objetosNaParede')?.zona).toBe('sob-a-nevoa')
  })
})

describe('ordemDeRender', () => {
  it('com o modelo padrão devolve EXATAMENTE as faixas de hoje (editor e jogador)', () => {
    expect(pares(ordemDeRender(MODELO_PADRAO, FAIXAS_EDITOR))).toEqual(EDITOR_HOJE)
    expect(pares(ordemDeRender(MODELO_PADRAO, FAIXAS_JOGADOR))).toEqual(JOGADOR_HOJE)
  })

  it('camada padrão que falta no modelo fica onde está hoje (modelo vazio = hoje)', () => {
    expect(pares(ordemDeRender({ ordem: [] }, FAIXAS_EDITOR))).toEqual(EDITOR_HOJE)
  })

  it('camada livre vazia não muda nada', () => {
    const ids = moverPara('livre_65422961', 'paredes', [...CAMADAS_PADRAO, 'livre_65422961'])
    expect(pares(ordemDeRender(modelo(ids), FAIXAS_EDITOR))).toEqual(EDITOR_HOJE)
  })

  it('camada movida vira bloco inteiro logo acima da âncora da camada abaixo; no fundo, logo acima do fundo fixo', () => {
    const ordem = pares(ordemDeRender(modelo(moverPara('tokens', null)), FAIXAS_EDITOR))
    expect(ordem.slice(0, 7)).toEqual([
      ['backgroundSprite', []],
      ['pisoDeBaixoContainer', []],
      ['mapBoundsGraphics', []],
      ['mapFrameContainer', []],
      ['areiaDoFundo', []],
      ['tokensContainer', ['tokens']],
      ['relevoBase', ['terreno']],
    ])
    expect(ordem.filter(([id]) => id !== 'tokensContainer')).toEqual(EDITOR_HOJE.filter(([id]) => id !== 'tokensContainer'))

    // Terreno acima de Escadas: as 17 faixas dele saem do meio e viram um bloco só, logo acima da escada secreta.
    const terreno = pares(ordemDeRender(modelo(moverPara('terreno', 'escadas')), FAIXAS_EDITOR)).map(([id]) => id)
    const depoisDaEscada = terreno.indexOf('secretStairsGraphics')
    expect(terreno.slice(depoisDaEscada, depoisDaEscada + 18)).toEqual(['secretStairsGraphics', 'relevoBase', 'texturas', 'pinturaSobreOChao', 'relevoChao', 'cavernaChao', 'pinturaNaCaverna', 'relevoContainer', 'trilhosDoMapa', 'cavernaRocha', 'relevoPedra', 'relevoPontes', 'bordasDoMapa', 'cidadeQuintal', 'carimbos', 'nuvensContainer', 'copasDoMapa', 'relevoPontesPorCima'])
  })

  it('na troca de duas vizinhas, a de cima na lista é a que mudou; faixa dividida (linhas, paredes) se separa', () => {
    const ids = moverPara('paredes', 'portas')
    const ordem = pares(ordemDeRender(modelo(ids), FAIXAS_EDITOR))
    const i = ordem.findIndex(([id]) => id === 'doorsGraphics')
    expect(ordem.find(([id]) => id === 'mapLinesGraphics')).toEqual(['mapLinesGraphics', ['portas']])
    expect(ordem.slice(i - 1, i + 4)).toEqual([
      ['wallsGraphics', ['portas']],
      ['doorsGraphics', ['portas']],
      ['mapLinesGraphics', ['paredes']],
      ['wallsGraphics', ['paredes']],
      ['stairsGraphics', ['escadas']],
    ])
  })

  it('camada livre com itens vira bloco logo acima da âncora da camada abaixo dela; entre Paredes e Portas, separa a faixa das paredes', () => {
    const ids = moverPara('livre_1fbcd429', 'paredes', [...CAMADAS_PADRAO, 'livre_1fbcd429'])
    const ordem = pares(ordemDeRender(modelo(ids), FAIXAS_EDITOR, [{ faixa: 'propsContainer', camada: 'livre_1fbcd429' }, { faixa: 'floorGraphics', camada: 'livre_1fbcd429' }]))
    const i = ordem.findIndex(([id]) => id === 'wallsGraphics')
    // Fatia 3: a lista manda, então Portas (acima da livre) vira bloco acima dela, com as três faixas dela.
    expect(ordem.slice(i, i + 7)).toEqual([
      ['wallsGraphics', ['paredes']],
      ['floorGraphics', ['livre_1fbcd429']],
      ['propsContainer', ['livre_1fbcd429']],
      ['mapLinesGraphics', ['portas']],
      ['wallsGraphics', ['portas']],
      ['doorsGraphics', ['portas']],
      ['stairsGraphics', ['escadas']],
    ])
  })

  it('item de outro tipo numa camada padrão no lugar fica logo acima da âncora dela', () => {
    const ordem = pares(ordemDeRender(MODELO_PADRAO, FAIXAS_EDITOR, [{ faixa: 'wallsGraphics', camada: 'tokens' }]))
    const i = ordem.findIndex(([id]) => id === 'tokensContainer')
    expect(ordem.slice(i, i + 4)).toEqual([['tokensContainer', ['tokens']], ['wallsGraphics', ['tokens']], ['relevoPontesPorCima', ['terreno']], ['barrasDasJaulas', []]])
  })

  it('par que já é nativo, de faixa fixa ou de camada inexistente é ignorado', () => {
    const extras = [
      { faixa: 'wallsGraphics', camada: 'paredes' },
      { faixa: 'gridGraphics', camada: 'tokens' },
      { faixa: 'propsContainer', camada: 'livre_f75c687b' },
      { faixa: 'naoExiste', camada: 'tokens' },
    ] as const satisfies readonly { faixa: string; camada: CamadaId }[] // `as const` só fixa os literais; o `satisfies` confere a forma

    expect(pares(ordemDeRender(MODELO_PADRAO, FAIXAS_EDITOR, extras))).toEqual(EDITOR_HOJE)
  })

  it('camada entre Objetos e Decoração separa a faixa dos móveis: cada bloco fica entre as vizinhas da lista', () => {
    // Fatia 3 (a lista manda): antes, as duas livres caíam juntas acima da faixa dividida.
    const ids: CamadaId[] = [...CAMADAS_PADRAO]
    ids.splice(ids.indexOf('objetos') + 1, 0, 'livre_1fbcd429')
    ids.splice(ids.indexOf('decoracao') + 1, 0, 'livre_1cbccf70')
    const ordem = pares(ordemDeRender(modelo(ids), FAIXAS_EDITOR, [{ faixa: 'wallsGraphics', camada: 'livre_1cbccf70' }, { faixa: 'pinsContainer', camada: 'livre_1fbcd429' }]))
    const i = ordem.findIndex(([id]) => id === 'propsContainer')
    expect(ordem.slice(i, i + 5)).toEqual([
      ['propsContainer', ['objetos']],
      ['pinsContainer', ['livre_1fbcd429']],
      ['propsContainer', ['decoracao']],
      ['wallsGraphics', ['livre_1cbccf70']],
      // A água por cima das pontes (08/12/2026): faixa fixa logo acima dos móveis, fica onde está.
      ['aguaSobreAsPontes', []],
    ])
  })

  it('sem nada entre Paredes e Portas (ou Objetos e Decoração), a faixa dividida continua junta', () => {
    const ids: CamadaId[] = [...CAMADAS_PADRAO, 'livre_1fbcd429']
    const ordem = pares(ordemDeRender(modelo(ids), FAIXAS_EDITOR, [{ faixa: 'propsContainer', camada: 'livre_1fbcd429' }]))
    expect(ordem.find(([id]) => id === 'wallsGraphics')).toEqual(['wallsGraphics', ['paredes', 'portas']])
    expect(ordem.find(([id]) => id === 'propsContainer')).toEqual(['propsContainer', ['objetos', 'decoracao']])
  })

  it('camada livre VAZIA entre Paredes e Portas e entre Objetos e Decoração não separa nada: as faixas continuam juntas', () => {
    const ids: CamadaId[] = [...CAMADAS_PADRAO]
    ids.splice(ids.indexOf('paredes') + 1, 0, 'livre_1fbcd429')
    ids.splice(ids.indexOf('objetos') + 1, 0, 'livre_1cbccf70')
    // Itens da livre_1dbcd103 só: as do meio estão vazias.
    const ordem = pares(ordemDeRender(modelo([...ids, 'livre_1dbcd103']), FAIXAS_EDITOR, [{ faixa: 'propsContainer', camada: 'livre_1dbcd103' }]))
    expect(ordem.find(([id]) => id === 'mapLinesGraphics')).toEqual(['mapLinesGraphics', ['paredes', 'portas']])
    expect(ordem.find(([id]) => id === 'wallsGraphics')).toEqual(['wallsGraphics', ['paredes', 'portas']])
    expect(ordem.find(([id]) => id === 'propsContainer')).toEqual(['propsContainer', ['objetos', 'decoracao']])
    expect(ordem.filter(([, camadas]) => camadas.includes('livre_1fbcd429') || camadas.includes('livre_1cbccf70'))).toEqual([])
  })

  it('DESEMPATE ESTÁVEL: pino em Objetos e parede em Decoração (lista padrão) ancoram na mesma faixa dos móveis; o de Objetos fica embaixo', () => {
    const extras: ParDeFaixa[] = [
      { faixa: 'wallsGraphics', camada: 'decoracao' },
      { faixa: 'pinsContainer', camada: 'objetos' },
    ]
    const ordem = pares(ordemDeRender(MODELO_PADRAO, FAIXAS_EDITOR, extras))
    const i = ordem.findIndex(([id]) => id === 'propsContainer')
    expect(ordem.slice(i, i + 4)).toEqual([
      ['propsContainer', ['objetos', 'decoracao']],
      ['pinsContainer', ['objetos']],
      ['wallsGraphics', ['decoracao']],
      ['aguaSobreAsPontes', []],
    ])
  })

  it('no jogador, reordenar só permuta dentro da zona: Tokens no fundo vai para o começo do que fica sobre a névoa', () => {
    const ordem = pares(ordemDeRender(modelo(moverPara('tokens', null)), FAIXAS_JOGADOR)).map(([id]) => id)
    const i = ordem.indexOf('concealed')
    // As construções (12/11/2026) são faixa fixa no começo do que fica sobre a névoa: não saem do lugar.
    expect(ordem.slice(i, i + 6)).toEqual(['concealed', 'nevoaBaixa', 'construcoes', 'lastSeen', 'tokens', 'farLights'])
    expect(ordem.slice(0, i)).toEqual(JOGADOR_HOJE.slice(0, i).map(([id]) => id))
  })

  it('é pura: não mexe no modelo e devolve o mesmo resultado a cada chamada', () => {
    const m = modelo(moverPara('salas', 'tokens'))
    const antes = JSON.stringify(m)
    const a = pares(ordemDeRender(m, FAIXAS_EDITOR))
    expect(pares(ordemDeRender(m, FAIXAS_EDITOR))).toEqual(a)
    expect(JSON.stringify(m)).toBe(antes)
  })
})

/** Os ids da pilha, de baixo para cima. */
function ids(ordem: readonly EntradaDaOrdem[]): string[] {
  return ordem.map((e) => e.faixa)
}

/** Posição da entrada `faixa` que tem a camada (a faixa pode aparecer duas vezes, dividida). */
function onde(ordem: readonly EntradaDaOrdem[], faixa: string, camada: CamadaId): number {
  return ordem.findIndex((e) => e.faixa === faixa && e.camadas.includes(camada))
}

describe('o piso da caverna aparece', () => {
  it('nas duas telas: por cima do chão com material, da textura e do caminho; embaixo da água, dos trilhos, das paredes, dos móveis e das fichas', () => {
    const telas = [
      { faixas: FAIXAS_EDITOR, embaixo: ['floorGraphics', 'regionsContainer', 'drawingsGraphics', 'texturas', 'terrenoDoChao'], emCima: ['chaoMolhado', 'aguaDoMapa', 'pocasDoMapa', 'relevoContainer', 'trilhosDoMapa', 'cavernaRocha', 'wallsGraphics', 'propsContainer', 'tokensContainer'] },
      { faixas: FAIXAS_JOGADOR, embaixo: ['floor', 'regions', 'drawings', 'texturasContainer', 'terrenoContainer'], emCima: ['chaoMolhadoContainer', 'aguaContainer', 'pocasContainer', 'barrancoContainer', 'trilhosContainer', 'cavernaRocha', 'walls', 'props', 'tokens'] },
    ]
    for (const { faixas, embaixo, emCima } of telas) {
      const ordem = faixas.map((f) => f.id)
      expect([...embaixo, ...emCima].filter((id) => !ordem.includes(id))).toEqual([])
      const piso = ordem.indexOf('cavernaChao')
      expect(embaixo.filter((id) => ordem.indexOf(id) > piso)).toEqual([])
      expect(emCima.filter((id) => ordem.indexOf(id) < piso)).toEqual([])
    }
  })
})

describe('as marcas do mestre no chão aparecem', () => {
  it('gatilho, território, esteira e terreno difícil: por cima de todo o chão pintado, embaixo da grade, das paredes, dos objetos e das fichas', () => {
    const ordem = FAIXAS_EDITOR.map((f) => f.id)
    for (const marca of ['areaTriggersGraphics', 'faccoesGraphics', 'conveyorsGraphics', 'terrenoDificilGraphics']) {
      for (const chao of ['texturas', 'terrenoDoChao', 'aguaDoMapa', 'relevoContainer']) expect(ordem.indexOf(marca), `${marca} acima de ${chao}`).toBeGreaterThan(ordem.indexOf(chao))
      for (const acima of ['gridGraphics', 'regionStrokesContainer', 'wallsGraphics', 'propsContainer', 'tokensContainer']) expect(ordem.indexOf(marca), `${marca} abaixo de ${acima}`).toBeLessThan(ordem.indexOf(acima))
    }
  })

  it('o jogador não ganha faixa do território, da esteira nem do terreno difícil', () => {
    expect(FAIXAS_JOGADOR.map((f) => f.id).filter((id) => /facc|conveyor|esteira|dificil/i.test(id))).toEqual([])
  })
})

describe('ordemDeRender: a lista manda, mesmo com Salas dona de faixas lá no alto', () => {
  it('Chão logo acima de Salas fica ABAIXO de paredes, portas, móveis, luzes e fichas (editor e jogador)', () => {
    const m = modelo(moverPara('chao', 'salas'))
    const editor = ordemDeRender(m, FAIXAS_EDITOR)
    const chao = onde(editor, 'floorGraphics', 'chao')
    expect(chao).toBeGreaterThan(onde(editor, 'regionsContainer', 'salas'))
    for (const faixa of ['wallsGraphics', 'doorsGraphics', 'propsContainer', 'lightsContainer', 'tokensContainer']) {
      expect(chao, faixa).toBeLessThan(ids(editor).indexOf(faixa))
    }
    // O bloco do Chão cai entre a última faixa de Salas antes de Desenhos e a primeira de Desenhos. Desde 12/11/2026
    // o bloco leva junto o terreno do chão e a água (moram em Chão), e desde 22/12 o claro da janela; o chão molhado é fixo e fica no lugar.
    expect(ids(editor).slice(chao - 2, chao + 7)).toEqual(['perigosGraphics', 'mapRasterSprite', 'floorGraphics', 'terrenoDoChao', 'aguaDoMapa', 'pocasDoMapa', 'plataformasDoMapa', 'cachoeiraDoRelevo', 'claroDasJanelas'])

    const jogador = ordemDeRender(m, FAIXAS_JOGADOR)
    const chaoJ = onde(jogador, 'floor', 'chao')
    expect(chaoJ).toBeGreaterThan(onde(jogador, 'regions', 'salas'))
    for (const faixa of ['walls', 'doors', 'props', 'lights', 'tokens']) expect(chaoJ, faixa).toBeLessThan(ids(jogador).indexOf(faixa))
  })

  it('Escadas logo acima de Salas fica abaixo de Objetos (editor e jogador)', () => {
    const m = modelo(moverPara('escadas', 'salas'))
    const editor = ordemDeRender(m, FAIXAS_EDITOR)
    expect(onde(editor, 'secretStairsGraphics', 'escadas')).toBeLessThan(onde(editor, 'propsContainer', 'objetos'))
    expect(onde(editor, 'stairsGraphics', 'escadas')).toBeGreaterThan(onde(editor, 'regionsContainer', 'salas'))
    const jogador = ordemDeRender(m, FAIXAS_JOGADOR)
    expect(onde(jogador, 'stairs', 'escadas')).toBeLessThan(onde(jogador, 'props', 'objetos'))
    expect(onde(jogador, 'stairs', 'escadas')).toBeGreaterThan(onde(jogador, 'regions', 'salas'))
  })

  it('camada livre entre Objetos e Iluminação fica entre as duas (editor e jogador)', () => {
    const m = modelo(moverPara('livre_16bcc5fe', 'decoracao', [...CAMADAS_PADRAO, 'livre_16bcc5fe']))
    const editor = ordemDeRender(m, FAIXAS_EDITOR, [{ faixa: 'floorGraphics', camada: 'livre_16bcc5fe' }, { faixa: 'wallsGraphics', camada: 'livre_16bcc5fe' }])
    const livre = editor.flatMap((e, i) => (e.camadas.includes('livre_16bcc5fe') ? [i] : []))
    expect(livre).toHaveLength(2)
    expect(Math.min(...livre)).toBeGreaterThan(onde(editor, 'propsContainer', 'objetos'))
    expect(Math.max(...livre)).toBeLessThan(onde(editor, 'lightsContainer', 'iluminacao'))

    const jogador = ordemDeRender(m, FAIXAS_JOGADOR, [{ faixa: 'floor', camada: 'livre_16bcc5fe' }, { faixa: 'walls', camada: 'livre_16bcc5fe' }])
    const livreJ = jogador.flatMap((e, i) => (e.camadas.includes('livre_16bcc5fe') ? [i] : []))
    expect(livreJ).toHaveLength(2)
    expect(Math.min(...livreJ)).toBeGreaterThan(onde(jogador, 'propImages', 'objetos'))
    expect(Math.max(...livreJ)).toBeLessThan(onde(jogador, 'lights', 'iluminacao'))
  })

  it('a faixa principal de cada camada no editor segue a lista padrão de baixo para cima', () => {
    const principais = CAMADAS_PADRAO.map((c) => faixaPrincipal(c, FAIXAS_EDITOR))
    expect(principais).toEqual(CAMADAS_PADRAO.map((c) => PRINCIPAL_EDITOR[c]))
    const alturas = principais.map((id) => FAIXAS_EDITOR.findIndex((f) => f.id === id))
    expect(alturas).toEqual([...alturas].sort((a, b) => a - b))
  })
})

/**
 * Onde o grosso dos itens de cada camada desenha no editor, ESCRITO À MÃO (a
 * propriedade abaixo não confia em `faixaPrincipal`). Objetos e Decoração
 * dividem a faixa dos móveis.
 */
const PRINCIPAL_EDITOR: Record<CamadaPadraoId, string> = {
  chao: 'mapRasterSprite',
  salas: 'regionsContainer',
  desenhos: 'drawingsGraphics',
  terreno: 'carimbos',
  paredes: 'wallsGraphics',
  portas: 'doorsGraphics',
  escadas: 'stairsGraphics',
  objetos: 'propsContainer',
  decoracao: 'propsContainer',
  iluminacao: 'lightsContainer',
  tokens: 'tokensContainer',
  anotacoes: 'pinsContainer',
  telhados: 'telhadosContainer',
}

/** Sorteio com semente (mulberry32): a mesma semente dá as mesmas listas a cada rodada. */
function sorteador(semente: number): () => number {
  let estado = semente >>> 0
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function embaralhar<T>(itens: readonly T[], sorteio: () => number): T[] {
  const copia = [...itens]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    const guardado = copia[i]
    copia[i] = copia[j]
    copia[j] = guardado
  }
  return copia
}

/** Cada par (faixa, camada) e cada faixa fixa, uma linha por par: serve para conferir que nada some nem duplica. */
function inventario(entradas: readonly { faixa: string; camadas: readonly string[] }[]): string[] {
  return entradas.flatMap((e) => (e.camadas.length === 0 ? [`${e.faixa}|`] : e.camadas.map((c) => `${e.faixa}|${c}`))).sort()
}

function inventarioDeHoje(faixas: readonly Faixa[], extras: readonly ParDeFaixa[]): string[] {
  return inventario([...faixas.map((f) => ({ faixa: f.id, camadas: f.camadas })), ...extras.map((p) => ({ faixa: p.faixa, camadas: [p.camada] }))])
}

describe('ordemDeRender: propriedade, para qualquer permutação da lista', () => {
  const LIVRES: CamadaId[] = ['livre_1fbcd429', 'livre_1cbccf70']
  const EXTRAS_EDITOR: ParDeFaixa[] = [
    { faixa: 'wallsGraphics', camada: 'livre_1fbcd429' },
    { faixa: 'floorGraphics', camada: 'livre_1fbcd429' },
    { faixa: 'propsContainer', camada: 'livre_1cbccf70' },
    { faixa: 'pinsContainer', camada: 'livre_1cbccf70' },
  ]
  const EXTRAS_JOGADOR: ParDeFaixa[] = [
    { faixa: 'walls', camada: 'livre_1fbcd429' },
    { faixa: 'tokens', camada: 'livre_1cbccf70' },
  ]
  const RODADAS = 400
  const sorteio = sorteador(20261022)
  const listas = Array.from({ length: RODADAS }, () => embaralhar([...CAMADAS_PADRAO, ...LIVRES], sorteio))

  /** Onde a camada "está" para a lista: a faixa principal (camada padrão) ou todas as entradas (livre). */
  function posicoes(ordem: readonly EntradaDaOrdem[], camada: CamadaId): number[] {
    if (ehCamadaPadrao(camada)) return [onde(ordem, PRINCIPAL_EDITOR[camada], camada)]
    return ordem.flatMap((e, i) => (e.camadas.includes(camada) ? [i] : []))
  }

  it('no editor, a ordem das faixas principais e dos blocos livres respeita a lista', () => {
    const falhas: string[] = []
    for (const lista of listas) {
      const ordem = ordemDeRender(modelo(lista), FAIXAS_EDITOR, EXTRAS_EDITOR)
      for (let i = 0; i < lista.length; i++) {
        for (let j = i + 1; j < lista.length; j++) {
          const baixo = posicoes(ordem, lista[i])
          const cima = posicoes(ordem, lista[j])
          if (Math.max(...baixo) < Math.min(...cima)) continue
          // Mesma entrada: Objetos e Decoração no lugar, juntos na faixa dos móveis.
          if (baixo.length === 1 && cima.length === 1 && baixo[0] === cima[0]) continue
          // Quem vem entre duas camadas que dividem a faixa principal não cabe entre elas: fica acima da faixa dividida.
          const dividida = ordem[Math.min(...cima)].camadas.some((c) => c !== lista[j] && lista.indexOf(c) < i)
          if (dividida) continue
          falhas.push(`${lista.join(',')}: ${lista[i]} devia ficar abaixo de ${lista[j]}`)
        }
      }
    }
    expect(falhas.slice(0, 5)).toEqual([])
  })

  it('nada some nem duplica, e no jogador nada atravessa a névoa', () => {
    const zonaDe = new Map(FAIXAS_JOGADOR.map((f) => [f.id, f.zona ?? 'nevoa']))
    const zonasDeHoje = FAIXAS_JOGADOR.map((f) => f.zona ?? 'nevoa').filter((z, i, todas) => i === 0 || todas[i - 1] !== z)
    for (const lista of listas) {
      const editor = ordemDeRender(modelo(lista), FAIXAS_EDITOR, EXTRAS_EDITOR)
      expect(inventario(editor)).toEqual(inventarioDeHoje(FAIXAS_EDITOR, EXTRAS_EDITOR))
      const jogador = ordemDeRender(modelo(lista), FAIXAS_JOGADOR, EXTRAS_JOGADOR)
      expect(inventario(jogador)).toEqual(inventarioDeHoje(FAIXAS_JOGADOR, EXTRAS_JOGADOR))
      const zonas = jogador.map((e) => zonaDe.get(e.faixa)).filter((z, i, todas) => i === 0 || todas[i - 1] !== z)
      expect(zonas).toEqual(zonasDeHoje)
    }
  })
})
