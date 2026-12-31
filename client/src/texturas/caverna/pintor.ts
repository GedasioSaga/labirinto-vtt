/**
 * O PINTOR DA CAVERNA: uma cena entra, um azulejo de 256 x 256 sai em dois andares com a MESMA pintura. O 'chao' leva o piso,
 * os níveis, o abismo, as pedras e as plantas; a 'rocha' é o mesmo desenho recortado na massa de pedra, mais as pontes, para a água e
 * os trilhos passarem no meio. Um em cima do outro dão a pintura inteira. Tudo em bytes, sem canvas: é o mesmo no worker, na imagem
 * exportada e nas amostras do painel.
 *
 * Ordem: relevo e dobras, pedras soltas, a luz de tudo isso numa conta só, plantas, recorte. O campo se refaz sozinho no
 * pedaço que o azulejo pede.
 */
import { caixasSeTocam, entre, mistura, suave, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { CELULAS } from '../../regras/caverna/malha'
import { alargar, ruido } from '../../regras/caverna/ruido'
import { SOL } from '../../regras/relevo/campo'
import type { AparenciaDaCaverna, EnfeitesDaCaverna } from '../../types/mapa/caverna'
import { texturaDoCatalogo } from '../catalogo'
import { pixelsDoLadrilho } from '../ladrilhos'
import { ALCANCE, ALT, BOCA, DEGRAU, DENTRO, LONGE_DA_BOCA, OCLUSAO, QUINA, SOMBRA, TEM, caixaDaPassagem, criarCampo, relevoNaBeira, type CenaDoCampo } from './campoDaRocha'
import { tintaDaCaverna, type Rgb, type TintaDaRocha } from './cores'
import { FOLGA_DA_PASSAGEM, pintarPassagem } from './ligacoes'
import { porPeca } from './pecas'
import { LADO_DO_AZULEJO as S, N, NIVEIS, PX, enrugar, ladoEmQuadrados, lerCampo, novoRelevo, novosCanais, porPedra, type Azulejo, type PedraSolta } from './pintorDaRocha'
import { BLOCO, ROLOU, caixaDosSoltos, soltosDoBloco, type Solto } from './soltos'

/** Quanto da caverna se vê sem luz nenhuma. */
const PENUMBRA = 0.95
/** O ladrilho do programa: 8 quadrados de lado, que em 64 px dão isto. */
const LADO_DO_CHAO = 512
/** O frio do brilho molhado, por canal. */
const BRILHO_MOLHADO: Rgb = [0.75, 0.95, 1.1]
/** Quanto a sombra da rocha escurece o mapa em volta dela, onde a caverna já acabou. */
const SOMBRA_NO_MAPA = 0.4

export interface CenaDoPintor extends CenaDoCampo {
  readonly grao: number
  readonly aparencia: AparenciaDaCaverna
  /** O que a mão do mestre tirou ou pôs no chão. */
  readonly enfeites?: EnfeitesDaCaverna
}

/** Os dois andares, em RGBA já vezes a opacidade. `null` = não há nada dele neste azulejo. */
export interface AzulejoDaCaverna {
  readonly chao: Uint8Array | null
  readonly rocha: Uint8Array | null
}

export interface PintorDaCaverna {
  /** `sujas` = onde as células mudaram, em quadrados; `null` = é outra caverna. */
  trocarCena: (cena: CenaDoPintor, sujas: readonly Caixa[] | null) => void
  pintarAzulejo: (nivel: number, i: number, j: number) => AzulejoDaCaverna
  /**
   * A pedra sozinha, sem o piso (o carimbo e a parede fina): a MESMA conta do azulejo, com fundo transparente. RGBA de cor pura, `w` x `h`.
   * Para a cada meio azulejo, para quem chama poder respirar; duas ao mesmo tempo, no mesmo pintor, se atrapalham.
   */
  pintarAvulsa: (avulsa: PedraAvulsa) => Generator<void, Uint8ClampedArray, void>
}

export interface PedraAvulsa {
  readonly aparencia: AparenciaDaCaverna
  readonly grao: number
  /** O canto do quadro no relevo e quanto ele tem de lado a lado, em quadrados; e o tamanho da imagem. */
  readonly x0: number
  readonly y0: number
  readonly largura: number
  readonly w: number
  readonly h: number
  /** A distância até a beira da massa de rocha, em quadrados: positiva dentro dela. */
  readonly contorno: (x: number, y: number) => number
  readonly pedras: readonly PedraSolta[]
}

/** A pedra sozinha é mais baixa que a massa da caverna: não chega ao topo liso e escuro, e mostra dobra em toda parte. */
const ALTURA_DA_AVULSA = 0.62
/** O escuro do pé dela no chão. A sombra comprida quem faz é o programa, pela silhueta. */
const PE_DA_AVULSA = 0.5
const LARGURA_DO_PE = 0.34
/** Longe da pedra, nem se faz a conta. */
const LONGE_DA_AVULSA = -9

/** Até onde, em quadrados, uma célula mudada pode mudar um pixel: o campo, e a pedra que rolou até ali. */
export const ALCANCE_DA_PINTURA = ALCANCE + ROLOU + 1.4

export function criarPintor(): PintorDaCaverna {
  const campo = criarCampo()
  const soltos = new Map<number, Solto[]>()
  let cena: CenaDoPintor | null = null

  // Os mesmos rascunhos para todos os azulejos: alocar megabytes a cada um seria o trabalho do coletor de lixo.
  const canais = novosCanais()
  const R = novoRelevo()
  const claro = new Float32Array(N * N)
  const cor = new Float32Array(S * S * 3)
  const pecas = new Float32Array(S * S * 4)

  function soltosPerto(daCena: CenaDoPintor, [x0, y0, x1, y1]: Caixa): Solto[] {
    const lista: Solto[] = []
    for (let j = Math.max(0, Math.floor(y0 / BLOCO)); j * BLOCO < Math.min(y1, daCena.A / CELULAS); j += 1) {
      for (let i = Math.max(0, Math.floor(x0 / BLOCO)); i * BLOCO < Math.min(x1, daCena.L / CELULAS); i += 1) {
        const chave = i * 4096 + j
        let bloco = soltos.get(chave)
        if (bloco === undefined) {
          bloco = soltosDoBloco(campo, daCena, daCena.aparencia, daCena.grao, i, j, daCena.enfeites)
          soltos.set(chave, bloco)
        }
        lista.push(...bloco)
      }
    }
    return lista
  }

  function acender(T: Azulejo, tinta: TintaDaRocha, umidade: number): void {
    const { x0, y0, passo, px, nivel, i: ti, j: tj } = T
    const { h, massa, topo, fenda, tom, solta } = R
    const [alt, dentro, sombra, oclusao, tem, quina] = [canais[ALT], canais[DENTRO], canais[SOMBRA], canais[OCLUSAO], canais[TEM], canais[QUINA]]
    const doChao = ladrilho(tinta.ladrilho)[nivel]
    const daLaje = ladrilho(tinta.ladrilhoDaLaje)[nivel]
    const { lado } = doChao
    const mascara = lado - 1
    const perto = entre((px - 10) / 22, 0, 1)
    const solta3 = tinta.pedra.map((v, c) => mistura(v, tinta.chao[c], 0.34))
    for (let j = 0; j < S; j += 1) {
      const Y = tj * S + j
      const y = y0 + (j + 0.5) * passo
      for (let i = 0; i < S; i += 1) {
        const q = j * N + i
        if (tem[q] < -0.2) continue
        const o = (j * S + i) * 3
        const X = ti * S + i
        const x = x0 + (i + 0.5) * passo
        const nx = (h[q] - h[q + 1]) * px
        const ny = (h[q] - h[q + N]) * px
        // A inclinação satura: pedra virada para a sombra fica escura, nunca preta.
        const quanto = 1 / (1 + 0.28 * Math.sqrt(nx * nx + ny * ny))
        const [ux, uy] = [nx * quanto, ny * quanto]
        const sol = (0.8 - (ux * SOL[0] + uy * SOL[1]) * 0.6) / Math.sqrt(ux * ux + uy * uy + 1)
        const m = massa[q]
        const t = topo[q]
        const s = solta[q]
        const a = alt[q]
        // O fundo do abismo se perde no preto. No caminho até lá a borda faz sombra em tudo: sem o alívio os patamares sumiriam.
        const some = a < -2.8 ? suave(-2.8, -3.9, a) : 0
        const alivio = a < -1.15 ? 1 - 0.6 * suave(-1.15, -1.5, a) : 1
        // O chão alto é laje gasta, mais clara: é o que diz, de longe, que ali é outro nível.
        const alto = suave(0.35, 0.8, a) * (1 - m)

        // O ladrilho do programa em dois cortes, um deitado sobre o outro: a mancha que escolhe nunca se repete.
        const largo = ruido(x * 0.23, y * 0.23 + 60)
        const fino = ruido(x * 0.9 + 12, y * 0.9)
        const qual = suave(-0.06, 0.06, largo + fino * 0.35)
        const { luz: lad } = t > 0.5 || alto > 0.5 ? daLaje : doChao
        const l1 = lad[(Y & mascara) * lado + (X & mascara)]
        const l2 = lad[((X + 91) & mascara) * lado + ((mascara - (Y & mascara)) & mascara)]
        const veio = 1 + (mistura(l1, l2, qual) - 1) * tinta.contraste

        const manchas = entre(0.5 + largo * 1.1 + fino * 0.5, 0, 1)
        // Pedra virada para a sombra ainda recebe a luz do chão: a dobra dela tem de aparecer.
        const ambiente = (0.24 + m * 0.12 + 0.92 * sol) * (1 - (0.5 - m * 0.26) * sombra[q] * alivio) * (1 - (0.58 - m * 0.3) * oclusao[q] * alivio) * PENUMBRA
        claro[q] = (1 - 0.5 * sombra[q]) * (1 - 0.5 * oclusao[q]) * PENUMBRA
        // Umidade: manchas escuras no chão e um brilho frio nas dobras viradas para a luz.
        const molha = umidade * suave(0.02, 0.4, ruido(x * 0.3 + 80, y * 0.3) + fino * 0.3)
        const brilho = molha * suave(0.86, 1.12, sol) * 26 * (0.4 + m)
        const f = 0.2 + 0.8 * fenda[q]
        const pedraTom = 1 + tom[q] * 0.34 + largo * 0.22 + (s > 0 ? 0.1 : 0)
        // Quanto mais fundo o nível, mais escuro; quanto mais dentro da rocha, mais ela se apaga: o olho fica na caverna.
        const fundo = (a < 0 ? 1 - 0.3 * suave(0, -1.1, a) - 0.36 * suave(-1.2, -2.4, a) : 1 + 0.05 * a) * (1 + quina[q] * 0.6)
        const naParede = (a < 0 ? 1 - 0.3 * suave(-0.1, -1, a) - 0.3 * suave(-1.1, -2.4, a) : 1) * (1 + quina[q] * 0.75)
        const longe = t * (1.12 - 0.5 * suave(0.6, 3, dentro[q])) + 1 - t
        for (let c = 0; c < 3; c += 1) {
          let v = mistura(mistura(tinta.chao[c], tinta.chao2[c], manchas), tinta.laje[c] * (0.94 + manchas * 0.12), alto) * veio * (1 - molha * 0.28) * fundo
          if (m > 0) {
            const base = s > 0 ? solta3[c] : tinta.face[c]
            const p = mistura(mistura(tinta.funda[c], base, f) * pedraTom * (1 + (veio - 1) * 0.5 * perto), tinta.topo[c] * (1 + largo * 0.24) * (1 + (veio - 1) * 0.9) * longe, t)
            v = mistura(v, p * naParede, m)
          }
          cor[o + c] = mistura(v * ambiente + brilho * BRILHO_MOLHADO[c], tinta.breu[c], some)
        }
      }
    }
  }

  /** Recorta a pintura nos dois andares, com as pontes por cima da rocha. A Sala tira tudo o que é dela, na linha exata do contorno. */
  function recortar(T: Azulejo, daCena: CenaDoPintor, comPecas: boolean): AzulejoDaCaverna {
    const [dentro, sombra, oclusao, tem] = [canais[DENTRO], canais[SOMBRA], canais[OCLUSAO], canais[TEM]]
    const chao = new Uint8Array(S * S * 4)
    const rocha = new Uint8Array(S * S * 4)
    const salas = daCena.salas.length === 0 ? null : foraDasSalas(T, daCena)
    // A beira de fora tem um pixel e meio de maciez, em qualquer nível.
    const nitidez = T.px / 1.5
    let [temChao, temRocha] = [false, false]
    // O azulejo não acaba onde o mapa acaba: dali para fora não há caverna.
    const naBorda = (celulas: number, comeco: number): number => entre(Math.round((celulas / CELULAS - comeco) * T.px), 0, S)
    const [ateI, ateJ] = [naBorda(daCena.L, T.x0), naBorda(daCena.A, T.y0)]
    for (let j = 0; j < ateJ; j += 1) {
      for (let i = 0; i < ateI; i += 1) {
        const [q, k] = [j * N + i, j * S + i]
        const livre = salas === null ? 1 : salas[k]
        if (livre <= 0) continue
        const [c, o] = [k * 3, k * 4]
        const dela = entre(0.5 + tem[q] * nitidez, 0, 1)
        // Do lado de fora fica só a sombra que a rocha faz no mapa.
        const some = (1 - dela) * Math.min(1, sombra[q] * 0.8 + oclusao[q] * 0.5) * SOMBRA_NO_MAPA
        const a = dela + some
        if (a * livre * 255 >= 1) {
          temChao = true
          for (let n = 0; n < 3; n += 1) chao[o + n] = Math.min(255, Math.max(0, cor[c + n])) * dela * livre + 0.5
          chao[o + 3] = Math.round(a * livre * 255)
        }
        const daPeca = comPecas ? pecas[o + 3] * livre : 0
        const pedra = suave(-0.05, 0.08, dentro[q]) * dela * livre * (1 - daPeca)
        if ((pedra + daPeca) * 255 < 1) continue
        temRocha = true
        for (let n = 0; n < 3; n += 1) rocha[o + n] = Math.min(255, Math.max(0, cor[c + n]) * pedra + (daPeca > 0 ? pecas[o + n] * livre : 0) + 0.5)
        rocha[o + 3] = Math.round((pedra + daPeca) * 255)
      }
    }
    return { chao: temChao ? chao : null, rocha: temRocha ? rocha : null }
  }

  return {
    trocarCena(nova, sujas) {
      const outraCara = cena === null || cena.grao !== nova.grao || cena.aparencia !== nova.aparencia
      cena = nova
      campo.trocar(nova, sujas)
      if (sujas === null || outraCara) {
        soltos.clear()
        return
      }
      for (const chave of soltos.keys()) {
        const caixa = alargar(caixaDosSoltos(Math.floor(chave / 4096), chave % 4096), ALCANCE)
        if (sujas.some((s) => caixasSeTocam(s, caixa))) soltos.delete(chave)
      }
    },
    pintarAzulejo(nivel, i, j) {
      if (cena === null) return { chao: null, rocha: null }
      const lado = ladoEmQuadrados(nivel)
      const px = S / lado
      const T: Azulejo = { nivel, i, j, px, passo: lado / S, x0: i * lado, y0: j * lado }
      lerCampo(campo, T, canais)
      // Azulejo todo de fora, sem nem a sombra da rocha: não há o que pintar.
      const doAzulejo: Caixa = [T.x0, T.y0, T.x0 + lado, T.y0 + lado]
      const passagens = cena.passagens.filter((l) => caixasSeTocam(caixaDaPassagem(l, FOLGA_DA_PASSAGEM), doAzulejo))
      if (passagens.length === 0 && canais[TEM].every((v) => v < -0.2) && canais[SOMBRA].every((v) => v < 0.02) && canais[OCLUSAO].every((v) => v < 0.02)) return { chao: null, rocha: null }
      const { aparencia, grao } = cena
      const tinta = tintaDaCaverna(aparencia)
      R.solta.fill(0)
      enrugar(T, canais, R, aparencia.enrugada, (grao * 37) & 255)
      // De longe, só as pedras que ainda dão um pixel; o bloco inteiro custa caro no mapa todo.
      const daqui = soltosPerto(cena, alargar(doAzulejo, ROLOU + 1.2)).filter((c) => (c.tipo === 'pedra' ? c.r * px > 0.7 : c.tam * px > 5))
      for (const c of daqui) if (c.tipo === 'pedra') porPedra(T, canais, R, c)
      cor.fill(0)
      acender(T, tinta, aparencia.umidade)
      for (const c of daqui) if (c.tipo === 'peca') porPeca(T, cor, claro, c.peca, c.x, c.y, c.tam, c.pedra ? tinta.pedra : null)
      if (passagens.length > 0) pecas.fill(0)
      for (const l of passagens) pintarPassagem(T, { cor, claro, alt: canais[ALT], peca: pecas }, l, tinta)
      return recortar(T, cena, passagens.length > 0)
    },
    *pintarAvulsa({ aparencia, grao, x0, y0, largura, w, h, contorno, pedras }) {
      const saida = new Uint8ClampedArray(w * h * 4)
      const tinta = tintaDaCaverna(aparencia)
      const px = w / largura
      const nivel = entre(Math.round(Math.log2(PX / px)), 0, NIVEIS - 1)
      for (let j = 0; j * S < h; j += 1) {
        for (let i = 0; i * S < w; i += 1) {
          const T: Azulejo = { nivel, i, j, px, passo: 1 / px, x0: x0 + (i * S) / px, y0: y0 + (j * S) / px }
          campoDaAvulsa(T, contorno)
          R.solta.fill(0)
          enrugar(T, canais, R, aparencia.enrugada, (grao * 37) & 255)
          yield
          for (const p of pedras) porPedra(T, canais, R, p)
          for (let q = 0; q < N * N; q += 1) if (R.solta[q] > 0) canais[TEM][q] = 1
          cor.fill(0)
          acender(T, tinta, aparencia.umidade)
          copiarAvulsa(T, tinta, saida, w, h)
          yield
        }
      }
      return saida
    },
  }

  /** Os canais da pedra sozinha: em vez das células, o contorno dela. */
  function campoDaAvulsa({ x0, y0, passo }: Azulejo, contorno: PedraAvulsa['contorno']): void {
    canais[SOMBRA].fill(0)
    canais[QUINA].fill(0)
    canais[BOCA].fill(LONGE_DA_BOCA)
    for (let j = 0, q = 0; j < N; j += 1) {
      const y = y0 + j * passo
      for (let i = 0; i < N; i += 1, q += 1) {
        const x = x0 + i * passo
        const d = contorno(x, y)
        const [alt, pe] = relevoNaBeira(d, x, y)
        // Sem os altos e baixos, as camadas da pedra davam a volta nela em anéis.
        canais[ALT][q] = alt * (ALTURA_DA_AVULSA + ruido(x * 0.8 + 21, y * 0.8) * 0.85)
        canais[DENTRO][q] = d
        canais[DEGRAU][q] = pe
        canais[OCLUSAO][q] = d < 0 ? suave(-LARGURA_DO_PE, 0, d) : 0
        canais[TEM][q] = d < -LARGURA_DO_PE ? LONGE_DA_AVULSA : 1
      }
    }
  }

  /** Põe o azulejo na imagem com a opacidade dele: a pedra inteira e, no chão em volta, só o escuro do pé. */
  function copiarAvulsa({ i: ti, j: tj }: Azulejo, tinta: TintaDaRocha, saida: Uint8ClampedArray, w: number, h: number): void {
    const [dentro, oclusao, sombra] = [canais[DENTRO], canais[OCLUSAO], canais[SOMBRA]]
    for (let j = 0; j < Math.min(S, h - tj * S); j += 1) {
      for (let i = 0; i < Math.min(S, w - ti * S); i += 1) {
        const q = j * N + i
        const pedra = Math.max(R.solta[q], suave(-0.05, 0.08, dentro[q]))
        const pe = (1 - pedra) * Math.max(oclusao[q] ** 2, sombra[q] * 0.8) * PE_DA_AVULSA
        const alfa = pedra + pe
        if (alfa <= 0) continue
        const [o, k] = [((tj * S + j) * w + ti * S + i) * 4, (j * S + i) * 3]
        for (let n = 0; n < 3; n += 1) saida[o + n] = (Math.min(255, Math.max(0, cor[k + n])) * pedra + tinta.funda[n] * 0.5 * pe) / alfa
        saida[o + 3] = alfa * 255
      }
    }
  }
}

/** Quanto de cada pixel está fora de todas as Salas, de 0 a 1; `null` = nenhuma toca o azulejo. */
function foraDasSalas({ x0, y0, px }: Azulejo, { salas }: CenaDoCampo): Float32Array | null {
  const CORTES = 4
  const lado = S / px
  const daqui = salas.filter((s) => s.i0 / CELULAS < x0 + lado && s.j0 / CELULAS < y0 + lado && (s.i0 + s.w) / CELULAS > x0 && (s.j0 + s.h) / CELULAS > y0)
  if (daqui.length === 0) return null
  const fora = new Float32Array(S * S).fill(1)
  for (const { contorno } of daqui) {
    const p = contorno.map(([x, y]): Ponto => [(x - x0) * px, (y - y0) * px])
    for (let j = 0; j < S; j += 1) {
      for (let corte = 0; corte < CORTES; corte += 1) {
        const y = j + (corte + 0.5) / CORTES
        const xs: number[] = []
        for (let k = 0; k < p.length; k += 1) {
          const [a, b] = [p[k], p[(k + 1) % p.length]]
          if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
        }
        xs.sort((a, b) => a - b)
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const [de, ate] = [entre(xs[k], 0, S), entre(xs[k + 1], 0, S)]
          for (let i = Math.floor(de); i < ate; i += 1) fora[j * S + i] -= (Math.min(ate, i + 1) - Math.max(de, i)) / CORTES
        }
      }
    }
  }
  return fora
}

interface LuzDoLadrilho {
  readonly lado: number
  readonly luz: Float32Array
}
const ladrilhos = new Map<string, readonly LuzDoLadrilho[]>()

/** Só a luz do ladrilho do programa, em volta de 1, e as versões menores dela: a cor é a da rocha escolhida. */
function ladrilho(id: string): readonly LuzDoLadrilho[] {
  const pronto = ladrilhos.get(id)
  if (pronto !== undefined) return pronto
  const textura = texturaDoCatalogo(id)
  if (textura === null) throw new Error(`a textura da rocha não está no catálogo: ${id}`)
  const pixels = pixelsDoLadrilho(textura.cor, LADO_DO_CHAO)
  const luz = new Float32Array(LADO_DO_CHAO * LADO_DO_CHAO)
  let soma = 0
  for (let q = 0; q < luz.length; q += 1) {
    luz[q] = pixels[q * 4] * 0.3 + pixels[q * 4 + 1] * 0.59 + pixels[q * 4 + 2] * 0.11
    soma += luz[q]
  }
  const media = soma / luz.length
  for (let q = 0; q < luz.length; q += 1) luz[q] /= media
  const niveis: LuzDoLadrilho[] = [{ lado: LADO_DO_CHAO, luz }]
  while (niveis.length < NIVEIS) {
    const cima = niveis[niveis.length - 1]
    const lado = cima.lado / 2
    const menor = new Float32Array(lado * lado)
    for (let j = 0; j < lado; j += 1) {
      for (let i = 0; i < lado; i += 1) {
        const o = j * 2 * cima.lado + i * 2
        menor[j * lado + i] = (cima.luz[o] + cima.luz[o + 1] + cima.luz[o + cima.lado] + cima.luz[o + cima.lado + 1]) / 4
      }
    }
    niveis.push({ lado, luz: menor })
  }
  ladrilhos.set(id, niveis)
  return niveis
}
