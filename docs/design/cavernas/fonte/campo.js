/**
 * O CAMPO: das células de nível para um relevo contínuo, com 4 amostras por quadrado. Rocha, plataforma, fundo e abismo
 * saem da MESMA altura; por isso volume, sombra e degrau batem entre si, e o que se vê é o que se pisa.
 *
 * Cada valor depende só do que está a até `ALCANCE` quadrados: refazer uma janela dá os mesmos bytes que refazer tudo.
 * Puro, sem tela. A malha é funda, uma amostra ao lado da outra com todos os canais: o pintor lê tudo de uma vez.
 */
import { ABISMO, AGUA, ALTURA, CELULAS, LAVA, ROCHA, caixaDaLigacao, caixaDaLuz, naLigacao } from './caverna.js'
import { alargar, entre, ruido, suave, tocam } from './contas.js'
import { iluminar } from './luz.js'

/** Amostras por quadrado, de lado. */
export const AMOSTRAS = 4
/** Lado da janela em que o campo se refaz, em quadrados. */
export const JANELA = 24

export const ALT = 0
export const DENTRO = 1
export const DEGRAU = 2
export const SOMBRA = 3
export const OCLUSAO = 4
export const DE_AGUA = 5
export const DE_LAVA = 6
export const QUENTE = 7
export const FRIA = 8
/** Distância até a boca do abismo: negativa lá dentro. */
export const BOCA = 9
/** A quina de cima de um degrau de chão ou de um patamar: é onde a pedra gasta pega o fio de luz. */
export const QUINA = 10
export const CANAIS = 11

/** A distância até a beira é exata e cortada em 4,5 quadrados: é onde a última queda do abismo acaba. */
const CORTE = 4.5 * AMOSTRAS
/** Folga das contas: a distância cortada mais o borrão, e depois a sombra que vem de longe. */
const FOLGA_DA_BEIRA = CORTE + 4
const FOLGA_DA_SOMBRA = 12
export const ALCANCE = (FOLGA_DA_BEIRA + FOLGA_DA_SOMBRA) / AMOSTRAS

/** Quanto cada queda do abismo desce: a da boca, a do primeiro patamar e a do segundo, que vai até o preto. */
const QUEDAS = [0.6, 0.7, 1.7]
/** Quantos quadrados cada queda ocupa: a última é um paredão que se perde no escuro. */
const PAREDAO = [0.36, 0.5, 1]
/**
 * A largura dos dois patamares num ponto da volta, em quadrados. Ora são largos, com chão para ver; ora quase somem, e as
 * quedas se juntam num paredão só.
 */
const larguraDosPatamares = (x, y) => [0.45 + 1.7 * suave(-0.2, 0.2, ruido(x * 0.15 + 23, y * 0.15 + 61)), 0.4 + 1 * suave(-0.22, 0.2, ruido(x * 0.19 + 71, y * 0.19 + 11))]
/** Buraco estreito não tem lugar para os patamares: no meio dele o fundo fica isto mais perto, e o preto aparece. */
const FUNDO_DA_RACHA = 2.8
/** Quanto a face de um degrau de chão ocupa, antes e depois da beira. */
const FACE = [-0.3, 0.75]
/** Rumo de onde a luz vem, o da sombra do programa (`lib/sombra`), e quanto a sombra se deita. */
const [SOL_X, SOL_Y] = [0.537, 0.844]
const QUEDA_DA_SOMBRA = 0.95
const VOLTA = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]]

/** O tremor da beira, preso ao lugar (não ao sorteio: "Sorteio novo" muda as dobras, nunca onde se pisa). */
const tremor = (x, y) => ruido(x * 0.4 + 17, y * 0.4) * 0.95 + ruido(x * 1.1 + 31, y * 1.1 + 5) * 0.5 + ruido(x * 2.6 + 3, y * 2.6 + 13) * 0.24

/** Do borrão e do tremor, até quanto a beira pode andar: além disso manda a célula, e nem túnel fecha nem parede abre. */
const ANDA = 0.3

/** A beira final num ponto: `s` borrada, `crua` a distância exata até a beira das células. */
function assentar(s, crua, n) {
  const longe = crua < 0 ? -crua : crua
  const v = s + n * (1 - suave(1, 2.6, longe))
  const firme = (longe - ANDA) * 0.8
  if (firme <= 0) return v
  return crua > 0 ? (v < firme ? firme : v) : v > -firme ? -firme : v
}

/** A subida da rocha: íngreme no pé e redonda em cima. */
function subida(d, costa) {
  const t = entre((d + 0.06) / costa, 0, 1)
  return 1 - (1 - t) ** 1.9
}

/** O meio de um buraco, de 0 a 1: onde as duas beiras empatam, e a distância até elas para de crescer. */
function acharRachas(s, racha, wa, ha) {
  racha.fill(0, 0, wa * ha)
  for (let j = 2; j < ha - 2; j += 1) {
    for (let q = j * wa + 2, fim = (j + 1) * wa - 2; q < fim; q += 1) {
      if (s[q] > -0.35) continue
      const [gx, gy] = [s[q + 2] - s[q - 2], s[q + wa * 2] - s[q - wa * 2]]
      racha[q] = suave(0.62, 0.2, Math.sqrt(gx * gx + gy * gy)) * suave(-0.35, -0.9, s[q])
    }
  }
}

export function criarCampo() {
  let estado = null
  let L = 0
  let A = 0
  let dados = null
  let piso = null
  let beira = null
  let sujas = []
  let jL = 0
  const r = rascunho()

  const campo = {
    get L() { return L },
    get A() { return A },
    get dados() { return dados },
    trocar, sujar, garantir, trabalhar, ler, nivelNoPonto,
    limpo: () => sujas.every((s) => !s),
  }
  return campo

  /** Estado novo. Só refaz tudo se o mapa mudou de tamanho; o resto, quem chama diz com `sujar`. */
  function trocar(novo) {
    const outro = !estado || estado.largura !== novo.largura || estado.altura !== novo.altura
    estado = novo
    if (!outro) return
    L = novo.largura * AMOSTRAS
    A = novo.altura * AMOSTRAS
    dados = new Float32Array(L * A * CANAIS)
    piso = new Uint8Array(L * A)
    beira = new Float32Array(L * A)
    for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) beira[j * L + i] = tremor((i + 0.5) / AMOSTRAS, (j + 0.5) / AMOSTRAS)
    jL = Math.ceil(novo.largura / JANELA)
    sujas = Array.from({ length: jL * Math.ceil(novo.altura / JANELA) }, () => null)
    sujar([0, 0, novo.largura, novo.altura])
  }

  /** Marca para refazer. A caixa já vem com o alcance dentro (ver `caixasSujas`). */
  function sujar([x0, y0, x1, y1]) {
    const l = JANELA * AMOSTRAS
    const [i0, j0] = [entre(Math.floor(x0 * AMOSTRAS), 0, L), entre(Math.floor(y0 * AMOSTRAS), 0, A)]
    const [i1, j1] = [entre(Math.ceil(x1 * AMOSTRAS), 0, L), entre(Math.ceil(y1 * AMOSTRAS), 0, A)]
    if (i1 <= i0 || j1 <= j0) return
    for (let v = Math.floor(j0 / l); v * l < j1; v += 1) {
      for (let u = Math.floor(i0 / l); u * l < i1; u += 1) {
        const s = sujas[v * jL + u]
        const pedaco = [Math.max(i0, u * l), Math.max(j0, v * l), Math.min(i1, (u + 1) * l), Math.min(j1, (v + 1) * l)]
        sujas[v * jL + u] = s ? [Math.min(s[0], pedaco[0]), Math.min(s[1], pedaco[1]), Math.max(s[2], pedaco[2]), Math.max(s[3], pedaco[3])] : pedaco
      }
    }
  }

  /** Deixa em dia o que a caixa toca. */
  function garantir([x0, y0, x1, y1]) {
    const v1 = Math.min(Math.ceil(estado.altura / JANELA) - 1, Math.floor(y1 / JANELA))
    const u1 = Math.min(jL - 1, Math.floor(x1 / JANELA))
    for (let v = Math.max(0, Math.floor(y0 / JANELA)); v <= v1; v += 1) for (let u = Math.max(0, Math.floor(x0 / JANELA)); u <= u1; u += 1) limpar(v * jL + u)
  }

  /** Trabalha por até `ms`; devolve se acabou. O relógio vem de fora: aqui não há nenhum. */
  function trabalhar(ms, agora) {
    const ate = agora() + ms
    for (let k = 0; k < sujas.length; k += 1) {
      if (!sujas[k]) continue
      limpar(k)
      if (agora() > ate) return sujas.every((s) => !s)
    }
    return true
  }

  function limpar(k) {
    const s = sujas[k]
    if (!s) return
    sujas[k] = null
    refazer(s)
  }

  /** O canal num ponto, em quadrados, liso entre as amostras. */
  function ler(x, y, canal) {
    const u = entre(x * AMOSTRAS - 0.5, 0, L - 1.001)
    const v = entre(y * AMOSTRAS - 0.5, 0, A - 1.001)
    const i = Math.floor(u)
    const j = Math.floor(v)
    const [fx, fy] = [u - i, v - j]
    const q = (j * L + i) * CANAIS + canal
    const cima = dados[q] + (dados[q + CANAIS] - dados[q]) * fx
    const baixo = dados[q + L * CANAIS] + (dados[q + (L + 1) * CANAIS] - dados[q + L * CANAIS]) * fx
    return cima + (baixo - cima) * fy
  }

  /** O nível que se pisa num ponto: a beira que aparece no desenho, não a da célula. Fora do mapa é rocha. */
  function nivelNoPonto(x, y) {
    const i = Math.floor(x * AMOSTRAS)
    const j = Math.floor(y * AMOSTRAS)
    return i < 0 || j < 0 || i >= L || j >= A ? ROCHA : piso[j * L + i]
  }

  // -------------------------------------------------------------- a conta

  function refazer([i0, j0, i1, j1]) {
    const w = i1 - i0
    const h = j1 - j0
    const [a0, b0, wa, ha] = [i0 - FOLGA_DA_SOMBRA, j0 - FOLGA_DA_SOMBRA, w + FOLGA_DA_SOMBRA * 2, h + FOLGA_DA_SOMBRA * 2]
    const [m0, n0, wm, hm] = [a0 - FOLGA_DA_BEIRA, b0 - FOLGA_DA_BEIRA, wa + FOLGA_DA_BEIRA * 2, ha + FOLGA_DA_BEIRA * 2]
    r.caber(wm * hm)
    const tem = [0, 0, 0, 0, 0, 0]
    const molhado = [0, 0, 0]
    const cL = estado.largura * CELULAS
    const cA = estado.altura * CELULAS
    const porCelula = AMOSTRAS / CELULAS
    for (let j = 0, q = 0; j < hm; j += 1) {
      const cj = Math.floor((j + n0) / porCelula)
      for (let i = 0; i < wm; i += 1, q += 1) {
        const ci = Math.floor((i + m0) / porCelula)
        const fora = ci < 0 || cj < 0 || ci >= cL || cj >= cA
        const v = fora ? ROCHA : estado.nivel[cj * cL + ci]
        const l = fora ? 0 : estado.liquido[cj * cL + ci]
        r.nivel[q] = v
        r.liquido[q] = l
        tem[v] += 1
        molhado[l] += 1
      }
    }

    // Distância com sinal até "nível >= k", uma para cada k que existe aqui; as que são iguais se copiam.
    for (let k = 5; k >= 1; k -= 1) {
      const S = r.s[k]
      if (k < 5 && !tem[k]) {
        S.set(r.s[k + 1].subarray(0, wa * ha))
        r.crua[k].set(r.crua[k + 1].subarray(0, wa * ha))
        continue
      }
      let abaixo = 0
      for (let v = 0; v < k; v += 1) abaixo += tem[v]
      if (!abaixo || abaixo === wm * hm) for (const m of [S, r.crua[k]]) m.fill(abaixo ? -CORTE / AMOSTRAS : CORTE / AMOSTRAS, 0, wa * ha)
      else r.distancia(r.nivel, (v) => v >= k, wm, hm, S, r.crua[k], wa, ha)
    }
    const agua = r.s[6]
    const lava = r.s[7]
    for (const [S, l] of [[agua, AGUA], [lava, LAVA]]) {
      if (molhado[l]) r.distancia(r.liquido, (v) => v === l, wm, hm, S, r.crua[0], wa, ha)
      else S.fill(-CORTE / AMOSTRAS, 0, wa * ha)
    }

    const temAbismo = tem[ABISMO] > 0
    const rampas = estado.ligacoes.filter((l) => l.tipo === 'rampa' && tocam(caixaDaLigacao(l, 0.6), [a0 / AMOSTRAS, b0 / AMOSTRAS, (a0 + wa) / AMOSTRAS, (b0 + ha) / AMOSTRAS]))
    const { alt, degrau, racha } = r
    if (temAbismo) acharRachas(r.s[1], racha, wa, ha)
    for (let j = 0, q = 0; j < ha; j += 1) {
      const y = (j + b0 + 0.5) / AMOSTRAS
      for (let i = 0; i < wa; i += 1, q += 1) {
        const x = (i + a0 + 0.5) / AMOSTRAS
        const [gi, gj] = [i + a0, j + b0]
        const n = gi < 0 || gj < 0 || gi >= L || gj >= A ? tremor(x, y) : beira[gj * L + gi]
        let alto = 0
        let face = 0
        let nivel = 0
        const bocaCrua = r.s[1][q]
        for (let k = 1; k <= 5; k += 1) {
          const s = (r.s[k][q] = assentar(r.s[k][q], r.crua[k][q], n))
          if (s > 0) nivel = k
        }
        const d = r.s[5][q]
        // A face da rocha tem de 1,5 a 3 quadrados, conforme o lugar: ora paredão, ora costa deitada.
        const costa = d > -0.9 ? 1.5 + 1.5 * suave(-0.36, 0.2, ruido(x * 0.17 + 5, y * 0.17)) : 1
        for (let k = 2; k <= 4; k += 1) {
          const s = r.s[k][q]
          const t = (s - FACE[0]) / (FACE[1] - FACE[0])
          let p = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
          face = Math.max(face, 4 * p * (1 - p))
          if (d > -0.9 && k > 2) {
            // Onde a beira do andar é a própria parede, a subida se espalha pela costa inteira.
            const junta = 1 - suave(0.05, 0.9, s - d)
            if (junta) p += (subida(d, costa) - p) * junta
          }
          alto += (ALTURA[k] - ALTURA[k - 1]) * (k === 2 ? p - 1 : p)
        }
        if (d > -0.06) alto += (ALTURA[5] - ALTURA[4]) * subida(d, costa)
        if (temAbismo) {
          const [um, dois] = larguraDosPatamares(x, y)
          let t = r.s[1][q] - racha[q] * FUNDO_DA_RACHA
          for (let p = 0; p < 3; p += 1) {
            // A quina de cada patamar tem o próprio serrilhado: iguais, pareceriam curvas de nível.
            const quina = p ? ruido(x * 0.7 + p * 23, y * 0.7) * 0.5 + ruido(x * 2 + p * 11, y * 2) * 0.3 : 0
            const v = 1 - suave(-PAREDAO[p], 0.06, t + quina)
            alto -= QUEDAS[p] * v
            face = Math.max(face, 4 * v * (1 - v))
            t += p ? dois : um
          }
        }
        for (const S of [agua, lava]) {
          // Líquido que enche o abismo até a boca treme com ela: solto, ele derramava em cima da beira.
          const junto = temAbismo ? (1 - suave(0.2, 0.6, Math.abs(S[q] + bocaCrua))) * suave(3.4, 2.4, Math.abs(bocaCrua)) : 0
          S[q] += n * 0.8
          if (junto) S[q] += (-r.s[1][q] - S[q]) * junto
        }
        alto -= 0.3 * suave(-0.15, 0.7, Math.max(agua[q], lava[q]))
        for (const l of rampas) {
          const { t, lado, total } = naLigacao(l, x, y)
          const m = suave(l.largura / 2 + 0.12, l.largura / 2 - 0.35, Math.abs(lado) + Math.max(0, -t, t - total) * 1.2)
          if (!m) continue
          alto += (ALTURA[l.na] + (ALTURA[l.nb] - ALTURA[l.na]) * entre(t / total, 0, 1) - alto) * m
          face *= 1 - m
        }
        alt[q] = alto
        degrau[q] = face * (1 - suave(-0.1, 0.12, d))
        r.piso[q] = nivel
      }
    }

    // A sombra vem do lado da luz; a oclusão, de todos.
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const q = (j + FOLGA_DA_SOMBRA) * wa + i + FOLGA_DA_SOMBRA
        const base = alt[q]
        let s = 0
        for (let t = 1; t <= 12; t += 1) {
          const sobra = alt[q - Math.round(SOL_Y * t) * wa - Math.round(SOL_X * t)] - base - (t / AMOSTRAS) * QUEDA_DA_SOMBRA
          if (sobra > s) s = sobra
        }
        let o = 0
        for (const [cx, cy] of VOLTA) {
          let m = 0
          for (const t of [1.5, 3, 5]) {
            const sobe = (alt[q + Math.round(cy * t) * wa + Math.round(cx * t)] - base) / (t / AMOSTRAS)
            if (sobe > m) m = sobe
          }
          o += Math.min(1, m / 2.4)
        }
        const c = ((j + j0) * L + i + i0) * CANAIS
        const d = r.s[5][q]
        dados[c + ALT] = base
        dados[c + DENTRO] = d
        dados[c + DEGRAU] = degrau[q]
        dados[c + SOMBRA] = entre(s * 1.5, 0, 1)
        dados[c + OCLUSAO] = o / 8
        dados[c + DE_AGUA] = agua[q]
        dados[c + DE_LAVA] = lava[q]
        dados[c + QUENTE] = 0
        dados[c + FRIA] = 0
        dados[c + BOCA] = r.s[1][q]
        dados[c + QUINA] = entre((base * 4 - alt[q - 1] - alt[q + 1] - alt[q - wa] - alt[q + wa]) * 1.6 - 0.1, 0, 1) * (1 - suave(-0.1, 0.12, d))
        piso[(j + j0) * L + i + i0] = r.piso[q]
      }
    }
    iluminar(estado, [i0, j0, i1, j1], AMOSTRAS, (i, j, quente, fria) => {
      const c = (j * L + i) * CANAIS
      dados[c + QUENTE] += quente
      dados[c + FRIA] += fria
    })
  }
}

/** Os rascunhos da conta, sempre os mesmos: alocar a cada pincelada seria o trabalho do coletor de lixo. */
function rascunho() {
  let cabe = 0
  const r = { caber, distancia }
  let g = null
  let fora = null
  let passa = null
  let v = null
  let z = null
  return r

  function caber(n) {
    if (n <= cabe) return
    cabe = n
    for (const nome of ['nivel', 'liquido', 'piso']) r[nome] = new Uint8Array(n)
    for (const nome of ['alt', 'degrau', 'racha']) r[nome] = new Float32Array(n)
    // De 1 a 5 os níveis; 6 a água, 7 a lava.
    r.s = Array.from({ length: 8 }, () => new Float32Array(n))
    r.crua = Array.from({ length: 6 }, () => new Float32Array(n))
    g = new Uint8Array(n)
    fora = new Float32Array(n)
    passa = new Float32Array(n)
    v = new Int32Array(n)
    z = new Float32Array(n + 1)
  }

  /**
   * Distância com sinal (dentro é positivo) de cada amostra até a beira de onde `vale`, exata e cortada, com duas
   * passadas de média de 5 para tirar o serrilhado da malha. Escreve só o miolo `wa` x `ha`: `S` borrada, `crua` não.
   */
  function distancia(malha, vale, wm, hm, S, crua, wa, ha) {
    const sim = [0, 1, 2, 3, 4, 5].map((n) => (vale(n) ? 1 : 0))
    const total = wm * hm
    for (let q = 0; q < total; q += 1) fora[q] = 0
    for (const lado of [1, 0]) {
      // Em cada coluna, quantas amostras até a mais perto do outro lado; depois, em cada linha, o envelope das parábolas.
      for (let i = 0; i < wm; i += 1) {
        let n = CORTE + 1
        for (let j = 0, q = i; j < hm; j += 1, q += wm) g[q] = n = sim[malha[q]] === lado ? Math.min(CORTE + 1, n + 1) : 0
        n = CORTE + 1
        for (let j = hm - 1, q = j * wm + i; j >= 0; j -= 1, q -= wm) {
          n = g[q] === 0 ? 0 : Math.min(CORTE + 1, n + 1)
          if (n < g[q]) g[q] = n
        }
      }
      for (let j = 0; j < hm; j += 1) {
        const o = j * wm
        let k = 0
        v[0] = 0
        z[0] = -1e9
        z[1] = 1e9
        for (let q = 1; q < wm; q += 1) {
          const f = g[o + q] * g[o + q] + q * q
          let s
          for (;;) {
            const p = v[k]
            s = (f - g[o + p] * g[o + p] - p * p) / (2 * (q - p))
            if (s <= z[k] && k > 0) k -= 1
            else break
          }
          k += 1
          v[k] = q
          z[k] = s
          z[k + 1] = 1e9
        }
        k = 0
        for (let q = 0; q < wm; q += 1) {
          if (sim[malha[o + q]] !== lado) continue
          while (z[k + 1] < q) k += 1
          const p = v[k]
          const d = Math.min(CORTE, Math.sqrt((q - p) * (q - p) + g[o + p] * g[o + p])) / AMOSTRAS
          fora[o + q] = lado ? d : -d
        }
      }
    }
    const miolo = (m) => { for (let j = 0; j < ha; j += 1) m.set(fora.subarray((j + FOLGA_DA_BEIRA) * wm + FOLGA_DA_BEIRA, (j + FOLGA_DA_BEIRA) * wm + FOLGA_DA_BEIRA + wa), j * wa) }
    miolo(crua)
    for (let volta = 0; volta < 2; volta += 1) {
      for (let j = 0; j < hm; j += 1) for (let q = j * wm + 2, fim = (j + 1) * wm - 2; q < fim; q += 1) passa[q] = (fora[q - 2] + fora[q - 1] + fora[q] + fora[q + 1] + fora[q + 2]) / 5
      for (let q = 2 * wm, fim = (hm - 2) * wm; q < fim; q += 1) fora[q] = (passa[q - 2 * wm] + passa[q - wm] + passa[q] + passa[q + wm] + passa[q + 2 * wm]) / 5
    }
    miolo(S)
  }
}

/** Mesma rampa? Só ela mexe no relevo; ponte e escada são peças. */
const daRampa = (l) => l.tipo === 'rampa'

/**
 * O que ficou velho quando um estado virou outro: a caixa das células mudadas com o alcance do campo, as luzes que
 * mudaram ou que batem nela, e as rampas que entraram ou saíram. Serve ao campo, aos azulejos e aos testes.
 */
export function caixasSujas(antes, depois, caixa) {
  const sujas = []
  if (caixa) sujas.push(alargar(caixa, ALCANCE))
  for (const [a, b] of [[antes, depois], [depois, antes]]) {
    if (a.ligacoes !== b.ligacoes) for (const l of a.ligacoes) if (daRampa(l) && !b.ligacoes.includes(l)) sujas.push(caixaDaLigacao(l, 0.6 + FOLGA_DA_SOMBRA / AMOSTRAS))
    if (a.luzes !== b.luzes) for (const l of a.luzes) if (!b.luzes.includes(l)) sujas.push(caixaDaLuz(l))
  }
  if (caixa) for (const l of depois.luzes) if (tocam(caixaDaLuz(l), caixa)) sujas.push(caixaDaLuz(l))
  return sujas
}
