/**
 * DADOS 3D, E4: o efeito 'teste' (a Marca, sair do selo, o fim da vez e as outras origens) no Palco da batalha. Antes o
 * teste chegava como 'reacao' e o hexágono dizia "Esquivou"; agora é uma caixa junto de quem rola: quem e o atributo, a
 * mesa 3D com o d20 que VEIO do host (nunca sorteia), a conta, a CD (ou quem resiste) e a palavra do teste.
 *
 * O veredito tem três caras (a preferência do aparelho, E7): A papel e carimbo (padrão), B faixa, C tom na cor do
 * atributo. O 20 e o 1 natural só destacam (a mesa e o selo "20 natural"); quem decide é o total.
 *
 * Tempo (D-8): o arremesso assenta em 0,95-1,15 s e o veredito surge no `aoRevelar` (~0,82 s). A fila do Palco segue em
 * até 1,5 s (`TETO_DO_TESTE_MS`); a caixa fica mais 300 ms e some em 160 ms em paralelo, como o d20 da reação. Modo curto
 * (2 ou mais efeitos esperando: a vez do robô): segura 120 ms e some logo. Pular: a mesa termina em 0,16 s e a caixa sai
 * na hora. Movimento reduzido: tudo só em opacidade, o d20 já parado, e a caixa segura 650 ms (igual ao d20 2D).
 */
import './tocarTeste3D.css'
import type { OrigemDoTeste, TesteNaTela } from '../../lib/batalha/combate'
import { palavraDoTeste } from '../../lib/batalha/palavraDoTeste'
import { LADOS_DOS_DADOS, type DadoPedido } from '../../lib/dados3d/corpos'
import { corDoAtributo, type EstiloDoDado } from '../../lib/dados3d/estilos'
import { contaDoTeste, contraDoTeste, quemRolaOTeste } from '../batalha/dadosDoMenu'
import { criarMesaDeDados } from './mesaDeDados'

/** O pedaço do Palco (EfeitosDaBatalha) que o teste usa: a camada, o pulo e as animações que o pulo termina. */
export interface PalcoDoTeste {
  readonly camada: HTMLElement
  readonly pulando: boolean
  readonly pulaveis: Set<() => void>
  animar(el: Element, quadros: Keyframe[], opcoes: KeyframeAnimationOptions): Promise<void>
  esperar(ms: number): Promise<void>
  criar(classe: string): HTMLElement
}

export interface PedidoDoTeste3D {
  /** O efeito: `seq` é a semente do arremesso (D-1: mestre e jogador veem o mesmo). */
  efeito: { seq: number; origem: OrigemDoTeste; testes: readonly TesteNaTela[] }
  nomeDe: (tokenId: string) => string
  /** A ficha de quem rola na camada (px); `null` = fora da tela: a caixa vai para o alto, no meio. */
  onde: { x: number; y: number; raio: number } | null
  estilo: EstiloDoDado
  reduzido: boolean
  /** 2 ou mais efeitos esperando na fila: segura pouco. */
  curto: boolean
}

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** A fila do Palco anda em até 1,5 s por teste (D-8). */
const TETO_DO_TESTE_MS = 1500
/** O veredito sempre fica à vista ao menos isto na fila (o 20/1 natural assenta mais tarde). */
const SEGURA_MINIMO_MS = 120
const SEGURA_CURTO_MS = 120
/** Movimento reduzido: o mesmo tempo de leitura do d20 2D da reação. */
const SEGURA_REDUZIDO_MS = 650
/** Depois da fila andar, a caixa fica mais um pouco e some em paralelo (o d20 da reação fica 500 ms). */
const FICA_DEPOIS_MS = 300
const SAI_MS = 160
const ENTRA_MS = 200
const REDUZIDO_MS = 150
/** O vão entre a ficha e a caixa, e entre a caixa e a borda da camada. */
const VAO_PX = 12
const BORDA_PX = 8
/** Sem ficha à vista, a caixa fica no alto (longe do menu da vez, que mora embaixo). */
const ALTO_SEM_FICHA = 0.12
/** Entre um teste e o seguinte na mesma caixa (zona, fim da vez com vários selos). */
const CASCATA_MS = 40

function filho<K extends keyof HTMLElementTagNameMap>(pai: HTMLElement, tag: K, classe: string, conteudo = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  el.className = classe
  // Texto sempre por textContent: nome de ficha e de atributo vêm de quem joga.
  if (conteudo !== '') el.textContent = conteudo
  pai.appendChild(el)
  return el
}

/** Os d20 já rolados que vão para a mesa: o de quem rola, o descartado da vantagem e o de quem resiste. */
export function dadosDoTeste(testes: readonly TesteNaTela[]): DadoPedido[] {
  const dados: DadoPedido[] = []
  for (const teste of testes) {
    dados.push({ lados: LADOS_DOS_DADOS.find((opcao) => opcao === teste.lados) ?? 20, valor: teste.d20 })
    if (teste.outro !== undefined) dados.push({ lados: 20, valor: teste.outro })
    if (teste.contra.tipo === 'rolagem') {
      dados.push({ lados: 20, valor: teste.contra.d20 })
      if (teste.contra.outro !== undefined) dados.push({ lados: 20, valor: teste.contra.outro })
    }
  }
  return dados
}

/** A caixa junto da ficha (à direita; sem espaço, à esquerda), sempre dentro da camada. */
function posicionar(caixa: HTMLElement, camada: HTMLElement, onde: PedidoDoTeste3D['onde']): string {
  const largura = caixa.offsetWidth
  const altura = caixa.offsetHeight
  const limiteX = Math.max(BORDA_PX, camada.clientWidth - largura - BORDA_PX)
  const limiteY = Math.max(BORDA_PX, camada.clientHeight - altura - BORDA_PX)
  let x: number
  let y: number
  if (onde === null) {
    x = (camada.clientWidth - largura) / 2
    y = camada.clientHeight * ALTO_SEM_FICHA
  } else {
    const direita = onde.x + onde.raio + VAO_PX
    x = direita + largura <= camada.clientWidth - BORDA_PX ? direita : onde.x - onde.raio - VAO_PX - largura
    y = onde.y - altura / 2
  }
  x = Math.min(limiteX, Math.max(BORDA_PX, x))
  y = Math.min(limiteY, Math.max(BORDA_PX, y))
  return `translate(${Math.round(x)}px, ${Math.round(y)}px)`
}

export async function tocarTeste3D(palco: PalcoDoTeste, pedido: PedidoDoTeste3D): Promise<void> {
  const { efeito, nomeDe, estilo, reduzido, curto } = pedido
  const [primeiro] = efeito.testes
  if (primeiro === undefined) return
  const inicio = performance.now()
  const sozinho = efeito.testes.length === 1
  // O 20 e o 1 natural só existem no d20: no dado da queda (d6, d10), o 1 é só o número mais baixo.
  const natural20ou1 = sozinho && primeiro.lados === undefined && (primeiro.d20 === 20 || primeiro.d20 === 1) ? primeiro.d20 : null
  const caixa = palco.criar('dados3d-teste')
  // O que a caixa diz, a região viva já anuncia (anuncioDoEfeito): a caixa é só para os olhos.
  caixa.setAttribute('aria-hidden', 'true')
  caixa.dataset.estilo = estilo
  caixa.dataset.fase = 'rolando'
  caixa.dataset.origem = efeito.origem
  caixa.dataset.quantos = String(efeito.testes.length)
  const passaram = efeito.testes.filter((teste) => teste.passou).length
  caixa.dataset.veredito = passaram === efeito.testes.length ? 'passa' : passaram === 0 ? 'falha' : 'misto'
  caixa.dataset.natural = natural20ou1 === null ? '' : String(natural20ou1)
  filho(caixa, 'p', 'dados3d-teste__titulo', sozinho ? quemRolaOTeste(primeiro, nomeDe) : `${efeito.testes.length} testes`)

  const mesa = criarMesaDeDados(caixa, { reduzido: () => reduzido, pulando: () => palco.pulando, classe: 'dados3d-teste__mesa' })
  if (sozinho && primeiro.contra.tipo === 'cd') {
    // A CD em marca-d'água à direita do d20 (o d20 do teste para à esquerda do meio).
    const marca = filho(mesa.elemento, 'span', 'dados3d-teste__cd')
    filho(marca, 'span', '', 'CD')
    filho(marca, 'b', '', String(primeiro.contra.cd))
  }

  const linhas = filho(caixa, 'ol', 'dados3d-teste__linhas')
  const partes = efeito.testes.map((teste) => {
    const linha = filho(linhas, 'li', 'dados3d-teste__linha')
    linha.dataset.veredito = teste.passou ? 'passa' : 'falha'
    if (!sozinho) filho(linha, 'span', 'dados3d-teste__quem', quemRolaOTeste(teste, nomeDe))
    const conta = filho(linha, 'span', 'dados3d-teste__conta', `${contaDoTeste(teste)} · ${contraDoTeste(teste, nomeDe)}`)
    const palavra = filho(linha, 'span', 'dados3d-teste__palavra', palavraDoTeste(efeito.origem, teste.lado, teste.passou))
    return { conta, palavra }
  })
  const natural = sozinho ? filho(caixa, 'span', 'dados3d-teste__natural', natural20ou1 === null ? '' : `${natural20ou1} natural`) : null

  const base = posicionar(caixa, palco.camada, pedido.onde)
  caixa.style.transform = base
  void palco.animar(caixa, reduzido ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `${base} translateY(6px)` }, { opacity: 1, transform: base }], { duration: reduzido ? REDUZIDO_MS : ENTRA_MS, easing: EASE })

  let revelado = false
  const revelar = () => {
    if (revelado) return
    revelado = true
    caixa.dataset.fase = 'pronto'
    const sobe = (el: HTMLElement, atraso: number) =>
      void palco.animar(el, reduzido ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: reduzido ? REDUZIDO_MS : ENTRA_MS, delay: atraso, easing: EASE })
    if (natural !== null && natural.textContent !== '') sobe(natural, 0)
    partes.forEach(({ conta, palavra }, i) => {
      const atraso = i * CASCATA_MS
      sobe(conta, atraso)
      if (reduzido || estilo === 'C') return sobe(palavra, atraso + 100)
      // A: o carimbo bate (cresce 18% e assenta, já torto); B: a faixa corre da esquerda.
      const quadros: Keyframe[] = estilo === 'A' ? [{ opacity: 0, transform: 'rotate(-4deg) scale(1.18)' }, { opacity: 1, transform: 'rotate(-4deg) scale(1)' }] : [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }]
      void palco.animar(palavra, quadros, { duration: estilo === 'A' ? ENTRA_MS : 260, delay: atraso + 100, easing: EASE })
    })
  }

  const dados = dadosDoTeste(efeito.testes)
  palco.pulaveis.add(mesa.pular)
  try {
    await mesa.rolar({
      dados,
      semente: efeito.seq,
      // A mesa do teste tem vaga para um d20 só; a vantagem, o resistido e vários testes rolam na mesa livre.
      modo: dados.length === 1 ? 'teste' : 'livre',
      estilo,
      cor: corDoAtributo(primeiro.atributo === '' ? nomeDe(primeiro.tokenId) : primeiro.atributo),
      destacarNatural: true,
      aoRevelar: revelar,
    })
  } catch {
    // d20 fora de 1-20 (o fio do site não confere os efeitos): sem mesa, só o texto.
    mesa.elemento.hidden = true
  } finally {
    palco.pulaveis.delete(mesa.pular)
  }
  revelar()

  if (reduzido) await palco.esperar(SEGURA_REDUZIDO_MS)
  else if (curto) await palco.esperar(SEGURA_CURTO_MS)
  else await palco.esperar(Math.max(SEGURA_MINIMO_MS, TETO_DO_TESTE_MS - (performance.now() - inicio)))
  void palco.animar(caixa, [{ opacity: 1 }, { opacity: 0 }], { duration: SAI_MS, delay: curto || reduzido ? 0 : FICA_DEPOIS_MS, easing: EASE, fill: 'forwards' }).then(() => {
    mesa.parar()
    caixa.remove()
  })
}
