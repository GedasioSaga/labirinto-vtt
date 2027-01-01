import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import type { MovimentoDasPortas, PodeSoar } from '../../pixi/animadorDePortas'
import { criarCanhoesNoPalco } from '../../pixi/cidade/canhoesNoPalco'
import { cidadeDoMapa, solDaCidade } from '../../pixi/cidade/cenaDaCidade'
import { criarCidadeNoPalco, type CidadeNoPalco } from '../../pixi/cidade/cidadeNoPalco'
import { criarNomesDosMonumentos, nomesDaCidade } from '../../pixi/cidade/nomesDosMonumentos'
import { criarPortoesNoPalco, type PortoesNoPalco } from '../../pixi/cidade/portoesNoPalco'
import { criarTelhadosAbertos, type TelhadosAbertos } from '../../pixi/cidade/telhadosAbertos'
import { prediosComGente, prediosDoMapa, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { portoesDePe } from '../../regras/cidade/portoes'
import type { MapData, Periodo, RegionPoint } from '../../types/map'
import { portaAVistaAntesEDepois } from '../quandoTocarSom'
import { prefersReducedMotion } from './constantes'
import { criarVeuDosTelhados, type VeuDosTelhados } from './veuDosTelhados'

/** O que os portões da muralha seguem das outras portas dela. */
export interface PortasDela {
  readonly visao: RegionPoint[][]
  /** As que dão para o que ela ainda não viu. */
  readonly porAtravessar: readonly string[]
}

export interface CidadeNaCena {
  /** `comRuas: false` (o modo leve, a camada sem pintura): a rua fica na cor lisa do chão, como todo Caminho. `periodo`: a hora da cena dela, pelo comprimento da sombra. */
  atualizar: (map: MapData, comRuas: boolean, portas: PortasDela, periodo?: Periodo) => void
  /** O telhado que ela só lembra escurece como o chão lembrado. Depois de `atualizar`. */
  escurecer: (map: MapData, visao: RegionPoint[][], brilho: number) => void
  /** Os prédios de telhado aberto na tela dela, depois de `atualizar`. */
  abertos: () => readonly PredioDaObra[]
  ajustarAVista: (vista: Caixa | null) => void
}

function faixa(nome: string): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  // Vazia: escondida, para não custar uma passada de máscara por quadro.
  no.visible = false
  return no
}

const noChao = new WeakMap<Container, Set<string>>()

/** O contêiner do terreno é um só, para o terreno e as ruas: some quando nenhum dos dois tem o que mostrar. */
export function mostrarNoChao(chao: Container, quem: 'terreno' | 'ruas', tem: boolean): void {
  if (chao.destroyed) return
  const quemTem = noChao.get(chao) ?? new Set<string>()
  noChao.set(chao, quemTem)
  if (tem) quemTem.add(quem)
  else quemTem.delete(quem)
  chao.visible = quemTem.size > 0
}

/**
 * A CIDADE NA TELA DA JOGADORA (P30): só as casas e os fundos que o recorte trouxe. As ruas vão junto do terreno e os fundos vão sob a máscara do conhecido; o telhado
 * vai inteiro, por cima da névoa, porque a casa vem inteira ou não vem, e o véu dele (`veuDosTelhados.ts`) escurece a que ela só lembra. O pintor só nasce na primeira casa: a cena sem cidade não paga.
 */
export function montarCidadeNaCena(
  el: HTMLElement,
  { conhecido, terreno, terrenoDeBaixo }: { readonly conhecido: Graphics; readonly terreno: Container; readonly terrenoDeBaixo: Container },
  pedir: () => void,
  movimento: MovimentoDasPortas,
): { readonly cidadeQuintalMask: Graphics; readonly cidadeQuintal: Container; readonly cidadeTelhados: Container; readonly cidade: CidadeNaCena } {
  const cidadeQuintalMask = new Graphics(conhecido.context)
  const cidadeQuintal = faixa('cidadeQuintal')
  const cidadeTelhados = faixa('cidadeTelhados')
  cidadeQuintal.mask = cidadeQuintalMask
  let palco: CidadeNoPalco | null = null
  let veu: VeuDosTelhados | null = null
  let vista: Caixa | null = null
  let desenhado: readonly unknown[] = []
  let abertos: TelhadosAbertos | null = null
  let comGente: readonly PredioDaObra[] = []
  const nomes = criarNomesDosMonumentos()
  // Os canhões da muralha que o recorte trouxe: em cima da pedra, e embaixo do véu do que ela só lembra.
  const canhoes = criarCanhoesNoPalco()
  // OS PORTÕES DA MURALHA (P32): por cima da passarela e embaixo do véu, com a porta como ela a conhece. Nascem com o palco:
  // antes dele ficariam debaixo dos telhados.
  let portoes: PortoesNoPalco | null = null
  let portoesDesenhados = ''
  let visaoDeAntes: RegionPoint[][] | undefined
  function mostrarPortoes(map: MapData, { visao, porAtravessar }: PortasDela): void {
    // Guardada a cada chamada: é a visão logo antes da troca que diz se ela viu alguém mexer na porta.
    const visaoAntes = visaoDeAntes
    visaoDeAntes = visao
    if (portoes === null) return
    const [dePe, grade] = [portoesDePe(map), map.gradeDasCasas ?? map.grid]
    const chave = JSON.stringify([map.id, grade, dePe.size === 0 ? [] : porAtravessar, [...dePe.values()]])
    if (chave === portoesDesenhados) return
    portoesDesenhados = chave
    const podeSoar: PodeSoar = (antes, agora) => portaAVistaAntesEDepois(antes, visaoAntes, agora, visao)
    portoes.atualizar(map.id, dePe, grade, { porAtravessar: new Set(porAtravessar), podeSoar })
  }
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.casasDaCidade = String(conta?.casas ?? 0)
    el.dataset.cidadeFaltam = String(conta?.faltam ?? 0)
  }
  cidadeTelhados.on('destroyed', () => {
    portoes?.destruir()
    palco?.destruir()
    veu?.destruir()
  })
  function mostrarCidade(map: MapData, comRuas: boolean, periodo: Periodo | undefined): void {
    const agora = [comRuas, map.id, map.casasVistas, map.quintalVisto, map.gradeDasCasas, map.floor, map.estiloDasCasas, map.ambiente?.vento, solDaCidade(map, periodo).estica, ...(map.estiloDasCasas?.terreno === undefined ? [undefined, undefined] : [map.aguas, map.regions])]
    if (agora.every((v, i) => v === desenhado[i])) return
    desenhado = agora
    const cidade = cidadeDoMapa(map, periodo)
    if (cidade !== null && palco === null) {
      palco = criarCidadeNoPalco({
        semMovimento: prefersReducedMotion,
        aoMudar: () => {
          contar()
          pedir()
        },
        aoGirar: pedir,
      })
      palco.ajustarAVista(vista)
      abertos = criarTelhadosAbertos(palco.telhados)
      terreno.addChild(palco.ruas)
      terrenoDeBaixo.addChild(palco.terreno)
      cidadeQuintal.addChild(palco.quintal)
      portoes = criarPortoesNoPalco(movimento)
      veu = criarVeuDosTelhados(pedir)
      cidadeTelhados.addChild(palco.telhados, portoes.no, canhoes.no, veu.no, nomes.no)
    }
    mostrarNoChao(terreno, 'ruas', comRuas && cidade !== null && cidade.ruas.some((r) => r.pintada !== undefined))
    if (palco !== null) {
      palco.ruas.renderable = comRuas
      palco.terreno.renderable = comRuas
    }
    cidadeQuintal.visible = cidade !== null
    cidadeTelhados.visible = cidade !== null
    palco?.atualizar(cidade, map.id)
    contar()
  }
  return {
    cidadeQuintalMask,
    cidadeQuintal,
    cidadeTelhados,
    cidade: {
      atualizar(map, comRuas, portas, periodo) {
        mostrarCidade(map, comRuas, periodo)
        // Só as fichas que ela recebe: uma lá dentro que ela vê é a dela, ou a que está no cone da porta aberta.
        const agora = prediosComGente(prediosDoMapa(map), map.tokens)
        if (agora.length !== comGente.length || agora.some((p, i) => p !== comGente[i])) comGente = agora
        abertos?.abrir(comGente)
        nomes.mostrar(nomesDaCidade(map), comGente)
        mostrarPortoes(map, portas)
        canhoes.mostrar(map, map.moveisLembrados === undefined ? map.props : [...map.props, ...map.moveisLembrados])
      },
      escurecer(map, visao, brilho) {
        veu?.atualizar(map, visao, brilho, comGente)
      },
      abertos: () => comGente,
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
        nomes.ajustarOZoom(nova, el.clientWidth)
        if (nova !== null) canhoes.ajustarOZoom(el.clientWidth / Math.max(1, nova.maxX - nova.minX))
      },
    },
  }
}
