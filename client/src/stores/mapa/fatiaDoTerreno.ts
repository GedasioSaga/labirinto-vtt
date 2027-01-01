/** Fatia da store do mapa: o terreno pintado (penhasco, barranco, textura, água, abismo, neblina, ambiente, carimbos). */
import type { PinceladaDeTextura, Carimbo } from '../../types/map'
import { areaFechadaPorParedes } from '../../lib/baldeDeTinta'
import { comListaDoPiso, comPiso, mapaDoPiso } from '../../lib/pisos'
import { camadaTravadaDoItem, camadasTravadasDosItens } from '../../lib/camadas/trava'
import type { Agua, Trilho } from '../../types/map'
import { comAbismos } from '../../lib/abismo'
import { cabemNoMapa } from '../../regras/ferrovia/ligarTraco'
import { comTrilhos } from '../../lib/trilhosNaSelecao'
import { abismoPintadoOuVazio, comAbismoPintado } from '../../lib/abismoPintado'
import { visibleRegions, visibleDrawings, visibleWalls } from '../../lib/layers'
import { comPenhascos, riscarPenhasco as riscarPenhascoNaLista } from '../../lib/penhasco'
import { barrancoOuVazio, comBarranco } from '../../lib/barranco'
import { pinturaTrazidaParaCima, porCimaDoChao, temPinturaEmbaixoDoChao } from '../../lib/pinturaDeCima'
import { comTexturas, comTexturasImportadas, nomeDaTextura, PONTOS_DA_AREA_MAX, PREFIXO_IMPORTADA, semTexturaImportada, somarPincelada } from '../../lib/texturas'
import { comCorOuNada } from '../../lib/corDoAmbiente'
import { comNeblina, comNeblinaPintada, somarPinceladaDeNeblina } from '../../lib/neblina'
import { comAguas, semCamposVazios } from '../../lib/agua/dados'
import { aguaTrancada, saiDoLugar } from '../../regras/relevo/aguaTrancada'
import { RECADO_DO_CADEADO } from '../../regras/relevo/partesDoVulcao'
import { semItensDoTerreno } from '../../lib/terrenoNaSelecao'
import { INTENSIDADE_DA_QUANTIDADE, comAmbiente, comAmbientePintado, somarPinceladaDeAmbiente, temPincelDoEfeito, type MudancaDoAmbiente } from '../../lib/ambiente'
import { alvoComParedes, caixaDoAlvo } from '../../lib/baldeDeTextura'
import { comCarimbos, comCarimbosImportados, idsDebaixoDaBorracha, nomeDoCarimbo, PREFIXO_IMPORTADO, semCarimboImportado, semCarimbos, carimboPorId, carimboDestravado, comMudancaDoCarimbo, soAsChaves, TETO_DE_CARIMBOS, type ResultadoDoCarimbo } from '../../lib/carimbos'
import { pointInRing } from '../../lib/floorContour'
import { consultaDaTerra, regioesDaTerra } from '../../lib/relevo'
import { useToastStore } from '../toastStore'
import { type MapStoreState } from './estado'
import type { ParteDaPintura } from './acoesDaCena'
import { type ContextoDaStore } from './contexto'
import { barradoPeloTrem } from './tremNaLinha'
import { CHAVE_DOS_TRAVADOS, textoDosTravadosQueFicaram } from './textos'
import { TEXTURA_ESCOLHIDA_PADRAO, texturaNaCena, CARIMBO_ESCOLHIDO_PADRAO, escolhaDoCarimbo, carimboNaCena } from './escolhasDasFerramentas'

/** O id de uma pincelada: inteira, ou o pedaço `<id>~<n>` de uma área feita por forma, que a pintura junta numa demão só. */
const idDaParte = (parte: ParteDaPintura | undefined): string => (parte === undefined ? crypto.randomUUID() : `${parte.id}~${parte.n}`)

export function criarFatiaDoTerreno(ctx: ContextoDaStore) {
  const { set, get, withHistory, barradoPelaCamada, terrenoBarrado, aguaBarrada } = ctx
  /** O cadeado da forma do relevo segura o lugar da água dela. Um aviso só, mesmo com a mão puxando o rio na ferramenta Água. */
  const presaNoRelevo = (id: string): boolean => {
    const presa = aguaTrancada(get().map, id)
    if (presa) useToastStore.getState().push('info', RECADO_DO_CADEADO, undefined, { chave: 'agua-trancada' })
    return presa
  }
  /** A borracha dos carimbos, por caminho ou por área: `debaixo` diz quais dos destravados saem. */
  const apagarOsCarimbos = (debaixo: (lista: readonly Carimbo[] | undefined) => Set<string>): ResultadoDoCarimbo => {
    // PISOS: a borracha alcança só os objetos do piso em edição.
    const { map, pisoAtivo } = get()
    const antes = mapaDoPiso(map, pisoAtivo).carimbos
    // O de cadeado fechado não está debaixo da borracha: passar por cima não o leva, como no "Apagar todos" (22/12/2026, item 26).
    const sai = debaixo(antes?.filter(carimboDestravado))
    if (antes === undefined || sai.size === 0) return 'nada-a-apagar'
    // O de camada travada fica onde está (e avisa); o livre ao lado sai.
    const presos = antes.filter((c) => sai.has(c.id) && camadaTravadaDoItem(map, 'carimbo', c) !== null)
    barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', presos))
    if (presos.length === sai.size) return 'camada-travada'
    const ficam = new Set(presos.map((c) => c.id))
    withHistory((m) => comCarimbos(m, (m.carimbos ?? []).filter((c) => !sai.has(c.id) || ficam.has(c.id))))
    return 'apagou'
  }

  return {
    riscarPenhasco: (traco) => {
      // Fase 4: o cadeado de Terreno segura o penhasco, como já segurava a textura e o barranco
      // (riscar e apagar). Nada riscado, nada no Ctrl+Z.
      if (terrenoBarrado()) return 'camada-travada'
      const { map, pisoAtivo } = get()
      // PISOS: o risco e a borracha mexem só nos riscos do piso em edição, e a
      // costa é a da terra que o relevo DESTE piso desenha (camadas à vista).
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const antes = doPiso.penhascos ?? []
      // A mesma terra que o relevo desenha: fora do continente, sem as regiões de água.
      const naTerra = consultaDaTerra(regioesDaTerra(map, visibleRegions(doPiso.regions, map.hiddenLayers)))
      const { lista, resultado } = riscarPenhascoNaLista(antes, { ...traco, id: crypto.randomUUID() }, naTerra)
      if (lista !== antes) withHistory((m) => comPenhascos(m, comListaDoPiso(m.penhascos ?? [], lista, pisoAtivo)))
      return resultado
    },
    pintarTextura: (pincelada, parte) => {
      if (terrenoBarrado()) return 'camada-travada'
      const { map, pisoAtivo } = get()
      if (pincelada.tipo === 'pincel' && !texturaNaCena(map, pincelada.textura)) {
        set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
        return 'textura-ausente'
      }
      // As formas e os passos do piso em edição, como a tela os mostra: os de outro piso, ali embaixo, não contam.
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const antes = doPiso.texturas ?? []
      // Pelo MAPA, não pela lista: no mapa v2 Desenhos é camada própria, fora de Anotações.
      const regioes = visibleRegions(doPiso.regions, map)
      const desenhos = visibleDrawings(doPiso.drawings, map)
      // Num piso com Chão com material, ou com caverna, a tinta nova vai por cima do que já está ali.
      const passo = porCimaDoChao(map, pisoAtivo, { ...pincelada, id: idDaParte(parte) })
      const { lista, resultado } = somarPincelada(antes, passo, (alvo) => caixaDoAlvo(alvo, regioes, desenhos))
      // O passo novo ganha o piso em edição no `withHistory` (`nascemNoPiso`).
      if (lista !== antes) withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], lista, pisoAtivo)), parte?.id)
      return resultado
    },
    encherComTextura: (ponto, esvaziar = false) => {
      if (terrenoBarrado()) return 'camada-travada'
      const { map, texturaEscolhida, texturaForca, pisoAtivo } = get()
      // Importada de outra cena (ou desfeita), textura de um pacote que saiu: o passo seria órfão — gravado e invisível.
      if (!esvaziar && !texturaNaCena(map, texturaEscolhida)) {
        set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
        return 'textura-ausente'
      }
      // A forma é a que esta tela mostra: as paredes, as regiões e os desenhos do piso em edição, nas camadas à vista.
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const regioes = visibleRegions(doPiso.regions, map)
      const desenhos = visibleDrawings(doPiso.drawings, map)
      const area = areaFechadaPorParedes({ ...doPiso, walls: visibleWalls(doPiso.walls, map) }, ponto)
      const alvo = alvoComParedes(regioes, desenhos, ponto, area, doPiso.grid)
      if (alvo === null) return 'fora-de-forma'
      // Contorno que a leitura do mapa salvo jogaria fora (a caverna de mil pilares): nada gravado, o clique avisa.
      if (alvo.tipo === 'area' && alvo.pontos.length > PONTOS_DA_AREA_MAX) return 'area-grande'
      const antes = doPiso.texturas ?? []
      const passo: PinceladaDeTextura = esvaziar
        ? { id: crypto.randomUUID(), tipo: 'esvaziar', alvo }
        : porCimaDoChao(map, pisoAtivo, { id: crypto.randomUUID(), tipo: 'balde', textura: texturaEscolhida, forca: texturaForca, alvo })
      const { lista, resultado } = somarPincelada(antes, passo, (a) => caixaDoAlvo(a, regioes, desenhos))
      if (lista !== antes) withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], lista, pisoAtivo)))
      return resultado
    },
    importarTextura: (nome, imagem) => {
      const id = PREFIXO_IMPORTADA + crypto.randomUUID()
      withHistory((m) => comTexturasImportadas(m, [...(m.texturasImportadas ?? []), { id, nome: nomeDaTextura(nome), imagem }]))
      set({ texturaEscolhida: id, texturaModo: get().texturaModo === 'borracha' ? 'pincel' : get().texturaModo })
      return id
    },
    removerTexturaImportada: (id) => {
      if (semTexturaImportada(get().map, id) === get().map) return
      withHistory((m) => semTexturaImportada(m, id))
      if (get().texturaEscolhida === id) set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
    },
    apagarTodasAsTexturas: () => {
      // PISOS: "todas" as que a tela mostra, as do piso em edição; as dos outros pisos ficam.
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).texturas ?? []).length === 0) return
      if (terrenoBarrado()) return
      withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], [], pisoAtivo)))
    },
    trazerAPinturaParaCima: () => {
      const { map, pisoAtivo } = get()
      if (!temPinturaEmbaixoDoChao(map, pisoAtivo) || terrenoBarrado()) return
      withHistory((m) => comTexturas(m, pinturaTrazidaParaCima(m, pisoAtivo)))
    },
    porAgua: (agua) => {
      if (aguaBarrada()) return
      const { pisoAtivo } = get()
      withHistory((m) => comAguas(m, [...(m.aguas ?? []), comPiso(agua, pisoAtivo)]))
    },
    mudarAgua: (id, mudanca, juntar) => {
      const era = (get().map.aguas ?? []).find((a) => a.id === id)
      if (era === undefined) return
      if (aguaBarrada()) return
      // Com pontos, mesmo os de antes: é a mão puxando o rio, ou o Esc que o devolve, e nenhum dos dois vira passo do desfazer.
      if ((mudanca.pontos !== undefined || saiDoLugar(era, { ...era, ...mudanca })) && presaNoRelevo(id)) return
      // LAVA (decisão do mestre de 15/11/2026): a água que vira lava passa a barrar a passagem, no mesmo passo do
      // desfazer (um Ctrl+Z volta a água e a chave juntas). Ele desliga no painel; a lava que volta a ser água fica como está.
      const viraLava = (a: Agua): boolean => mudanca.liquido === 'lava' && a.liquido !== 'lava'
      withHistory(
        (m) => comAguas(m, (m.aguas ?? []).map((a) => (a.id === id ? semCamposVazios({ ...a, ...mudanca, ...(viraLava(a) ? { barra: true as const } : {}) }) : a))),
        juntar === undefined ? undefined : `agua-${id}-${juntar}`,
      )
    },
    apagarItemDoTerreno: (item) => {
      const map = get().map
      switch (item.kind) {
        case 'carimbo': {
          const carimbo = carimboPorId(map.carimbos, item.id)
          if (carimbo === undefined || !carimboDestravado(carimbo)) return
          if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', [carimbo]))) return
          withHistory((m) => semCarimbos(m, new Set([item.id])))
          return
        }
        case 'agua':
          get().apagarAgua(item.id)
          return
        case 'barranco': {
          if (!(map.barranco?.riscos ?? []).some((r) => r.id === item.id)) return
          if (terrenoBarrado()) return
          withHistory((m) => semItensDoTerreno(m, new Set(), new Set([item.id])))
          return
        }
        case 'abismo':
          get().apagarAbismo(item.id)
          return
        case 'trilho':
          get().apagarTrilho(item.id)
          return
      }
    },
    porAbismo: (abismo) => {
      if (terrenoBarrado()) return
      const { pisoAtivo } = get()
      withHistory((m) => comAbismos(m, [...(m.abismos ?? []), comPiso(abismo, pisoAtivo)]))
    },
    mudarAbismo: (id, brilho) => {
      const antes = get().map.abismos ?? []
      const abismo = antes.find((a) => a.id === id)
      if (abismo === undefined || (abismo.brilho ?? null) === brilho) return
      if (terrenoBarrado()) return
      withHistory((m) =>
        comAbismos(
          m,
          (m.abismos ?? []).map((a) => {
            if (a.id !== id) return a
            const { brilho: _antes, ...resto } = a
            return brilho === null ? resto : { ...resto, brilho }
          }),
        ),
      )
    },
    mudarFormaDoAbismo: (id, pedacos) => {
      if (pedacos.length === 0 || !(get().map.abismos ?? []).some((a) => a.id === id)) return
      if (terrenoBarrado()) return
      const novos = pedacos.map((pontos, k) => ({ id: k === 0 ? id : crypto.randomUUID(), pontos }))
      withHistory((m) => comAbismos(m, (m.abismos ?? []).flatMap((a) => (a.id === id ? novos.map((novo) => ({ ...a, ...novo })) : [a]))))
    },
    apagarAbismo: (id) => {
      if (!(get().map.abismos ?? []).some((a) => a.id === id)) return
      if (terrenoBarrado()) return
      withHistory((m) => comAbismos(m, (m.abismos ?? []).filter((a) => a.id !== id)))
    },
    trocarTrilhos: (trocar, juntar) => {
      const antes = get().map.trilhos ?? []
      const depois = trocar(antes)
      if (depois.length === antes.length && depois.every((t, i) => t === antes[i])) return false
      if (terrenoBarrado()) return false
      if (!cabemNoMapa(depois)) {
        useToastStore.getState().push('info', 'Esta cena já tem trilhos demais. Apague uma linha para traçar outra.')
        return false
      }
      if (barradoPeloTrem(get().map, depois)) return false
      withHistory((m) => comTrilhos(m, depois), juntar === undefined ? undefined : `trilhos-${juntar}`)
      return true
    },
    mudarTrilho: (id, mudanca, juntar) => {
      const igual = (t: Trilho): boolean => (mudanca.tipo ?? t.tipo) === t.tipo && (mudanca.bitola ?? t.bitola) === t.bitola && ('nome' in mudanca ? mudanca.nome : t.nome) === t.nome && ('secret' in mudanca ? mudanca.secret : t.secret) === t.secret
      get().trocarTrilhos(
        (trilhos) =>
          trilhos.map((t) => {
            if (t.id !== id || igual(t)) return t
            const { nome, secret, ...resto } = { ...t, ...mudanca }
            // O campo vazio sai do arquivo, como na água.
            return { ...resto, ...(nome === undefined || nome === '' ? {} : { nome }), ...(secret === true ? { secret } : {}) }
          }),
        juntar === undefined ? undefined : `${id}-${juntar}`,
      )
    },
    apagarTrilho: (id) => {
      get().trocarTrilhos((trilhos) => trilhos.filter((t) => t.id !== id))
    },
    apagarAgua: (id) => {
      if (!(get().map.aguas ?? []).some((a) => a.id === id)) return
      if (aguaBarrada() || presaNoRelevo(id)) return
      withHistory((m) => comAguas(m, (m.aguas ?? []).filter((a) => a.id !== id)))
    },
    pintarNeblina: (pincelada, parte) => {
      const { map, pisoAtivo } = get()
      const antes = mapaDoPiso(map, pisoAtivo).neblinaPintada ?? []
      // A densidade e a cor só valem para o pincel (a borracha só tira).
      const { densidade, cor, ...resto } = pincelada
      const doPincel = resto.tipo === 'pincel'
      const passo = { ...resto, id: idDaParte(parte), ...(doPincel && densidade !== undefined ? { densidade } : {}), ...(doPincel ? comCorOuNada(cor) : {}) }
      // O teto conta o mapa todo (todos os pisos): é o que a leitura do arquivo aplica.
      const { lista, resultado } = somarPinceladaDeNeblina(antes, passo, (map.neblinaPintada ?? []).length)
      // Os passos novos (um, ou os pedaços de um traço longo) ganham o piso em edição; `nascemNoPiso` não conhece a neblina.
      if (lista !== antes) {
        const comOPiso = lista.map((p, i) => (i >= antes.length ? comPiso(p, pisoAtivo) : p))
        withHistory((m) => comNeblinaPintada(m, comListaDoPiso(m.neblinaPintada ?? [], comOPiso, pisoAtivo)), parte?.id)
      }
      return resultado
    },
    apagarTodaANeblinaPintada: () => {
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).neblinaPintada ?? []).length === 0) return
      withHistory((m) => comNeblinaPintada(m, comListaDoPiso(m.neblinaPintada ?? [], [], pisoAtivo)))
    },
    setNeblinaDoMapa: (neblina, juntar) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comNeblina(get().map, neblina) === get().map) return
      withHistory((map) => comNeblina(map, neblina), juntar === undefined ? undefined : `neblina-${juntar}`)
    },
    setParticulasDaCena: (efeito, quantidade) => {
      // AMBIENTE: fumaça e brasas moram na chave do Ambiente; `particulas` é derivado dela (`lib/ambiente.ts`).
      const mudanca: MudancaDoAmbiente = { [efeito]: quantidade === null ? null : { ligada: true, intensidade: INTENSIDADE_DA_QUANTIDADE[quantidade] } }
      if (comAmbiente(get().map, mudanca) === get().map) return
      withHistory((map) => comAmbiente(map, mudanca))
    },
    setAmbiente: (mudanca, juntar) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comAmbiente(get().map, mudanca) === get().map) return
      withHistory((map) => comAmbiente(map, mudanca), juntar === undefined ? undefined : `ambiente-${juntar}`)
    },
    pintarAmbiente: (pincelada, parte) => {
      const { map, pisoAtivo } = get()
      const antes = mapaDoPiso(map, pisoAtivo).ambientePintado ?? []
      // A cor só tinge a fumaça do pincel: nos outros efeitos e na borracha ela não vai para o mapa.
      const { cor, ...resto } = pincelada
      const passo = { ...resto, id: idDaParte(parte), ...(resto.tipo === 'pincel' && resto.efeito === 'fumaca' ? comCorOuNada(cor) : {}) }
      // O teto conta o mapa todo (todos os pisos e efeitos): é o que a leitura do arquivo aplica.
      const { lista, resultado } = somarPinceladaDeAmbiente(antes, passo, (map.ambientePintado ?? []).length)
      if (lista !== antes) {
        const comOPiso = lista.map((p, i) => (i >= antes.length ? comPiso(p, pisoAtivo) : p))
        withHistory((m) => comAmbientePintado(m, comListaDoPiso(m.ambientePintado ?? [], comOPiso, pisoAtivo)), parte?.id)
      }
      return resultado
    },
    apagarTodoOAmbientePintado: (efeito) => {
      const { map, pisoAtivo } = get()
      const doPiso = mapaDoPiso(map, pisoAtivo).ambientePintado ?? []
      if (!temPincelDoEfeito(doPiso, efeito)) return
      const fica = doPiso.filter((p) => p.efeito !== efeito)
      withHistory((m) => comAmbientePintado(m, comListaDoPiso(m.ambientePintado ?? [], fica, pisoAtivo)))
    },
    carimbar: (novos) => {
      const { map } = get()
      const tipo = novos[0]?.tipo
      if (tipo === undefined) return 'carimbou'
      if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', novos))) return 'camada-travada'
      // Importado de outra cena (ou desfeito), carimbo de um pacote que saiu: o objeto seria órfão — gravado e invisível.
      if (novos.some((c) => !carimboNaCena(map, c.tipo))) {
        set(escolhaDoCarimbo(get(), CARIMBO_ESCOLHIDO_PADRAO))
        return 'tipo-ausente'
      }
      const antes = map.carimbos ?? []
      const cabem = novos.slice(0, Math.max(0, TETO_DE_CARIMBOS - antes.length))
      // "Os próximos barram a passagem" (Fase 6): o campo só existe ligado, como na ficha do carimbo.
      const entram = get().carimboBarra ? cabem.map((c): Carimbo => ({ ...c, barra: true })) : cabem
      if (entram.length > 0) withHistory((m) => comCarimbos(m, [...(m.carimbos ?? []), ...entram]))
      return entram.length < novos.length ? 'teto' : 'carimbou'
    },
    apagarCarimbos: (caminho, raio) => apagarOsCarimbos((lista) => idsDebaixoDaBorracha(lista, caminho, raio)),
    apagarCarimbosNaArea: (anel) => apagarOsCarimbos((lista) => new Set((lista ?? []).filter((c) => pointInRing(c, anel)).map((c) => c.id))),
    importarCarimbo: (nome, imagem) => {
      const id = PREFIXO_IMPORTADO + crypto.randomUUID()
      withHistory((m) => comCarimbosImportados(m, [...(m.carimbosImportados ?? []), { id, nome: nomeDoCarimbo(nome), imagem }]))
      set({ ...escolhaDoCarimbo(get(), id), carimboModo: 'carimbo' })
      return id
    },
    removerCarimboImportado: (id) => {
      if (semCarimboImportado(get().map, id) === get().map) return
      withHistory((m) => semCarimboImportado(m, id))
      if (get().carimboEscolhido === id) set(escolhaDoCarimbo(get(), CARIMBO_ESCOLHIDO_PADRAO))
    },
    mudarCarimbo: (id, mudanca, juntar) => {
      const { map } = get()
      const antes = carimboPorId(map.carimbos, id)
      if (antes === undefined) return
      // As chaves (cadeado, passagem, visão) sempre passam: é por elas que se destrava; o resto, só no destravado.
      if (!soAsChaves(mudanca) && !carimboDestravado(antes)) return
      if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', [antes]))) return
      if (comMudancaDoCarimbo(antes, mudanca) === antes) return
      withHistory(
        (m) => comCarimbos(m, (m.carimbos ?? []).map((c) => (c.id === id ? comMudancaDoCarimbo(c, mudanca) : c))),
        juntar === undefined ? undefined : `carimbo-${id}-${juntar}`,
      )
    },
    mudarCarimboLive: (id, mudanca) => set((state) => {
      const antes = carimboPorId(state.map.carimbos, id)
      if (antes === undefined || !carimboDestravado(antes)) return {}
      const depois = comMudancaDoCarimbo(antes, mudanca)
      // O mesmo tamanho e o mesmo giro (o ponteiro parado): nada muda, e nenhum render acorda.
      if (depois === antes) return {}
      return { map: comCarimbos(state.map, (state.map.carimbos ?? []).map((c) => (c.id === id ? depois : c))) }
    }),
    apagarTodosOsCarimbos: () => {
      const { map, pisoAtivo } = get()
      const doPiso = mapaDoPiso(map, pisoAtivo).carimbos ?? []
      if (doPiso.length === 0) return
      // Os de camada travada e os de cadeado fechado ficam, cada um com o aviso dele; sem nenhum livre, nada muda.
      const naCamadaTravada = doPiso.filter((c) => camadaTravadaDoItem(map, 'carimbo', c) !== null)
      barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', naCamadaTravada))
      const daCamada = new Set(naCamadaTravada.map((c) => c.id))
      const presos = doPiso.filter((c) => daCamada.has(c.id) || !carimboDestravado(c))
      const comCadeado = presos.length - naCamadaTravada.length
      if (comCadeado > 0) useToastStore.getState().push('info', textoDosTravadosQueFicaram(comCadeado, 'objeto'), undefined, { chave: CHAVE_DOS_TRAVADOS })
      if (presos.length === doPiso.length) return
      withHistory((m) => comCarimbos(m, comListaDoPiso(m.carimbos ?? [], presos, pisoAtivo)))
    },
    apagarTodosOsPenhascos: () => {
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).penhascos ?? []).length === 0) return
      if (terrenoBarrado()) return
      withHistory((m) => comPenhascos(m, comListaDoPiso(m.penhascos ?? [], [], pisoAtivo)))
    },
    mudarBarranco: (mudar) => {
      // O barranco mora preso em Terreno, como o penhasco e as texturas: Terreno travado recusa com o aviso.
      if (terrenoBarrado()) return false
      const { map, pisoAtivo } = get()
      const antes = barrancoOuVazio(map)
      const depois = mudar(antes, pisoAtivo)
      if (depois === antes) return false
      withHistory((m) => comBarranco(m, depois))
      return true
    },
    mudarAbismoPintado: (mudar) => {
      // O abismo pintado mora preso em Terreno, como o contornado e o barranco: Terreno travado recusa com o aviso.
      if (terrenoBarrado()) return false
      const { map, pisoAtivo } = get()
      const antes = abismoPintadoOuVazio(map)
      const depois = mudar(antes, pisoAtivo)
      if (depois === antes) return false
      withHistory((m) => comAbismoPintado(m, depois))
      return true
    },
  } satisfies Partial<MapStoreState>
}
