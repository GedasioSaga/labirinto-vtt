/**
 * OS PRÉDIOS NA CENA (Cidade viva, A2 e A3): a fachada em pé, o telhado erguido e a placa, um nó por prédio, na ordem da base (quem
 * está mais ao sul fica na frente). Um desenhista só para a tela do mestre e a da jogadora. O telhado continua do
 * `telhadosRenderer.ts`: aqui ele ganha a camada onde pousa (`camadaDoTelhado`), já na altura da parede.
 *
 * O CORTE AO ENTRAR: a fachada desce até o pé e o telhado sobe um pouco e some, no tempo da cena. Interromper é retomar: quem
 * entra e sai na hora vê o corte virar de onde está. "Menos movimento" só desbota. O VÉU deixa o prédio translúcido quando há uma
 * ficha atrás dele. O relógio só roda enquanto algo muda.
 */
import { Container, Graphics, Matrix, Sprite, type Texture } from 'pixi.js'
import { CURVAS } from '../../cenario/revelacao/tempo'
import type { PecaDoPredio, PredioNaTela } from '../../regras/predio'
import type { EstadoDoPredio } from '../../regras/predioNaCena'
import { PALETA_MEIO_TERMO } from '../../texturas/meioTermo/paleta'
import type { FachadaParaPintar } from '../../texturas/fachada/pintarFachada'
import { ALTURA_DA_PLACA, NITIDEZ_DA_PLACA } from '../../texturas/fachada/pintarPlaca'
import type { PortaNaFace } from '../../texturas/fachada/vaos'
import { hash } from '../../texturas/ruido'
import { EFEITOS_DOS_PREDIOS_PADRAO, type EfeitosDosPredios, type MaterialDoPredio } from '../../types/mapa/predios'
import type { MovimentoDosTelhados } from '../telhadosRenderer'
import { criarTexturasDosPredios, type OpcoesDasTexturas } from './texturasDosPredios'

export const DURACAO_DO_VEU_MS = 150
/** O telhado sobe isto, em px de TELA, enquanto o corte o tira: o mesmo do teto que abre. */
export const SUBIDA_NO_CORTE_PX = 6
const VARIACOES_DA_PINTURA = 8
/**
 * O primeiro quadro de um corte conta no máximo isto. O passo que abre o prédio refaz a tela do mestre no mesmo bloco, e a
 * curva sai depressa: contando o tempo do bloco, o corte aparecia quase no fim, e parecia que o telhado sumia de uma vez.
 */
const PRIMEIRO_QUADRO_MS = 16

export interface PredioParaDesenhar {
  readonly predio: PredioNaTela
  readonly material: MaterialDoPredio
  /** Janela e porta de hoje (`fachadaDeHoje`). Ausente = as de sempre. */
  readonly moderna?: true
  /** `#rrggbb` já resolvida. */
  readonly corDaParede: string
  /** Vazia = sem placa. */
  readonly placa: string
  /** Onde o nó mora: a faixa dos prédios no editor; `roofs` ou `peekedRoofs` na jogadora. */
  readonly camada: Container
}

export interface PrediosRenderer {
  /** Outro `mapaId` limpa na hora, sem animar. Chame ANTES de desenhar os telhados: eles moram nas camadas daqui. */
  desenhar: (lista: readonly PredioParaDesenhar[], mapaId: string, grade: number, efeitos: EfeitosDosPredios | undefined) => void
  /** Onde o telhado do prédio pousa; `null` = a sala não é prédio. */
  camadaDoTelhado: (id: string) => Container | null
  /** A do telhado da torre do templo; `null` nos outros. */
  camadaDaTorre: (id: string) => Container | null
  /** `naHora` = sem animar, também quem está saindo: a imagem exportada é um instante, e a volta dela também. */
  definirEstados: (estados: ReadonlyMap<string, EstadoDoPredio>, naHora?: boolean) => void
  /** A foto do interior, por baixo do prédio que fecha até ele acabar de fechar. É destruída aqui. */
  guardarFoto: (id: string, foto: Container) => void
  /** Prédios em transição agora. */
  animando: () => number
  /** Pinta já as fachadas que faltam (a imagem exportada). */
  concluirPinturas: () => void
  pintadas: () => number
  destruir: () => void
}

/** Um valor que caminha até o alvo e vira de onde está. */
interface Caminho {
  valor: number
  de: number
  para: number
  inicio: number
  duracao: number
  /** Já andou um quadro nesta direção? */
  comecou: boolean
}

interface Predio {
  readonly raiz: Container
  /** Tudo que o corte recolhe para o chão. */
  readonly dobras: Container[]
  /** O que sobe e some no corte: o telhado do corpo e o da torre. */
  readonly tetos: Container[]
  /** As duas camadas que o `telhadosRenderer` enche. São as mesmas a vida toda do nó, mesmo quando o miolo é refeito. */
  readonly telhado: Container
  readonly telhadoDaTorre: Container
  temTorre: boolean
  placa: Container | null
  foto: Container | null
  chave: string
  camada: Container
  largar: (() => void)[]
  /** 0 = fechado, 1 = aberto. */
  readonly corte: Caminho
  readonly veu: Caminho
  estado: EstadoDoPredio
  /** Nunca recebeu estado: o primeiro vale na hora, para o mapa não abrir com os prédios se mexendo. */
  semEstado: boolean
  saindo: boolean
}

function semEvento<T extends Container>(c: T): T {
  c.eventMode = 'none'
  c.interactiveChildren = false
  return c
}

const parado = (valor: number): Caminho => ({ valor, de: valor, para: valor, inicio: 0, duracao: 0, comecou: false })
const andando = (c: Caminho): boolean => c.valor !== c.para

function destruirFoto(foto: Container): void {
  foto.destroy({ children: true, texture: true, textureSource: true })
}

export function criarPrediosRenderer(opcoes: { readonly movimento?: MovimentoDosTelhados } & OpcoesDasTexturas = {}): PrediosRenderer {
  const { movimento } = opcoes
  const agora = movimento?.now ?? (() => performance.now())
  const texturas = criarTexturasDosPredios(opcoes)
  const predios = new Map<string, Predio>()
  /** Os que já estiveram na tela neste mapa: só eles aparecem fechando (o mapa que abre não anima). */
  const conhecidos = new Set<string>()
  const fotos = new Map<string, Container>()
  let efeitos: EfeitosDosPredios | undefined
  let mapaAtual: string | null = null
  let ligado = false

  // ---------- a montagem ----------

  /** Uma face de pé: a pintura (ou o chapado, enquanto ela não vem) com o pé em (0, 0) e a altura para cima. */
  function pintura(p: Predio, face: FachadaParaPintar, grade: number): Container {
    const dobra = semEvento(new Container())
    const [l, a] = [face.largura * grade, face.altura * grade]
    const vestir = (textura: Texture | null): void => {
      for (const velho of dobra.removeChildren()) velho.destroy()
      if (textura === null) {
        dobra.addChild(semEvento(new Graphics().rect(0, -a, l, a).fill({ color: face.cor })))
        return
      }
      const sprite = semEvento(new Sprite(textura))
      sprite.position.set(0, -a)
      sprite.setSize(l, a)
      dobra.addChild(sprite)
    }
    vestir(null)
    p.largar.push(texturas.pegar({ tipo: 'face', face, grade }, vestir))
    p.dobras.push(dobra)
    return dobra
  }

  function facesDoCorpo(p: Predio, item: PredioParaDesenhar, corpo: PecaDoPredio, grade: number): Container[] {
    const { predio } = item
    // De trás para a frente: na planta em L ou em U a face do sul tapa o começo da outra.
    return [...predio.faces].sort((a, b) => Math.max(a.de.y, a.ate.y) - Math.max(b.de.y, b.ate.y)).map((face) => {
      const dx = face.ate.x - face.de.x
      const dy = face.ate.y - face.de.y
      const largura = Math.hypot(dx, dy)
      const portas = predio.portas.filter((porta) => porta.aresta === face.aresta).map((porta): PortaNaFace => {
        const aoLongo = (x: number): number => ((x - face.de.x) / dx) * largura
        return { de: aoLongo(porta.deX), ate: aoLongo(porta.ateX), cor: porta.parede.door?.cor ?? null }
      })
      const semente = Math.floor(hash(Math.round(face.de.x * 4), Math.round(face.de.y * 4), 11) * VARIACOES_DA_PINTURA)
      const pe = semEvento(new Container())
      // A face girada deita junto com a parede, mas as janelas continuam em pé.
      pe.setFromMatrix(new Matrix(dx / largura, dy / largura, 0, 1, face.de.x * grade, face.de.y * grade))
      pe.addChild(pintura(p, { largura, altura: corpo.altura, porAndar: predio.alturaDoAndar, portas, material: item.material, moderna: item.moderna, cor: item.corDaParede, semente }, grade))
      return pe
    })
  }

  function montarTorre(p: Predio, item: PredioParaDesenhar, torre: PecaDoPredio, grade: number): Container {
    const { predio } = item
    const no = semEvento(new Container())
    const largura = torre.x1 - torre.x0
    const portas = predio.portas
      .filter((porta) => porta.deX >= torre.x0 && porta.ateX <= torre.x1)
      .map((porta): PortaNaFace => ({ de: porta.deX - torre.x0, ate: porta.ateX - torre.x0, cor: porta.parede.door?.cor ?? null }))
    const face = pintura(p, { largura, altura: torre.altura, porAndar: predio.alturaDoAndar, portas, andaresTapados: predio.andares, material: item.material, moderna: item.moderna, cor: item.corDaParede, semente: 0 }, grade)
    const pe = semEvento(new Container())
    pe.position.set(torre.x0 * grade, torre.y1 * grade)
    pe.addChild(face)
    const teto = semEvento(new Container())
    p.telhadoDaTorre.position.set(0, -torre.altura * grade)
    teto.addChild(p.telhadoDaTorre, ponta(torre, grade))
    p.tetos.push(teto)
    no.addChild(pe, teto)
    return no
  }

  /** O remate de latão no alto da torre: a haste, a trave e a bola. */
  function ponta(torre: PecaDoPredio, grade: number): Graphics {
    const x = ((torre.x0 + torre.x1) / 2) * grade
    const y = ((torre.y0 + torre.y1) / 2 - torre.altura) * grade
    const latao = PALETA_MEIO_TERMO.latao
    return semEvento(new Graphics())
      .rect(x - 0.035 * grade, y - 0.9 * grade, 0.07 * grade, 0.92 * grade)
      .rect(x - 0.19 * grade, y - 0.66 * grade, 0.38 * grade, 0.07 * grade)
      .circle(x, y, 0.1 * grade)
      .fill({ color: latao.base })
  }

  /** Em cima da porta mais perto do meio; sem porta na frente, no meio da face mais larga. No alto do térreo. */
  function montarPlaca(p: Predio, item: PredioParaDesenhar, grade: number): Container | null {
    const { predio, placa: nome } = item
    if (nome === '' || predio.faces.length === 0) return null
    const meio = predio.caixa.x + predio.caixa.largura / 2
    const larga = predio.faces.reduce((a, b) => (b.ate.x - b.de.x > a.ate.x - a.de.x ? b : a))
    const [porta] = [...predio.portas].sort((a, b) => Math.abs((a.deX + a.ateX) / 2 - meio) - Math.abs((b.deX + b.ateX) / 2 - meio))
    const face = predio.faces.find((f) => f.aresta === porta?.aresta) ?? larga
    const x = porta === undefined ? (face.de.x + face.ate.x) / 2 : (porta.deX + porta.ateX) / 2
    const larguraDaFace = face.ate.x - face.de.x
    const y = face.de.y + ((face.ate.y - face.de.y) * (x - face.de.x)) / larguraDaFace - (predio.alturaDoAndar > 0 ? predio.alturaDoAndar : ALTURA_DA_PLACA / 2)
    const no = semEvento(new Container())
    p.largar.push(
      texturas.pegar({ tipo: 'placa', nome, maxima: larguraDaFace, grade }, (textura) => {
        for (const velho of no.removeChildren()) velho.destroy()
        if (textura === null) return
        const sprite = semEvento(new Sprite(textura))
        sprite.anchor.set(0.5)
        sprite.scale.set(1 / NITIDEZ_DA_PLACA)
        // Perto da ponta da parede ela anda para dentro, e não fica pendurada no ar.
        const metade = sprite.width / 2 / grade
        const preso = Math.min(face.ate.x - metade, Math.max(face.de.x + metade, x))
        sprite.position.set((metade * 2 >= larguraDaFace ? (face.de.x + face.ate.x) / 2 : preso) * grade, y * grade)
        no.addChild(sprite)
      }),
    )
    return no
  }

  /** Refaz o miolo do nó, menos as camadas dos telhados e a foto. */
  function montar(p: Predio, item: PredioParaDesenhar, grade: number): void {
    const largarAntes = p.largar
    p.largar = []
    p.dobras.length = 0
    p.tetos.length = 0
    p.telhado.removeFromParent()
    p.telhadoDaTorre.removeFromParent()
    for (const velho of p.raiz.removeChildren()) if (velho !== p.foto) velho.destroy({ children: true })
    if (p.foto !== null) p.raiz.addChild(p.foto)
    const corpo = item.predio.pecas.find((peca) => peca.tipo === 'corpo')
    if (corpo !== undefined && corpo.altura > 0) for (const face of facesDoCorpo(p, item, corpo, grade)) p.raiz.addChild(face)
    const teto = semEvento(new Container())
    p.telhado.position.set(0, -(corpo?.altura ?? 0) * grade)
    teto.addChild(p.telhado)
    p.tetos.push(teto)
    p.raiz.addChild(teto)
    const torre = item.predio.pecas.find((peca) => peca.tipo === 'torre')
    p.temTorre = torre !== undefined
    if (torre !== undefined) p.raiz.addChild(montarTorre(p, item, torre, grade))
    p.placa = montarPlaca(p, item, grade)
    if (p.placa !== null) p.raiz.addChild(p.placa)
    p.raiz.zIndex = 1 + item.predio.base * grade
    // Por último: a pintura que as duas versões dividem não sai do cache no meio.
    for (const largar of largarAntes) largar()
  }

  function chaveDe(item: PredioParaDesenhar, grade: number): string {
    const { predio } = item
    return JSON.stringify([grade, item.material, item.moderna ?? null, item.corDaParede, item.placa, predio.andares, predio.alturaDoAndar, predio.contorno, predio.pecas, predio.portas.map((p) => [p.aresta, p.deX, p.ateX, p.parede.door?.cor ?? null])])
  }

  // ---------- o corte e o véu ----------

  function aplicar(p: Predio): void {
    const reduzido = movimento?.reducedMotion() ?? true
    const aberto = p.corte.valor
    const escala = movimento?.escalaDaTela?.() ?? 1
    const porTela = Number.isFinite(escala) && escala > 0 ? 1 / escala : 1
    for (const dobra of p.dobras) {
      dobra.scale.y = reduzido ? 1 : 1 - aberto
      dobra.alpha = reduzido ? 1 - aberto : 1
    }
    for (const teto of p.tetos) {
      teto.alpha = 1 - aberto
      teto.position.y = reduzido ? 0 : -SUBIDA_NO_CORTE_PX * porTela * aberto
    }
    if (p.placa !== null) p.placa.alpha = 1 - aberto
    p.raiz.alpha = p.veu.valor
    // Escondido e não só transparente: o telhado aberto não pode seguir pagando o quadro.
    p.raiz.visible = aberto < 1 || p.foto !== null
  }

  function tirarFoto(p: Predio): void {
    if (p.foto === null) return
    p.raiz.removeChild(p.foto)
    destruirFoto(p.foto)
    p.foto = null
  }

  function rumoA(c: Caminho, para: number, duracaoCheia: number, curso: number): void {
    if (c.para === para) return
    c.de = c.valor
    c.para = para
    c.inicio = agora()
    c.comecou = false
    // Só o trecho que falta: virar no meio não demora o corte inteiro de novo.
    c.duracao = movimento === undefined || curso <= 0 ? 0 : duracaoCheia * Math.min(1, Math.abs(para - c.valor) / curso)
    if (c.duracao <= 0) c.valor = para
  }

  function andar(c: Caminho, t: number): void {
    if (!andando(c)) return
    if (!c.comecou) {
      c.comecou = true
      c.inicio = Math.max(c.inicio, t - PRIMEIRO_QUADRO_MS)
    }
    const k = c.duracao <= 0 ? 1 : Math.min(1, Math.max(0, (t - c.inicio) / c.duracao))
    c.valor = k >= 1 ? c.para : c.de + (c.para - c.de) * CURVAS.saida.f(k)
  }

  function mirar(p: Predio): void {
    const corte = efeitos?.corte ?? EFEITOS_DOS_PREDIOS_PADRAO.corte
    const veu = efeitos?.veu ?? EFEITOS_DOS_PREDIOS_PADRAO.veu
    rumoA(p.corte, p.saindo || p.estado === 'aberto' ? 1 : 0, corte.ligado ? corte.valor : 0, 1)
    rumoA(p.veu, p.estado === 'velado' && !p.saindo ? veu.valor / 100 : 1, DURACAO_DO_VEU_MS, 1 - veu.valor / 100)
    if (!andando(p.corte)) tirarFoto(p)
    aplicar(p)
  }

  /** `false` = o prédio acabou de sair da tela e foi destruído. */
  function seguir(id: string, p: Predio): boolean {
    if (!p.saindo || andando(p.corte)) return true
    const temTelhado = p.telhado.children.length > 0 || p.telhadoDaTorre.children.length > 0
    // O telhado dele ainda desbota pelo relógio dos telhados: o nó espera, senão levaria junto o que é de outro desenhista.
    if (temTelhado && movimento !== undefined) return true
    destruirPredio(id, p)
    return false
  }

  function quadro(): void {
    const t = agora()
    let algum = false
    for (const [id, p] of [...predios]) {
      if (p.raiz.destroyed) {
        predios.delete(id)
        continue
      }
      const mexia = andando(p.corte) || andando(p.veu)
      andar(p.corte, t)
      andar(p.veu, t)
      if (mexia) {
        if (!andando(p.corte)) tirarFoto(p)
        aplicar(p)
      }
      if (seguir(id, p) && (p.saindo || andando(p.corte) || andando(p.veu))) algum = true
    }
    if (!algum) desligarRelogio()
  }

  function ligarRelogio(): void {
    if (ligado || movimento === undefined) return
    if (![...predios.values()].some((p) => p.saindo || andando(p.corte) || andando(p.veu))) return
    ligado = true
    movimento.ticker.add(quadro)
  }

  function desligarRelogio(): void {
    if (!ligado || movimento === undefined) return
    ligado = false
    movimento.ticker.remove(quadro)
  }

  // ---------- entrar e sair ----------

  function destruirPredio(id: string, p: Predio): void {
    predios.delete(id)
    tirarFoto(p)
    // Os telhados são do `telhadosRenderer`: saem antes, e ele os destrói na vez dele.
    for (const camada of [p.telhado, p.telhadoDaTorre]) {
      camada.removeChildren()
      camada.destroy()
    }
    for (const largar of p.largar) largar()
    p.raiz.removeFromParent()
    p.raiz.destroy({ children: true })
  }

  function limparFotos(): void {
    for (const foto of fotos.values()) destruirFoto(foto)
    fotos.clear()
  }

  function limpar(): void {
    for (const [id, p] of [...predios]) destruirPredio(id, p)
    limparFotos()
    conhecidos.clear()
    desligarRelogio()
  }

  function nascer(item: PredioParaDesenhar, aberto: boolean): Predio {
    const raiz = semEvento(new Container())
    raiz.label = `predio:${item.predio.salaId}`
    item.camada.sortableChildren = true
    item.camada.addChild(raiz)
    return {
      raiz,
      dobras: [],
      tetos: [],
      telhado: semEvento(new Container()),
      telhadoDaTorre: semEvento(new Container()),
      temTorre: false,
      placa: null,
      foto: null,
      chave: '',
      camada: item.camada,
      largar: [],
      corte: parado(aberto ? 1 : 0),
      veu: parado(1),
      estado: 'fechado',
      semEstado: !aberto,
      saindo: false,
    }
  }

  return {
    desenhar(lista, mapaId, grade, novosEfeitos) {
      if (mapaId !== mapaAtual) {
        limpar()
        mapaAtual = mapaId
      }
      efeitos = novosEfeitos
      const presentes = new Set<string>()
      for (const item of lista) {
        const id = item.predio.salaId
        presentes.add(id)
        let p = predios.get(id)
        if (p === undefined) {
          p = nascer(item, movimento !== undefined && conhecidos.has(id))
          predios.set(id, p)
        }
        p.saindo = false
        if (p.camada !== item.camada) {
          item.camada.sortableChildren = true
          item.camada.addChild(p.raiz)
          p.camada = item.camada
        }
        const foto = fotos.get(id)
        if (foto !== undefined && p.corte.valor > 0) {
          fotos.delete(id)
          tirarFoto(p)
          p.foto = semEvento(foto)
          p.raiz.addChildAt(foto, 0)
        }
        const chave = chaveDe(item, grade)
        if (p.chave !== chave) {
          p.chave = chave
          montar(p, item, grade)
        }
        conhecidos.add(id)
        mirar(p)
      }
      for (const [id, p] of [...predios]) {
        if (presentes.has(id)) continue
        p.saindo = true
        mirar(p)
        seguir(id, p)
      }
      limparFotos()
      ligarRelogio()
    },
    camadaDoTelhado: (id) => {
      const p = predios.get(id)
      return p === undefined || p.saindo ? null : p.telhado
    },
    camadaDaTorre: (id) => {
      const p = predios.get(id)
      return p === undefined || p.saindo || !p.temTorre ? null : p.telhadoDaTorre
    },
    definirEstados(estados, naHora = false) {
      for (const [id, p] of predios) {
        const estado = estados.get(id) ?? 'fechado'
        const semAnimar = p.semEstado || naHora
        p.semEstado = false
        if (estado === p.estado && !semAnimar) continue
        p.estado = estado
        mirar(p)
        // Quem saiu da lista segue no corte dele, menos na imagem: ali não há relógio, e ele sairia pintado inteiro.
        if (!semAnimar || (p.saindo && !naHora)) continue
        p.corte.valor = p.corte.para
        p.veu.valor = p.veu.para
        if (p.corte.valor === 1) tirarFoto(p)
        aplicar(p)
      }
      ligarRelogio()
    },
    guardarFoto(id, foto) {
      const antes = fotos.get(id)
      if (antes !== undefined) destruirFoto(antes)
      fotos.set(id, foto)
    },
    animando: () => [...predios.values()].filter((p) => andando(p.corte) || andando(p.veu)).length,
    concluirPinturas: () => texturas.concluir(),
    pintadas: () => texturas.pintadas(),
    destruir() {
      limpar()
      texturas.destruir()
    },
  }
}
