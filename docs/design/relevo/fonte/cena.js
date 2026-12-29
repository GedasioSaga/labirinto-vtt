/**
 * A CENA: o que o pintor recebe. Do lado do mestre sai do estado inteiro; do lado da jogadora sai SÓ do pacote, e o que
 * não veio nele fica escuro. Os enfeites (árvores, moitas, pedras) nascem aqui, do chão que está na cena e de um sorteio
 * de lugar que não usa a semente do mapa: os dois lados chegam ao mesmo mato sem nada viajar.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { ruido, sorte } from './contas.js'
import { MATERIAIS } from './malha.js'
import { malhaDe } from './relevo.js'

export const LADO_DO_AZULEJO = 256
export const NIVEIS = 5
/** Pixels por quadrado no nível 0. */
export const PX = 40
export const ladoEmQuadrados = (nivel) => (LADO_DO_AZULEJO * 2 ** nivel) / PX

const [GRAMA, TERRA, PEDRA, AREIA, NEVE, VULCANICA] = MATERIAIS.map((_, i) => i)
/** Por hora: quantos quadrados de sombra por 1 de altura e quanto o sol gira. A luz continua vindo de cima à esquerda. */
const SOL = { manha: [1.6, -20], dia: [1.15, 0], tarde: [1.9, 20], noite: [1.2, 0] }

/** A luz de cada hora: a cor do dia, a cor do que fica na sombra e a da névoa. */
export const LUZES = {
  manha: { dia: [1.02, 0.97, 0.91], sombra: [0.44, 0.49, 0.62], nevoa: [176, 184, 188] },
  dia: { dia: [1, 1, 1], sombra: [0.4, 0.43, 0.48], nevoa: [104, 128, 142] },
  tarde: { dia: [1.08, 0.92, 0.75], sombra: [0.4, 0.4, 0.54], nevoa: [186, 146, 122] },
  noite: { dia: [0.47, 0.5, 0.78], sombra: [0.4, 0.42, 0.56], nevoa: [38, 62, 118] },
}
/** Até onde a fogueira ilumina, em quadrados, e só no andar dela. */
export const ALCANCE_DO_FOGO = 9

export function solDaHora(hora) {
  const [comprida, giro] = SOL[hora]
  const a = Math.atan2(DIRECAO_DA_SOMBRA.y, DIRECAO_DA_SOMBRA.x) + (giro * Math.PI) / 180
  return { dx: Math.cos(a), dy: Math.sin(a), comprida }
}

/** Medidas de cada peça: raio da sombra redonda e o quanto ela é alta. Barraca e barril já trazem a deles. */
const ALTO = { copa: [1.35, 2.2], pinheiro: [1.05, 2.6], nevado: [1, 2.4], nua: [0, 0], moita: [0.6, 0.4], pedra1: [0.85, 0.5], pedra2: [0.4, 0.3], pedra3: [0.4, 0.3], arenito0: [0.95, 0.5], arenito1: [0.38, 0.3] }

function objeto(nome, x, y, z, tam, giro, luz = 1) {
  const familia = nome.replace(/\d+$/, '')
  const [raio, alto] = ALTO[nome] || ALTO[familia] || [0, 0]
  const verde = familia === 'copa' || familia === 'pinheiro' || familia === 'moita' || familia === 'tufo'
  return { nome, x, y, z, tam, giro, luz, raio: raio * tam, alto: alto * tam, calma: verde ? 0.4 : 0 }
}

/** Lado do quadradinho de sorteio: cabe no máximo uma coisa em cada um. */
const VAGA = 1

/**
 * O mato e as pedras. `c` = `{ L, A, H, mat, face, agua, pass, conhecido }` em meios quadrados. Onde falta uma vizinha
 * conhecida não nasce nada: um enfeite nunca conta o que há do outro lado.
 */
export function enfeites(c, evitar) {
  const o = []
  const olha = (x, y) => {
    const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
    return i < 0 || j < 0 || i >= c.L || j >= c.A ? -1 : j * c.L + i
  }
  for (let j = 0; j < c.A / 2; j += VAGA) {
    for (let i = 0; i < c.L / 2; i += VAGA) {
      const s = (k) => sorte(611, i, j, k)
      const [x, y] = [i + 0.15 + s(1) * 0.7, j + 0.15 + s(2) * 0.7]
      const q = olha(x, y)
      if (q < 0 || c.face[q] || c.agua[q] || c.pass[q]) continue
      const h = c.H[q]
      const m = c.mat[q]
      let [cai, sobe, muda, molha] = [0, 0, false, false]
      let [escuro, rente] = [false, false]
      for (let k = 0; k < 8 && !escuro; k += 1) {
        for (const d of [0.6, 1.3, 2.2, 3.1]) {
          const v = olha(x + Math.cos(k * 0.785) * d, y + Math.sin(k * 0.785) * d)
          if (v < 0) continue
          if (c.conhecido && !c.conhecido[v]) { escuro = true; break }
          // Copa que chega até a beira tapa justo a pedra clara que diz qual é o lado alto.
          if (c.H[v] < h) rente = true
          if (d > 3) continue
          if (c.H[v] < h || (c.face[v] && c.H[v] < h)) cai = Math.max(cai, 3 - d)
          if (c.face[v] && c.H[v] === h) sobe = Math.max(sobe, 3 - d)
          if (d < 2 && c.mat[v] !== m) muda = true
          if (d < 2 && (c.agua[v] || c.pass[v])) molha = true
        }
      }
      if (escuro || evitar.some((p) => Math.hypot(p.x - x, p.y - y) < p.longe)) continue
      const bosque = ruido(x * 0.085 + 3, y * 0.085 + 8) + ruido(x * 0.24, y * 0.24) * 0.4
      const [t, giro, qual] = [s(3), s(4) * Math.PI * 2, s(5)]
      // Rente à borda de cima do papel a copa sairia cortada na vista inclinada.
      const por = (nome, tam, luz) => (y > 1.6 || !/copa|pinheiro|nevado|nua/.test(nome)) && o.push(objeto(nome, x, y, h, tam, giro, luz))
      const escolhe = (lista) => lista[Math.floor(qual * lista.length)]
      const pedras = m === AREIA ? ['arenito0', 'arenito1'] : ['pedra1', 'pedra2', 'pedra2', 'pedra4', 'pedra4']
      // No pé da face cai pedra e cresce mato; é o que dá a escala da parede.
      if (sobe > 0.8) {
        if (t < 0.24) por(escolhe(pedras), 0.4 + s(6) * 0.6, 0.86)
        else if (t < 0.46 && m === GRAMA) por(escolhe(['moita0', 'moita1', 'tufo0', 'moita0']), 0.8 + s(6) * 0.6, 0.86)
        continue
      }
      if (cai > 0) {
        if (m === GRAMA && t < 0.13) por(escolhe(['moita0', 'moita1', 'tufo0', 'raiz0', 'raiz1', 'moita2']), 0.7 + s(6) * 0.5)
        else if (t < 0.17) por(escolhe(pedras), 0.4 + s(6) * 0.5)
        continue
      }
      if (muda || molha) {
        if (t < 0.1) por(escolhe(m === GRAMA ? ['tufo0', 'moita0', 'pedra4', 'pedra2'] : ['pedra4', 'pedra4', 'pedra2']), 0.6 + s(6) * 0.4)
        continue
      }
      if (m === GRAMA) {
        if (bosque > 0.14 && t < 0.34 && !rente) por(escolhe(['copa0', 'copa1', 'copa2', 'copa0', 'copa3', 'pinheiro0', 'pinheiro1', 'copa4']), 0.68 + s(6) * 0.4)
        else if (t < 0.085) por(escolhe(['tufo0', 'tufo1', 'tufo0', 'tufo1', 'pedra4', 'moita1', 'moita0', 'pedra2']), 0.8 + s(6) * 0.6)
      } else if (m === NEVE) {
        if (bosque > 0.12 && t < 0.16) por('nevado0', 0.8 + s(6) * 0.5)
        else if (t < 0.03) por('pedra2', 0.6 + s(6) * 0.5)
      } else if (m === PEDRA || m === VULCANICA) {
        if (t < 0.05) por(escolhe(['pedra2', 'pedra4', 'pedra1', 'pedra5', 'pedra3']), 0.5 + s(6) * 0.6)
        else if (t < 0.058 && bosque > 0.1) por(escolhe(['nua0', 'nua1']), 0.5 + s(6) * 0.3)
      } else if (t < 0.03) por(m === TERRA ? 'pedra4' : escolhe(pedras), 0.45 + s(6) * 0.5)
    }
  }
  return o.sort((a, b) => a.alto - b.alto || a.y - b.y)
}

const LUGAR_DE = { tenda0: 2.6, tenda1: 2.8, tenda2: 2.6, fogueira: 2.4 }
/** Barraca é a régua da montanha: no tamanho da peça ela some no alto. */
const tamanhoDa = (peca) => (peca.startsWith('tenda') ? 1.4 : 1)
const faixaPronta = (p) => ({ tipo: p.tipo, a: p.a, b: p.b, za: p.za, zb: p.zb, largura: p.largura, comeca: p.comeca ?? true, acaba: p.acaba ?? true })

function acabar(base, c, pecas, comEnfeite) {
  const evitar = [...pecas.map((p) => ({ x: p.x, y: p.y, longe: LUGAR_DE[p.peca] || 1.6 })), ...base.pontes.flatMap((p) => [p.a, p.b].map(([x, y]) => ({ x, y, longe: 2 })))]
  const doChao = pecas.map((p) => objeto(p.peca, p.x, p.y, c.H[Math.floor(p.y * 2) * c.L + Math.floor(p.x * 2)], tamanhoDa(p.peca), (p.giro * Math.PI) / 180))
  return {
    ...base,
    sol: solDaHora(base.hora),
    objetos: [...(comEnfeite ? enfeites(c, evitar) : []), ...doChao],
    fogos: pecas.filter((p) => p.peca === 'fogueira').map((p) => ({ x: p.x, y: p.y, z: c.H[Math.floor(p.y * 2) * c.L + Math.floor(p.x * 2)] })),
  }
}

export function cenaDoMestre(estado) {
  const M = malhaDe(estado)
  let alto = 0
  for (const h of M.H) if (h > alto) alto = h
  const c = { L: M.L, A: M.A, H: M.H, mat: M.mat, face: M.face, agua: M.agua, pass: M.pass, conhecido: null }
  return acabar({
    largura: estado.largura, altura: estado.altura, L: M.L, A: M.A,
    H: M.H, Z: M.Z, mat: M.mat, beira: M.beira, agua: M.agua, cai: M.cachoeira, conhecido: null,
    passagens: M.passagens.map((p) => faixaPronta({ ...p, za: p.de, zb: p.para })),
    pontes: M.pontes.map((p) => faixaPronta({ ...p, tipo: p.que })),
    hora: estado.hora, nevoa: estado.nevoa, alto,
  }, c, estado.pecas, estado.enfeites)
}

/** A cena da jogadora, só do pacote. O lugar que não veio copia a altura do conhecido mais perto e é pintado de escuro. */
export function cenaDaJogadora(pacote) {
  const [largura, altura] = pacote.mapa
  const [L, A] = [largura * 2, altura * 2]
  const n = L * A
  const { onde, H: hs, mat: ms, beira: bs, agua: as, face: fs, cai: cs, Z: zs } = pacote.celulas
  const [H, mat, beira, agua, face, cai, conhecido, pass] = [new Int8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)]
  const Z = new Float32Array(n)
  const fila = new Int32Array(n)
  let fim = 0
  onde.forEach((q, k) => {
    H[q] = hs[k]
    mat[q] = ms[k]
    beira[q] = bs[k]
    agua[q] = as[k]
    face[q] = fs[k]
    cai[q] = cs[k]
    Z[q] = zs[k]
    conhecido[q] = 1
    fila[fim++] = q
  })
  // Quadradinho solto no escuro não informa nada e parece defeito: some da pintura (nunca se acrescenta nada).
  const sozinho = (q) => {
    let n = 0
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) n += tem[q + b * L + a] ? 1 : 0
    return n < 4
  }
  const tem = conhecido.slice()
  for (const q of onde) if (sozinho(q)) conhecido[q] = 0
  for (let k = 0; k < fim; k += 1) {
    const q = fila[k]
    const i = q % L
    for (const v of [i > 0 ? q - 1 : -1, i < L - 1 ? q + 1 : -1, q - L, q + L]) {
      if (v < 0 || v >= n || tem[v]) continue
      tem[v] = 1
      H[v] = H[q]
      mat[v] = mat[q]
      Z[v] = H[q]
      fila[fim++] = v
    }
  }
  for (const p of pacote.passagens) {
    const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1
    const [ux, uy] = [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l]
    for (let s = 0; s <= l; s += 0.25) for (let v = -p.largura / 2; v <= p.largura / 2; v += 0.25) pass[Math.floor((p.a[1] + uy * s + ux * v) * 2) * L + Math.floor((p.a[0] + ux * s - uy * v) * 2)] = 1
  }
  return acabar({
    largura, altura, L, A, H, Z, mat, beira, agua, cai, conhecido,
    passagens: pacote.passagens.map(faixaPronta), pontes: pacote.pontes.map(faixaPronta),
    // A névoa conta a partir dos pés dela: o ponto mais alto do mapa não viaja.
    hora: pacote.hora, nevoa: pacote.nevoa, alto: Math.round(pacote.ela.z / 3) * 3 + 2.5,
  }, { L, A, H, mat, face, agua, pass, conhecido }, pacote.pecas, pacote.enfeites)
}

/** Os lugares que mudaram entre duas cenas, em caixas de quadrados; `null` quando mudou tudo. */
export function mudancas(a, b) {
  if (!a || a.L !== b.L || a.A !== b.A || a.hora !== b.hora || a.nevoa !== b.nevoa || (a.alto !== b.alto && b.nevoa > 0)) return null
  const BLOCO = 16
  const campos = ['H', 'mat', 'beira', 'agua', 'cai', ...(b.conhecido ? ['conhecido'] : [])]
  const caixas = []
  for (let bj = 0; bj < b.A; bj += BLOCO) {
    for (let bi = 0; bi < b.L; bi += BLOCO) {
      if (campos.some((k) => difere(a[k], b[k], b.L, bi, bj, Math.min(b.L, bi + BLOCO), Math.min(b.A, bj + BLOCO)))) caixas.push([bi / 2, bj / 2, (bi + BLOCO) / 2, (bj + BLOCO) / 2])
    }
  }
  const texto = (f) => JSON.stringify(f)
  for (const lista of ['passagens', 'pontes', 'objetos', 'fogos']) {
    const [antes, depois] = [new Set(a[lista].map(texto)), new Set(b[lista].map(texto))]
    const folga = lista === 'fogos' ? 9 : 2
    for (const t of [...antes].filter((v) => !depois.has(v)).concat([...depois].filter((v) => !antes.has(v)))) {
      const f = JSON.parse(t)
      const pontos = f.a ? [f.a, f.b] : [[f.x, f.y]]
      caixas.push([Math.min(...pontos.map((p) => p[0])) - folga, Math.min(...pontos.map((p) => p[1])) - folga, Math.max(...pontos.map((p) => p[0])) + folga, Math.max(...pontos.map((p) => p[1])) + folga])
    }
  }
  return caixas
}

function difere(a, b, L, i0, j0, i1, j1) {
  if (a === b) return false
  if (!a || !b) return true
  for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (a[q] !== b[q]) return true
  return false
}
