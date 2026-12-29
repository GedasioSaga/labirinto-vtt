/**
 * OS SOLTOS: pedregulho, cascalho, musgo, cogumelo, trepadeira e raiz. Nunca são guardados: saem do sorteio visual, do
 * lugar e do campo naquele ponto, em blocos de 8 quadrados. Por isso cavar num canto não mexe com a pedra do outro.
 */
import { ALT, DEGRAU, DENTRO, DE_AGUA, DE_LAVA } from './campo.js'
import { naLigacao } from './caverna.js'
import { comprimento, curto, ruido, sorte, suave } from './contas.js'

export const BLOCO = 8
/** Até onde, fora do bloco dela, uma pedra rolada pode parar (em quadrados). */
export const ROLOU = 2.5

/** O que cresce em cada rocha: [peça, peso]. A umidade puxa cogumelo e fungo. */
const VIDA = {
  cinza: [['musgo', 4], ['hera', 3], ['folha', 3], ['cogumelo', 2], ['raiz', 0.7], ['estalagmite', 1]],
  parda: [['musgo', 3], ['hera', 3], ['folha', 3], ['cogumelo', 3], ['raiz', 1.6], ['estalagmite', 1]],
  vulcanica: [['estalagmite', 3], ['heraSeca', 1.2], ['folhaSeca', 1]],
  gelo: [['roseta', 3], ['estalagmite', 1.5]],
  arenito: [['folhaSeca', 3], ['heraSeca', 2.5], ['estalagmite', 1.6], ['raiz', 1]],
  cristal: [['roseta', 5], ['fungo', 3], ['estalagmite', 1], ['musgo', 0.8]],
}
/** As pinturas de cada planta (os nomes de `montar.cjs`) e quanto cada uma pode crescer ou encolher. */
const PINTURAS = {
  musgo: [['musgo0', 'musgo1', 'musgo2', 'musgo3'], 0.6, 1.05], hera: [['hera0', 'hera1', 'hera3'], 0.6, 1], folha: [['folha0', 'folha1', 'folha2', 'folha3'], 0.55, 0.95],
  cogumelo: [['cogumelo0', 'cogumelo1', 'cogumelo2'], 0.7, 1.1], fungo: [['fungo0', 'fungo1', 'fungo2'], 0.7, 1.1], raiz: [['raiz0', 'raiz1'], 0.5, 0.85], estalagmite: [['estalagmite0', 'estalagmite1', 'estalagmite2'], 0.5, 0.95],
  heraSeca: [['hera2'], 0.6, 0.95], folhaSeca: [['folha3'], 0.55, 0.85], roseta: [['roseta0', 'roseta1', 'roseta2', 'cristal'], 0.6, 1.1],
}
export const NOMES_DOS_SOLTOS = Object.values(PINTURAS).flatMap(([nomes]) => nomes)

/** Tudo o que está solto num bloco, do fundo da tela para a frente. */
export function soltosDoBloco(campo, cena, bi, bj) {
  const { grao, aparencia } = cena
  const { pedras, plantas, umidade, rocha } = aparencia
  const lista = []
  const em = (x, y) => ({
    d: campo.ler(x, y, DENTRO), degrau: campo.ler(x, y, DEGRAU), alt: campo.ler(x, y, ALT), agua: campo.ler(x, y, DE_AGUA), lava: campo.ler(x, y, DE_LAVA),
  })
  /** Chão de verdade, sem degrau, líquido nem buraco, com `r` de folga até a parede. */
  const chao = (v, r) => v.d < -r && v.degrau < 0.25 && v.agua < -r && v.lava < -r - 0.2 && v.alt > -1.85
  const vagas = (passo, qual, f) => {
    const n = BLOCO / passo
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const [ci, cj] = [bi * n + i, bj * n + j]
        const s = (k) => sorte(grao, ci, cj, qual * 16 + k)
        const [x, y] = [(ci + s(0)) * passo, (cj + s(1)) * passo]
        if (x < 0.5 || y < 0.5 || x > cena.largura - 0.5 || y > cena.altura - 0.5) continue
        f(x, y, s)
      }
    }
  }
  /** As pedras se juntam em moitas: há lugar com muita e lugar limpo. */
  const moita = (x, y) => suave(0.02, 0.36, ruido(x * 0.15 + grao, y * 0.15 + 7) + ruido(x * 0.45, y * 0.45 + grao) * 0.4)
  const pedra = (x, y, r, s) => lista.push({ tipo: 'pedra', x: curto(x), y: curto(y), r: curto(r), jeito: Math.floor(s(5) * 65536) })

  if (pedras > 0) {
    // O monte: uma pedra grande com as que rolaram encostadas nela. Cada uma só olha o próprio chão, nunca o da vizinha.
    vagas(4, 5, (x, y, s) => {
      if (s(2) >= pedras * moita(x, y) * 1.05) return
      const grande = 0.55 + s(3) * 0.8
      const quantas = 4 + Math.floor(s(4) * 5)
      for (let k = 0; k <= quantas; k += 1) {
        const r = k ? grande * (0.3 + 0.42 * s(20 + k)) : grande
        const longe = k ? (grande + r) * (0.72 + 0.2 * s(30 + k)) : 0
        const a = ((k + s(40 + k) * 0.7) / quantas) * Math.PI * 2
        const [px, py] = [x + Math.cos(a) * longe, y + Math.sin(a) * longe]
        if (chao(em(px, py), r * 0.8)) lista.push({ tipo: 'pedra', x: curto(px), y: curto(py), r: curto(r), jeito: Math.floor(s(50 + k) * 65536) })
      }
    })
    vagas(2, 1, (x, y, s) => {
      const r = 0.36 + s(3) ** 2.2 * 0.72
      const v = em(x, y)
      if (s(2) < pedras * moita(x, y) * 0.8 && chao(v, r * 0.8)) pedra(x, y, r, s)
    })
    vagas(1, 2, (x, y, s) => {
      const r = 0.13 + s(3) ** 1.6 * 0.22
      const v = em(x, y)
      const noPe = suave(-1.4, -0.3, v.d)
      if (s(2) < pedras * (moita(x, y) * 0.9 + noPe * 0.36) && chao(v, r)) pedra(x, y, r, s)
    })
    vagas(0.5, 3, (x, y, s) => {
      const v = em(x, y)
      const noPe = suave(-1, -0.2, v.d)
      if (s(2) < pedras * (moita(x, y) * 0.75 + noPe * 0.4 + 0.015) && chao(v, 0.08)) pedra(x, y, 0.045 + s(3) ** 2 * 0.09, s)
    })
  }
  if (plantas > 0) {
    const vida = VIDA[rocha].map(([nome, peso]) => [nome, ['cogumelo', 'fungo'].includes(nome) ? peso * (0.3 + umidade * 2) : peso])
    const soma = vida.reduce((t, [, p]) => t + p, 0)
    vagas(1, 4, (x, y, s) => {
      const v = em(x, y)
      // A vida gosta da beira: do pé da parede e da quina de cima do degrau, e de perto da água.
      const beira = Math.max(suave(-1.1, -0.35, v.d) * suave(0.35, 0.05, v.d), suave(0.05, 0.3, v.degrau) * suave(0.6, 0.3, v.degrau) * 0.8, suave(-1.2, -0.4, v.agua) * 0.9)
      const viva = suave(-0.2, 0.25, ruido(x * 0.21 + 40, y * 0.21 + grao))
      if (s(2) >= plantas * beira * viva * (0.55 + umidade * 0.5) || v.agua > -0.25 || v.lava > -1.6 || v.alt < -1.3) return
      let quanto = s(3) * soma
      const [nome] = vida.find(([, p]) => (quanto -= p) < 0) || vida[0]
      const [nomes, min, max] = PINTURAS[nome]
      lista.push({ tipo: 'peca', peca: nomes[Math.floor(s(4) * nomes.length)], x: curto(x), y: curto(y), tam: curto(min + s(5) * (max - min)), pedra: nome === 'estalagmite' })
    })
  }
  return lista.filter((c) => !ocupado(cena, c)).sort((a, b) => a.y - b.y || a.x - b.x)
}

/** Nada solto em cima de rampa, na boca de ponte, debaixo de luz ou de objeto. */
function ocupado({ ligacoes, luzes, objetos }, { x, y, r = 0.3 }) {
  for (const o of objetos) if (comprimento(o.x - x, o.y - y) < 0.9 + r) return true
  for (const o of luzes) if (o.tipo !== 'facho' && comprimento(o.x - x, o.y - y) < 0.55 + r) return true
  for (const l of ligacoes) {
    const { t, lado, total } = naLigacao(l, x, y)
    if (Math.abs(lado) > l.largura / 2 + r || t < -0.8 || t > total + 0.8) continue
    if (l.tipo === 'rampa' || l.tipo === 'escada' || t < 0.8 || t > total - 0.8) return true
  }
  return false
}
