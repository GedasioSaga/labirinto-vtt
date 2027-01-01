/**
 * O QUE CADA FERRAMENTA FAZ COM A ÁREA (31/12/2026): uma receita curta por ferramenta, para o gesto único de `porForma.ts`. O que nasce é o mesmo
 * dado de sempre daquela ferramenta (contorno, parede, pincelada, casas), e cada gesto é um Ctrl+Z.
 */
import type { AreaDoTraco } from '../../../regras/formaDoTraco/formaDoTraco'
import { CANTOS_COM_PAREDE, CANTOS_SEM_PAREDE, contornoDaArea, contornoQueCabe, seCruza, TRACO_COMPRIDO } from '../../../regras/formaDoTraco/contorno'
import { casasNoAnel } from '../../../regras/formaDoTraco/casas'
import { mexerNoContorno } from '../../../regras/formaDoTraco/mexer'
import { pinturaPorLugar } from '../../../regras/formaDoTraco/porLugar'
import { AVISO_PINCEL_SEM_ZONA } from '../../../components/labels'
import { barrancoOuVazio, degrauNasCasas, NIVEL_MAXIMO, nivelNoPonto, RAIO_DO_PINCEL_DA_AREA } from '../../../lib/barranco'
import { findConcealZoneAt } from '../../../lib/concealZones'
import { canInteract } from '../../../lib/itemTransform'
import { DEFAULT_CONCEAL_ZONE_NAME } from '../../../lib/mapFactory'
import { unidadeDoRelevo } from '../../../lib/relevo'
import { selectionSingle } from '../../../lib/selectionModel'
import { raioDoPincelDeTextura } from '../../../lib/texturas'
import { tracadoDaSalaLivre } from '../../../lib/tracadoDaSalaLivre'
import { useFerramentaDoBarranco } from '../../../stores/ferramentaDoBarranco'
import { useFerramentaDoGas } from '../../../stores/ferramentaDoGas'
import { usePincelDaNeblina } from '../../../stores/pincelDaNeblina'
import type { ParteDaPintura } from '../../../stores/mapa/acoesDaCena'
import { useFerramentaDoAbismo } from '../../../stores/ferramentaDoAbismo'
import type { Abismo, ConcealZone, MapData, Region } from '../../../types/map'
import type { GestoDoAbismo } from '../../abismoNoEditor'
import { AVISO_DO_CHAO, AVISO_DO_LIMITE } from '../../barrancoNoEditor'
import { avisoDoCarimbo, carimbosNaArea } from '../../carimboNoEditor'
import { avisoDoPincel, raioDoPincelDeNeblina } from '../../neblinaNoEditor'
import { avisoDaTextura } from '../../pinceisNoEditor'
import { formaNaMao, useFormaDasFerramentas, type FormaDaFerramenta } from '../../../stores/formaDasFerramentas'
import { useMapStore } from '../../../stores/mapStore'
import type { DrawingTool } from '../../../types/tools'
import type { Point } from '../../world'
import type { ReceitaDaForma } from './porForma'

export interface ContextoDasReceitas {
  /** Sala livre pronta; `ficaNaMao`: a ferramenta continua, como nas Salas de arrasto. */
  readonly commitFreeRoom: (pontos: Point[], ficaNaMao: boolean) => void
  /** O contorno fechado vira paredes soltas, num passo só. */
  readonly commitFreeWalls: (pontos: Point[]) => void
  readonly commitRegion: (pontos: Point[]) => void
  readonly commitFormaLivre: (pontos: Point[]) => void
  readonly avisar: (texto: string | null) => void
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly abismo: Pick<GestoDoAbismo, 'clicar' | 'porContorno'>
}

/** Quantas casas de gás uma área põe de uma vez. */
const CASAS_DE_GAS = 250_000
/** Quantos quadrados de barranco uma área sobe ou desce de uma vez: cada um é guardado, e a beira deles é refeita. */
const QUADRADOS_DO_BARRANCO = 40_000
const AREA_GRANDE = 'Essa área é grande demais para pintar de uma vez. Faça em partes.'
const INTEIRA = { zona: 'a zona inteira', abismo: 'o abismo inteiro', região: 'a região inteira' } as const
const BURACO_NO_MEIO = 'Isso abriria um buraco no meio, e a área não guarda buraco. Tire a partir da beira.'
export const CONTORNO_CRUZADO = 'O traço passou por cima dele mesmo. Faça o contorno sem cruzar.'

/** O contorno em px de mundo; `null` = não cabe em `maximo` cantos. O círculo sai com um lado a cada 10 graus: cada canto é uma alça, e numa sala é uma parede. */
function contorno(area: AreaDoTraco, forma: FormaDaFerramenta, maximo: number): Point[] | null {
  const anel = contornoQueCabe(area, useMapStore.getState().map.grid, maximo)
  return forma === 'circulo' && anel !== null ? anel.filter((_, k) => k % 2 === 0) : anel
}

/**
 * A área vira as pinceladas que a enchem, em px de mundo: a mesma coisa que a mão faria com o pincel. Vários pedaços são um Ctrl+Z só. O que cai numa zona
 * oculta (aberta ou não: ela pode fechar de novo) ou numa sala secreta do `piso` é pincelada à parte, com sufixo sorteado: número em fila contaria quantas há.
 */
function pincelar<R>(area: AreaDoTraco, piso: MapData, pintar: (pincelada: { raio: number; pontos: Point[] }, parte: ParteDaPintura) => R): R[] {
  const { grid } = piso
  const lugares = [...piso.concealZones, ...piso.regions.filter((r) => r.secret !== undefined)].map((lugar) => lugar.points)
  const { deFora, deDentro } = pinturaPorLugar(area, lugares, grid)
  const gesto = crypto.randomUUID()
  const ids = [...deFora.map((_, n) => (deFora.length === 1 ? gesto : `${gesto}~${n}`)), ...deDentro.map(() => `${gesto}~${crypto.randomUUID()}`)]
  return [...deFora, ...deDentro].map(({ pontos, raio }, n) => pintar({ raio: raio * grid, pontos: pontos.map(([x, y]) => ({ x: x * grid, y: y * grid })) }, { gesto, id: ids[n] }))
}

/** O "Arredondar" da Sala livre, no retângulo. As outras formas daqui não têm canto, e a ficha nem mostra a escolha. */
function cantosDaSala(area: AreaDoTraco, forma: FormaDaFerramenta): AreaDoTraco {
  if (forma !== 'retangulo' || area.tipo !== 'contorno' || !useMapStore.getState().roomFreeRounded) return area
  return { tipo: 'contorno', voltas: area.voltas.map((volta) => tracadoDaSalaLivre(volta.map(([x, y]) => ({ x, y })), 'sala', true).pontos.map(({ x, y }) => [x, y] as const)) }
}

/** Com a zona escolhida e "Somar" ou "Tirar" ligado, o pincel mexe nela em vez de fazer outra. */
function zonaNaMao(): ConcealZone | undefined {
  const { map, selectedConcealZoneId } = useMapStore.getState()
  return useFormaDasFerramentas.getState().mexer === 'nao' || selectedConcealZoneId === null ? undefined : map.concealZones.find((z) => z.id === selectedConcealZoneId)
}

/** O mesmo na região escolhida. A Sala fica de fora: as paredes e as portas dela moram nas arestas. */
function regiaoNaMao(): Region | undefined {
  const { map, selection } = useMapStore.getState()
  const escolhida = useFormaDasFerramentas.getState().mexer === 'nao' ? null : selectionSingle(selection)
  return escolhida?.kind !== 'region' ? undefined : map.regions.find((r) => r.id === escolhida.id && r.room === undefined && canInteract(r))
}

const tamanhoComum = (): number => useFormaDasFerramentas.getState().tamanho

export function receitaDaForma(tool: DrawingTool, ctx: ContextoDasReceitas): ReceitaDaForma | null {
  const forma = (): FormaDaFerramenta | null => formaNaMao(tool)
  /** As que guardam um contorno: o torcido não entra, porque não dá para dizer o que é dentro dele. */
  const deContorno = (fazer: (pontos: Point[]) => void, mais: Partial<ReceitaDaForma> = {}): ReceitaDaForma => ({
    forma,
    tamanho: tamanhoComum,
    encaixa: true,
    fazer(area, feito) {
      const pontos = contorno(area, feito.forma, tool === 'roomFree' || tool === 'wall' ? CANTOS_COM_PAREDE : CANTOS_SEM_PAREDE)
      if (pontos === null) ctx.avisar(TRACO_COMPRIDO)
      else if (pontos.length < 3) return
      else if (seCruza(pontos)) ctx.avisar(CONTORNO_CRUZADO)
      else fazer(pontos)
    },
    ...mais,
  })

  /** SOMAR E TIRAR na área escolhida: o pincel mexe no contorno dela em vez de fazer outra. Alt faz o contrário só neste traço. */
  const comPincelNoContorno = (nome: keyof typeof INTEIRA, comoApagar: string, anel: () => readonly Point[] | undefined, gravar: (pedacos: Point[][]) => void): ReceitaDaForma => {
    const tira = (alt: boolean): boolean => (useFormaDasFerramentas.getState().mexer === 'tirar') !== alt
    return {
      forma: () => 'pincel',
      tamanho: tamanhoComum,
      encaixa: false,
      tira,
      fazer(area, { alt }) {
        const { grid } = useMapStore.getState().map
        const antes = anel()
        if (antes === undefined || area.tipo !== 'pincel') return
        const { pedacos, buraco, comprido } = mexerNoContorno(antes, area.traco.map(([x, y]) => ({ x: x * grid, y: y * grid })), (area.tamanho / 2) * grid, tira(alt), grid)
        if (comprido) ctx.avisar(TRACO_COMPRIDO)
        else if (pedacos.length === 0) ctx.avisar(`O pincel cobriu ${INTEIRA[nome]}. ${comoApagar}`)
        else if (buraco) ctx.avisar(BURACO_NO_MEIO)
        // Somar longe da beira não pode criar outra área calada: o pincel tem de encostar nela.
        else if (!tira(alt) && pedacos.length > 1) ctx.avisar('Comece o pincel dentro da área escolhida, ou encostado nela.')
        else gravar(pedacos)
      },
    }
  }

  switch (tool) {
    case 'roomFree':
      return deContorno((pontos) => (useMapStore.getState().roomFreeKind === 'parede' ? ctx.commitFreeWalls(pontos) : ctx.commitFreeRoom(pontos, true)), { ajeita: cantosDaSala })
    case 'wall':
      return deContorno(ctx.commitFreeWalls)
    case 'region':
      return regiaoNaMao() === undefined
        ? deContorno(ctx.commitRegion)
        : comPincelNoContorno('região', 'Para apagar a região, use Apagar, no alto da ficha.', () => regiaoNaMao()?.points, (pedacos) => {
            const regiao = regiaoNaMao()
            if (regiao !== undefined) useMapStore.getState().mudarFormaDaRegiao(regiao.id, pedacos)
          })
    case 'floor':
      return deContorno(ctx.commitFormaLivre, { tira: () => useMapStore.getState().floorOp === 'subtract' })
    case 'texturas':
      return {
        forma,
        tamanho: () => {
          const { map, texturaTamanho } = useMapStore.getState()
          return (raioDoPincelDeTextura(unidadeDoRelevo(map), texturaTamanho) * 2) / map.grid
        },
        encaixa: true,
        tira: (alt) => (useMapStore.getState().texturaModo === 'borracha') !== alt,
        fazer(area, { alt }) {
          const { map, texturaModo, texturaForca: forca, texturaEscolhida: textura, pintarTextura } = useMapStore.getState()
          const apaga = (texturaModo === 'borracha') !== alt
          const feitos = pincelar(area, ctx.doPisoEmEdicao(map), (p, parte) => pintarTextura(apaga ? { tipo: 'borracha', forca, ...p } : { tipo: 'pincel', textura, forca, ...p }, parte))
          if (!feitos.includes('pintou')) ctx.avisar(feitos[0] === undefined ? null : avisoDaTextura(feitos[0]))
        },
      }
    case 'neblina':
      return {
        forma,
        tamanho: () => {
          const { map } = useMapStore.getState()
          return (raioDoPincelDeNeblina(map, usePincelDaNeblina.getState().tamanho) * 2) / map.grid
        },
        encaixa: true,
        tira: (alt) => (usePincelDaNeblina.getState().modo === 'borracha') !== alt,
        fazer(area, { alt }) {
          const { modo, forca, densidade, cor, efeito } = usePincelDaNeblina.getState()
          const { map, pintarNeblina, pintarAmbiente } = useMapStore.getState()
          const tipo = (modo === 'borracha') !== alt ? 'borracha' : 'pincel'
          const daMao = { tipo, forca, cor: efeito === 'neblina' || efeito === 'fumaca' ? (cor ?? undefined) : undefined } as const
          const feitos = pincelar(area, ctx.doPisoEmEdicao(map), (p, parte) => (efeito === 'neblina' ? pintarNeblina({ ...daMao, ...p, densidade }, parte) : pintarAmbiente({ ...daMao, ...p, efeito }, parte)))
          if (!feitos.includes('ok')) ctx.avisar(feitos[0] === undefined ? null : avisoDoPincel(feitos[0], efeito))
        },
      }
    case 'gas':
      return {
        forma,
        tamanho: () => {
          const { map } = useMapStore.getState()
          return (useFerramentaDoGas.getState().tamanho * (map.gas?.casa ?? map.grid)) / map.grid
        },
        encaixa: true,
        tira: (alt) => alt || useFerramentaDoGas.getState().modo === 'borracha',
        fazer(area, { alt }) {
          const { map, pintarGas } = useMapStore.getState()
          const { modo, cor } = useFerramentaDoGas.getState()
          const casas = casasNoAnel(contornoDaArea(area, map.grid), map.gas?.casa ?? map.grid, CASAS_DE_GAS)
          if (casas === null) ctx.avisar(AREA_GRANDE)
          else if (casas.length > 0) pintarGas({ casas, modo: alt ? 'borracha' : modo, cor })
        },
      }
    case 'revealBrush':
      return {
        forma,
        tamanho: () => useMapStore.getState().revealBrushWidth,
        encaixa: true,
        tira: (alt) => (useMapStore.getState().revealBrushMode === 'esconder') !== alt,
        fazer(area, { alt }) {
          const { map, revealBrushMode, paintRevealArea } = useMapStore.getState()
          const modo = (revealBrushMode === 'esconder') !== alt ? 'esconder' : 'revelar'
          // Pela área também na linha: o traço do pincel varre a caixa inteira de cada trecho, e a diagonal do mapa travava a tela.
          const achou = paintRevealArea(contornoDaArea(area, map.grid), modo)
          if (achou === 'grande') ctx.avisar(AREA_GRANDE)
          else if (!achou && modo === 'revelar') ctx.avisar(AVISO_PINCEL_SEM_ZONA)
        },
      }
    case 'carimbos':
      return {
        forma,
        tamanho: tamanhoComum,
        encaixa: true,
        tira: (alt) => (useMapStore.getState().carimboModo === 'borracha') !== alt,
        fazer(area, { alt }) {
          const { map, carimboModo, carimbar, apagarCarimbosNaArea } = useMapStore.getState()
          const anel = contornoDaArea(area, map.grid)
          if (anel.length < 3) return
          if ((carimboModo === 'borracha') !== alt) {
            ctx.avisar(avisoDoCarimbo(apagarCarimbosNaArea(anel)))
            return
          }
          const novos = carimbosNaArea(ctx.doPisoEmEdicao(map), anel)
          ctx.avisar(novos.length > 0 ? avisoDoCarimbo(carimbar(novos)) : 'Não coube nenhum objeto nessa área. Aumente a área, ou diminua o tamanho deles.')
        },
      }
    case 'barranco':
      return {
        forma,
        tamanho: () => {
          const { map, barrancoPincel } = useMapStore.getState()
          return (RAIO_DO_PINCEL_DA_AREA[barrancoPincel] * 2 * barrancoOuVazio(map).quadrado) / map.grid
        },
        encaixa: true,
        tira: (alt) => alt || useMapStore.getState().barrancoArea === 'descer',
        fazer(area, { alt, inicio }) {
          const { map, pisoAtivo, barrancoArea, barrancoAltura: altura, mudarBarranco } = useMapStore.getState()
          const { material } = useFerramentaDoBarranco.getState()
          const antes = barrancoOuVazio(map)
          const casas = casasNoAnel(contornoDaArea(area, map.grid).map((p) => ({ x: p.x - antes.origem.x, y: p.y - antes.origem.y })), antes.quadrado, QUADRADOS_DO_BARRANCO)
          if (casas === null) {
            ctx.avisar(AREA_GRANDE)
            return
          }
          const descer = alt || barrancoArea === 'descer'
          // Subir segue a altura de onde a forma começou, como o pincel: a que encosta numa área alta a aumenta, em vez de pôr um degrau em cima.
          const ini = descer ? null : nivelNoPonto(antes, inicio, pisoAtivo)
          const depois = degrauNasCasas(antes, casas, { ini, descer, altura, material: material === 'automatico' ? null : material }, pisoAtivo)
          if (depois !== antes) mudarBarranco(() => depois)
          else if (casas.length > 0) ctx.avisar(descer ? AVISO_DO_CHAO : ini === NIVEL_MAXIMO ? AVISO_DO_LIMITE : 'Tudo aí já está mais alto. Para subir mais um degrau, comece a forma dentro da área alta.')
        },
      }
    case 'abismo': {
      const novo = deContorno(ctx.abismo.porContorno, { clicou: ctx.abismo.clicar })
      const escolhido = (): Abismo | undefined => useMapStore.getState().map.abismos?.find((a) => a.id === useFerramentaDoAbismo.getState().escolhido)
      return useFormaDasFerramentas.getState().mexer === 'nao' || escolhido() === undefined
        ? novo
        : comPincelNoContorno('abismo', 'Para apagar o abismo, use Apagar o abismo.', () => escolhido()?.pontos, (pedacos) => {
            const abismo = escolhido()
            if (abismo !== undefined) useMapStore.getState().mudarFormaDoAbismo(abismo.id, pedacos)
          })
    }
    case 'concealZone': {
      const nova = deContorno((points) => useMapStore.getState().addConcealZone({ id: crypto.randomUUID(), name: DEFAULT_CONCEAL_ZONE_NAME, revealed: false, points }), {
        // O clique continua abrindo a zona debaixo dele, ou fechando a ficha no vazio, como no retângulo.
        clicou: (ponto) => useMapStore.getState().setSelectedConcealZone(findConcealZoneAt(ctx.doPisoEmEdicao(useMapStore.getState().map).concealZones, ponto)?.id ?? null),
      })
      return zonaNaMao() === undefined
        ? nova
        : comPincelNoContorno('zona', 'Para apagar a zona, use Excluir zona.', () => zonaNaMao()?.points, (pedacos) => {
            const zona = zonaNaMao()
            if (zona !== undefined) useMapStore.getState().mudarFormaDaZona(zona.id, pedacos)
          })
    }
    default:
      return null
  }
}
