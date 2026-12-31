import { Container, Sprite, Texture, type Ticker } from 'pixi.js'
import type { AbrigoDoAmbiente } from '../../lib/abrigoDoAmbiente'
import { numeroDaCor } from '../../lib/corDoAmbiente'
import { tremer } from '../../fechaduras/tremor'
import { criarTesteDoAbrigo, sorteioDoFogo } from '../../regras/chuvaDeFogo'
import { estouroDaErupcao, forcaDoCiclo, lugarNoVoo, pedrasDaErupcao, type PedraDaErupcao } from '../../regras/erupcao'
import type { RegionPoint } from '../../types/map'
import type { BocaNaTela, ErupcaoNaTela } from '../../types/mapa/vulcao'
import { criarBafos, posarBafos, type Bafos } from '../maquinas/fumaca'
import { criarCamadaDePinga } from './particulasDaErupcao'

/**
 * A ERUPÇÃO NO PALCO (30/12/2026), a mesma na tela do mestre e na da jogadora: a coluna de fumaça que anda no vento da cena, o chafariz da
 * boca, as pedras em arco com rastro de fumaça, a sombra que cresce no chão, a marca que esfria, o clarão e o tremor. Quem decide o que cada
 * tela sabe é `ErupcaoNaTela`; quando e onde cada pedra cai, `regras/erupcao.ts`.
 *
 * Três camadas: `chao` (embaixo das fichas), `ar` (por cima delas) e `clarao` (a tela inteira, igual em todo ponto: não diz de onde vem).
 * Com "menos movimento" a fumaça para no lugar, as pedras só deixam a marca, e nada treme nem pisca. Sem vulcão vivo, o relógio dorme.
 */

const VOLTA = Math.PI * 2
const CORES = { brasa: 0xc4501f, nucleo: 0xffc887, brilho: 0xd9622a, sombra: 0x1c120c, fuligem: 0x3a332f, clarao: 0xff8a3c } as const

/** A coluna são três, cada uma num ponto da boca e num tempo: uma só repetia a mesma volta. */
const COLUNAS = [{ dx: 0, dy: 0.1, tamanho: 1, atraso: 0 }, { dx: -0.4, dy: -0.15, tamanho: 0.78, atraso: 3100 }, { dx: 0.36, dy: 0.24, tamanho: 0.66, atraso: 5700 }] as const
/** O lado da coluna, em raios da boca, com a força no mínimo e no máximo. */
const LADO_DA_COLUNA = [2.6, 5.4] as const
/** Quanto da fumaça sobra entre duas erupções, e em quanto tempo ela engrossa ou afina (s). */
const FUMACA = { calma: 0.45, tau: 1.8 } as const
/** O movimento da fumaça é o da `COLUNA` de `maquinas/fumaca.ts`: daqui só o lugar de onde sai. */
const DA_BOCA = { animador: 'vapor', pivo: { x: 0.5, y: 0.5 }, periodoMs: 4000 } as const

const FAISCAS = { quantas: 34, vidaS: [0.7, 1.5], sobe: [5, 11], abre: 3.4, puxa: 11, tamanho: [0.18, 0.42] } as const
const ESTOURO_S = 0.7
const TREMOR = { ate: 3, duracaoMs: 420, seguros: [1, -0.8, 0.6, -0.35] } as const
const CLARAO_NO_MAXIMO = 0.2
const MARCA_CHEGA_S = 0.12
const BATIDA_S = 0.45

export interface ErupcaoNoPalco {
  readonly chao: Container
  readonly ar: Container
  readonly clarao: Container
  definir: (erupcoes: readonly ErupcaoNaTela[]) => void
  setAbrigo: (abrigo: AbrigoDoAmbiente) => void
  destruir: () => void
}

interface NoPalco {
  readonly erupcao: ErupcaoNaTela
  readonly colunas: readonly Bafos[]
  readonly pedras: PedraDaErupcao[]
  /** A força da fumaça agora, que não pula quando a erupção começa ou acaba. */
  folego: number
  /** O último estouro dele que tremeu a tela: cada vulcão tem a sua conta. */
  tremeu: number
}

/** A cor do bafo velho: a mesma, meio caminho para o claro do ar. */
function desfeita(cor: number): number {
  const canal = (desce: number): number => Math.round(((cor >> desce) & 0xff) * 0.45 + 0xb4 * 0.55) << desce
  return canal(16) | canal(8) | canal(0)
}
const clara = (cor: number): boolean => (((cor >> 16) & 0xff) + ((cor >> 8) & 0xff) + (cor & 0xff)) / 3 > 140

export function criarErupcaoNoPalco({ el, tela, relogio, semMovimento }: {
  /** Leva `data-pedras-da-erupcao`, para as provas. */
  readonly el: HTMLElement
  /** O que treme. */
  readonly tela: HTMLElement
  readonly relogio: Pick<Ticker, 'add' | 'remove'>
  readonly semMovimento: () => boolean
}): ErupcaoNoPalco {
  const camada = (nome: string): Container => new Container({ label: nome, eventMode: 'none', interactiveChildren: false, visible: false })
  const [chao, ar, clarao] = [camada('erupcaoNoChao'), camada('erupcaoNoAr'), camada('claraoDaErupcao')]
  const marcas = criarCamadaDePinga('marcasDaErupcao')
  const calor = criarCamadaDePinga('calorDaErupcao', true)
  chao.addChild(marcas.no, calor.no)
  const fumaca = new Container({ label: 'fumacaDaErupcao' })
  const [corpos, brilhos] = [criarCamadaDePinga('pedrasDaErupcao'), criarCamadaDePinga('brilhoDaErupcao', true)]
  ar.addChild(fumaca, corpos.no, brilhos.no)
  // Maior que qualquer mapa: o clarão não pode desenhar a borda dele para quem ainda não a viu.
  const veu = new Sprite({ texture: Texture.WHITE, tint: CORES.clarao, anchor: 0.5, blendMode: 'add', alpha: 0 })
  veu.setSize(4e5)
  clarao.addChild(veu)

  let vivos: readonly NoPalco[] = []
  let abrigada: (p: RegionPoint) => boolean = () => false
  let acordado = false

  function posarFumaca(vivo: NoPalco, t: number, dt: number, parada: boolean): void {
    const { erupcao: { boca, fumaca: sai, ciclo }, colunas } = vivo
    if (boca === undefined || sai === undefined) return
    const alvo = ciclo === undefined ? 1 : FUMACA.calma + (1 - FUMACA.calma) * forcaDoCiclo(t, ciclo)
    vivo.folego = parada ? alvo : alvo + (vivo.folego - alvo) * Math.exp(-dt / FUMACA.tau)
    const nasce = numeroDaCor(sai.cor)
    const menor = boca.raio * (LADO_DA_COLUNA[0] + (LADO_DA_COLUNA[1] - LADO_DA_COLUNA[0]) * sai.forca)
    COLUNAS.forEach(({ dx, dy, tamanho, atraso }, i) => {
      const bafos = colunas[i]
      bafos.no.position.set(boca.x + dx * boca.raio, boca.y + dy * boca.raio)
      posarBafos(bafos, t * 1000 + atraso, { animacao: DA_BOCA, menor: menor * tamanho, parada, parte: vivo.folego * (0.55 + 0.75 * sai.forca), nasce, acaba: desfeita(nasce), tom: clara(nasce) ? 'claro' : 'escuro', vento: undefined })
    })
  }

  function chafariz(boca: BocaNaTela, grade: number, forca: number, t: number, estouro: number): void {
    const { quantas, vidaS, sobe, abre, puxa, tamanho } = FAISCAS
    for (let i = 0; i < quantas; i += 1) {
      const vida = vidaS[0] + (vidaS[1] - vidaS[0]) * sorteioDoFogo(i, 0, 1)
      const local = t + sorteioDoFogo(i, 0, 2) * vida
      const vez = Math.floor(local / vida)
      const s = local - vez * vida
      const alto = (sobe[0] + (sobe[1] - sobe[0]) * sorteioDoFogo(i, vez, 3)) * (0.55 + 0.45 * forca) * (1 + estouro * 0.7)
      const x = boca.x + ((sorteioDoFogo(i, vez, 4) - 0.5) * boca.raio * 0.9) + (sorteioDoFogo(i, vez, 5) - 0.5) * 2 * abre * s * grade
      const y = boca.y - (alto * s - (puxa * s * s) / 2) * grade
      const resta = 1 - s / vida
      const largo = grade * (tamanho[0] + (tamanho[1] - tamanho[0]) * sorteioDoFogo(i, vez, 6))
      brilhos.pingar({ celula: 'brilho', x, y, largura: largo * 2.6, cor: CORES.brilho, alfa: 0.55 * resta * forca })
      brilhos.pingar({ celula: 'brilho', x, y, largura: largo, cor: CORES.nucleo, alfa: Math.min(1, resta * 1.6) * forca })
    }
  }

  function voando(pedra: PedraDaErupcao, grade: number): void {
    const { voo, tamanho } = pedra
    const { x, y, altura } = lugarNoVoo(pedra, voo)
    // A que cai reta surge no alto aos poucos: ali em cima ninguém a viu nascer.
    const chega = pedra.reta ? Math.min(1, voo / 0.35) : 1
    const lado = grade * tamanho
    marcas.pingar({ celula: 'brilho', x, y, largura: lado * (0.9 + voo * 0.9), cor: CORES.sombra, alfa: (0.12 + 0.4 * voo * voo) * chega })
    const antes = lugarNoVoo(pedra, Math.max(0, voo - 0.04))
    const giro = Math.atan2(y - altura - (antes.y - antes.altura), x - antes.x) - Math.PI / 2
    for (let k = 4; k >= 1; k -= 1) {
      const p = voo - k * 0.055
      if (p <= 0) continue
      const la = lugarNoVoo(pedra, p)
      corpos.pingar({ celula: 'brilho', x: la.x, y: la.y - la.altura, largura: lado * (0.75 + k * 0.3), cor: CORES.fuligem, alfa: (0.5 - k * 0.09) * chega })
    }
    brilhos.pingar({ celula: 'rastro', x, y: y - altura, largura: lado * 0.85, comprimento: lado * 2.8, cor: CORES.brilho, alfa: 0.8 * chega, giro, ancora: 0.88 })
    brilhos.pingar({ celula: 'brilho', x, y: y - altura, largura: lado * 2.2, cor: CORES.brilho, alfa: 0.5 * chega })
    corpos.pingar({ celula: 'pedra', x, y: y - altura, largura: lado, cor: 0xffffff, alfa: chega, giro: (pedra.semente + voo * 2) * VOLTA })
  }

  function noChao(pedra: PedraDaErupcao, grade: number, marcaS: number, parada: boolean): void {
    const { alvoX: x, alvoY: y, desdeABatida: s, tamanho, semente } = pedra
    const lado = grade * tamanho
    const some = Math.min(1, s / marcaS)
    const forca = Math.min(1, s / MARCA_CHEGA_S) * (1 - some * some * (3 - 2 * some))
    marcas.pingar({ celula: 'marca', x, y, largura: lado * 1.9, cor: 0xffffff, alfa: 0.85 * forca, giro: semente * VOLTA })
    // A brasa esfria antes de a marca sumir.
    const quente = Math.max(0, 1 - s / (marcaS * 0.7)) ** 1.6
    calor.pingar({ celula: 'brilho', x, y, largura: lado * 1.15, cor: CORES.brasa, alfa: 0.95 * quente })
    calor.pingar({ celula: 'brilho', x, y, largura: lado * 0.5, cor: CORES.nucleo, alfa: 0.7 * quente * quente })
    if (parada || s >= BATIDA_S) return
    const vida = 1 - s / BATIDA_S
    brilhos.pingar({ celula: 'brilho', x, y, largura: lado * (1.6 + s * 6), cor: CORES.nucleo, alfa: 0.7 * vida * vida })
    for (let k = 0; k < 6; k += 1) {
      const angulo = (semente + k / 6 + sorteioDoFogo(k, Math.floor(semente * 1e6), 1) * 0.1) * VOLTA
      const longe = lado * 3.4 * s * (1.5 - s / BATIDA_S / 2)
      brilhos.pingar({ celula: 'brilho', x: x + Math.cos(angulo) * longe, y: y + Math.sin(angulo) * longe, largura: lado * 0.3 * (0.5 + vida), cor: CORES.nucleo, alfa: vida })
    }
  }

  /** Este estouro ainda não tremeu a tela? */
  function tremeAgora(vivo: NoPalco, estouro: { readonly numero: number; readonly desde: number; readonly forte: boolean }): boolean {
    if (!estouro.forte || estouro.numero === vivo.tremeu || estouro.desde > 0.3) return false
    vivo.tremeu = estouro.numero
    return true
  }

  function tremerATela(forca: number): void {
    // Com o botão do mouse apertado, a tela que anda levaria junto o que ele arrasta.
    if (tela.matches(':active')) return
    tremer(tela, false, TREMOR.seguros.map((k) => k * TREMOR.ate * (0.35 + 0.65 * forca)), TREMOR.duracaoMs)
  }

  function quadro(relogioDoPixi: Pick<Ticker, 'deltaMS'>): void {
    const [t, dt, parada] = [Date.now() / 1000, Math.min(0.1, relogioDoPixi.deltaMS / 1000), semMovimento()]
    for (const c of [marcas, calor, corpos, brilhos]) c.comecar()
    let [claraoAgora, quantas, tremor] = [0, 0, 0]
    for (const vivo of vivos) {
      const { erupcao, pedras } = vivo
      const { grade, boca, ciclo } = erupcao
      posarFumaca(vivo, t, dt, parada)
      if (ciclo === undefined) {
        if (boca !== undefined) calor.pingar({ celula: 'brilho', x: boca.x, y: boca.y, largura: boca.raio * 3, cor: CORES.brasa, alfa: 0.16 })
        continue
      }
      const forca = forcaDoCiclo(t, ciclo)
      const estouro = estouroDaErupcao(t, ciclo)
      const brilha = parada || estouro === null ? 0 : Math.max(0, 1 - estouro.desde / ESTOURO_S) ** 2 * (estouro.forte ? 1 : 0.55)
      if (boca !== undefined) {
        brilhos.pingar({ celula: 'brilho', x: boca.x, y: boca.y, largura: boca.raio * (3.4 + brilha * 2.4), cor: CORES.brilho, alfa: 0.18 + 0.34 * forca + 0.4 * brilha })
        if (!parada && forca > 0) chafariz(boca, grade, forca, t, brilha)
      }
      pedrasDaErupcao(t, erupcao, abrigada, pedras)
      quantas += pedras.length
      for (const pedra of pedras) {
        if (pedra.voo < 1) {
          if (!parada) voando(pedra, grade)
        } else noChao(pedra, grade, erupcao.pedras?.marca ?? 1, parada)
      }
      claraoAgora = Math.max(claraoAgora, (erupcao.clarao ?? 0) * brilha)
      if (!parada && estouro !== null && erupcao.tremor !== undefined && tremeAgora(vivo, estouro)) tremor = Math.max(tremor, erupcao.tremor)
    }
    // Dois vulcões que estouram juntos tremem a tela uma vez, com a força do mais forte.
    if (tremor > 0) tremerATela(tremor)
    for (const c of [marcas, calor, corpos, brilhos]) c.fechar()
    veu.alpha = claraoAgora * CLARAO_NO_MAXIMO
    clarao.visible = claraoAgora > 0.01
    el.dataset.pedrasDaErupcao = String(quantas)
  }

  function acordar(): void {
    const vivo = vivos.length > 0
    for (const c of [chao, ar]) c.visible = vivo
    if (vivo === acordado) return
    acordado = vivo
    if (vivo) relogio.add(quadro)
    else {
      relogio.remove(quadro)
      clarao.visible = false
      delete el.dataset.pedrasDaErupcao
    }
  }

  const nova = (erupcao: ErupcaoNaTela): NoPalco => {
    const colunas = erupcao.boca === undefined || erupcao.fumaca === undefined ? [] : COLUNAS.map(() => criarBafos(true, 'escuro'))
    if (colunas.length > 0) fumaca.addChild(...colunas.map(({ no }) => no))
    return { erupcao, colunas, pedras: [], folego: FUMACA.calma, tremeu: -1 }
  }

  return {
    chao,
    ar,
    clarao,
    definir(erupcoes) {
      const temColuna = (e: ErupcaoNaTela | undefined): boolean => e?.boca !== undefined && e.fumaca !== undefined
      const antes = vivos
      // A mesma coluna segue com os mesmos bafos: refeita a cada passo da jogadora, piscaria.
      vivos = erupcoes.map((erupcao, i) => (antes[i] !== undefined && temColuna(antes[i].erupcao) === temColuna(erupcao) ? { ...antes[i], erupcao } : nova(erupcao)))
      const ficam = new Set(vivos.flatMap(({ colunas }) => colunas))
      for (const { colunas } of antes) for (const bafos of colunas) if (!ficam.has(bafos)) bafos.no.destroy({ children: true })
      acordar()
    },
    setAbrigo(abrigo) {
      abrigada = criarTesteDoAbrigo(abrigo)
    },
    destruir() {
      vivos = []
      acordar()
    },
  }
}
