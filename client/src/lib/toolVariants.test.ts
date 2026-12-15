import { describe, expect, it } from 'vitest'
import {
  DRAWING_SHAPE_GROUP,
  OBJETO_KIND_GROUP,
  PARTE_COM_O_ATALHO_DA_ARVORE,
  PARTES_DO_MENU_DE_OBJETO,
  SALA_SHAPE_GROUP,
  clusterOptionLabel,
  clusterVariantGroups,
  drawingClusterGroups,
  readyToolVariants,
  TOOL_VARIANTS,
  toolHasVariantAxis,
  variantEcho,
  type ToolVariantGroup,
} from './toolVariants'
import { TOOL_SHORTCUTS } from './keymap'
import { DRAWING_TOOLS, TOOL_CLUSTERS } from '../components/labels'
import type { DrawingTool } from '../types/tools'

/** Toda ferramenta com variante — pronta ou não — precisa existir em
 *  `types/tools.ts` (DrawingTool), senão o catálogo referencia uma
 *  ferramenta que não existe mais na barra. */
const ALL_TOOLS: DrawingTool[] = [
  'select', 'wall', 'door', 'light', 'region', 'room', 'roomCircle', 'roomPolygon', 'roomFree',
  'stair', 'token', 'prop', 'brush', 'line', 'circle', 'ellipse', 'rect', 'polygon',
  'curve', 'text', 'measure', 'eraser', 'floor', 'mobilia',
  // Construção (12/11/2026): ferramenta própria, com o catálogo das 19 construções.
  'construcao',
]

describe('TOOL_VARIANTS', () => {
  it('só referencia ferramentas que existem em DrawingTool', () => {
    for (const key of Object.keys(TOOL_VARIANTS)) {
      expect(ALL_TOOLS).toContain(key)
    }
  })

  it('a chave do catálogo bate com o campo `tool` da própria entrada', () => {
    for (const [key, entry] of Object.entries(TOOL_VARIANTS)) {
      expect(entry?.tool).toBe(key)
    }
  })

  it('toda entrada pronta tem pelo menos 1 grupo, e todo grupo tem pelo menos 2 opções', () => {
    for (const entry of readyToolVariants()) {
      expect(entry.groups.length).toBeGreaterThan(0)
      for (const group of entry.groups) {
        expect(group.options.length).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('toda opção tem id, label, description e value não-vazios (nenhum item de menu mudo)', () => {
    for (const entry of readyToolVariants()) {
      for (const group of entry.groups) {
        for (const option of group.options) {
          expect(option.id.length).toBeGreaterThan(0)
          expect(option.label.length).toBeGreaterThan(0)
          expect(option.description.length).toBeGreaterThan(0)
          expect(option.value).not.toBeUndefined()
          expect(option.value).not.toBeNull()
        }
      }
    }
  })

  it('ids de opção são únicos dentro do mesmo grupo (senão key do React colide)', () => {
    for (const entry of readyToolVariants()) {
      for (const group of entry.groups) {
        const ids = group.options.map((o) => o.id)
        expect(new Set(ids).size).toBe(ids.length)
      }
    }
  })

  it('storeKey de cada grupo é um dos eixos confirmados (dossiê F4 + Fase 5)', () => {
    const validKeys: ToolVariantGroup['storeKey'][] = [
      'doorKind', 'wallKind', 'regionFillPattern', 'polygonSides',
      'stairSizePreset', 'drawTexture', 'brushMode', 'eraseMode',
      'floorShapeKind', 'floorOp', 'floorPolygonSides', 'floorBrushSize', 'floorCamada',
      'roomFreeKind', 'roomFreeRounded', 'mobiliaTipo', 'wallFeitio', 'wallAcabamento', 'wallMaterial',
      // Construção (12/11/2026): eixo próprio, separado do Objeto.
      'construcaoTipo',
    ]
    for (const entry of readyToolVariants()) {
      for (const group of entry.groups) {
        expect(validKeys).toContain(group.storeKey)
      }
    }
  })

  it('toda entrada indisponível documenta o pedido E o que falta, sem string vazia', () => {
    for (const entry of Object.values(TOOL_VARIANTS)) {
      if (!entry || entry.available) continue
      expect(entry.requested.length).toBeGreaterThan(0)
      expect(entry.missing.length).toBeGreaterThan(0)
    }
  })

  it('wall tem wallKind (interior/exterior), Só linhas ou Com textura, o Material e o Desenho da parede (pedra/linha)', () => {
    const entry = TOOL_VARIANTS.wall
    expect(entry?.available).toBe(true)
    if (!entry || !entry.available) throw new Error('wall deveria estar disponível')
    expect(entry.groups.map((g) => g.storeKey)).toEqual(['wallKind', 'wallAcabamento', 'wallMaterial', 'wallFeitio'])
    expect(entry.groups[0].options.map((o) => o.value)).toEqual(['exterior', 'interior'])
    // Só linhas primeiro: o padrão é a linha de sempre (regra do usuário de 07/11/2026).
    expect(entry.groups[1].options.map((o) => o.value)).toEqual(['linhas', 'textura'])
    expect(entry.groups[3].options.map((o) => o.value)).toEqual(['pedra', 'linha'])
    // As Salas e a Sala livre não oferecem a textura: as paredes delas nascem Só linhas.
    for (const tool of ['room', 'roomCircle', 'roomPolygon', 'roomFree'] as const) {
      const sala = TOOL_VARIANTS[tool]
      if (!sala || !sala.available) throw new Error(`${tool} deveria estar disponível`)
      expect(sala.groups.map((g) => g.storeKey)).not.toContain('wallAcabamento')
    }
  })

  it('door tem exatamente as 3 variantes de doorKind (normal/double/gate)', () => {
    const entry = TOOL_VARIANTS.door
    if (!entry || !entry.available) throw new Error('door deveria estar disponível')
    expect(entry.groups[0].options.map((o) => o.value)).toEqual(['normal', 'double', 'gate'])
  })

  it('region/room/roomCircle usam a MESMA lista de opções de fillPattern (mesma preferência de store)', () => {
    const region = TOOL_VARIANTS.region
    const room = TOOL_VARIANTS.room
    const roomCircle = TOOL_VARIANTS.roomCircle
    if (!region?.available || !room?.available || !roomCircle?.available) {
      throw new Error('region/room/roomCircle deveriam estar disponíveis')
    }
    expect(region.groups[0].options).toEqual(room.groups[0].options)
    expect(region.groups[0].options).toEqual(roomCircle.groups[0].options)
  })

  it('roomPolygon tem os DOIS eixos: preenchimento e lados', () => {
    const entry = TOOL_VARIANTS.roomPolygon
    if (!entry || !entry.available) throw new Error('roomPolygon deveria estar disponível')
    const storeKeys = entry.groups.map((g) => g.storeKey)
    expect(storeKeys).toContain('regionFillPattern')
    expect(storeKeys).toContain('polygonSides')
  })

  it('polygonSides do roomPolygon respeita o intervalo 3–12 do slider existente (PolygonSidesControls)', () => {
    const entry = TOOL_VARIANTS.roomPolygon
    if (!entry || !entry.available) throw new Error('roomPolygon deveria estar disponível')
    const sidesGroup = entry.groups.find((g) => g.storeKey === 'polygonSides')
    if (!sidesGroup) throw new Error('roomPolygon deveria ter grupo polygonSides')
    for (const option of sidesGroup.options) {
      expect(option.value).toBeGreaterThanOrEqual(3)
      expect(option.value).toBeLessThanOrEqual(12)
    }
  })

  it('roomFree tem os eixos Criar (sala ou parede) e Arredondar, além do preenchimento', () => {
    const entry = TOOL_VARIANTS.roomFree
    if (!entry || !entry.available) throw new Error('roomFree deveria estar disponível')
    expect(entry.groups.map((g) => g.storeKey)).toEqual(['roomFreeKind', 'roomFreeRounded', 'regionFillPattern', 'wallFeitio'])

    const criar = entry.groups.find((g) => g.storeKey === 'roomFreeKind')
    const arredondar = entry.groups.find((g) => g.storeKey === 'roomFreeRounded')
    expect(criar?.options.map((o) => o.value)).toEqual(['sala', 'parede'])
    expect(arredondar?.options.map((o) => o.value)).toEqual([false, true])
  })

  it('na Sala livre, o preenchimento fica esmaecido no modo Parede e diz por quê', () => {
    const entry = TOOL_VARIANTS.roomFree
    if (!entry || !entry.available) throw new Error('roomFree deveria estar disponível')
    const preenchimento = entry.groups.find((g) => g.storeKey === 'regionFillPattern')
    expect(preenchimento?.inativoQuando).toMatchObject({ storeKey: 'roomFreeKind', value: 'parede' })
    expect(preenchimento?.inativoQuando?.motivo.trim()).not.toBe('')
  })

  it('na Região e nas outras salas o preenchimento vale sempre', () => {
    for (const tool of ['region', 'room', 'roomCircle', 'roomPolygon'] as const) {
      const entry = TOOL_VARIANTS[tool]
      if (!entry || !entry.available) throw new Error(`${tool} deveria estar disponível`)
      const preenchimento = entry.groups.find((g) => g.storeKey === 'regionFillPattern')
      expect(preenchimento).toBeDefined()
      expect(preenchimento?.inativoQuando).toBeUndefined()
    }
  })

  it('line está marcada como indisponível (Linha/Curva é escolha de Forma no botão Desenho, sem eixo próprio)', () => {
    const entry = TOOL_VARIANTS.line
    expect(entry?.available).toBe(false)
  })

  it('readyToolVariants() não inclui nenhuma entrada indisponível', () => {
    for (const entry of readyToolVariants()) {
      expect(entry.available).toBe(true)
    }
  })

  it('stair tem exatamente os 3 presets de tamanho (small/medium/large)', () => {
    const entry = TOOL_VARIANTS.stair
    if (!entry || !entry.available) throw new Error('stair deveria estar disponível (Fase 5)')
    expect(entry.groups).toHaveLength(1)
    expect(entry.groups[0].options.map((o) => o.value)).toEqual(['small', 'medium', 'large'])
  })

  it('brush tem o Modo (traço livre/balde) e as 3 texturas de traço (pen/pencil/marker)', () => {
    const entry = TOOL_VARIANTS.brush
    if (!entry || !entry.available) throw new Error('brush deveria estar disponível (Fase 5)')
    expect(entry.groups).toHaveLength(2)
    expect(entry.groups[0].options.map((o) => o.value)).toEqual(['traco', 'balde'])
    expect(entry.groups[1].options.map((o) => o.value)).toEqual(['pen', 'pencil', 'marker'])
  })

  it('eraser tem exatamente os 2 modos (objeto/parte)', () => {
    const entry = TOOL_VARIANTS.eraser
    if (!entry || !entry.available) throw new Error('eraser deveria estar disponível (Fase 5)')
    expect(entry.groups).toHaveLength(1)
    expect(entry.groups[0].options.map((o) => o.value)).toEqual(['objeto', 'parte'])
  })

  it('Objetos oferece os 11 móveis, as 9 peças novas da MT4, as 5 da MT5, o Fogo e as 14 peças de 28 e 29/10 na ordem do catálogo (o balde depois do Barril, pratos depois das mesas, sofá e poltrona depois da Cadeira, a cozinha depois do Armário, lareira e oficina depois do Fogo, troncos e feno no fim), com o nome que o mestre lê', () => {
    const entry = TOOL_VARIANTS.mobilia
    if (!entry || !entry.available) throw new Error('mobilia deveria estar disponível')
    expect(entry.groups).toHaveLength(1)
    const [grupo] = entry.groups
    expect(grupo.storeKey).toBe('mobiliaTipo')
    expect(grupo.label).toBe('Objeto')
    // CONSTRUÇÕES (12/11/2026, decisão do mestre, `14fef595`): as 19 construções (poço, chafariz, barraca, arco do
    // portão, cata-vento, moinho, pilar, estátua, mausoléu, antena, anjo de pedra, tenda de adivinha, galinheiro, os
    // três blocos de inscrições, tenda e as duas torres) saíram do Objeto para a ferramenta Construção, na mesma
    // ordem do catálogo. Ponte, píer, palco e ringue ficam (anda-se em cima deles). 176 - 19 = 157. E os objetos de
    // 14/11/2026 no fim, na ordem da lista do dia: os seis do castelo (lote L01), os cinco do resto do castelo (lote
    // L02), os quatro do cerco e defesa (lote L03), os dezoito dos lotes L04, L05 e L06 (o fim do cerco e a base militar),
    // os oito do mar e piratas (lote L07), os seis do resto do mar e piratas (lote L08), os seis da taverna e festa (lote
    // L09), os seis do resto da taverna e festa (lote L10), os seis do descanso e brincadeira (lote L11), os seis do resto
    // do descanso e brincadeira (lote L12), os seis do torneio e da cidade (lote L13), os cinco do resto da cidade e vila
    // (lote L14) e a ponte levadiça do L02 (o item 81 da lista). 157 + 83 = 240. O muro de fogo (15/11/2026) entra
    // logo depois do Fogo, na conta da fogueira (`pecasNovas.ts`): 241. E as 12 peças do banheiro moderno (15/11/2026)
    // no fim, o lote A e o lote B: 253. E as 22 das referências (16/11/2026) depois delas, o lote L1 e o lote L2: 275.
    // A natureza com carimbo (pedras e rochas, toco de árvore e árvore seca) saiu para o Carimbo na Fase 6
    // (16/11/2026, `lib/naturezaNoCarimbo.ts`): 272. E a sebe, quando a "Sebe aparada" do carimbo ficou pronta: 271.
    // E a caixa quebrada (16/11/2026), logo depois do barril quebrado: 272. E a estátua de cavalo (21/11/2026), com e
    // sem o pedestal, no fim: 274.
    expect(grupo.options.map((o) => o.value)).toEqual([
      'barril', 'balde', 'caixa', 'bau', 'catre', 'mesa', 'mesaQuadrada', 'mesaRedonda', 'pratos', 'cadeira', 'sofa', 'poltrona', 'cerca', 'jardineira',
      'armario', 'fogao', 'geladeira', 'pia', 'privada', 'aparador', 'balcao', 'fogueira', 'fogo', 'muroDeFogo', 'lareira', 'fornalha', 'bigorna', 'tapete', 'tapeteLongo', 'pintura',
      'lapide', 'cova', 'caixao', 'caixaoAberto', 'vaso', 'lampiao', 'quadroDeAvisos', 'ponte', 'carroca', 'placaDeSeta', 'troncos', 'feno',
      'cataVentoBrinquedo',
      'destrocosDeMadeira', 'sucataChapas', 'sucataEngrenagens', 'sucataTambores', 'campinho',
      'bonecoDeTreino', 'altar', 'estanteDeLivros', 'sacosDeGrao', 'bancoDePraca', 'escombrosDePedra', 'canhao',
      'guardaRoupa', 'caldeirao', 'fornoDePao', 'prateleiraDeDeposito', 'alvoDeArcoEFlecha',
      'bancaDeFrutas', 'toldoListrado', 'bancadaDeFerramentas', 'pedraDeAmolar', 'suporteDeArmas', 'espantalho', 'cocho', 'ossos',
      'escrivaninha', 'criadoMudo', 'camaDeCasal', 'berco', 'banqueta', 'biombo', 'piano', 'candelabroDeChao',
      'banheira', 'tinaDeMadeira', 'lavatorioComJarro', 'prateleiraDePotes', 'mesaDeCorte', 'ganchoComCarne',
      'pilhaDeCaixas', 'barrisDeitados', 'tonelDeAdega', 'anforasDeBarro', 'cestoDeVime', 'cofre',
      'varalDeRoupa', 'horta', 'canteiroDeFlores', 'muroBaixoDePedra', 'carrinhoDeMao', 'placaDeLoja',
      'cruzDeMadeira', 'cercaDeFerro', 'paCravada', 'velasEOferendas',
      'balancaDeMercador', 'gaiolaComAves', 'rolosDeTecido', 'palcoDeBardo', 'barrilDePeixe',
      'fole', 'manequimComArmadura', 'pilhaDeLingotes', 'serra', 'colmeia', 'arado', 'tocoComMachado', 'plantacaoEmFileiras',
      'carrocaQuebrada', 'barrilQuebrado', 'caixaQuebrada', 'vigaCaida', 'armaduraEnferrujada', 'mesaDeJogo', 'ringueDeLuta', 'balanco', 'mesaDeSinuca',
      'ancora', 'cordasEnroladas', 'timao', 'bote', 'redeDePesca', 'pier', 'caixoteDePeixe', 'armaduraDespedacada', 'armadura',
      'braseiro', 'celaComGrade', 'corrente', 'armadilhaDeEspinhos', 'circuloMagico',
      'potroDeTortura', 'damaDeFerro', 'troncoDePrisioneiro', 'gaiolaSuspensa', 'cadeiraDeInterrogatorio', 'mesaDeInstrumentos', 'sangueNoChao',
      'estanteDePocoes', 'bolaDeCristal', 'pedestalComLivro',
      'barraDeOuro', 'monteDeOuro', 'moedaDeOuro', 'monteDeMoedasDeOuro', 'diamante', 'monteDeDiamantes', 'joia', 'monteDeJoias',
      'teiaDeAranha', 'tochaDeParede', 'tochaDePe', 'cranio',
      'tronoReal', 'camaDeDossel', 'estandarteDePe', 'tapecariaDeParede', 'lustreDeVelas', 'panoplia',
      'mesaDeBanquete', 'bancosDeCapela', 'mesaDeGuerra', 'poleiroDeFalcao', 'aljavasEFlechas',
      'catapulta', 'balista', 'arieteComTeto', 'escadaDeCerco',
      'cavaloDeFrisa', 'pilhaDeBalasDeCanhao', 'tachoDeOleoQuente', 'sacosDeAreia', 'caixasDeMunicao', 'ouricoAntitanque',
      'arameFarpado', 'barreiraDeConcreto', 'cancelaListrada', 'beliche', 'armarioDeFerro', 'radioDeCampanha',
      'holofote', 'redeDeCamuflagem', 'metralhadoraNoTripe', 'paletesDeMadeira', 'gerador', 'mastroComBandeira',
      'caracolTelefone', 'caracolTelefoneCamera', 'caracolTelefoneDourado', 'cartazDeProcurado', 'frutaDeEspirais', 'bandeiraPirata',
      'mesaDeNavegacao', 'laranjeiraEmCanteiro',
      'pratoDeCarne', 'pranchaDoNavio', 'esqueletoDePeixe', 'navioNaGarrafa', 'conchaMagica', 'lanternaDePedra',
      'balcaoDeTaverna', 'alvoDeDardos', 'mesaDeQuedaDeBraco', 'varalDeBandeirinhas', 'varalDeLanternas', 'mastroDeFitas',
      'caixaDeFogosDeArtificio', 'barracaDeJogosDaFeira', 'barracaDeEspetinho', 'churrasqueira', 'harpa', 'tambores',
      'redeDeDormir', 'guardaSolComEspreguicadeira', 'toalhaDePiquenique', 'xadrezDeJardim', 'bolicheDeGrama', 'gangorra',
      'escorregador', 'aquario', 'ofuro', 'telescopio', 'globoTerrestre', 'pebolim',
      'arquibancadaDeTorneio', 'licaDeJusta', 'posteDeAmarrarCavalos', 'bueiro', 'relogioDeSol', 'sinoNoSuporte',
      'tearDePedal', 'rocaDeFiar', 'lagarDeUva', 'moDePedra', 'liteira',
      'ponteLevadica',
      'vasoSanitarioModerno', 'bide', 'boxDeChuveiro', 'banheiraModerna', 'gabineteDeBanheiro', 'armarioDeBanheiro',
      'toalheiro', 'cestoDeRoupa', 'prateleiraDeFrascos', 'lixeiraDePedal', 'tapeteDeBanheiro', 'portaPapel',
      'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica', 'esterilizador', 'luminariaArticulada',
      'bandejaDeInstrumentos', 'mesaDeLaboratorio', 'panelasEBacias', 'cadeiraGiratoria', 'maquinaDeEscrever',
      'elevadorAntigo', 'alcapao', 'deckDeMadeira', 'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'tumuloDePedra',
      'carroAntigo', 'prateleiraDeToalhas', 'cadeiraDeEspaldarAlto', 'centroDeMesa', 'lapideTorta',
      'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal',
      // A leva de 24/11/2026 (docs/design/objetos-24-11/LISTA.md): os 74 objetos, no fim.
      'cadeiraDeFerro', 'mesaDeFerro', 'catreDeFerro', 'esteiraDePalha', 'baldeDeDejetos', 'grilhoesDeParede',
      'bolaDeFerroComCorrente', 'latrinaDeCela', 'bancoDePedra', 'mesaDoCarcereiro', 'quadroDeChaves', 'jaulaDeChao',
      'raloDeMasmorra', 'bauDeFerro', 'tabuaDePregos', 'cepoDoCarrasco', 'posteDeAcoite', 'gradeDeCorredor',
      'corpoAmortalhado', 'pranchaDeTortura', 'braseiroComFerros', 'rodaDeTortura', 'guilhotina', 'pertencesConfiscados',
      'guinchoDeCorrente', 'pilarComBraseiro', 'lanternaGradeada', 'globoDeLuzRubra', 'seloDeOrbitas', 'sarcofagoEntreaberto',
      'sarcofagoDeBronze', 'caixaoDeFerro', 'lajeTumular', 'nichoFunerario', 'colunaLisa', 'pilastraQuadrada',
      'urnaFuneraria', 'sarcofagoDeCristais', 'relicarioDeCristal', 'lajeTumularAcesa', 'pedestalComCristal', 'arandelaDeCristal',
      'braseiroDeChamaFria', 'ossario', 'seloDeCristal', 'muroEmRuina', 'pedestalEntalhado', 'colunaComGlifos',
      'estelaMaia', 'cabecaColossal', 'idoloDourado', 'catreDesarrumado', 'camaDeCaixotes', 'mesaDeCaixote',
      'cadeiraRemendada', 'bancoCorrido', 'cortinaDePassagem', 'trouxaDeRoupa', 'vasoComPiaDeAco', 'mesinhaDeCela',
      'mesaDePatio', 'chuveiroColetivo', 'armarioDeVestiario', 'cadeiraDePlastico', 'maquinaDeLavar', 'leitoHospitalar',
      'mesaComComputador', 'cercaDeAlambrado', 'balaustradaDeCamarote', 'pocoDeSangue', 'velaNoPires', 'salamandra',
      'monteDeEntulho', 'camaDeTrapos',
      // O plano de arte por tema de 28/11/2026.
      'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular', 'pecaDeXadrez',
      // A onda 2 (L04 a L06).
      'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio', 'cano', 'saidaDeEsgoto', 'comporta', 'fonteDeParede',
      // A onda 3 (L07).
      'rodaDeCarroca', 'bancoDeTronco', 'casinhaDeCachorro', 'bonecoDeNeve', 'treno',
      'portalMagico', 'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
      // A onda 4 (L10).
      'engrenagem', 'relogioDePe', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'esferaArmilar', 'painelDeValvulas',
      // L11.
      'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
      // L12 (a esfinge é construção).
      'colunaEgipcia', 'barracaDeEspeciarias', 'ossadaGigante',
      // As alavancas (07/12/2026).
      'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
      // O esgoto (08/12/2026).
      'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
      // A leva de 14/12/2026 (o torreão com canhão é construção).
      'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'tamborQuimico',
      'vigaTrelicada', 'guardaCorpoDeAco', 'respiroBlindado', 'guindasteDeTorre', 'canhaoColossal',
      'canhaoColossalDeFrente', 'canhaoDeCasamata', 'canhaoDeMuralha', 'torretaEmDomo', 'parapeitoComAmeias',
      'lanceDeDegraus', 'frontaoDeTemplo', 'predioDeJanelas', 'estufaDeVidro',
      // A leva de 15/12/2026.
      'bombaDePistao', 'cadinhoDeFundicao', 'colunaDeDescarga', 'cubaDeComposto', 'destiladorIndustrial',
      'dinamoGigante', 'escadaDeMarinheiro', 'quadroDeDisjuntores', 'rodaDeEmpurrar', 'ventiladorGigante',
      'canhaoAntiaereo', 'canhaoDeJato', 'canhaoLongo', 'canhaoOrgao', 'cupulaBlindada', 'morteiroDeCerco',
      'prateleiraDeCanos', 'bussolaDeAmpulheta', 'bussolaDeEsfera', 'bussolaDePedestal', 'estanteDeBussolas',
      'mesaDeCalibragem', 'mastroDeSinais', 'relogioEmblema', 'sobradoDeArdosia', 'tanqueDeVidro',
    ])
    // E a pintura de parede (28/11/2026), logo depois do tapete longo: 390. E as quatro alavancas (07/12/2026): 394.
    // E os cinco do esgoto (08/12/2026): 399. E os 20 da leva de 14/12/2026: 419. E os 26 da de 15/12/2026: 445.
    expect(grupo.options).toHaveLength(445)
    expect(grupo.options.map((o) => o.label)).toEqual([
      'Barril', 'Balde de água', 'Caixa', 'Baú', 'Cama', 'Mesa', 'Mesa quadrada', 'Mesa redonda', 'Pratos', 'Cadeira', 'Sofá', 'Poltrona', 'Cerca', 'Jardineira',
      'Armário de cozinha', 'Fogão', 'Geladeira', 'Pia', 'Privada', 'Aparador', 'Balcão', 'Fogueira', 'Fogo', 'Muro de fogo', 'Lareira', 'Fornalha de ferreiro', 'Bigorna', 'Tapete', 'Tapete longo', 'Pintura',
      'Lápide', 'Cova', 'Caixão', 'Caixão aberto', 'Vaso de planta', 'Lampião', 'Quadro de avisos', 'Ponte', 'Carroça', 'Placa de seta', 'Troncos', 'Feno',
      'Cata-vento de brinquedo',
      'Destroços de madeira', 'Sucata de metal: chapas', 'Sucata de metal: engrenagens', 'Sucata de metal: tambores', 'Campinho de futebol',
      'Boneco de treino', 'Altar', 'Estante de livros', 'Sacos de grão', 'Banco de praça', 'Escombros de pedra', 'Canhão',
      'Guarda-roupa', 'Caldeirão', 'Forno de pão', 'Prateleira de depósito', 'Alvo de arco e flecha',
      'Banca de frutas', 'Toldo listrado', 'Bancada de ferramentas', 'Pedra de amolar', 'Suporte de armas', 'Espantalho', 'Cocho', 'Ossos',
      'Escrivaninha', 'Criado-mudo com vela', 'Cama de casal', 'Berço', 'Banqueta', 'Biombo', 'Piano', 'Candelabro de chão',
      'Banheira', 'Tina de madeira', 'Lavatório com jarro', 'Prateleira de potes', 'Mesa de corte', 'Gancho com carne pendurada',
      'Pilha de caixas', 'Barris deitados', 'Tonel de adega', 'Ânforas de barro', 'Cesto de vime', 'Cofre',
      'Varal de roupa', 'Horta', 'Canteiro de flores', 'Muro baixo de pedra', 'Carrinho de mão', 'Placa de loja pendurada',
      'Cruz de madeira', 'Cerca de ferro', 'Pá cravada na terra', 'Velas e oferendas',
      'Balança de mercador', 'Gaiola com aves', 'Rolos de tecido', 'Palco de bardo', 'Barril de peixe',
      'Fole', 'Manequim com armadura', 'Pilha de lingotes', 'Serra', 'Colmeia', 'Arado', 'Toco com machado cravado', 'Plantação em fileiras',
      'Carroça quebrada', 'Barril quebrado', 'Caixa quebrada', 'Viga caída', 'Armadura enferrujada', 'Mesa de jogo', 'Ringue de luta', 'Balanço', 'Mesa de sinuca',
      'Âncora', 'Cordas enroladas', 'Timão', 'Bote', 'Rede de pesca', 'Píer', 'Caixote de peixe', 'Armadura despedaçada', 'Armadura',
      'Braseiro', 'Cela com grade', 'Corrente', 'Armadilha de espinhos', 'Círculo mágico',
      'Potro de tortura', 'Dama de ferro', 'Tronco de prisioneiro', 'Gaiola suspensa', 'Cadeira de interrogatório', 'Mesa de instrumentos de tortura', 'Sangue no chão',
      'Estante de poções', 'Bola de cristal', 'Pedestal com livro aberto',
      'Barra de ouro', 'Monte de ouro', 'Moeda de ouro', 'Monte de moedas de ouro', 'Diamante', 'Monte de diamantes', 'Joia', 'Monte de joias',
      'Teia de aranha', 'Tocha de parede', 'Tocha de pé', 'Crânio',
      'Trono', 'Cama de dossel', 'Estandarte de pé', 'Tapeçaria de parede', 'Lustre de velas', 'Panóplia',
      'Mesa de banquete posta', 'Bancos de capela', 'Mesa de guerra', 'Poleiro de falcão', 'Aljavas e feixes de flechas',
      'Catapulta', 'Balista', 'Aríete com teto', 'Escada de cerco',
      'Cavalo de frisa', 'Pilha de balas de canhão', 'Tacho de óleo quente', 'Sacos de areia', 'Caixas de munição', 'Ouriço antitanque',
      'Arame farpado em rolo', 'Barreira de concreto', 'Cancela listrada', 'Beliche', 'Armário de ferro', 'Rádio de campanha',
      'Holofote', 'Rede de camuflagem', 'Metralhadora no tripé', 'Paletes de madeira', 'Gerador', 'Mastro com bandeira',
      'Caracol-telefone', 'Caracol-câmera', 'Caracol-telefone dourado', 'Cartaz de procurado', 'Fruta de espirais', 'Bandeira pirata',
      'Mesa de navegação', 'Laranjeira em canteiro',
      'Prato de carne no osso', 'Prancha do navio', 'Esqueleto de peixe gigante', 'Navio na garrafa', 'Concha mágica', 'Lanterna de pedra japonesa',
      'Balcão de taverna', 'Alvo de dardos', 'Mesa de queda de braço', 'Varal de bandeirinhas', 'Varal de lanternas', 'Mastro de fitas',
      'Caixa de fogos de artifício', 'Barraca de jogos da feira', 'Barraca de comida com fogareiro', 'Churrasqueira', 'Harpa', 'Tambores',
      'Rede de dormir', 'Guarda-sol com espreguiçadeira', 'Toalha de piquenique', 'Xadrez gigante de jardim', 'Boliche de grama', 'Gangorra',
      'Escorregador', 'Aquário', 'Ofurô', 'Telescópio', 'Globo terrestre', 'Pebolim',
      'Arquibancada de torneio', 'Liça de justa', 'Poste de amarrar cavalos', 'Bueiro', 'Relógio de sol', 'Sino no suporte',
      'Tear', 'Roca de fiar', 'Lagar', 'Mó de pedra', 'Liteira',
      'Ponte levadiça',
      'Vaso sanitário moderno', 'Bidê', 'Box de chuveiro', 'Banheira moderna', 'Gabinete de banheiro', 'Armário de banheiro',
      'Toalheiro', 'Cesto de roupa', 'Prateleira de frascos', 'Lixeira de pedal', 'Tapete de banheiro', 'Suporte de papel',
      'Mesa de autópsia', 'Maca com lençol', 'Câmara frigorífica', 'Esterilizador', 'Luminária articulada',
      'Bandeja de instrumentos', 'Mesa de laboratório', 'Panelas e bacias', 'Cadeira giratória', 'Máquina de escrever',
      'Elevador antigo', 'Alçapão', 'Deck de madeira', 'Coluna quebrada', 'Altar redondo', 'Laje de sacrifício', 'Túmulo de pedra',
      'Carro antigo', 'Prateleira de toalhas', 'Cadeira de espaldar alto', 'Centro de mesa', 'Lápide torta',
      'Estátua de cavalo', 'Estátua de cavalo sem pedestal',
      'Cadeira de ferro', 'Mesa de ferro', 'Catre de ferro', 'Esteira de palha', 'Balde de dejetos', 'Grilhões de parede',
      'Bola de ferro com corrente', 'Latrina de cela', 'Banco de pedra', 'Mesa do carcereiro', 'Quadro de chaves', 'Jaula de chão',
      'Ralo de masmorra', 'Baú de ferro', 'Tábua de pregos', 'Cepo do carrasco', 'Poste de açoite', 'Grade de corredor',
      'Corpo amortalhado', 'Prancha de tortura', 'Braseiro com ferros de marcar', 'Roda de tortura', 'Guilhotina', 'Pertences confiscados',
      'Guincho de corrente', 'Pilar com braseiro', 'Lanterna gradeada de parede', 'Globo de luz rubra', 'Selo de órbitas', 'Sarcófago entreaberto',
      'Sarcófago de bronze', 'Caixão de ferro', 'Laje tumular', 'Nicho funerário', 'Coluna lisa', 'Pilastra quadrada',
      'Urna funerária', 'Sarcófago de cristais', 'Relicário de cristal', 'Laje tumular acesa', 'Pedestal com cristal', 'Arandela de cristal',
      'Braseiro de chama fria', 'Ossário', 'Selo de cristal', 'Muro em ruína', 'Pedestal entalhado', 'Coluna com glifos',
      'Estela entalhada', 'Cabeça colossal', 'Ídolo dourado', 'Catre desarrumado', 'Cama de caixotes', 'Mesa de caixote',
      'Cadeira remendada', 'Banco corrido', 'Cortina de passagem', 'Trouxa de roupa', 'Vaso com pia de aço', 'Mesinha de cela',
      'Mesa de pátio', 'Chuveiro coletivo', 'Armário de vestiário', 'Cadeira de plástico', 'Máquina de lavar', 'Leito hospitalar',
      'Mesa com computador', 'Cerca de alambrado', 'Balaustrada de camarote', 'Poço de sangue', 'Vela no pires', 'Fogareiro de ferro',
      'Monte de entulho', 'Cama de trapos',
      'Placa de pressão', 'Escada de mão', 'Corrente pendurada', 'Portão de jaula', 'Lâmina pendular', 'Peça de xadrez gigante',
      'Carrinho de mina', 'Trilho de mina', 'Escora de mina', 'Pilha de minério', 'Cano', 'Saída de esgoto', 'Comporta', 'Fonte de parede',
      'Roda de carroça', 'Banco de tronco', 'Casinha de cachorro', 'Boneco de neve', 'Trenó',
      'Portal mágico', 'Respiradouro vulcânico', 'Estaca com crânio', 'Pilar de ossos',
      'Engrenagem', 'Relógio de pé', 'Caldeira a vapor', 'Autômato', 'Mostrador de relógio', 'Esfera armilar', 'Painel de válvulas',
      'Poste de luz', 'Semáforo', 'Hidrante', 'Placa de trânsito', 'Lixeira de rua', 'Carro moderno', 'Cone de trânsito', 'Ponto de ônibus',
      'Coluna egípcia', 'Banca de especiarias', 'Ossada gigante',
      'Alavanca de parede', 'Alavanca de chão', 'Painel de alavancas', 'Manivela de válvula',
      'Fungos pequenos', 'Fungos médios', 'Fungos grandes', 'Degraus para o canal', 'Cisterna',
      'Tubulão', 'Tubulão em pé', 'Feixe de canos', 'Chaminé industrial', 'Caldeira colossal', 'Tambor químico',
      'Viga treliçada', 'Guarda-corpo de aço', 'Respiro blindado', 'Guindaste de torre', 'Canhão colossal',
      'Canhão colossal visto de frente', 'Canhão de casamata', 'Canhão de muralha', 'Torreta em domo',
      'Parapeito com ameias', 'Lance de degraus', 'Frontão de templo', 'Prédio de janelinhas', 'Estufa de vidro',
      'Bomba de pistão', 'Cadinho de fundição', 'Coluna de descarga', 'Cuba de composto', 'Destilador industrial',
      'Dínamo gigante', 'Escada de marinheiro', 'Quadro de disjuntores', 'Roda de empurrar', 'Ventilador gigante',
      'Canhão antiaéreo', 'Canhão de jato', 'Canhão longo', 'Canhão órgão', 'Cúpula blindada', 'Morteiro de cerco',
      'Prateleira de canos de canhão', 'Bússola de ampulheta', 'Bússola de esfera', 'Bússola de pedestal',
      'Estante de bússolas', 'Mesa de calibragem', 'Mastro de sinais', 'Relógio de fachada',
      'Sobrado de telhado de ardósia', 'Tanque de vidro',
    ])
    expect(grupo.options.find((o) => o.value === 'catre')?.description).toBe('Clique no mapa para pôr uma cama.')
    const novas = ['mesaQuadrada', 'mesaRedonda', 'lapide', 'vaso', 'lampiao', 'quadroDeAvisos', 'carroca']
    expect(novas.map((v) => grupo.options.find((o) => o.value === v)?.description)).toEqual([
      'Clique no mapa para pôr uma mesa quadrada.',
      'Clique no mapa para pôr uma mesa redonda.',
      'Clique no mapa para pôr uma lápide.',
      'Clique no mapa para pôr um vaso de planta.',
      'Clique no mapa para pôr um lampião.',
      'Clique no mapa para pôr um quadro de avisos.',
      'Clique no mapa para pôr uma carroça.',
    ])
    // A sebe da MT5 foi para o Carimbo na Fase 6 (a "Sebe aparada"): fora do menu, sem frase.
    expect(grupo.options.some((o) => o.value === 'sebe')).toBe(false)
    const mt5 = ['jardineira', 'tapeteLongo', 'placaDeSeta']
    expect(mt5.map((v) => grupo.options.find((o) => o.value === v)?.description)).toEqual([
      'Clique no mapa para pôr uma jardineira.',
      'Clique no mapa para pôr um tapete longo.',
      'Clique no mapa para pôr uma placa de seta.',
    ])
    // O poço, a barraca e o arco do portão continuam com a mesma frase, agora na ferramenta Construção.
    const construcao = TOOL_VARIANTS.construcao
    if (!construcao || !construcao.available) throw new Error('construcao deveria estar disponível')
    const [daConstrucao] = construcao.groups
    expect(['poco', 'barraca', 'arcoDoPortao'].map((v) => daConstrucao.options.find((o) => o.value === v)?.description)).toEqual([
      'Clique no mapa para pôr um poço.',
      'Clique no mapa para pôr uma barraca de feira.',
      'Clique no mapa para pôr um arco do portão.',
    ])
    expect(grupo.options.some((o) => ['poco', 'barraca', 'arcoDoPortao'].includes(String(o.value)))).toBe(false)
    expect(grupo.options.find((o) => o.value === 'fogo')?.description).toBe('Clique no mapa para pôr um fogo.')
  })

  it('o menu do Objeto se divide nas 24 partes da ficha (Sala e quarto 34, Cozinha 12, Banheiro 20, Armazenagem 12, Rua e jardim 21, Cemitério 20, Feira 12, Oficina 39, Fazenda 10, Destroços e sucata 15, Esporte e lazer 9, Porto e navio 13, Templo e masmorra 60, Sala de tortura 17, Magia e alquimia 6, Necrotério e laboratório 12, Tesouro 8, Castelo 14, Cerco e defesa 20, Base militar 16, Mar e piratas 14, Taverna e festa 13, Descanso e brincadeira 15, Cidade e vila 33; grupo vazio não aparece) e todo tipo do catálogo cai em exatamente uma', () => {
    const entry = TOOL_VARIANTS.mobilia
    if (!entry || !entry.available) throw new Error('mobilia deveria estar disponível')
    const catalogo = entry.groups[0].options.map((o) => o.value)
    // CONSTRUÇÕES (12/11/2026): as 19 construções saíram das partes do Objeto (Rua e jardim -8, Cemitério -2,
    // Feira -2, Fazenda -3, Templo e masmorra -4) para as 4 partes da ferramenta Construção; nenhuma parte esvazia.
    // O muro de fogo (15/11/2026) entra em Rua e jardim, junto do Fogo (`gruposDoObjeto.ts`): 18 + 1. O banheiro
    // moderno (15/11/2026) separa a Cozinha e banheiro em duas: a Cozinha fica com 11 e o Banheiro leva a privada, a
    // banheira, a tina e o lavatório (4) mais as 12 peças novas. As referências (16/11/2026): o lote L1 inteiro no grupo
    // novo, o Necrotério e laboratório (10), e o lote L2 espalhado: Sala e quarto +2 (a cadeira de espaldar alto e o
    // centro de mesa), Banheiro +1 (a prateleira de toalhas), Rua e jardim +1 (o deck), Cemitério +2 (o túmulo e a lápide
    // torta), Templo e masmorra +4 (o alçapão, a coluna quebrada, o altar redondo e a laje) e Cidade e vila +2 (o
    // elevador e o carro). A Fase 6 (16/11/2026) levou a natureza com carimbo para o Carimbo: Rua e jardim -3 (as
    // pedras, o toco e, com a "Sebe aparada", a sebe) e Cemitério -1 (a árvore seca).
    expect(PARTES_DO_MENU_DE_OBJETO.map((p) => [p.titulo, p.tipos.length])).toEqual([
      ['Sala e quarto', 34],
      ['Cozinha', 12],
      ['Banheiro', 20],
      ['Armazenagem', 12],
      ['Rua e jardim', 21],
      ['Cemitério', 20],
      ['Feira', 12],
      ['Oficina', 39],
      ['Fazenda', 10],
      ['Destroços e sucata', 15],
      ['Esporte e lazer', 9],
      ['Porto e navio', 13],
      ['Templo e masmorra', 60],
      ['Sala de tortura', 17],
      ['Magia e alquimia', 6],
      ['Necrotério e laboratório', 12],
      ['Tesouro', 8],
      ['Castelo', 14],
      ['Cerco e defesa', 20],
      ['Base militar', 16],
      ['Mar e piratas', 14],
      ['Taverna e festa', 13],
      ['Descanso e brincadeira', 15],
      ['Cidade e vila', 33],
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Cemitério')?.tipos).toEqual([
      'lapide', 'cova', 'caixao', 'caixaoAberto',
      'cruzDeMadeira', 'cercaDeFerro', 'paCravada', 'velasEOferendas',
      'tumuloDePedra', 'lapideTorta',
      // A leva de 24/11/2026.
      'sarcofagoEntreaberto', 'sarcofagoDeBronze', 'caixaoDeFerro', 'lajeTumular', 'nichoFunerario', 'urnaFuneraria',
      'sarcofagoDeCristais', 'relicarioDeCristal', 'lajeTumularAcesa', 'ossario',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Destroços e sucata')?.tipos).toEqual([
      'destrocosDeMadeira', 'sucataChapas', 'sucataEngrenagens', 'sucataTambores', 'escombrosDePedra', 'ossos',
      'carrocaQuebrada', 'barrilQuebrado', 'caixaQuebrada', 'vigaCaida', 'armaduraEnferrujada', 'armaduraDespedacada', 'cranio',
      // A leva de 24/11/2026.
      'monteDeEntulho',
      // A onda 4 (L12).
      'ossadaGigante',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Esporte e lazer')?.tipos).toEqual([
      'campinho', 'bonecoDeTreino', 'alvoDeArcoEFlecha',
      'mesaDeJogo', 'ringueDeLuta', 'balanco', 'mesaDeSinuca',
      // A leva de 24/11/2026.
      'armarioDeVestiario', 'balaustradaDeCamarote',
    ])
    // Os dois grupos novos de 11/11/2026 e o objeto novo de cada grupo antigo, no fim do grupo dele: os do
    // lote 1 e, depois deles, os do lote 2, os do lote 3, os do lote 4 (todos de Sala e quarto), os do lote 5
    // (de Cozinha e banheiro; desde 15/11/2026, três na Cozinha e três no Banheiro), os do lote 6 (todos de Armazenagem), os do lote 7 (todos de Rua e jardim), os
    // do lote 8 (todos de Cemitério), os do lote 9 (todos de Feira), os do lote 10 (os quatro primeiros de
    // Oficina, os cinco outros de Fazenda), os do lote 11 (os quatro primeiros de Destroços e sucata, os quatro
    // outros de Esporte e lazer), os do lote 12 (todos de Porto e navio), os do lote 15 (a armadura despedaçada
    // em Destroços e sucata, a armadura de pé em Templo e masmorra), os dos lotes 13 e 16 (todos de Templo e
    // masmorra, menos os três últimos do lote 13), nos dois últimos grupos novos de 11/11, o lote 14 (todos de
    // Sala de tortura) e os três últimos do lote 13 (todos de Magia e alquimia), e o lote 17 (12/11/2026): a
    // tenda e as duas torres em Rua e jardim, o crânio em Destroços e sucata, a teia e as duas tochas em Templo e
    // masmorra e os oito outros no grupo novo, o Tesouro.
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Porto e navio')?.tipos).toEqual([
      'canhao', 'ancora', 'cordasEnroladas', 'timao', 'bote', 'redeDePesca', 'pier', 'caixoteDePeixe',
      // A leva de 15/12/2026.
      'bussolaDeAmpulheta', 'bussolaDeEsfera', 'bussolaDePedestal', 'estanteDeBussolas', 'mesaDeCalibragem',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Templo e masmorra')?.tipos).toEqual([
      'altar', 'armadura',
      'braseiro', 'celaComGrade', 'corrente', 'armadilhaDeEspinhos', 'circuloMagico',
      'teiaDeAranha', 'tochaDeParede', 'tochaDePe',
      'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'alcapao',
      // A leva de 24/11/2026.
      'cadeiraDeFerro', 'mesaDeFerro', 'catreDeFerro', 'esteiraDePalha', 'baldeDeDejetos', 'grilhoesDeParede',
      'bolaDeFerroComCorrente', 'latrinaDeCela', 'bancoDePedra', 'mesaDoCarcereiro', 'quadroDeChaves', 'jaulaDeChao',
      'bauDeFerro', 'gradeDeCorredor', 'corpoAmortalhado', 'pertencesConfiscados', 'pilarComBraseiro', 'lanternaGradeada',
      'seloDeOrbitas', 'colunaLisa', 'pilastraQuadrada', 'pedestalComCristal', 'arandelaDeCristal', 'braseiroDeChamaFria',
      'seloDeCristal', 'muroEmRuina', 'pedestalEntalhado', 'colunaComGlifos', 'estelaMaia', 'cabecaColossal',
      'idoloDourado', 'mesinhaDeCela', 'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular',
      // A onda 3 (L09).
      'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
      // A onda 4 (L12).
      'colunaEgipcia',
      // As alavancas (07/12/2026).
      'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
      // A leva de 14/12/2026.
      'frontaoDeTemplo',
    ])
    // O grupo novo das referências (16/11/2026), arrumado pelo uso: o corpo, o que corta e ferve, a bancada e a
    // escrivaninha do legista.
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Necrotério e laboratório')?.tipos).toEqual([
      'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica',
      'bandejaDeInstrumentos', 'esterilizador', 'panelasEBacias',
      'mesaDeLaboratorio', 'luminariaArticulada',
      'cadeiraGiratoria', 'maquinaDeEscrever',
      // A leva de 24/11/2026.
      'leitoHospitalar',
      // A leva de 15/12/2026.
      'tanqueDeVidro',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Tesouro')?.tipos).toEqual([
      'barraDeOuro', 'monteDeOuro', 'moedaDeOuro', 'monteDeMoedasDeOuro', 'diamante', 'monteDeDiamantes', 'joia', 'monteDeJoias',
    ])
    // Os grupos novos de 14/11/2026, logo depois do Tesouro, na ordem da lista do dia: o castelo (lotes L01 e L02),
    // o cerco e a defesa (lote L03 e a primeira metade do L04), a base militar (a segunda metade
    // do L04, o L05 e o L06), o mar e piratas (lotes L07 e L08), a taverna e festa (lotes L09 e L10), o descanso e
    // brincadeira (lotes L11 e L12 e o começo do L13) e a cidade e vila (o resto do L13, o L14 e a ponte levadiça no fim,
    // que a lista pôs em Cidade e vila).
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Castelo')?.tipos).toEqual([
      'tronoReal', 'camaDeDossel', 'estandarteDePe', 'tapecariaDeParede', 'lustreDeVelas', 'panoplia',
      'mesaDeBanquete', 'bancosDeCapela', 'mesaDeGuerra', 'poleiroDeFalcao', 'aljavasEFlechas',
      'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal', 'pecaDeXadrez',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Cerco e defesa')?.tipos).toEqual([
      'catapulta', 'balista', 'arieteComTeto', 'escadaDeCerco', 'cavaloDeFrisa', 'pilhaDeBalasDeCanhao', 'tachoDeOleoQuente',
      // A leva de 14/12/2026.
      'canhaoColossal', 'canhaoColossalDeFrente', 'canhaoDeCasamata', 'canhaoDeMuralha', 'torretaEmDomo',
      'parapeitoComAmeias',
      // A leva de 15/12/2026.
      'canhaoAntiaereo', 'canhaoDeJato', 'canhaoLongo', 'canhaoOrgao', 'cupulaBlindada', 'morteiroDeCerco', 'prateleiraDeCanos',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Base militar')?.tipos).toEqual([
      'sacosDeAreia', 'caixasDeMunicao', 'ouricoAntitanque', 'arameFarpado', 'barreiraDeConcreto', 'cancelaListrada', 'beliche', 'armarioDeFerro', 'radioDeCampanha',
      'holofote', 'redeDeCamuflagem', 'metralhadoraNoTripe', 'paletesDeMadeira', 'gerador', 'mastroComBandeira',
      // A leva de 15/12/2026.
      'mastroDeSinais',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Mar e piratas')?.tipos).toEqual([
      'caracolTelefone', 'caracolTelefoneCamera', 'caracolTelefoneDourado', 'cartazDeProcurado', 'frutaDeEspirais', 'bandeiraPirata', 'mesaDeNavegacao', 'laranjeiraEmCanteiro',
      'pratoDeCarne', 'pranchaDoNavio', 'esqueletoDePeixe', 'navioNaGarrafa', 'conchaMagica', 'lanternaDePedra',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Taverna e festa')?.tipos).toEqual([
      'balcaoDeTaverna', 'alvoDeDardos', 'mesaDeQuedaDeBraco', 'varalDeBandeirinhas', 'varalDeLanternas', 'mastroDeFitas',
      'caixaDeFogosDeArtificio', 'barracaDeJogosDaFeira', 'barracaDeEspetinho', 'churrasqueira', 'harpa', 'tambores',
      // A leva de 24/11/2026.
      'bancoCorrido',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Descanso e brincadeira')?.tipos).toEqual([
      'redeDeDormir', 'guardaSolComEspreguicadeira', 'toalhaDePiquenique', 'xadrezDeJardim', 'bolicheDeGrama', 'gangorra',
      'escorregador', 'aquario', 'ofuro', 'telescopio', 'globoTerrestre', 'pebolim',
      'arquibancadaDeTorneio', 'licaDeJusta', 'bonecoDeNeve',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Cidade e vila')?.tipos).toEqual([
      'posteDeAmarrarCavalos', 'bueiro', 'relogioDeSol', 'sinoNoSuporte',
      'tearDePedal', 'rocaDeFiar', 'lagarDeUva', 'moDePedra', 'liteira', 'ponteLevadica',
      'elevadorAntigo', 'carroAntigo', 'cano', 'saidaDeEsgoto', 'comporta',
      // O esgoto (08/12/2026), logo depois da comporta.
      'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
      'fonteDeParede',
      // A onda 4 (L11).
      'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
      // A leva de 14/12/2026.
      'lanceDeDegraus', 'predioDeJanelas',
      // A leva de 15/12/2026.
      'relogioEmblema', 'sobradoDeArdosia',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Sala de tortura')?.tipos).toEqual([
      'potroDeTortura', 'damaDeFerro', 'troncoDePrisioneiro', 'gaiolaSuspensa', 'cadeiraDeInterrogatorio', 'mesaDeInstrumentos', 'sangueNoChao',
      // A leva de 24/11/2026.
      'raloDeMasmorra', 'tabuaDePregos', 'cepoDoCarrasco', 'posteDeAcoite', 'pranchaDeTortura', 'braseiroComFerros',
      'rodaDeTortura', 'guilhotina', 'guinchoDeCorrente', 'pocoDeSangue',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Magia e alquimia')?.tipos).toEqual(['estanteDePocoes', 'bolaDeCristal', 'pedestalComLivro', 'globoDeLuzRubra', 'portalMagico', 'esferaArmilar'])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Sala e quarto')?.tipos.slice(-22)).toEqual([
      'guardaRoupa', 'escrivaninha', 'criadoMudo', 'camaDeCasal', 'berco', 'banqueta', 'biombo', 'piano', 'candelabroDeChao',
      'cadeiraDeEspaldarAlto', 'centroDeMesa',
    // A leva de 24/11/2026.
      'catreDesarrumado', 'camaDeCaixotes', 'mesaDeCaixote', 'cadeiraRemendada', 'cortinaDePassagem', 'cadeiraDePlastico',
      'mesaComComputador', 'velaNoPires', 'camaDeTrapos',
      // A onda 4 (L10).
      'relogioDePe',
      // A pintura de parede (28/11/2026).
      'pintura',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Cozinha')?.tipos.slice(-6)).toEqual([
      'caldeirao', 'fornoDePao', 'prateleiraDePotes', 'mesaDeCorte', 'ganchoComCarne',
    // A leva de 24/11/2026.
      'salamandra',
    ])
    // O Banheiro (15/11/2026) arrumado pelo uso, cada peça antiga com a moderna: o canto do vaso, o banho, a pia e o
    // que se guarda.
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Banheiro')?.tipos).toEqual([
      'privada', 'vasoSanitarioModerno', 'bide', 'portaPapel',
      'banheira', 'banheiraModerna', 'tinaDeMadeira', 'boxDeChuveiro', 'tapeteDeBanheiro', 'toalheiro',
      'lavatorioComJarro', 'gabineteDeBanheiro',
      'armarioDeBanheiro', 'prateleiraDeFrascos', 'cestoDeRoupa', 'lixeiraDePedal',
      'prateleiraDeToalhas',
      // A leva de 24/11/2026.
      'vasoComPiaDeAco', 'chuveiroColetivo', 'maquinaDeLavar',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Armazenagem')?.tipos.slice(-9)).toEqual([
      'sacosDeGrao', 'prateleiraDeDeposito', 'pilhaDeCaixas', 'barrisDeitados', 'tonelDeAdega', 'anforasDeBarro', 'cestoDeVime', 'cofre',
    // A leva de 24/11/2026.
      'trouxaDeRoupa',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Rua e jardim')?.tipos.slice(-12)).toEqual([
      'bancoDePraca',
      'varalDeRoupa', 'horta', 'canteiroDeFlores', 'muroBaixoDePedra', 'carrinhoDeMao', 'placaDeLoja',
      'deckDeMadeira',
    // A leva de 24/11/2026.
      'mesaDePatio', 'cercaDeAlambrado',
    // A onda 3 (L07).
      'bancoDeTronco',
      // A leva de 14/12/2026.
      'estufaDeVidro',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Feira')?.tipos).toEqual([
      'carroca', 'quadroDeAvisos', 'cataVentoBrinquedo', 'bancaDeFrutas', 'toldoListrado',
      'balancaDeMercador', 'gaiolaComAves', 'rolosDeTecido', 'palcoDeBardo', 'barrilDePeixe', 'treno', 'barracaDeEspeciarias',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Oficina')?.tipos).toEqual([
      'fornalha', 'bigorna', 'balde', 'bancadaDeFerramentas', 'pedraDeAmolar', 'suporteDeArmas',
      'fole', 'manequimComArmadura', 'pilhaDeLingotes', 'serra', 'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio',
      // A onda 4 (L10).
      'engrenagem', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'painelDeValvulas',
      // A leva de 14/12/2026.
      'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'tamborQuimico',
      'vigaTrelicada', 'guardaCorpoDeAco', 'respiroBlindado', 'guindasteDeTorre',
      // A leva de 15/12/2026.
      'bombaDePistao', 'cadinhoDeFundicao', 'colunaDeDescarga', 'cubaDeComposto', 'destiladorIndustrial', 'dinamoGigante',
      'escadaDeMarinheiro', 'quadroDeDisjuntores', 'rodaDeEmpurrar', 'ventiladorGigante',
    ])
    expect(PARTES_DO_MENU_DE_OBJETO.find((p) => p.titulo === 'Fazenda')?.tipos).toEqual([
      'troncos', 'feno', 'espantalho', 'cocho',
      'colmeia', 'arado', 'tocoComMachado', 'plantacaoEmFileiras', 'rodaDeCarroca', 'casinhaDeCachorro',
    ])
    const nasPartes = PARTES_DO_MENU_DE_OBJETO.flatMap((p) => p.tipos)
    expect(new Set(nasPartes).size).toBe(nasPartes.length)
    expect([...nasPartes].sort()).toEqual([...catalogo].sort())
    expect(PARTES_DO_MENU_DE_OBJETO.map((p) => p.titulo)).toContain(PARTE_COM_O_ATALHO_DA_ARVORE)
  })

  it('a escolha de Objetos ecoa na barra só com a ferramenta Objetos', () => {
    expect(variantEcho('mobiliaTipo', 'mesa')).toEqual({ subject: 'Próximo objeto', value: 'Mesa' })
    expect(variantEcho('mobiliaTipo', 'catre')).toEqual({ subject: 'Próximo objeto', value: 'Cama' })
    // Valor fora do catálogo não inventa rótulo.
    expect(variantEcho('mobiliaTipo', 'trono')).toBeNull()
    expect(toolHasVariantAxis('mobilia', 'mobiliaTipo')).toBe(true)
    expect(toolHasVariantAxis('prop', 'mobiliaTipo')).toBe(false)
  })
})

describe('DRAWING_SHAPE_GROUP e drawingClusterGroups (botão Desenho)', () => {
  it('Forma tem as 7 opções na ordem do usuário, o mesmo conjunto de DRAWING_TOOLS', () => {
    expect(DRAWING_SHAPE_GROUP.label).toBe('Forma')
    expect(DRAWING_SHAPE_GROUP.options.map((o) => o.value)).toEqual(['brush', 'line', 'curve', 'circle', 'ellipse', 'rect', 'polygon'])
    expect(new Set(DRAWING_SHAPE_GROUP.options.map((o) => o.value))).toEqual(new Set(DRAWING_TOOLS))
  })

  it('a descrição termina com a letra do atalho', () => {
    for (const option of DRAWING_SHAPE_GROUP.options) {
      expect(option.description.endsWith(`(${TOOL_SHORTCUTS[option.value]})`), option.id).toBe(true)
    }
  })

  it("drawingClusterGroups('brush') tem Forma + Modo + Textura do traço; ('line') tem só Forma", () => {
    expect(drawingClusterGroups('brush').map((g) => g.label)).toEqual(['Forma', 'Modo', 'Textura do traço'])
    expect(drawingClusterGroups('line').map((g) => g.label)).toEqual(['Forma'])
  })

  it('toda opção dos grupos do botão Desenho tem id, label, description e value não-vazios', () => {
    for (const shape of DRAWING_TOOLS) {
      for (const group of drawingClusterGroups(shape)) {
        expect(group.options.length).toBeGreaterThanOrEqual(2)
        for (const option of group.options) {
          expect(option.id.length).toBeGreaterThan(0)
          expect(option.label.length).toBeGreaterThan(0)
          expect(option.description.length).toBeGreaterThan(0)
          expect(option.value).not.toBeUndefined()
          expect(option.value).not.toBeNull()
        }
      }
    }
  })
})

describe('botões que agrupam ferramentas na barra (fatia 6: Sala e Objeto)', () => {
  it('Sala: Forma lista as quatro salas e a Região, na ordem do botão, com a letra de cada uma', () => {
    expect(SALA_SHAPE_GROUP.options.map((o) => o.value)).toEqual(TOOL_CLUSTERS.sala.tools)
    expect(SALA_SHAPE_GROUP.options.map((o) => o.label)).toEqual(['Retângulo', 'Circular', 'Polígono', 'Livre', 'Região'])
    for (const option of SALA_SHAPE_GROUP.options) {
      const letra = TOOL_SHORTCUTS[option.value]
      if (letra) expect(option.description, option.id).toContain(`(${letra})`)
      else expect(option.description, option.id).not.toContain('(')
    }
  })

  it('Objeto: Colocar tem o móvel e a imagem (a Peça, B)', () => {
    expect(OBJETO_KIND_GROUP.options.map((o) => o.value)).toEqual(TOOL_CLUSTERS.objeto.tools)
    expect(OBJETO_KIND_GROUP.options.map((o) => o.label)).toEqual(['Móvel', 'Imagem'])
    expect(clusterOptionLabel('objeto', 'prop')).toBe('Imagem')
  })

  it('o menu traz a escolha da ferramenta e, abaixo, as variantes prontas dela', () => {
    expect(clusterVariantGroups('sala', 'roomFree').map((g) => g.label)).toEqual(['Forma', 'Criar', 'Arredondar', 'Preenchimento', 'Desenho da parede'])
    expect(clusterVariantGroups('objeto', 'mobilia').map((g) => g.label)).toEqual(['Colocar', 'Objeto'])
    expect(clusterVariantGroups('objeto', 'prop').map((g) => g.label)).toEqual(['Colocar'])
    expect(clusterVariantGroups('drawing', 'line')).toEqual(drawingClusterGroups('line'))
  })
})
