/**
 * As versões do CARRINHO DE DUAS RODAS (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o de feno, com o
 * monte passando da borda e o forcado em cima; o de frutas e verduras; o de caixotes, com a lona amarrada; o do coveiro,
 * de madeira escura, com a pá e a corda; e o tombado, que mostra uma roda inteira de cara e a carga no chão.
 */
import type { VersoesDesenhadas } from '.'
import { hash, misturar, type Rgb } from '../../../ruido'
import type { MontarMovel } from '../contexto'
import { barra, caixa, capsula, elipse, poligono, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { caixoteFechado, fioDePalha, levada, madeiraCrua, porNoLugar, prego, rebite, tabuas, type Lugar, type Por } from '../apoioDosCaixotes'
import { liso, noLugar } from '../apoioDosLivrosEPapeis'
import { corda, desfiado, fio } from '../apoioDosFardosSacosEVasos'
import { caraDaLona, contornoDaLona, corDaLona, malhaDaLona, quina, type Ponta, type Tampo } from '../apoioDaLona'
import { formaGuardada } from '../apoioDosTapetes'
import { monteSolto } from '../apoioDasCercas'
import { pa } from '../apoioDaMina'
import { ACO, FERRO } from '../apoioDasMiudezasDeMesa'
import { curva } from '../apoioDaPolvoraCaixaEMochila'
import { caidaNoChao, cenoura, NO_MEIO, porFeno, porTerra, repolho, rodaDeCara, roloDeCorda, tomate } from '../apoioDaFeiraECargaDaVila'
import { CACAMBA, EIXO, noCarrinho, porCarrinho, RAIO_DA_RODA } from '../carrinhoDeDuasRodas'

const { x: CX, a: A, b: B } = CACAMBA

// ---------- com feno ----------

/** O forcado jogado em cima do monte: o cabo comprido e os três dentes curvos. */
function forcado(por: Por, [ax, ay]: Ponto, ang: number, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (ao: number, de: number): Ponto => [ax + ao * co - de * si, ay + ao * si + de * co]
  por(capsula(...em(0, 0), ...em(40, 0), 1.35), liso([0xb0, 0x88, 0x58]), { eixo: ang, tabua: 0, bisel: 1.2, contorno: 0.24, semente: sem, projeta: { dist: 2, forca: 0.42, suave: 0.8 } })
  for (const lado of [-1, 0, 1]) {
    const dente = curva([em(41, 0), em(43.6, lado * 3.8), em(48, lado * 4.6), em(54, lado * 3.7)], 4)
    for (let i = 1; i < dente.length; i += 1) por(capsula(...dente[i - 1], ...dente[i], 0.85 - (i / dente.length) * 0.35), FERRO, { bisel: 0.6, contorno: 0.16, metal: 0.12, tom: 1.12, semente: sem + 2, projeta: { dist: 1.7, forca: 0.36, suave: 0.6 } })
  }
  por(capsula(...em(35.5, 0), ...em(42, 0), 1.75), FERRO, { bisel: 1.1, contorno: 0.22, metal: 0.12, semente: sem + 3 })
}

const feno: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida) => {
    porCarrinho(c, partida, {
      madeira: madeiraCrua(c.m.madeira),
      ferro: c.m.ferragens,
      sem: 810,
      coberto: true,
      carga: (por) => {
        const monte = monteSolto(CX, 0, A + 0.6, B + 0.8, 903, 0.17, true)
        // Os fios que pendem da beira, por baixo do monte.
        for (let i = 0; i < 26; i += 1) {
          const a = (i / 26) * Math.PI * 2 + 0.2 * hash(i, 5, 1091)
          // Do lado de trás a caçamba já encosta no fim da pegada.
          if (Math.cos(a) > 0.8) continue
          fioDePalha(por, CX + Math.cos(a) * (A + 0.8), Math.sin(a) * (B + 0.6) * 0.98, 6 + 3 * hash(i, 6, 1091), a + (hash(i, 7, 1091) - 0.5) * 1.3, 0.9 + 0.2 * hash(i, 8, 1091))
        }
        porFeno(c, por, { forma: monte, x: CX - 3, y: -2.4, rx: A + 3, ry: B + 3, sem: 905 }, { projeta: { dist: 1.6, forca: 0.36, suave: 1 } })
        forcado(por, [-21, 9.4], -0.24, 930)
      },
    })
  })
}

// ---------- com frutas e verduras ----------

/** Os tomates, em duas camadas: [x, y, raio] na caçamba; os de cima, mais claros, ficam no meio. Em fila certa, liam como botão. */
const TOMATES_DE_BAIXO: readonly (readonly [number, number, number])[] = [[-8.9, -11.6, 3.4], [-2.6, -12.4, 3], [3.4, -10.9, 3.5], [-9.6, -5.4, 3], [-3.9, -6.6, 3.6], [2.6, -4.6, 3.1], [-8.4, 0.9, 3.6], [-2.2, -0.4, 3.2], [3.6, 1.4, 3.3], [-9.7, 7.1, 3.1], [-4.2, 6, 3.5], [1.8, 7.2, 3.2], [-8.2, 12.4, 3.2], [-2.2, 12, 3.5], [3.8, 12.8, 2.9]]
const TOMATES_DE_CIMA: readonly (readonly [number, number, number])[] = [[-5.9, -9, 3.6], [0.5, -7.9, 3.2], [-6.6, -2.2, 3.3], [-0.2, -3.4, 3.7], [-5.1, 4, 3.7], [1.1, 3.6, 3.1], [-6.4, 9.6, 3.1], [-0.6, 9.4, 3.6]]
const REPOLHOS_DE_BAIXO: readonly (readonly [number, number, number])[] = [[13.4, 9, 7], [26, 9.8, 6.2], [12.6, -9.4, 6.6], [24.4, -8, 7.4]]

const verduras: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida) => {
    porCarrinho(c, partida, {
      madeira: madeiraCrua(c.m.madeira),
      ferro: c.m.ferragens,
      sem: 810,
      coberto: true,
      carga: (por) => {
        // As cenouras deitadas de través, com a rama passando da borda de cima.
        ;([[36.8, -8.8, 1.7], [32.4, -7.2, 1.46], [37.4, -6.2, 1.8], [34.8, -4.4, 1.28]] as const).forEach(([x, y, a], i) => cenoura(por, x, y, 17, a, 960 + i * 50, 0.94 + 0.04 * i))
        cenoura(por, 34.6, 10.2, 12, 3.4, 1180, 1)
        TOMATES_DE_BAIXO.forEach(([x, y, r], i) => tomate(c, por, x, y, r, 1200 + i * 3, 0.8))
        REPOLHOS_DE_BAIXO.forEach(([x, y, r], i) => repolho(c, por, x, y, r, 1300 + i * 40, 0.85 + 0.03 * i))
        TOMATES_DE_CIMA.forEach(([x, y, r], i) => tomate(c, por, x, y, r, 1260 + i * 3, 0.95))
        repolho(c, por, 18.6, 0.6, 7.4, 1480, 0.95)
      },
    })
  })
}

// ---------- com caixotes e lona ----------

const LONA_DO_CARRINHO: Rgb = [0xc9, 0xbb, 0x98]
const AMARRA: Rgb = [0x86, 0x68, 0x44]
/** A lona, na volta do relógio: a ponta e o quanto o lado que sai dela entra (px). Ela cai por cima das duas bordas da caçamba. */
const PONTAS_DA_LONA: readonly Ponta[] = [[-17, -19.4, 1.8], [21, -20.4, 1.7], [21.6, 19.6, 1.5], [-16.4, 20.4, 2]]
/** O pedaço puxado para trás, que deixa os outros dois caixotes à vista e mostra o avesso. */
const DOBRA_DA_LONA: readonly Ponto[] = [[15, -19.6], [20.6, -20.8], [23.6, -14.4], [22.6, -4], [24.6, 6.4], [23, 14.6], [21.8, 20.4], [16.2, 19.4], [17.8, 11], [15.4, 1.6], [17, -9.4]]

const caixotes: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida) => {
    const mad = madeiraCrua(c.m.madeira)
    const clara = { ...mad, rgb: misturar(mad.rgb, [0xc8, 0xa8, 0x78], 0.34) }
    porCarrinho(c, partida, {
      madeira: mad,
      ferro: c.m.ferragens,
      sem: 810,
      carga: (por, dentro) => {
        const topo = 0
        caixoteFechado(c, dentro, { x: 32, y: -6.6, ang: 0.07, a: 10.2, b: 7.4, topo, degrau: 8, mad: clara, tom: 1.02, sem: 1520, semSombraNoChao: true })
        caixoteFechado(c, dentro, { x: 31.4, y: 7.9, ang: Math.PI / 2 - 0.13, a: 6.5, b: 9.4, topo, degrau: 6, mad, tom: 0.98, sem: 1540, semSombraNoChao: true })
        // Embaixo da lona, um caixote só, grande: com dois ela lia como travesseiro.
        const grande: Tampo = { x: 1.2, y: 0.2, ang: -0.05, a: 13.4, b: 14.2, alto: 13.5 }
        const beira = contornoDaLona(PONTAS_DA_LONA, 1561)
        const amarras: readonly (readonly Ponto[])[] = [[[-1.6, -19], [-2, -6], [-1.2, 8], [-2.4, 19.6]], [[-16.4, -2.6], [-4, -4], [8, -5.4], [21.8, -6.2]]]
        const malha = malhaDaLona(c, {
          beira,
          tampos: [grande],
          vincos: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy], i) => ({ de: quina(grande, sx, sy), alto: 13, ate: [PONTAS_DA_LONA[i][0] - sx * 0.8, PONTAS_DA_LONA[i][1] - sy * 0.8] })),
          apertos: amarras.map((pontos) => ({ pontos, alto: 12.6 })),
          pregas: 2.2,
          sem: 1562,
        })
        const cor = corDaLona(liso(LONA_DO_CARRINHO))
        por(beira, liso(cor), { tabua: 0, bisel: 0.5, contorno: 0.16, semente: 1563, projeta: { dist: 2.6, forca: 0.46, suave: 1.2 }, textura: noLugar(NO_MEIO, caraDaLona(malha, beira, { manchas: [], furos: [] }, 1564)) })
        const trama = fio(1565)
        por(formaGuardada(poligono(curva(DOBRA_DA_LONA, 4, true))), liso(misturar(cor, [0x8a, 0x76, 0x58], 0.36)), {
          tabua: 0,
          bisel: 1.8,
          contorno: 0.2,
          semente: 1566,
          projeta: { dist: 1.8, forca: 0.42, suave: 0.9 },
          textura: (_u, _v, x, y, _p, s, escala) => {
            trama(x, y, s, escala)
            // O avesso franze ao comprido, como pano enrolado.
            s[3] += ruido(x * 0.46 + y * 0.05, y * 0.07) * 0.42
          },
        })
        for (const [i, pontos] of amarras.entries()) corda(c, por, NO_MEIO, curva(pontos, 6), 0.9, { cor: AMARRA, sobre: malha.alto, semente: 1570 + i })
        por(elipse(-2.1, -4.9, 1.9, 1.6), liso(AMARRA), { bisel: 1.1, contorno: 0.24, semente: 1575, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
        desfiado(por, -3.4, -4.2, 2.3, 4.2, AMARRA)
        desfiado(por, -0.9, -3.8, 0.9, 3.6, AMARRA)
      },
    })
  })
}

// ---------- de coveiro ----------

/** A madeira do carrinho do cemitério é a da ficha sem clarear, encardida de terra e chuva. */
const DE_CHUVA: Rgb = [0x5a, 0x50, 0x48]

const coveiro: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida) => {
    const mad = { ...c.m.madeira, rgb: misturar(c.m.madeira.rgb, DE_CHUVA, 0.24) }
    porCarrinho(c, partida, {
      madeira: mad,
      ferro: c.m.ferragens,
      sem: 1600,
      carga: (por, dentro) => {
        porTerra(c, por, monteSolto(33.4, 0.6, 9, 12, 1610, 0.42, true), 7, 1611, { projeta: { dist: 1.4, forca: 0.36, suave: 1 } })
        porTerra(c, por, monteSolto(16, 9.8, 7, 3.4, 1613, 0.6), 2.4, 1614)
        roloDeCorda(c, por, 1.6, 6.4, 7.2, 1620, curva([[7.4, 3], [12.4, 0.6], [17.6, 3.8], [21.4, 1.4]], 4))
        pa(c, dentro, { x: 6.6, y: -6.4, ang: 0.1, k: 1.2 }, liso([0x9a, 0x76, 0x50]), 1630)
      },
    })
  })
}

// ---------- tombado ----------

/** O carrinho deitado de lado: onde fica o meio dele e o quanto rodou ao cair. */
const CAIDO: Lugar = { x: 0, y: -1.4, ang: -0.055 }
/** O que rolou para fora da caçamba, [x, y, raio]: um monte na boca e uns poucos que foram longe. Espalhado por igual, lia como enfeite de beirada. */
const TOMATES_NO_CHAO: readonly (readonly [number, number, number])[] = [[15.4, 13.6, 3.4], [19, 18.9, 3.5], [2.4, 17.6, 3.3], [9.6, 21.2, 3.1], [31.4, 14.8, 3.4], [27.2, 20.4, 3], [-5.4, 13.8, 3.2], [37.8, 20.6, 3.1], [-17.4, 19.8, 3.2], [-27.6, 12.8, 3]]
const REPOLHOS_NO_CHAO: readonly (readonly [number, number, number])[] = [[8, 14.2, 5.8], [24, 13.4, 5.4], [-10.4, 18.4, 5]]

const tombado: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida: Cena) => {
    const mad = madeiraCrua(c.m.madeira)
    const ferro = c.m.ferragens
    const noChao = porNoLugar(c, partida, NO_MEIO)
    const por = porNoLugar(c, partida, CAIDO)
    const [de, ate, fundo, boca] = [CX - A, CX + A, -9.4, 8.6]
    const caido = levada(caixa(de, fundo, ate, boca, 0.8), CAIDO)
    partida.sombras.push({ forma: caido, z: 30, forca: 0.3 })
    // O varal de baixo, no chão, e o de cima, no ar: a distância entre as sombras diz que são dois.
    for (const [i, [y, z]] of ([[-3.4, 2], [-7, 26]] as const).entries()) {
      const viga = barra(-35, y + 0.6, de + 2, y, 3.7)
      const punho = capsula(-42.4, y + 0.9, -34, y + 0.6, 1.5)
      for (const forma of [viga, punho]) partida.sombras.push({ forma: levada(forma, CAIDO), z, solta: true, forca: 0.3 })
      por(punho, mad, { tabua: 0, bisel: 1.4, contorno: 0.24, tom: i === 0 ? 0.62 : 0.84, semente: 1700 + i })
      por(viga, mad, { tabua: 0, bisel: 1.1, contorno: 0.22, tom: i === 0 ? 0.7 : 1, semente: 1703 + i, projeta: { dist: 5, forca: 0.36, suave: 1.6 } })
    }
    por(capsula(-31.6, -8, -31.6, -2.4, 1.7), mad, { eixo: Math.PI / 2, tabua: 0, bisel: 1.4, contorno: 0.22, tom: 0.9, semente: 1706 })
    // O lado de baixo da caçamba, deitado no chão: só se vê a tábua de dentro dele, na sombra da boca.
    por(caixa(de + 0.6, boca - 1, ate - 0.6, boca + 5.4, 0.6), mad, { tabua: 5, bisel: 0.7, contorno: 0.2, tom: 0.62, semente: 1710 })
    const daBoca = levada(caixa(de + 0.6, boca - 1, ate - 0.6, boca + 5.4), CAIDO)
    partida.sombras.push({ forma: daBoca, z: 3, forca: 0.32 })
    for (let i = 0; i < 34; i += 1) {
      const [x, y] = [-14 + 52 * hash(i, 3, 1092), 12.5 + 9.5 * hash(i, 4, 1092) ** 1.4]
      fioDePalha(noChao, x, y, 5 + 5 * hash(i, 5, 1092), (hash(i, 6, 1092) - 0.5) * 2.4, 0.82 + 0.2 * hash(i, 7, 1092))
    }
    // O lado de cima: três tábuas compridas, os fueiros por fora e a borda de ferro nas quinas da boca.
    por(caixa(de, fundo, ate, boca, 0.6), mad, { tabua: 0, bisel: 0, contorno: 0, tom: 0.5, semente: 1712, projeta: { dist: 4.4, forca: 0.5, suave: 1.6 } })
    tabuas(por, [de, fundo, ate, boca], 3, mad, 1.02, 1714, true)
    for (const x of [-4.6, 37.6]) {
      por(caixa(x - 2.1, fundo - 1.4, x + 2.1, boca + 0.6, 0.5), mad, { eixo: Math.PI / 2, tabua: 0, bisel: 0.9, contorno: 0.22, tom: 0.9, semente: 1720, projeta: { dist: 1.4, forca: 0.36, suave: 0.7 } })
      for (const y of [-6.4, -0.4, 5.6]) prego(por, x, y, 0.6)
    }
    for (const lado of [-1, 1]) {
      const x = lado < 0 ? de : ate
      por(caixa(Math.min(x, x - lado * 7), boca - 3, Math.max(x, x - lado * 7) + (lado > 0 ? 0.4 : 0), boca + 0.5, 0.4), ferro, { tabua: 0, bisel: 0.7, contorno: 0.2, metal: 0.12, semente: 1724, projeta: { dist: 0.8, forca: 0.32, suave: 0.5 } })
      for (const ao of [1.8, 5.2]) rebite(por, x - lado * ao, boca - 1.3, 0.62, ferro, 1.4)
    }
    // A roda que ficou para cima, inteira: é ela que diz "tombou".
    const [co, si] = [Math.cos(CAIDO.ang), Math.sin(CAIDO.ang)]
    const roda: Ponto = [EIXO - 0.5, -8.6]
    const noAr: Lugar = { x: CAIDO.x + roda[0] * co - roda[1] * si, y: CAIDO.y + roda[0] * si + roda[1] * co, ang: 0.3 }
    partida.sombras.push({ forma: elipse(noAr.x, noAr.y, RAIO_DA_RODA, RAIO_DA_RODA), z: 34, solta: true, forca: 0.24 })
    rodaDeCara(c, partida, { ...noAr, r: RAIO_DA_RODA, raios: 10, degrau: 7, mad, ferro, sem: 1730 })
    por(elipse(roda[0], roda[1], 1.1, 1.1), ACO, { bisel: 0.6, contorno: 0.24, tom: 0.8, semente: 1734 })
    // A carga: rolou da boca para baixo.
    for (const [i, [x, y, r]] of TOMATES_NO_CHAO.entries()) caidaNoChao(partida, tomate(c, noChao, x, y, r, 1740 + i * 3, 0.93), r * 1.7)
    for (const [i, [x, y, r]] of REPOLHOS_NO_CHAO.entries()) {
      caidaNoChao(partida, elipse(x, y, r, r), r * 1.4)
      repolho(c, noChao, x, y, r, 1780 + i * 40, 0.9)
    }
    caidaNoChao(partida, cenoura(noChao, -26, 19.2, 11, -0.2, 1900), 2.6)
    caidaNoChao(partida, cenoura(noChao, 33.4, 21.2, 11, 0.12, 1950), 2.6)
  })
}

export const versoesDoCarrinhoDeDuasRodas: VersoesDesenhadas = { feno, verduras, caixotes, coveiro, tombado }
