import type { Container, Graphics, Renderer, Ticker } from 'pixi.js'
import { definirVentoDaCena } from '../lib/ventoDaCena'
import type { EfeitoDoAmbiente, MapData, PinceladaDeAmbiente, RegionPoint } from '../types/map'
import {
  EFEITOS_DO_AMBIENTE,
  chaoMolhaLigado,
  corDaFumaca,
  intensidadeDaChuvaDeFogo,
  intensidadeNoMapaInteiro,
  relampagoDoMapa,
  somDaChuvaLigado,
  tipoDeFolhas,
  vetorDoVento,
  type EfeitoDoPainel,
} from '../lib/ambiente'
import { pontasDeFerro } from '../regras/cidade/emVolta/pontasDeFerro'
import type { PredioDaObra } from '../regras/cidade/imperio/tetosDasObras'
import { prediosAMostra } from './cidade/telhadosAbertos'
import { criarSomDaChuva } from '../lib/sons/somDaChuva'
import { criarSomDaAtmosfera } from '../lib/sons/somDaAtmosfera'
import { ouvirRaios } from '../lib/raiosNaTela'
import { abrigoDoMestre, cobertasDoPisoDeCima, comOQueFechaOCeu } from '../lib/abrigoDoAmbiente'
import { ventoEscolhido, ventoNaCena } from '../regras/atmosfera/noClima'
import { salasDeParedes } from '../regras/atmosfera/salasDeParedes'
import type { NumerosDaAtmosfera } from '../types/mapa/atmosfera'
import { criarAtmosferaNoPalco, type AtmosferaNoPalco } from './atmosfera/atmosferaNoPalco'
import { altosDaNevoa } from './atmosfera/nevoaBaixa'
import { ATMOSFERA_NO_EDITOR } from './atmosfera/tinta'
import { cenaTemFogo } from '../lib/particulasDaCena'
import { aquecerAmbiente, createAmbienteRenderer, type EntradaDoAmbiente, type EstadoDoAmbiente, type TelhadosDoClima } from './drawAmbiente'
import { numeroDaCor } from '../lib/corDoAmbiente'
import { corDoMapaInteiro, densidadeDoMapaInteiro, intensidadeDoMapaInteiro, PINCELADAS_MAX, type ResultadoDaNeblina } from '../lib/neblina'
import { editandoUmPiso, mapaDoPiso } from '../lib/pisos'
import { unidadeDoRelevo } from '../lib/relevo'
import { fontesDeCalor } from '../regras/calor/derrete'
import { cinzaDasErupcoes, erupcoesDoAndar } from '../regras/erupcao'
import { raioDoPincelDeTextura } from '../lib/texturas'
import { useMapStore } from '../stores/mapStore'
import { usePincelDaNeblina } from '../stores/pincelDaNeblina'
import { createNeblinaRenderer, logoAbaixoDe, type EstadoDaNeblina, type NeblinaRenderer } from './drawNeblina'

/**
 * A NEBLINA NO EDITOR (`lib/neblina.ts`): o renderer do palco do mestre, o
 * gesto do pincel e o anel dele. Mora fora do `PixiCanvas.tsx` para a
 * neblina tocar o mínimo no palco (que outra linha de trabalho também mexe).
 */

/** O que a tela diz quando o gesto não fez nada. */
export const AVISOS_DA_NEBLINA: Record<Exclude<ResultadoDaNeblina, 'ok' | 'vazio'>, string> = {
  'sem-neblina': 'Não há neblina pintada aqui para a borracha tirar.',
  cheio: `Este mapa já tem ${PINCELADAS_MAX.toLocaleString('pt-BR')} pinceladas de neblina, o máximo. Use "Apagar toda a neblina pintada" ou a chave do mapa inteiro.`,
}

/** O nome do efeito pintado no aviso da borracha ("Não há chuva pintada aqui..."). */
const NOME_PINTADO: Record<EfeitoDoAmbiente, string> = {
  chuva: 'chuva',
  brasas: 'brasa',
  neve: 'neve',
  folhas: 'folha nem cinza',
  fumaca: 'fumaça',
}

/** Quanto a cinza da erupção mais forte enche o ar, na régua de 0 a 1 do Ambiente. */
const CINZA_NO_MAXIMO = 0.6

/** Quanto o telhado que o mestre vê por cima perde da sombra das nuvens: um pouco, para a casa ainda pertencer ao dia dela. */
const CASA_NO_EDITOR = 0.3

/** O raio do pincel de Neblina neste mapa (a mesma régua do pincel de Texturas). */
export function raioDoPincelDeNeblina(map: Pick<MapData, 'width' | 'height' | 'grid'>, tamanho: number): number {
  return raioDoPincelDeTextura(unidadeDoRelevo(map), tamanho)
}

export interface NeblinaDoEditor {
  readonly renderer: NeblinaRenderer
  /** As partículas do Ambiente (chuva, neve, brasas, folhas, fumaça): a imagem exportada as deixa de fora. */
  readonly ambiente: Container
  /** A ATMOSFERA (31/12/2026): o céu embaixo da neblina, o véu por cima do que cai. A tinta da cena pergunta os números dela. */
  readonly atmosfera: AtmosferaNoPalco
  /**
   * Por quadro (no relógio do mapa de luz): confere se o mapa ou o piso mudou
   * (só referência) e põe a neblina logo abaixo de `acima`. Devolve a camada mais
   * de baixo, para o mapa de luz entrar logo abaixo dela. `map` vem com a
   * atmosfera resolvida (`stores/atmosferaDaCampanha.ts`).
   */
  quadro: (map: MapData, piso: number, acima: Container) => Container
  destruir: () => void
}

export function criarNeblinaDoEditor(dep: {
  renderer: Renderer
  ticker: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  mundo: Container
  /** O que treme com o raio perto, e quem leva os `data-atmosfera` das provas. */
  tela: HTMLElement
  el: HTMLElement
  /** A faixa da névoa baixa da atmosfera, embaixo dos telhados e das fichas. */
  nevoaBaixa: Container
  /** A faixa do chão molhado (`chaoMolhado`, logo acima do terreno): a camada do chão mora nela. */
  chao?: Container
  /** Os telhados do palco: molham e juntam neve com o chão. */
  telhados?: TelhadosDoClima
  /** Pede um quadro (o chão secando sem nada mais animando). */
  pedir?: () => void
  aoMudar?: (estado: EstadoDaNeblina) => void
  aoMudarAmbiente?: (estado: EstadoDoAmbiente) => void
}): NeblinaDoEditor {
  const neblina = createNeblinaRenderer(dep.renderer, { ticker: dep.ticker, reducedMotion: dep.reducedMotion }, { aoMudar: dep.aoMudar })
  // AMBIENTE (`drawAmbiente.ts`): as partículas logo acima da neblina. O shader compila já, em segundo plano.
  const ambiente = createAmbienteRenderer(
    dep.renderer,
    { ticker: dep.ticker, reducedMotion: dep.reducedMotion, pedir: dep.pedir },
    { aoMudar: dep.aoMudarAmbiente, som: criarSomDaChuva() },
  )
  void aquecerAmbiente(dep.renderer)
  // CHÃO MOLHADO: a camada vai para a faixa dela (o mestre vê tudo: sem máscara); os telhados molham junto.
  dep.chao?.addChild(ambiente.chao)
  ambiente.ligarTelhados(dep.telhados ?? null)
  // O período vai para os dois: a tela chama `renderer.setPeriodo` como antes.
  const renderer: NeblinaRenderer = {
    camada: neblina.camada,
    atualizar: neblina.atualizar,
    setAbrigo: neblina.setAbrigo,
    setPeriodo(periodo) {
      neblina.setPeriodo(periodo)
      ambiente.setPeriodo(periodo)
      atmosfera.setPeriodo(periodo)
    },
    destruir: neblina.destruir,
  }
  const atmosfera = criarAtmosferaNoPalco({ renderer: dep.renderer, mundo: dep.mundo, relogio: dep.ticker, semMovimento: dep.reducedMotion, tela: dep.tela, el: dep.el, alfaDaTinta: ATMOSFERA_NO_EDITOR, casaProtege: CASA_NO_EDITOR })
  dep.nevoaBaixa.addChild(atmosfera.nevoaBaixa)
  const somDaAtmosfera = criarSomDaAtmosfera()
  const pararDeOuvirRaios = ouvirRaios(atmosfera.raio)
  let ultimo: { map: MapData; piso: number; abertos: readonly PredioDaObra[] } | null = null
  function chover(): void {
    if (ultimo === null) return
    const { map, piso } = ultimo
    const n = atmosfera.numeros()
    ambiente.atualizar(entradaDoAmbiente(map, mapaDoPiso(map, piso).ambientePintado, !cenaTemFogo(map.props), true, piso, n, fontesDeCalor(map.props, map.grid).filter((f) => f.piso === piso)))
    somDaAtmosfera.atualizar(n, ventoNaCena(map).forca / 100)
  }
  atmosfera.ligar({ aoMudar: chover, aoTrovejar: somDaAtmosfera.trovao })
  let doPisoAnterior: MapData | null = null
  let deCimaAnterior: MapData | null = null
  let paredesAnteriores: readonly RegionPoint[][] | null = null
  return {
    renderer,
    ambiente: ambiente.camada,
    atmosfera,
    quadro(map, piso, acima) {
      logoAbaixoDe(dep.mundo, atmosfera.ar, acima)
      logoAbaixoDe(dep.mundo, ambiente.camada, atmosfera.ar)
      logoAbaixoDe(dep.mundo, neblina.camada, ambiente.camada)
      logoAbaixoDe(dep.mundo, atmosfera.ceu, neblina.camada)
      const abertos = prediosAMostra(map, piso)
      const mesmosAbertos = ultimo !== null && ultimo.abertos === abertos
      if (ultimo !== null && ultimo.map === map && ultimo.piso === piso && mesmosAbertos) return atmosfera.ceu
      ultimo = { map, piso, abertos }
      const doPiso = mapaDoPiso(map, piso)
      const antes = doPisoAnterior
      doPisoAnterior = doPiso
      // O TETO DO PISO DE CIMA (`cobertasDoPisoDeCima`): só na cena com pisos.
      const deCima = editandoUmPiso(map, 0) ? mapaDoPiso(map, piso + 1) : null
      const deCimaAntes = deCimaAnterior
      deCimaAnterior = deCima
      const largura = map.width * map.grid
      const altura = map.height * map.grid
      const mudouOVento = antes === null || antes.ambiente !== doPiso.ambiente || antes.atmosferaNaTela !== doPiso.atmosferaNaTela
      const outroMapa = antes === null || antes.id !== doPiso.id || antes.grid !== doPiso.grid || antes.width !== doPiso.width || antes.height !== doPiso.height
      if (mudouOVento || outroMapa) {
        atmosfera.definir(map.atmosferaNaTela ?? null, { id: map.id, largura, altura, grid: map.grid, vento: vetorDoVento(ventoNaCena(map)), efeitos: true })
      }
      // O abrigo só muda com sala, parede, porta, caverna, telhado aberto da capital ou o que a atmosfera conta como sala: o resto do mapa mudou e ele não, nada a refazer.
      const paredes = salasDeParedes(map, piso)
      const mudouOAbrigo = antes === null || !mesmosAbertos || paredesAnteriores !== paredes || antes.cavernas !== doPiso.cavernas || antes.regions !== doPiso.regions || antes.walls !== doPiso.walls || antes.grid !== doPiso.grid || antes.width !== doPiso.width || antes.height !== doPiso.height || mudouOChao(deCimaAntes, deCima)
      paredesAnteriores = paredes
      if (mudouOAbrigo) {
        ambiente.setAbrigo(comOQueFechaOCeu(abrigoDoMestre(doPiso, deCima === null ? [] : cobertasDoPisoDeCima(deCima, doPiso), abertos), map, piso), largura, altura, map.grid)
        neblina.setAbrigo(ambiente.ar(), largura, altura)
      }
      if (mudouOAbrigo || antes === null || antes.props !== doPiso.props) atmosfera.setAbrigo(ambiente.seco(), altosDaNevoa(doPiso))
      if (mudouOVento || antes === null || antes.alturas !== doPiso.alturas || antes.ambientePintado !== doPiso.ambientePintado || antes.props !== doPiso.props || antes.cidade?.quintal !== doPiso.cidade?.quintal || antes.cidade?.tirado !== doPiso.cidade?.tirado || antes.grid !== doPiso.grid || antes.width !== doPiso.width || antes.height !== doPiso.height) {
        definirVentoDaCena(ventoEscolhido(map))
        chover()
      }
      // AS POÇAS saem das Texturas e do terreno do piso à vista: a MESMA lista de peças que o terreno desenha (`sceneState`).
      ambiente.setPocas({ mapa: doPiso, texturas: doPiso.texturas, floor: doPiso.floor })
      // Só a neblina importa daqui para baixo: o resto do mapa mudou e ela não, nada a refazer.
      if (antes !== null && antes.neblina === doPiso.neblina && antes.neblinaPintada === doPiso.neblinaPintada && antes.width === doPiso.width && antes.height === doPiso.height && antes.grid === doPiso.grid) {
        return atmosfera.ceu
      }
      neblina.atualizar({
        largura: map.width * map.grid,
        altura: map.height * map.grid,
        grid: map.grid,
        inteira: intensidadeDoMapaInteiro(map),
        densidade: densidadeDoMapaInteiro(map),
        cor: corDoMapaInteiro(map),
        pintada: doPiso.neblinaPintada,
        animar: true,
      })
      return atmosfera.ceu
    },
    destruir() {
      pararDeOuvirRaios()
      somDaAtmosfera.destruir()
      atmosfera.destruir()
      neblina.destruir()
      ambiente.destruir()
    },
  }
}

/** O chão de um piso mudou (peça, sala, desenho ou textura): o teto que ele faz embaixo precisa ser refeito. */
function mudouOChao(antes: MapData | null, agora: MapData | null): boolean {
  if (antes === null || agora === null) return antes !== agora
  return antes.floor !== agora.floor || antes.regions !== agora.regions || antes.drawings !== agora.drawings || antes.texturas !== agora.texturas
}

/**
 * O que a tela entrega ao `drawAmbiente.ts`, igual no mestre e no jogador.
 * `semFogo` = a cena não tem fogo: só então brasas e fumaça do mapa inteiro
 * saem daqui; com fogo, elas nascem dos fogos (`particulasDoMapa.ts`). A
 * fumaça TINGIDA é um gás da cena e sai sempre daqui. O pincel vale sempre.
 * `n` = o que a ATMOSFERA faz cair agora: soma por cima, no maior dos dois, e o
 * que o mestre escolheu na chuva, na neve e nas brasas fica como ele deixou.
 * `calor` = as fontes que derretem a neve do chão; o recorte do jogador já é de um piso só, e o editor filtra as do dele.
 */
export function entradaDoAmbiente(map: MapData, pintada: readonly PinceladaDeAmbiente[] | undefined, semFogo: boolean, animar: boolean, piso = 0, n: NumerosDaAtmosfera | null = null, calor = fontesDeCalor(map.props, map.grid)): EntradaDoAmbiente | null {
  const corFumaca = corDaFumaca(map)
  // A cinza de um vulcão em erupção vai à parte: a chave "Folhas e cinzas" do mestre, a intensidade e o tipo dela ficam como ele deixou.
  const doVulcao = cinzaDasErupcoes(map.erupcaoNaTela ?? erupcoesDoAndar(map, piso)) * CINZA_NO_MAXIMO
  const cinzaDaErupcao = Math.max(doVulcao, n?.cinzas ?? 0)
  const doMestre: Record<EfeitoDoAmbiente, number> = {
    chuva: intensidadeNoMapaInteiro(map, 'chuva'),
    brasas: semFogo ? intensidadeNoMapaInteiro(map, 'brasas') : 0,
    neve: intensidadeNoMapaInteiro(map, 'neve'),
    folhas: intensidadeNoMapaInteiro(map, 'folhas'),
    fumaca: semFogo || corFumaca !== undefined ? intensidadeNoMapaInteiro(map, 'fumaca') : 0,
  }
  const inteira = n === null ? doMestre : { ...doMestre, chuva: Math.max(doMestre.chuva, n.chuva), brasas: Math.max(doMestre.brasas, n.brasas), neve: Math.max(doMestre.neve, n.neve) }
  const chuvaDeFogo = intensidadeDaChuvaDeFogo(map)
  const areia = n?.areia ?? 0
  const tempestade = map.ambiente?.tempestadeDeFerro
  const temAlgo = areia > 0 || EFEITOS_DO_AMBIENTE.some((e) => inteira[e] > 0) || (pintada ?? []).some((p) => p.tipo === 'pincel') || chuvaDeFogo > 0 || tempestade?.ligada === true || cinzaDaErupcao > 0
  if (!temAlgo) return null
  return {
    largura: map.width * map.grid,
    altura: map.height * map.grid,
    grid: map.grid,
    inteira,
    corDaFumaca: corFumaca,
    pintada,
    folhas: tipoDeFolhas(map),
    cinzaDaErupcao,
    ...(n === null || areia <= 0 ? {} : { areia, corDaAreia: n.brancura > 0 ? n.corDaBrancura : n.corDaNevoa }),
    ...(n === null ? {} : { naCaverna: { chuva: doMestre.chuva, brasas: doMestre.brasas, neve: doMestre.neve, cinzas: doVulcao, areia: 0 } }),
    vento: vetorDoVento(ventoNaCena(map)),
    animar,
    // A atmosfera com raios traz os dela: dois relógios de relâmpago na mesma tela piscariam demais.
    relampago: (n?.raiosPorMinuto ?? 0) > 0 ? 'nao' : relampagoDoMapa(map),
    somDaChuva: somDaChuvaLigado(map) && (n === null || n.chuva <= intensidadeNoMapaInteiro(map, 'chuva') || n.som > 0),
    chaoMolha: chaoMolhaLigado(map),
    chuvaDeFogo,
    calor,
    ...(tempestade?.ligada === true ? { tempestade: { tempestade, pontas: pontasDeFerro(map) } } : {}),
  }
}

/** O que a tela diz depois de pintar ou apagar; `null` = deu certo. */
export function avisoDoPincel(resultado: ResultadoDaNeblina, efeito: EfeitoDoPainel): string | null {
  if (resultado === 'cheio') return AVISOS_DA_NEBLINA[resultado]
  if (resultado !== 'sem-neblina') return null
  return efeito === 'neblina' ? AVISOS_DA_NEBLINA[resultado] : `Não há ${NOME_PINTADO[efeito]} pintada aqui para a borracha tirar.`
}

export interface GestoDaNeblina {
  /** Começa a pincelada no ponto; Alt troca pincel e borracha só nela. */
  comecar: (p: RegionPoint, altKey: boolean) => void
  mover: (p: RegionPoint) => void
  /** Solta: a pincelada inteira vira UMA mudança no mapa. `null` = soltou fora do palco (o que já foi pintado vale). */
  soltar: (p: RegionPoint | null) => void
  /** Esc ou troca de ferramenta: a pincelada não vira passo. */
  cancelar: () => void
  emGesto: () => boolean
}

/** Cor do rascunho: a bruma clara do pincel e o escuro da borracha (o mesmo do esconder). */
const COR_DO_PINCEL = 0xe6eaee
const COR_DA_BORRACHA = 0x1a1f2b

export function criarGestoDaNeblina(dep: { rascunho: Graphics; avisar: (texto: string) => void }): GestoDaNeblina {
  let pontos: RegionPoint[] = []
  let tipo: 'pincel' | 'borracha' = 'pincel'
  let raio = 0
  let forca = 0
  let densidade = 0
  /** A cor escolhida (`null` = a de sempre): só a neblina e a fumaça a usam. */
  let corDaMao: string | null = null
  /** O efeito da pincelada, fixo do começo ao fim (trocar no painel no meio não a divide). */
  let efeito: EfeitoDoPainel = 'neblina'

  function desenhar(): void {
    const g = dep.rascunho
    g.clear()
    const [primeiro, ...resto] = pontos
    if (primeiro === undefined) return
    const doPincel = corDaMao === null ? COR_DO_PINCEL : numeroDaCor(corDaMao)
    const cor = tipo === 'pincel' ? doPincel : COR_DA_BORRACHA
    const alfa = tipo === 'pincel' ? 0.2 + forca * 0.35 : 0.4
    if (resto.length === 0) {
      g.circle(primeiro.x, primeiro.y, raio).fill({ color: cor, alpha: alfa })
      return
    }
    g.moveTo(primeiro.x, primeiro.y)
    for (const p of resto) g.lineTo(p.x, p.y)
    g.stroke({ width: raio * 2, color: cor, alpha: alfa, cap: 'round', join: 'round' })
  }

  /** Um ponto novo só depois de andar um quarto do raio: a pincelada não guarda um ponto por pixel. */
  function estender(p: RegionPoint): void {
    const ultimo = pontos[pontos.length - 1]
    if (ultimo !== undefined && Math.hypot(p.x - ultimo.x, p.y - ultimo.y) < raio * 0.25) return
    pontos.push({ x: p.x, y: p.y })
    desenhar()
  }

  return {
    comecar(p, altKey) {
      const { modo, tamanho, forca: daMao, densidade: densidadeDaMao, cor: corEscolhida, efeito: daVez } = usePincelDaNeblina.getState()
      efeito = daVez
      const borracha = modo === 'borracha'
      tipo = borracha !== altKey ? 'borracha' : 'pincel'
      raio = raioDoPincelDeNeblina(useMapStore.getState().map, tamanho)
      forca = daMao
      densidade = densidadeDaMao
      corDaMao = efeito === 'neblina' || efeito === 'fumaca' ? corEscolhida : null
      pontos = [{ x: p.x, y: p.y }]
      desenhar()
    },
    mover(p) {
      if (pontos.length > 0) estender(p)
    },
    soltar(p) {
      if (p !== null && pontos.length > 0) estender(p)
      const feitos = pontos
      pontos = []
      dep.rascunho.clear()
      if (feitos.length === 0) return
      // AMBIENTE: o pincel pinta o efeito escolhido no painel; a neblina segue nos campos dela.
      const cor = corDaMao ?? undefined
      const resultado =
        efeito === 'neblina'
          ? useMapStore.getState().pintarNeblina({ tipo, forca, raio, pontos: feitos, densidade, cor })
          : useMapStore.getState().pintarAmbiente({ efeito, tipo, forca, raio, pontos: feitos, cor })
      const aviso = avisoDoPincel(resultado, efeito)
      if (aviso !== null) dep.avisar(aviso)
    },
    cancelar() {
      if (pontos.length === 0) return
      pontos = []
      dep.rascunho.clear()
    },
    emGesto: () => pontos.length > 0,
  }
}
