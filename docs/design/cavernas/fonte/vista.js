/**
 * O QUE A JOGADORA VÊ. O lado do mestre (`criarVisao`, `olhar`) faz o pacote; o lado dela (`criarConhecido`, `receber`)
 * só conhece o que chegou por ele. Puro.
 *
 * No pacote vai só o que ela viu, em ordem de lugar: células novas, o que está à vista agora e as peças desses lugares.
 * Nenhum número de peça, total, semente, tipo de caverna ou lista de luzes.
 */
import { CELULAS, ROCHA, caixaDaLigacao, naLigacao } from './caverna.js'
import { ALCANCE } from './campo.js'
import { alargar, comprimento, suave } from './contas.js'
import { claraoDaLava, luzNoPonto } from './luz.js'

/** Até onde a tocha dela alcança, em quadrados. */
export const TOCHA_DELA = 9
/** Mais longe que isto nem o lugar aceso aparece. */
const ATE_ONDE = 44
const RAIOS = 1100
const PASSO = 0.25
/** Luz que basta para um lugar longe ser visto. */
const ACESO = 0.07
/** Quanto do andar de cima se vê de baixo: a beira. */
const BEIRA_DE_CIMA = 1
const DESCONHECIDA = 255
/** O que ela não viu se completa com a célula vista mais perto, até esta distância (em células). */
const COMPLETA = 4 * CELULAS

// -------------------------------------------------------------- do lado do mestre

export function criarVisao(estado) {
  const n = estado.nivel.length
  const L = estado.largura * CELULAS
  const clarao = claraoDaLava(estado, [0, 0, L, estado.altura * CELULAS]) || new Float32Array(n)
  return { estado, vistas: new Uint8Array(n), ditas: new Set(), luz: new Float32Array(n).fill(-1), clarao, L }
}

/** A abertura da tela dela: o tamanho do mapa e a cara da pedra. */
export const aberturaDa = ({ largura, altura, grao, aparencia }) => ({ largura, altura, grao, aparencia: { ...aparencia } })

/** O pacote de agora, com a ficha parada em `ficha`. */
export function olhar(visao, ficha) {
  const { estado, vistas, L } = visao
  const { nivel, liquido } = estado
  const vendo = celulasAVista(visao, ficha)
  const novas = vendo.filter((q) => !vistas[q])
  for (const q of novas) vistas[q] = 1
  const avista = new Set(vendo)
  const celulas = novas.map((q) => [q, nivel[q], liquido[q], ...lumeDaCelula(visao, q, avista)])
  const daCelula = ([x, y]) => Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)
  const nova = (chave) => !visao.ditas.has(chave) && visao.ditas.add(chave)
  const porLugar = (a, b) => a.y - b.y || a.x - b.x || (a.tipo < b.tipo ? -1 : 1)
  const pecas = [...estado.objetos, ...estado.luzes.filter((l) => l.tipo !== 'facho')].filter((o) => avista.has(daCelula([o.x, o.y])) && nova(o)).map(({ tipo, x, y }) => ({ tipo, x, y })).sort(porLugar)
  const fachos = estado.luzes.filter((l) => l.tipo === 'facho' && avista.has(daCelula([l.x, l.y])) && nova(l)).map(({ id, ...l }) => l).sort(porLugar)
  const ligacoes = estado.ligacoes.filter((l) => !visao.ditas.has(l) && celulasDaLigacao(l).some((p) => avista.has(daCelula(p))) && nova(l)).map(({ id, ...l }) => l).sort((a, b) => a.a[1] - b.a[1] || a.a[0] - b.a[0] || a.b[1] - b.b[1] || a.b[0] - b.b[0])
  return { ficha: { x: ficha.x, y: ficha.y, alto: Boolean(ficha.sobre) }, celulas, vendo, pecas, fachos, ligacoes }
}

function celulasDaLigacao(l) {
  const { total, ux, uy } = naLigacao(l, 0, 0)
  const p = []
  for (let t = 0; t <= total; t += 0.5) p.push([l.a[0] + ux * t, l.a[1] + uy * t])
  return p
}

/** A luz que chega numa célula, contando o facho e a lava: é o que decide se ela se vê de longe. */
function luzDaCelula(visao, q) {
  if (visao.luz[q] < 0) {
    const [quente, fria] = luzNoPonto(visao.estado, ((q % visao.L) + 0.5) / CELULAS, (Math.floor(q / visao.L) + 0.5) / CELULAS)
    visao.luz[q] = quente + fria + visao.clarao[q]
  }
  return visao.luz[q]
}

/** Raios da ficha para todo lado: a rocha para o raio, e o andar de cima o para depois da beira. */
function celulasAVista(visao, ficha) {
  const { estado, L } = visao
  const { nivel, largura, altura } = estado
  const dela = ficha.sobre ? Math.max(ficha.sobre.na, ficha.sobre.nb) : ficha.nivel
  const achadas = new Set()
  for (let k = 0; k < RAIOS; k += 1) {
    const a = (k / RAIOS) * Math.PI * 2
    const [dx, dy] = [Math.cos(a) * PASSO, Math.sin(a) * PASSO]
    let [x, y, acima, antes] = [ficha.x, ficha.y, 0, -1]
    for (let d = 0; d < ATE_ONDE; d += PASSO) {
      if (x < 0 || y < 0 || x >= largura || y >= altura) break
      const q = Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)
      if (nivel[q] === ROCHA) {
        // A parede se vê quando o chão ao pé dela se vê.
        if (d <= TOCHA_DELA || (antes >= 0 && luzDaCelula(visao, antes) > ACESO)) achadas.add(q)
        break
      }
      if (nivel[q] > dela && (acima += PASSO) > BEIRA_DE_CIMA) break
      if (d <= TOCHA_DELA || luzDaCelula(visao, q) > ACESO) achadas.add(q)
      antes = q
      x += dx
      y += dy
    }
  }
  return [...achadas].sort((a, b) => a - b)
}

/**
 * Quanto a célula está acesa, sem o facho (ele vai inteiro, e o pintor o desenha). A parede fica com a luz do chão à
 * vista ao lado dela: assim a luz do outro lado de uma parede fina nunca chega aqui. O clarão da lava vai junto.
 */
function lumeDaCelula({ estado, clarao, L }, q, avista) {
  const semFacho = { ...estado, luzes: estado.luzes.filter((l) => l.tipo !== 'facho') }
  const em = (c) => {
    const [quente, fria] = luzNoPonto(semFacho, ((c % L) + 0.5) / CELULAS, (Math.floor(c / L) + 0.5) / CELULAS)
    return [quente + clarao[c], fria]
  }
  let luz = [0, 0]
  if (estado.nivel[q] !== ROCHA) luz = em(q)
  else for (const d of [1, -1, L, -L, L + 1, L - 1, 1 - L, -L - 1]) if (avista.has(q + d) && estado.nivel[q + d] !== ROCHA) luz = em(q + d).map((v, i) => Math.max(v, luz[i]))
  return luz.map((v) => Math.min(200, Math.round(v * 100)))
}

// -------------------------------------------------------------- do lado dela

export function criarConhecido({ largura, altura, grao, aparencia }) {
  const n = largura * altura * CELULAS * CELULAS
  return {
    L: largura * CELULAS, A: altura * CELULAS,
    vistas: new Uint8Array(n).fill(DESCONHECIDA),
    molhadas: new Uint8Array(n), quentes: new Uint8Array(n), frias: new Uint8Array(n),
    cena: { largura, altura, grao, aparencia, nivel: new Uint8Array(n).fill(ROCHA), liquido: new Uint8Array(n), ligacoes: [], luzes: [], objetos: [], lume: { quente: new Uint8Array(n), fria: new Uint8Array(n) } },
  }
}

/** Junta o pacote ao que ela já conhece. Devolve a cena nova e o que repintar, na forma de `oQueMudou`. */
export function receber(conhecido, pacote) {
  const { L, A, vistas, molhadas, quentes, frias, cena: antes } = conhecido
  let [i0, j0, i1, j1] = [L, A, 0, 0]
  for (const [q, nivel, liquido, quente, fria] of pacote.celulas) {
    vistas[q] = nivel
    molhadas[q] = liquido
    quentes[q] = quente
    frias[q] = fria
    const [i, j] = [q % L, Math.floor(q / L)]
    ;[i0, j0, i1, j1] = [Math.min(i0, i), Math.min(j0, j), Math.max(i1, i + 1), Math.max(j1, j + 1)]
  }
  const cena = {
    ...antes,
    ligacoes: pacote.ligacoes.length ? [...antes.ligacoes, ...pacote.ligacoes] : antes.ligacoes,
    luzes: pacote.fachos.length ? [...antes.luzes, ...pacote.fachos] : antes.luzes,
    objetos: pacote.pecas.length ? [...antes.objetos, ...pacote.pecas] : antes.objetos,
  }
  conhecido.cena = cena
  const mudou = { campo: [], tudo: [] }
  for (const l of pacote.ligacoes) {
    mudou.tudo.push(alargar(caixaDaLigacao(l), 2))
    if (l.tipo === 'rampa') mudou.campo.push(alargar(caixaDaLigacao(l), 4))
  }
  for (const l of pacote.fachos) mudou.tudo.push(alargar([l.x, l.y, l.x, l.y], l.comprimento + l.raio * 2))
  for (const o of pacote.pecas) mudou.tudo.push(alargar([o.x, o.y, o.x, o.y], 2.5))
  if (pacote.celulas.length) completar(conhecido, [Math.max(0, i0 - COMPLETA), Math.max(0, j0 - COMPLETA), Math.min(L, i1 + COMPLETA), Math.min(A, j1 + COMPLETA)], mudou)
  mudou.tudo.push(...mudou.campo)
  return { cena, mudou }
}

/** Refaz a malha dela numa caixa de células: o que foi visto como é, e em volta o palpite da célula vista mais perto. */
function completar(conhecido, [i0, j0, i1, j1], mudou) {
  const { L, A, vistas, molhadas, quentes, frias, cena } = conhecido
  const [nivel, liquido, quente, fria] = [cena.nivel, cena.liquido, cena.lume.quente, cena.lume.fria].map((m) => m.slice())
  const fonte = new Int32Array(L * A).fill(-1)
  let frente = []
  const [a0, b0, a1, b1] = [Math.max(0, i0 - COMPLETA), Math.max(0, j0 - COMPLETA), Math.min(L, i1 + COMPLETA), Math.min(A, j1 + COMPLETA)]
  for (let j = b0; j < b1; j += 1) for (let i = a0; i < a1; i += 1) if (vistas[j * L + i] !== DESCONHECIDA) { fonte[j * L + i] = j * L + i; frente.push(j * L + i) }
  for (let volta = 0; volta < COMPLETA && frente.length; volta += 1) {
    const seguinte = []
    for (const q of frente) {
      const i = q % L
      for (const [p, cabe] of [[q - 1, i > a0], [q + 1, i < a1 - 1], [q - L, q >= (b0 + 1) * L], [q + L, q < (b1 - 1) * L]]) {
        if (!cabe || fonte[p] >= 0) continue
        fonte[p] = fonte[q]
        seguinte.push(p)
      }
    }
    frente = seguinte
  }
  // Em blocos de 4 quadrados: repinta só onde o palpite estava errado.
  const [relevo, luz] = [new Set(), new Set()]
  const bloco = (i, j) => (j >> 3) * 1024 + (i >> 3)
  for (let j = j0; j < j1; j += 1) {
    for (let i = i0; i < i1; i += 1) {
      const q = j * L + i
      const f = fonte[q]
      const [n, l, c, d] = f < 0 ? [ROCHA, 0, 0, 0] : [vistas[f], molhadas[f], quentes[f], frias[f]]
      if (nivel[q] !== n || liquido[q] !== l) relevo.add(bloco(i, j))
      else if (Math.abs(quente[q] - c) + Math.abs(fria[q] - d) > 2) luz.add(bloco(i, j))
      nivel[q] = n
      liquido[q] = l
      quente[q] = c
      fria[q] = d
    }
  }
  const caixaDoBloco = (b) => { const [i, j] = [(b % 1024) * 4, Math.floor(b / 1024) * 4]; return [i, j, i + 4, j + 4] }
  for (const b of relevo) mudou.campo.push(alargar(caixaDoBloco(b), ALCANCE))
  for (const b of luz) if (!relevo.has(b)) mudou.campo.push(alargar(caixaDoBloco(b), 0.75))
  Object.assign(cena, { nivel, liquido, lume: { quente, fria } })
}

/**
 * Quanto cada célula aparece na tela dela, de 0 (escuro) a 255: a tocha dela, a luz do lugar, a lembrança do que já viu,
 * e um palmo de rocha além da beira, para a parede ter corpo.
 */
export function clareza(conhecido, { ficha, vendo }, lembranca) {
  const { L, A, vistas, quentes, frias } = conhecido
  const o = new Uint8ClampedArray(L * A)
  for (let q = 0; q < o.length; q += 1) if (vistas[q] !== DESCONHECIDA) o[q] = lembranca * 255
  for (const q of vendo) {
    const d = comprimento(((q % L) + 0.5) / CELULAS - ficha.x, (Math.floor(q / L) + 0.5) / CELULAS - ficha.y)
    const tocha = 1 - 0.55 * suave(TOCHA_DELA * 0.45, TOCHA_DELA, d)
    o[q] = 255 * Math.max(lembranca, d <= TOCHA_DELA ? tocha : 0, Math.min(1, 0.5 + (quentes[q] + frias[q]) / 90))
  }
  const palmo = 3
  const final = o.slice()
  for (let q = 0; q < o.length; q += 1) {
    if (vistas[q] !== ROCHA) continue
    const [i, j] = [q % L, Math.floor(q / L)]
    for (let v = Math.max(0, j - palmo); v <= Math.min(A - 1, j + palmo); v += 1) {
      for (let u = Math.max(0, i - palmo); u <= Math.min(L - 1, i + palmo); u += 1) {
        const p = v * L + u
        if (vistas[p] === DESCONHECIDA && (u - i) ** 2 + (v - j) ** 2 <= palmo * palmo + 1 && o[q] > final[p]) final[p] = o[q]
      }
    }
  }
  return final
}
