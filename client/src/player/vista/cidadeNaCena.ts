import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import { criarCidadeNoPalco, type CidadeNoPalco } from '../../pixi/cidade/cidadeNoPalco'
import { desenharPortoes } from '../../pixi/cidade/portoesNoPalco'
import { portoesDePe } from '../../regras/cidade/portoes'
import type { MapData, RegionPoint } from '../../types/map'
import { prefersReducedMotion } from './constantes'
import { criarVeuDosTelhados, type VeuDosTelhados } from './veuDosTelhados'

export interface CidadeNaCena {
  /** `comRuas: false` (o modo leve, a camada sem pintura): a rua fica na cor lisa do chão, como todo Caminho. */
  atualizar: (map: MapData, comRuas: boolean) => void
  /** O telhado que ela só lembra escurece como o chão lembrado. Depois de `atualizar`. */
  escurecer: (map: MapData, visao: RegionPoint[][], brilho: number) => void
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
  { conhecido, terreno }: { readonly conhecido: Graphics; readonly terreno: Container },
  pedir: () => void,
): { readonly cidadeQuintalMask: Graphics; readonly cidadeQuintal: Container; readonly cidadeTelhados: Container; readonly cidade: CidadeNaCena } {
  const cidadeQuintalMask = new Graphics(conhecido.context)
  const cidadeQuintal = faixa('cidadeQuintal')
  const cidadeTelhados = faixa('cidadeTelhados')
  cidadeQuintal.mask = cidadeQuintalMask
  let palco: CidadeNoPalco | null = null
  let veu: VeuDosTelhados | null = null
  let vista: Caixa | null = null
  let desenhado: readonly unknown[] = []
  // OS PORTÕES DA MURALHA (P32): por cima da passarela e embaixo do véu, com a porta como ela a conhece.
  let portoes: Graphics | null = null
  let portoesDesenhados = ''
  function mostrarPortoes(map: MapData): void {
    const agora = [...portoesDePe(map).values()]
    if (portoes === null && agora.length === 0) return
    const chave = JSON.stringify([map.gradeDasCasas ?? map.grid, agora.map(({ parede, x, y, giro, vao, largura }) => [x, y, giro, vao, largura, parede.door?.open, parede.door?.locked])])
    if (chave === portoesDesenhados) return
    portoesDesenhados = chave
    if (portoes === null) {
      portoes = new Graphics()
      cidadeTelhados.addChildAt(portoes, Math.min(1, cidadeTelhados.children.length))
    }
    portoes.scale.set(map.gradeDasCasas ?? map.grid)
    desenharPortoes(portoes, agora)
  }
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.casasDaCidade = String(conta?.casas ?? 0)
    el.dataset.cidadeFaltam = String(conta?.faltam ?? 0)
  }
  cidadeTelhados.on('destroyed', () => {
    palco?.destruir()
    veu?.destruir()
  })
  return {
    cidadeQuintalMask,
    cidadeQuintal,
    cidadeTelhados,
    cidade: {
      atualizar(map, comRuas) {
        mostrarPortoes(map)
        const agora = [comRuas, map.id, map.casasVistas, map.quintalVisto, map.gradeDasCasas, map.floor]
        if (agora.every((v, i) => v === desenhado[i])) return
        desenhado = agora
        const cidade = cidadeDoMapa(map)
        if (cidade !== null && palco === null) {
          palco = criarCidadeNoPalco({
            semMovimento: prefersReducedMotion,
            aoMudar: () => {
              contar()
              pedir()
            },
          })
          palco.ajustarAVista(vista)
          terreno.addChild(palco.ruas)
          cidadeQuintal.addChild(palco.quintal)
          veu = criarVeuDosTelhados(pedir)
          cidadeTelhados.addChild(palco.telhados, veu.no)
        }
        mostrarNoChao(terreno, 'ruas', comRuas && cidade !== null && cidade.ruas.some((r) => r.pintada !== undefined))
        if (palco !== null) palco.ruas.renderable = comRuas
        cidadeQuintal.visible = cidade !== null
        cidadeTelhados.visible = cidade !== null
        palco?.atualizar(cidade, map.id)
        contar()
      },
      escurecer(map, visao, brilho) {
        veu?.atualizar(map, visao, brilho)
      },
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
      },
    },
  }
}
