/**
 * O PALCO: o lugar, o móvel com a vitrine e o balcão com as coisas que respondem a ela. É o mesmo nas duas telas; quem manda diz só o que
 * mostrar. Tudo mede na régua dele (1080 de altura) e encolhe junto com a janela. Não é do React: ele se mexe a cada gesto.
 */
import { letras } from '../../regras/loja/grade'
import type { LugarDaLoja } from '../../types/mapa/loja'
import { ABRE_O_PONTEIRO, PECAS, type PecaDoBalcao } from '../arte/balanca'
import { PALCO } from '../arte/cenarios'
import { naTela, nitidezDaTela, type Fotos } from './fotos'
import { criarMovimento, type Lugar, type Movimento } from './movimento'
import { animar, el, trocar, type Filhos } from './pecas'
import type { CoisaNoPalco, PedidoAoPintor } from './pedidos'
import type { SomDaLoja } from './som'
import { criarVitrine, type Vitrine } from './vitrine'

const LARG = PALCO.dir - PALCO.esq
const ALTO_DA_PAREDE = 700
/** O pedaço da largura que o móvel pinta, com a sombra dele. */
const MOVEL = { x: -840, w: 1680 }
/** O que precisa caber na largura: na tela dela, o lugar dos dois lados; na do mestre, a vitrine o maior possível. */
const UTIL = { jogadora: 1900, mestre: 1752 }
/** Quanto da altura aparece na tela do mestre: a loja sem a faixa dela. */
const CORTE_DO_MESTRE = PALCO.beira + 4
/** Onde a bandeja aceita o que ela solta, contado do canto da camada, e onde cada coisa pousa nela. */
const BANDEJA = { x: -430 - PALCO.esq, y: 622, w: 860, h: 240 }
const NA_BANDEJA = { x0: -262, x1: 262, y: 792, lado: 108, passo: 122 }
/** O vão entre o que ela leva e o que ela entrega, em coisas. */
const VAO_DA_BANDEJA = 0.6
/** O travessão pende até aqui, em graus, e o prato fica a esta distância do meio. */
const PENDE_ATE = 11
const BRACO = 242
/** A mola da balança: passa um pouco do lugar e volta, como balança de verdade. */
const MOLA = { puxa: 130, freia: 13 }
const COISAS_NO_PRATO = 3
const MOEDAS_NO_PRATO = 15
const CERA_DA_VELA = 112
/** O caixa: no fundo do balcão, embaixo da vitrine. É para lá que as moedas vão e de lá que elas vêm. */
export const CAIXA: Lugar = { x: -PALCO.esq - 40, y: 600, w: 80, h: 80 }

export type TelaDoPalco = keyof typeof UTIL
export interface NaBandeja extends CoisaNoPalco {
  id: string
  lado: 'leva' | 'entrega'
  n: number
  valor: number
  combinada?: boolean
  /** Não vale moeda: a etiqueta diz "presente". */
  presente?: boolean
}
export interface EtiquetaDaLoja {
  rotulo: string
  valor: number
  /** Os preços de antes, riscados. */
  antes: number[]
  final: boolean
}
interface NaBalanca {
  /** De -1 (as moedas pesam mais) a 1 (a coisa pesa mais). */
  peso: number
  moedas: number
  coisas: readonly CoisaNoPalco[]
}
export interface Palco {
  no: HTMLDivElement
  cena: HTMLDivElement
  /** Onde os painéis de baixo entram: a mochila, a conta e os botões. */
  frente: HTMLDivElement
  voo: HTMLDivElement
  bandeja: HTMLDivElement
  sineta: HTMLButtonElement
  vitrine: Vitrine
  movimento: Movimento
  som: SomDaLoja
  fotos: Fotos
  escala(): number
  /** O ponto da tela na régua do palco, contando do canto da camada. */
  ponto(e: { clientX: number; clientY: number }): { x: number; y: number }
  vestir(lugar: LugarDaLoja, fundo: string | undefined): void
  nomear(nome: string, quem: { nome?: string; imagem?: string } | undefined, noticias: readonly { nome: string; texto: string }[]): void
  servir(coisas: readonly NaBandeja[], vazia: string, peca: (x: NaBandeja, lugar: Record<string, string>, foto: HTMLCanvasElement) => HTMLElement): void
  caiNaBandeja(p: { x: number; y: number }): boolean
  /** Onde a próxima coisa vai pousar, ou onde esta já está. */
  vagaNaBandeja(id: string): Lugar
  acender(acesa: boolean, resta: number): void
  escrever(bilhete: { texto: string; vez: number } | null): void
  tocarSineta(): void
  pesar(b: NaBalanca): void
  etiquetar(e: EtiquetaDaLoja | null): void
  carimbar(texto: string | null, tom?: 'bom' | 'ruim'): void
  fechar(): void
}

interface OndeVive {
  tela: TelaDoPalco
  /** O sorteio do veio da madeira e das pedras: o mesmo em todas as telas da mesma loja. */
  semente: number
  fotos: Fotos
  som: SomDaLoja
  calmo: () => boolean
  /** O tamanho ou a página mudou: quem manda mostra tudo outra vez. */
  aoMudar: () => void
}

export function criarPalco({ tela, semente, fotos, som, calmo, aoMudar }: OndeVive): Palco {
  const camadaDe = (nome: string): HTMLCanvasElement => el('canvas', { class: `camada ${nome}`, attr: { 'aria-hidden': 'true' } })
  const div = (nome: string, attr: Record<string, string> = {}): HTMLDivElement => el('div', { class: nome, attr })
  const camadas = { parede: camadaDe('parede'), movel: camadaDe('movel'), balcao: camadaDe('balcao') }
  const [placa, jornal, frente] = [div('placa'), div('jornal'), div('frente')]
  const bandeja = div('bandeja', { role: 'group', 'aria-label': 'Bandeja' })
  const bilhete = div('bilhete', { role: 'status', 'aria-live': 'polite' })
  const cera = el('div', { class: 'vela__corpo' }, el('i', { class: 'vela__cera' }), el('i', { class: 'vela__pavio' }), el('i', { class: 'vela__chama' }))
  const vela = el('div', { class: 'vela', attr: { 'aria-hidden': 'true' } }, div('vela__luz'), el('div', { class: 'vela__cano' }, cera), el('i', { class: 'vela__prato' }))
  const etiqueta = div('etiqueta')
  const carimbo = div('carimbo', { role: 'status' })
  const voo = div('voo', { 'aria-hidden': 'true' })
  const sineta = el('button', { class: 'sineta', attr: { type: 'button', 'aria-label': 'Tocar a sineta', title: 'Tocar a sineta: o mestre fica sabendo' } })
  const prato = (de: string): { no: HTMLDivElement; pilha: HTMLDivElement; peca: HTMLCanvasElement } => {
    const [pilha, peca] = [div('prato__pilha'), el('canvas', { class: 'peca-do-balcao' })]
    return { no: el('div', { class: `prato prato--${de}` }, peca, pilha), pilha, peca }
  }
  const [comMoedas, comCoisas] = [prato('moedas'), prato('coisas')]
  const [travessao, ponteiro, pe] = [div('travessao'), div('ponteiro'), div('balanca__pe')]
  const balanca = el('div', { class: 'balanca', attr: { 'aria-hidden': 'true' } }, comMoedas.no, comCoisas.no, pe, ponteiro, travessao)
  let k = 1
  let nitidez = 0
  const pintado = new Map<string, string>()
  const vitrine = criarVitrine({ fotos, calmo, escala: () => k, nitidez: () => nitidez, aoVirar: aoMudar })
  const cena = el('div', { class: 'cena', attr: { 'data-modo': 'loja' } }, camadas.parede, jornal, camadas.movel, placa, vitrine.no, vitrine.abas, vitrine.folhas, div('penumbra'), camadas.balcao, bandeja, sineta, bilhete, balanca, etiqueta, vela, carimbo, frente, voo)
  const no = el('div', { class: 'palco' }, cena)
  const movimento = criarMovimento(voo, fotos, calmo, () => k)

  function ajustar(): void {
    const { clientWidth: w, clientHeight: h } = no
    if (w === 0 || h === 0) return
    const alto = tela === 'mestre' ? CORTE_DO_MESTRE : PALCO.alto
    k = Math.min(h / alto, w / UTIL[tela])
    cena.style.transform = `translate(${w / 2 + PALCO.esq * k}px, ${h - alto * k}px) scale(${k})`
    // Onde a tela começa, na régua do palco: na tela larga e baixa as bordas do lugar ficam de fora, e a placa chega para dentro.
    cena.style.setProperty('--borda', `${(-PALCO.esq - w / 2 / k).toFixed(1)}px`)
    // Um ponto da tela, na régua do palco: por ele o que é de mexer não encolhe junto com a loja.
    cena.style.setProperty('--ponto', `${(1 / k).toFixed(3)}px`)
    const { nome, preco } = letras(k)
    cena.style.setProperty('--letra-nome', `${nome}px`)
    cena.style.setProperty('--letra-preco', `${preco}px`)
    const fino = Number((k * nitidezDaTela()).toFixed(3))
    if (nitidez === fino) return
    nitidez = fino
    pintado.clear()
    vitrine.refazer()
    for (const parte of cena.querySelectorAll<HTMLElement>('[data-s]')) delete parte.dataset.s
    pintarPecas()
    aoMudar()
  }
  const olheiro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(ajustar)
  olheiro?.observe(no)

  /** A balança e a sineta, no tamanho da vez. */
  function pintarPecas(): void {
    const pintar = (c: HTMLCanvasElement, nome: PecaDoBalcao): void => {
      const { w, h } = PECAS[nome]
      fotos.pintura(c, { faz: 'peca', nome, w: Math.round(w * nitidez), h: Math.round(h * nitidez), e: nitidez }, w, h)
    }
    for (const [onde, nome] of [[pe, 'pe'], [ponteiro, 'ponteiro'], [travessao, 'travessao'], [sineta, 'sineta']] as const) {
      const c = el('canvas', { class: 'peca-do-balcao' })
      onde.replaceChildren(c)
      pintar(c, nome)
    }
    for (const p of [comMoedas, comCoisas]) {
      const c = el('canvas', { class: 'peca-do-balcao' })
      p.peca.replaceWith(c)
      p.peca = c
      pintar(c, 'prato')
    }
  }
  /** Pede uma pintura só quando ela mudou, e mostra se ainda for a da vez. */
  function camada(nome: keyof typeof camadas, pedido: PedidoAoPintor, fundo?: string): void {
    const chave = JSON.stringify(pedido)
    if (pintado.get(nome) === chave) return
    pintado.set(nome, chave)
    void fotos.lugar(pedido, fundo).then((pronta) => {
      if (pronta === null) return
      if (pintado.get(nome) !== chave) return pronta.close()
      naTela(camadas[nome], pronta)
      camadas[nome].dataset.pronta = ''
    })
  }

  // ---------------------------------------------------------------- a balança
  const pende = { alvo: 0, onde: 0, vai: 0 }
  let quadro = 0
  let antes = 0
  function porBalanca(): void {
    const graus = pende.onde * PENDE_ATE
    const desce = Math.sin((graus * Math.PI) / 180) * BRACO
    travessao.style.transform = `rotate(${graus.toFixed(2)}deg)`
    ponteiro.style.transform = `rotate(${(pende.onde * ABRE_O_PONTEIRO).toFixed(2)}deg)`
    comMoedas.no.style.transform = `translateY(${(-desce).toFixed(1)}px)`
    comCoisas.no.style.transform = `translateY(${desce.toFixed(1)}px)`
  }
  /** Os quadros só correm enquanto a balança balança. */
  function balancar(agora: number): void {
    const s = Math.min(0.032, (agora - antes) / 1000)
    antes = agora
    pende.vai += ((pende.alvo - pende.onde) * MOLA.puxa - pende.vai * MOLA.freia) * s
    pende.onde += pende.vai * s
    const parou = Math.abs(pende.alvo - pende.onde) < 0.002 && Math.abs(pende.vai) < 0.01
    if (parou) Object.assign(pende, { onde: pende.alvo, vai: 0 })
    porBalanca()
    quadro = parou ? 0 : requestAnimationFrame(balancar)
  }

  let bilheteNaTela: string | null = null
  let naEtiqueta: string | null = null
  let noCarimbo: string | null = null
  const partesDaBandeja = (coisas: readonly NaBandeja[]): { comeco: number; passo: number; vao: number } => {
    // Tudo no meio; quando ela leva e entrega ao mesmo tempo, um vão separa os dois montes.
    const vao = coisas.some((x) => x.lado === 'leva') && coisas.some((x) => x.lado === 'entrega') ? VAO_DA_BANDEJA : 0
    const passo = Math.min(NA_BANDEJA.passo, (NA_BANDEJA.x1 - NA_BANDEJA.x0) / Math.max(1, coisas.length - 1 + vao))
    return { vao, passo, comeco: (NA_BANDEJA.x0 + NA_BANDEJA.x1 - (coisas.length - 1 + vao) * passo) / 2 }
  }

  return {
    no, cena, frente, voo, bandeja, sineta, vitrine, movimento, som, fotos,
    escala: () => k,
    ponto(e) {
      const r = voo.getBoundingClientRect()
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }
    },
    // Chamar depois de `vitrine.mostrar`: as tábuas ficam onde a grade manda.
    vestir(lugar, fundo) {
      cena.dataset.cenario = lugar
      if (nitidez === 0) return
      const e = nitidez
      const em = (x: number): number => Math.round(x * e)
      camada('parede', { faz: 'parede', lugar, semente, ...(fundo === undefined ? {} : { fundo }), w: em(LARG), h: em(ALTO_DA_PAREDE), e }, fundo)
      camada('movel', { faz: 'movel', lugar, ...vitrine.movel(), vazado: fundo !== undefined, w: em(MOVEL.w), h: em(ALTO_DA_PAREDE), e, x: MOVEL.x })
      camada('balcao', { faz: 'balcao', lugar, semente, w: em(LARG), h: em(PALCO.alto - PALCO.tampo + 4), e, y: PALCO.tampo - 4 })
    },
    nomear(nome, quem, noticias) {
      const { nome: deQuem = '', imagem } = quem ?? {}
      placa.hidden = nome === '' && deQuem === '' && imagem === undefined
      trocar(placa, [nome, deQuem, imagem, nitidez], () => [
        imagem !== undefined && el('div', { class: 'placa__imagem' }, fotos.foto({ imagem, nome: deQuem, desenho: 'curiosidade' }, 104, 104, { modo: 'mini', e: nitidez })),
        nome !== '' && el('strong', { texto: nome }), deQuem !== '' && el('span', { texto: deQuem })])
      jornal.hidden = noticias.length === 0
      trocar(jornal, noticias, (): Filhos => [el('b', { class: 'jornal__topo', texto: 'Notícias' }), noticias.map((n) => el('p', {}, el('b', { texto: n.nome }), ` ${n.texto}`))])
    },
    servir(coisas, vazia, peca) {
      trocar(bandeja, [coisas, vazia, nitidez], () => {
        if (coisas.length === 0) return el('p', { class: 'bandeja__vazia', texto: vazia })
        const { comeco, passo, vao } = partesDaBandeja(coisas)
        return coisas.map((x, i) => {
          const cx = comeco + (i + (x.lado === 'leva' ? 0 : vao)) * passo
          const { lado } = NA_BANDEJA
          return peca(x, { left: `${cx - PALCO.esq - lado / 2}px`, top: `${NA_BANDEJA.y - lado}px`, width: `${lado}px`, height: `${lado}px` }, fotos.foto(x, lado, lado, { modo: 'livre', e: nitidez }))
        })
      })
    },
    caiNaBandeja: (p) => p.x > BANDEJA.x && p.x < BANDEJA.x + BANDEJA.w && p.y > BANDEJA.y && p.y < BANDEJA.y + BANDEJA.h,
    vagaNaBandeja(id) {
      const ja = bandeja.querySelector(`[data-id="${CSS.escape(id)}"]`)
      if (ja !== null) return movimento.lugarDe(ja)
      const quantas = bandeja.querySelectorAll('[data-id]').length
      const { lado, passo } = NA_BANDEJA
      return { x: Math.min(NA_BANDEJA.x1, (quantas * passo) / 2) - PALCO.esq - lado / 2, y: NA_BANDEJA.y - lado, w: lado, h: lado }
    },
    acender(acesa, resta) {
      vela.dataset.acesa = String(acesa)
      cera.style.transform = `translateY(${(1 - Math.min(1, Math.max(0, resta))) * CERA_DA_VELA}px)`
    },
    // O mesmo bilhete não aparece duas vezes.
    escrever(b) {
      const chave = b === null ? '' : `${b.vez}|${b.texto}`
      if (bilheteNaTela === chave) return
      const primeiro = bilheteNaTela === null
      bilheteNaTela = chave
      bilhete.dataset.cheio = String(b !== null)
      if (b === null) return
      bilhete.textContent = b.texto
      if (!primeiro) animar(bilhete, calmo() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-10px) rotate(-3.5deg)' }, { opacity: 1, transform: 'rotate(-1.4deg)' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    },
    tocarSineta() {
      som.tocar('sineta')
      if (!calmo() && sineta.firstElementChild !== null) animar(sineta.firstElementChild, [0, -9, 7, -4, 2, 0].map((g) => ({ transform: `rotate(${g}deg)` })), { duration: 460, easing: 'ease-out' })
    },
    pesar({ peso, moedas, coisas }) {
      pende.alvo = peso
      if (calmo()) {
        Object.assign(pende, { onde: peso, vai: 0 })
        porBalanca()
      } else if (quadro === 0 && pende.onde !== peso) {
        antes = performance.now()
        quadro = requestAnimationFrame(balancar)
      }
      const n = moedas < 1 ? 0 : Math.min(MOEDAS_NO_PRATO, Math.max(1, Math.round(Math.sqrt(moedas) * 1.25)))
      trocar(comMoedas.pilha, n, () => Array.from({ length: n }, (_, i) => {
        // Uma pilha: a de baixo mais larga, cada fileira por cima da outra.
        const linha = i < 6 ? 0 : i < 11 ? 1 : 2
        const [de, cabem] = [[0, 6], [6, 5], [11, 4]][linha]
        return el('i', { class: 'moeda', style: { left: `${115 + (i - de - (Math.min(cabem, n - de) - 1) / 2) * 27 - 17}px`, bottom: `${linha * 15}px` } })
      }))
      trocar(comCoisas.pilha, [coisas, nitidez], () => {
        const vistas = coisas.slice(0, COISAS_NO_PRATO)
        const lado = vistas.length < 2 ? 168 : vistas.length === 2 ? 122 : 98
        return [vistas.map((c, i) => {
          const f = fotos.foto(c, lado, lado, { modo: 'livre', e: nitidez })
          f.style.left = `${115 + (i - (vistas.length - 1) / 2) * lado * 0.68 - lado / 2}px`
          return f
        }), coisas.length > COISAS_NO_PRATO && el('span', { class: 'prato__mais', texto: `e mais ${coisas.length - COISAS_NO_PRATO}` })]
      })
    },
    // Quando o preço muda, a etiqueta vira.
    etiquetar(e) {
      const chave = e === null ? null : JSON.stringify(e)
      if (chave === naEtiqueta) return
      const vira = naEtiqueta !== null && e !== null && !calmo()
      naEtiqueta = chave
      const escrever = (): void => {
        if (e === null) return etiqueta.replaceChildren()
        etiqueta.replaceChildren(el('span', { texto: e.rotulo }), el('p', {}, e.antes.slice(-3).map((x) => el('s', { texto: String(x) }))), el('strong', { texto: String(e.valor) }))
        if (e.final) etiqueta.append(el('em', { texto: 'último preço' }))
      }
      const some = vira ? animar(etiqueta, [{ transform: 'rotate(3deg) scaleX(1)' }, { transform: 'rotate(3deg) scaleX(0.04)' }], { duration: 110, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }) : null
      if (some === null) return escrever()
      some.onfinish = () => {
        escrever()
        animar(etiqueta, [{ transform: 'rotate(3deg) scaleX(0.04)' }, { transform: 'rotate(3deg) scaleX(1)' }], { duration: 170, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
      }
    },
    carimbar(texto, tom = 'bom') {
      if (noCarimbo === texto) return
      noCarimbo = texto
      carimbo.textContent = texto ?? ''
      carimbo.dataset.tom = tom
      if (texto === null) return
      som.tocar('carimbo')
      animar(carimbo, calmo() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'rotate(-7deg) scale(1.55)' }, { opacity: 1, transform: 'rotate(-7deg) scale(0.97)', offset: 0.75 }, { opacity: 1, transform: 'rotate(-7deg)' }], { duration: 190, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' })
    },
    fechar() {
      olheiro?.disconnect()
      cancelAnimationFrame(quadro)
    },
  }
}
