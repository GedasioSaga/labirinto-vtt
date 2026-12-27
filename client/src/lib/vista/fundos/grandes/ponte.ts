/**
 * A PONTE SOBRE O ABISMO DE UM MAPA INTEIRO: um desfiladeiro de cima a baixo do mapa, com paredão e planalto dos dois lados, agulhas de
 * pedra de alturas bem diferentes, um rio mal visível no fundo e névoa em duas alturas. Uma ponte de tábuas só o atravessa, no meio.
 *
 * O relevo é um mapa de altura: a luz vem de cima e da esquerda, e o que é alto joga sombra no que está embaixo dele.
 */
import { alfa, bola, caixa, COR, lampiao, limitar, linha, mancha, mistura, noTom, pintar, poligono, respiro, rgb, suave, tons, type Ctx, type Ponto, type Rgb } from '../pincel'
import { criarCaminho } from './caminho'
import { pedirCopas } from './copas'
import { misturar, PERTO, pintarBosque, pintarPedras, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, ruido, sorte, type Caixa, type PlanoPintado } from './plano'

const { PI, abs, ceil, floor, hypot, max, min, sin } = Math

/** Meia largura do tabuleiro. */
const MEIA_PONTE = 2.7
const MEIA_TRILHA = 1.7
/** Uma agulha em cada quadrado deste lado, em casas, quando a sorte deixa. */
const CASAS_POR_AGULHA = 13
/** Quantas casas o paredão leva para sumir no fundo. */
const PAREDAO = 12
/** Até onde uma sombra alcança, em casas: a folha do relevo sobra este tanto para cima e para a esquerda. */
const SOMBRA = 5
const PASSOS_DA_SOMBRA = [0.35, 0.8, 1.5, 2.5, 3.7, 5] as const

interface Agulha { readonly x: number; readonly y: number; readonly q: number; readonly topo: number; readonly semente: number }

export async function criarPonte(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const meio = lado / 2
  /** Do meio até cada paredão: dentro do mapa grande, e fora do pequeno. */
  const vao = max(24, lado * 0.42)
  const caminho = await criarCaminho(lado, folga, { semente: 4.4, reto: vao + 12, curvas: [[0.8, 60], [0.35, 22]] })
  const rio = await criarCaminho(lado, folga, { semente: 7.9, passa: [vao * 0.16, 0], rumo: PI * 0.5, reto: 0, curvas: [[0.95, 46], [0.5, 17]] })
  const copas = await pedirCopas([{ cor: '#567a5a', claro: '#7c9c70' }], ['redonda', 'moita'])

  /** Quanto falta para a beira do planalto: positivo no abismo, negativo em terra firme. */
  const ateABeira = (a: number, b: number): number => {
    const torta = (s: number): number => (fbm(b / 24, s, 3, 700) - 0.5) * 17 + (ruido(b / 4.2, s, 701) - 0.5) * 3
    return min(a - (meio - vao + torta(3.3)), meio + vao + torta(17.7) - a) + (fbm(a / 2.2, b / 2.2, 2, 702) - 0.5) * 1.6
  }
  const cabeceira = (sentido: 1 | -1): number => {
    let s = sentido * max(4, vao - 14)
    while (abs(s) < vao + 40 && ateABeira(...caminho.aoLado(s, 0)) > -1.4) s += sentido * 0.4
    return s
  }
  const [de, ate] = [cabeceira(-1), cabeceira(1)]

  const agulhasPerto = (z: Caixa): readonly Agulha[] => {
    const saida: Agulha[] = []
    const k = CASAS_POR_AGULHA
    for (let j = floor((z.y - meio) / k) - 1; j <= (z.y + z.h - meio) / k + 1; j += 1) for (let i = floor((z.x - meio) / k) - 1; i <= (z.x + z.w - meio) / k + 1; i += 1) {
      if (sorte(i, j, 703) < 0.42) continue
      const [x, y, q] = [meio + (i + 0.1 + sorte(i, j, 704) * 0.8) * k, meio + (j + 0.1 + sorte(i, j, 705) * 0.8) * k, 2.4 + sorte(i, j, 706) ** 1.4 * 6.2]
      if (naCaixa(x, y, q * 1.7, z) && ateABeira(x, y) > q * 0.7 + 5 && abs(caminho.perto(x, y).d) > 3.4 + q * 0.7) saida.push({ x, y, q, topo: 0.34 + sorte(i, j, 707) * 0.64, semente: abs(i * 53 + j * 131) })
    }
    return saida
  }
  /** A altura do chão: 1,3 no planalto, 0 no fundo do abismo. */
  const altura = (agulhas: readonly Agulha[], a: number, b: number): number => {
    const e = ateABeira(a, b)
    if (e < 0) return 1.3 + 0.05 * fbm(a / 3, b / 3, 2, 708)
    let h = 0.1 * fbm(a / 7, b / 7, 3, 709)
    if (e < PAREDAO) {
      // O paredão desce em degraus, com a rocha riscada na direção da queda.
      const cai = 1 - limitar(e / PAREDAO + (fbm(a / 5, b / 3.4, 3, 710) - 0.5) * 0.42 * suave(0, 2, e), 0, 1)
      const degrau = cai * 4.4
      h = max(h, 1.24 * (cai * 0.45 + ((floor(degrau) + suave(0.1, 0.62, degrau - floor(degrau))) / 4.4) * 0.55) * (0.92 + 0.16 * ruido(b / 0.9, a / 5, 711)))
    }
    for (const g of agulhas) {
      const longe = hypot(a - g.x, b - g.y) / g.q
      if (longe > 1.7) continue
      // A agulha também desce em degraus, com a beira rasgada: lisa, ela lê como bola de algodão.
      const sobe = (1 - suave(0.12, 1, longe * (0.36 + 0.98 * fbm(a / 3.1 + g.semente, b / 3.1, 3, 712)))) * 3.6
      h = max(h, g.topo * (((floor(sobe) + suave(0.15, 0.6, sobe - floor(sobe))) / 3.6) * 0.6 + (sobe / 3.6) * 0.4) * (0.88 + 0.24 * fbm(a / 1.1, b / 1.1, 2, 713)))
    }
    return h
  }

  const DA_ALTURA = [noTom(cor, -0.24), noTom(cor, -0.17), noTom(cor, -0.05, -0.08), mistura(noTom(cor, 0.06, -0.2), '#a3978a', 0.55), mistura(noTom(cor, 0.16, -0.24), '#c2b49f', 0.65), '#c3b69f'].map(rgb)
  const TOM = {
    grama: rgb('#8fa873'), gramaSom: rgb('#73915f'), pedra: rgb('#b6ab98'), pedraSom: rgb('#978c7b'), terra: rgb('#c6a175'), terraSom: rgb('#a68258'), rio: rgb(noTom(cor, -0.06, 0.04)), rioLuz: rgb(noTom(cor, 0.16)),
    bruma: rgb(mistura(noTom(cor, 0.2, -0.1), '#dfe6f2', 0.45)),
  } as const
  const por = (sai: number[], c: Readonly<Rgb>, t: number): void => { for (let i = 0; i < 3; i += 1) sai[i] += (c[i] - sai[i]) * t }
  const ateATrilha = (a: number, b: number): number => abs(caminho.perto(a, b).d) - MEIA_TRILHA - (fbm(a / 1.4, b / 1.4, 2, 714) - 0.5) * 0.9
  const emMato = (a: number, b: number): number => suave(0.4, 0.56, fbm(a / 13 + 7, b / 13, 3, 715))

  /** O relevo da caixa, medido uma vez numa folha: a cor de cada ponto consulta os vizinhos dele. */
  async function pintarRelevo(x: Ctx, z: Caixa, k: number): Promise<void> {
    const agulhas = agulhasPerto({ x: z.x - SOMBRA, y: z.y - SOMBRA, w: z.w + SOMBRA + 1, h: z.h + SOMBRA + 1 })
    const [x0, y0] = [z.x - SOMBRA - 1, z.y - SOMBRA - 1]
    const [n, m] = [ceil((z.w + SOMBRA + 2.5) * k), ceil((z.h + SOMBRA + 2.5) * k)]
    const folha = new Float32Array(n * m)
    for (let j = 0; j < m; j += 1) {
      for (let i = 0; i < n; i += 1) folha[j * n + i] = altura(agulhas, x0 + i / k, y0 + j / k)
      if (j % 4 === 0) await respiro()
    }
    // Entre um ponto medido e outro a altura é a média dos quatro: sem isso, de perto, a pedra sai em quadradinhos.
    const em = (a: number, b: number): number => {
      const [u, v] = [limitar((a - x0) * k, 0, n - 1.001), limitar((b - y0) * k, 0, m - 1.001)]
      const [i, j] = [floor(u), floor(v)]
      const [f, g, o] = [u - i, v - j, j * n + i]
      return (folha[o] * (1 - f) + folha[o + 1] * f) * (1 - g) + (folha[o + n] * (1 - f) + folha[o + n + 1] * f) * g
    }
    const passo = max(0.15, 1 / k)
    await pontoAPonto(x, z, k, (a, b, sai) => {
      const h = em(a, b)
      const e = ateABeira(a, b)
      const nivel = limitar(h * 4, 0, 4.999)
      const i = floor(nivel)
      misturar(DA_ALTURA[i], DA_ALTURA[i + 1], nivel - i, sai)
      if (h < 0.2) {
        const p = rio.perto(a, b)
        const beira = abs(p.d) - 0.9 - 1.3 * ruido(p.s / 12, 3, 716) - (fbm(a / 3, b / 3, 2, 717) - 0.5) * 1.4
        const t = suave(0.4, -0.5, beira) * suave(0.2, 0.08, h)
        if (t > 0) { por(sai, TOM.rio, t * 0.85); por(sai, TOM.rioLuz, t * 0.5 * suave(0.55, 0.75, fbm(a / 1.2, b / 3.4, 2, 718))) }
      }
      if (e < 0.4) {
        const t = suave(0.4, -0.4, e)
        const mato = emMato(a, b) * suave(-0.6, -2.6, e)
        const g = fbm(a / 4, b / 4, 3, 719)
        const [chao, verde] = [[0, 0, 0], [0, 0, 0]]
        misturar(TOM.pedraSom, TOM.pedra, suave(0.3, 0.62, g), chao)
        misturar(TOM.gramaSom, TOM.grama, suave(0.34, 0.6, g), verde)
        por(chao, verde as Rgb, mato)
        const trilha = ateATrilha(a, b)
        if (trilha < 0.3) { misturar(TOM.terraSom, TOM.terra, suave(0.32, 0.6, g), verde); por(chao, verde as Rgb, suave(0.3, -0.15, trilha) * 0.92) }
        por(sai, chao as Rgb, t)
      }
      const face = limitar(((em(a + passo, b + passo) - em(a - passo, b - passo)) / passo) * 0.95, -0.62, 0.55)
      let sombra = 0
      for (const s of PASSOS_DA_SOMBRA) sombra = max(sombra, em(a - s, b - s) - h - s * 0.14)
      const claro = (1 + face * (0.35 + min(1, h) * 0.65)) * (1 - min(0.5, sombra * 1.5))
      for (let c = 0; c < 3; c += 1) sai[c] = min(255, sai[c] * claro)
      if (e < 0) return
      // A névoa: a de baixo esconde o fundo e o pé das agulhas; a de cima passa rala por tudo.
      const baixa = suave(0.42, 0.72, fbm(a / 19, b / 12, 4, 720)) * (1 - suave(0.26, 0.72, h)) * 0.62
      const alta = suave(0.5, 0.78, fbm(a / 34 + 9, b / 21, 4, 721)) * (1 - suave(0.8, 1.1, h)) * 0.34
      por(sai, TOM.bruma, 1 - (1 - baixa) * (1 - alta))
    })
  }

  function matoNasAgulhas(x: Ctx, res: number, z: Caixa): void {
    for (const g of agulhasPerto(z)) {
      if (g.topo < 0.68) continue
      for (let k = 0; k < 7; k += 1) {
        const [a, b] = [g.x + (sorte(g.semente, k, 722) - 0.5) * g.q * 0.55, g.y + (sorte(k, g.semente, 723) - 0.5) * g.q * 0.46]
        if (sorte(g.semente + k, k, 724) > 0.35) copas.por(x, res, 0, 'redonda', sorte(k, g.semente, 725), a, b, (0.2 + sorte(g.semente, k, 726) * 0.26) * (0.6 + g.topo * 0.6))
      }
    }
  }

  /** Os pilares de pedra que sobem do fundo: a distância entre eles nunca é a mesma. */
  function pilares(x: Ctx, res: number, z: Caixa): void {
    for (let i = floor(de / 15) - 1; i * 15 < ate; i += 1) {
      const s = (i + 0.2 + sorte(i, 1, 727) * 0.6) * 15
      const [a, b] = caminho.aoLado(s, 0)
      if (s < de + 9 || s > ate - 9 || !naCaixa(a, b, 12, z)) continue
      x.save()
      x.translate(a, b)
      x.rotate(caminho.em(s).rumo)
      // O corpo, que afunda na névoa para baixo.
      for (let k = 5; k > 0; k -= 1) { caixa(x, -1.5 + k * 0.1, -3.3 + k * 0.75, 3 - k * 0.12, 6.8 - k * 0.1, 0.3); x.fillStyle = alfa(mistura('#8f8a80', noTom(cor, -0.14), 0.4 + k * 0.11), 0.85 - k * 0.14); x.fill() }
      caixa(x, -1.7, -3.7, 3.4, 7.4, 0.3)
      pintar(x, res, '#8f8a80', { traco: 0.09, sombra: 0.4 })
      x.save()
      caixa(x, -1.7, -3.7, 3.4, 7.4, 0.3)
      x.clip()
      for (let q = 0; q < 12; q += 1) for (let p = 0; p < 5; p += 1) {
        const v = sorte(p + i * 7, q, 728)
        x.fillStyle = mistura('#a7a296', v > 0.5 ? '#c4bfb0' : '#7d786e', abs(v - 0.5) * 1.5)
        caixa(x, -1.95 + p * 0.8 + (q % 2) * 0.4, -3.66 + q * 0.62, 0.74, 0.56, 0.08)
        x.fill()
      }
      x.restore()
      x.restore()
    }
  }

  function tabuleiro(x: Ctx, res: number, z: Caixa, s0: number, s1: number): void {
    const perto = res > PERTO
    const viga = tons(COR.madeiraEscura)
    linha(x, caminho.paralela(s0, s1, 0.22), 'rgba(8,8,18,.34)', MEIA_PONTE * 2 + 0.9, 'butt')
    linha(x, caminho.paralela(s0, s1, 0), viga.som, MEIA_PONTE * 2 + 0.28, 'butt')
    const passo = perto ? 0.4 : 0.8
    for (let i = floor(s0 / passo); i * passo < s1; i += 1) {
      const s = i * passo
      if (!naCaixa(...caminho.aoLado(s, 0), 3.5, z)) continue
      const k = sorte(i, 1, 729)
      const t = mistura(COR.madeira, k > 0.5 ? COR.madeiraClara : COR.madeiraEscura, abs(k - 0.5) * 1.1)
      const [m0, m1] = [-MEIA_PONTE + (sorte(i, 3, 731) - 0.5) * 0.14, MEIA_PONTE + (sorte(i, 4, 732) - 0.5) * 0.14]
      const g = passo - (perto ? 0.045 : 0.1)
      poligono(x, [caminho.aoLado(s, m0), caminho.aoLado(s + g, m0), caminho.aoLado(s + g, m1), caminho.aoLado(s, m1)])
      x.fillStyle = t
      x.fill()
      if (!perto) continue
      linha(x, [caminho.aoLado(s + 0.04, m0), caminho.aoLado(s + 0.04, m1)], alfa(tons(t).luz, 0.5), 0.06, 'butt')
      x.fillStyle = alfa(tons(t).traco, 0.5)
      for (const l of [-MEIA_PONTE + 0.36, MEIA_PONTE - 0.36]) { bola(x, ...caminho.aoLado(s + g / 2, l), 0.035); x.fill() }
      const [r0, r1] = [m0 + 0.6 + sorte(i, 5, 733) * 2, 0.6 + sorte(i, 6, 734) * 1.4]
      linha(x, [caminho.aoLado(s + 0.2, r0), caminho.aoLado(s + 0.2, r0 + r1)], alfa(tons(t).traco, 0.3), 0.022, 'butt')
    }
    for (const l of [-1, 1]) {
      const d = l * (MEIA_PONTE - 0.02)
      linha(x, caminho.paralela(s0, s1, d + 0.1), 'rgba(30,20,24,.4)', 0.32, 'butt')
      linha(x, caminho.paralela(s0, s1, d), viga.traco, 0.32, 'butt')
      linha(x, caminho.paralela(s0, s1, d - 0.02), COR.madeiraEscura, 0.23, 'butt')
      linha(x, caminho.paralela(s0, s1, d - 0.07), alfa(tons(COR.madeira).luz, 0.7), 0.07, 'butt')
      // A corda faz barriga de um mourão ao outro.
      if (perto) for (const [tinta, larg] of [['rgba(30,20,24,.4)', 0.13], ['#c9b184', 0.075]] as const) linha(x, caminho.paralela(s0, s1, (s) => d + l * (0.12 + 0.26 * abs(sin((s * PI) / 2))), 0.25), tinta, larg)
      for (let s = ceil(s0 / 2) * 2; s <= s1; s += 2) {
        const [a, b] = caminho.aoLado(s, d)
        if (!naCaixa(a, b, 0.6, z)) continue
        x.save()
        x.translate(a, b)
        x.rotate(caminho.em(s).rumo)
        caixa(x, -0.2, -0.2, 0.4, 0.4, 0.06)
        pintar(x, res, COR.madeira, { traco: 0.05, sombra: perto ? 0.12 : 0 })
        caixa(x, -0.11, -0.13, 0.18, 0.18, 0.03)
        x.fillStyle = alfa(tons(COR.madeira).luz, 0.8)
        x.fill()
        x.restore()
      }
    }
  }

  /** Os quatro marcos de pedra onde a ponte se prende ao planalto, com as cordas que a seguram. */
  function marcos(x: Ctx, res: number, z: Caixa): void {
    for (const [s, sentido] of [[de, -1], [ate, 1]] as const) {
      if (!naCaixa(...caminho.aoLado(s, 0), 12, z)) continue
      for (const l of [-1, 1]) {
        const [a, b] = caminho.aoLado(s + sentido * 0.3, l * (MEIA_PONTE + 0.35))
        const [p, q] = caminho.aoLado(s + sentido * 5.2, l * (MEIA_PONTE + 2.1))
        linha(x, [[a + 0.1, b + 0.2], [p + 0.1, q + 0.2]], 'rgba(30,20,24,.3)', 0.16)
        linha(x, [[a, b], [p, q]], tons('#b89f70').traco, 0.17)
        linha(x, [[a, b], [p, q]], '#d2ba8b', 0.09)
        bola(x, p, q, 0.24)
        pintar(x, res, COR.madeiraEscura, { traco: 0.06, sombra: 0.12 })
        x.save()
        x.translate(a, b)
        x.rotate(caminho.em(s).rumo)
        caixa(x, -0.75, -0.75, 1.5, 1.5, 0.14)
        pintar(x, res, COR.pedra, { traco: 0.09, sombra: 0.4 })
        caixa(x, -0.5, -0.52, 0.95, 0.95, 0.1)
        x.fillStyle = tons(COR.pedra).luz
        x.fill()
        x.restore()
      }
    }
  }

  const doLampiao = (i: number): readonly [number, 1 | -1] => [(i + 0.2 + sorte(i, 1, 735) * 0.6) * 11, i % 2 === 0 ? 1 : -1]
  const lampioes = (z: Caixa, margem: number): readonly Ponto[] => {
    const saida: Ponto[] = []
    for (let i = floor(de / 11); i * 11 < ate; i += 1) {
      const [s, l] = doLampiao(i)
      const p = caminho.aoLado(s, l * (MEIA_PONTE - 0.02))
      if (s > de + 1 && s < ate - 1 && naCaixa(p[0], p[1], margem, z)) saida.push(p)
    }
    return saida
  }

  return {
    folga,
    async pintarRegiao(x, res, z) {
      await pintarRelevo(x, z, res > 20 ? 12 : res * 0.6)
      matoNasAgulhas(x, res, z)
      const firme = (a: number, b: number, margem: number): boolean => ateABeira(a, b) < -margem && ateATrilha(a, b) > margem * 0.6
      pintarPedras(x, res, z, 0.5, '#a9a092', (a, b) => firme(a, b, 0.9))
      await pintarBosque(x, res, z, { mata: (a, b) => emMato(a, b) * suave(0.45, 0.62, fbm(a / 21 + 5, b / 21, 3, 736)) * suave(-2, -7, ateABeira(a, b)), cabe: (a, b, r) => firme(a, b, r + 0.6) && emMato(a, b) > 0.2 })
      await respiro()
      for (const [a, b] of caminho.trechos(z, 14)) {
        const [s0, s1] = [max(de, floor(a / 2) * 2), min(ate, ceil(b / 2) * 2)]
        if (s1 - s0 < 0.5) continue
        // A sombra da ponte, solta lá embaixo.
        if (s0 < ate - 16 && s1 > de + 12) for (let k = 0; k < 6; k += 1) linha(x, caminho.paralela(max(s0, de + 12), min(s1, ate - 16), 0).map(([p, q]): Ponto => [p + 2.6, q + 6.2]), 'rgba(8,10,22,.065)', 6.6 - k * 0.8, 'butt')
        pilares(x, res, z)
        tabuleiro(x, res, z, s0, s1)
        await respiro()
      }
      marcos(x, res, z)
      for (const [a, b] of lampioes(z, 2)) lampiao(x, res, a, b)
    },
    acender(x, z, quanto) {
      x.save()
      x.globalCompositeOperation = 'screen'
      for (const [a, b] of lampioes(z, 5)) {
        mancha(x, a, b, 4.4, 3.8, '#ffb45c', 0.4 * quanto, 0.3)
        mancha(x, a, b, 1, 0.8, '#ffe6b0', 0.75 * quanto, 0.4)
      }
      x.restore()
    },
  }
}
