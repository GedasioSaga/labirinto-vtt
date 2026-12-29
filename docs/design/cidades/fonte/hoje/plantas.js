/**
 * A CONSTRUÇÃO POR DENTRO: os cômodos do andar escolhido, no lugar do corpo que o mestre abriu. Sai do número do lote e do
 * andar, então abrir de novo mostra o mesmo; só existe na tela dele. Medidas em quadrados, a partir do meio do corpo.
 */
import { sorte } from '../contas.js'
import { especieDaCasa, partesDaCasa } from './lotes.js'
import { ANDAR } from './partesDoLote.js'

const CORREDOR = 1.4
/** Largura procurada de cada sala, e o que vai nela: [peça, frente, fundo], do fundo para a porta. */
const SALAS = {
  escritorio: { largo: 3.6, chao: 'carpete', salas: [['escritorio', [['mesaComputador', 2, 1], ['cadeiraGiratoria', 1, 1]]], ['reuniao', [['mesaRedonda', 2, 2]]], ['copa', [['geladeira', 1, 1], ['pia', 1, 1]]], ['escritorio', [['mesaComputador', 2, 1], ['cadeiraGiratoria', 1, 1], ['prateleira0', 2, 1]]]] },
  apartamento: { largo: 4.2, chao: 'taco', salas: [['quarto', [['cama', 2, 2], ['armario', 2, 1]]], ['cozinha', [['fogao', 1, 1], ['pia', 1, 1], ['geladeira', 1, 1]]], ['sala', [['sofa', 2, 1], ['mesaRedonda', 2, 2]]], ['banheiro', [['vaso', 1, 1], ['pia', 1, 1], ['box', 1, 1]]]] },
  escola: { largo: 5, chao: 'ladrilho', salas: [['aula', [['mesa', 2, 1], ['mesa', 2, 1], ['cadeira', 1, 1]]], ['aula', [['prateleira0', 2, 1], ['mesa', 2, 1]]], ['banheiro', [['vaso', 1, 1], ['pia', 1, 1]]]] },
  hospital: { largo: 3.4, chao: 'ladrilho', salas: [['enfermaria', [['leito', 1, 2], ['pia', 1, 1]]], ['enfermaria', [['leito', 1, 2]]], ['consultorio', [['mesaComputador', 2, 1]]]] },
  capsula: { largo: 3.4, chao: 'placa', salas: [['cabine', [['cama', 2, 2]]], ['controle', [['painel', 2, 1], ['cadeiraGiratoria', 1, 1]]], ['cabine', [['sofa', 2, 1]]], ['banho', [['box', 1, 1], ['vaso', 1, 1]]]] },
  casa: { largo: 3.8, chao: 'taco', salas: [['sala', [['sofa', 2, 1], ['mesaRedonda', 2, 2]]], ['cozinha', [['fogao', 1, 1], ['pia', 1, 1], ['geladeira', 1, 1]]], ['quarto', [['cama', 2, 2], ['armario', 2, 1]]], ['banheiro', [['vaso', 1, 1], ['box', 1, 1]]], ['quarto', [['cama', 2, 2]]]] },
}
/** Salão aberto: [peça, frente, fundo] em filas, com uma sala de fundo. */
const SALOES = {
  loja: { chao: 'ladrilho', fila: ['prateleira0', 2, 1], passo: [2.6, 2.2] }, mercado: { chao: 'ladrilho', fila: ['prateleira0', 2, 1], passo: [2.3, 2.1] },
  galpao: { chao: 'cimento', fila: ['caixas', 2, 2], passo: [3.6, 3.2] }, maquinas: { chao: 'cimento', fila: ['tambor', 1, 1], passo: [2.6, 2.4] },
  jardim: { chao: 'terra', fila: ['laranjeira', 2, 2], passo: [3, 2.8] }, conteiner: { chao: 'cimento', fila: ['catre', 1, 2], passo: [2.4, 9] },
}

/** O corpo que mostra o andar: o maior dos habitados que chega até a altura dele. */
export function corpoDoAndar(casa, z = 0) {
  const andar = casa[8] >> 1
  const corpos = partesDaCasa(casa, z).corpos.filter((c) => c.habitado && c.topo !== 'solar' && c.topo !== 'marquise')
  const alto = z + 0.3 + andar * ANDAR
  const [noAndar, ...outros] = [corpos.filter((c) => c.z0 <= alto + 0.1 && c.z1 > alto), corpos]
  return (noAndar.length ? noAndar : outros[0]).reduce((m, c) => (!m || c.w * c.d > m.w * m.d + 0.01 ? c : m), null)
}

export function plantaDoLote(casa, z = 0) {
  const c = corpoDoAndar(casa, z)
  const tipo = especieDaCasa(casa).planta
  const q = (...k) => sorte(casa[5], casa[8] >> 1, ...k)
  // Na redonda os cômodos ocupam o quadrado de dentro; o resto é corredor em volta.
  const [w, d] = c.f ? [c.w * 0.72, c.d * 0.72] : [c.w - 0.3, c.d - 0.3]
  const planta = { corpo: c, w, d, chao: 'cimento', comodos: [], paredes: [], moveis: [] }
  const deitada = w >= d
  // Tudo é montado deitado; o corpo em pé troca os eixos no fim.
  const [L, A] = deitada ? [w, d] : [d, w]
  const parede = (x0, y0, x1, y1) => planta.paredes.push(deitada ? [x0, y0, x1, y1] : [y0, x0, y1, x1])
  const movel = (nome, x, y, giro) => planta.moveis.push(deitada ? [nome, x, y, giro] : [nome, y, x, Math.PI / 2 - giro])
  const sala = (x, y, sw, sd, chao) => planta.comodos.push(deitada ? [x, y, sw, sd, chao] : [y, x, sd, sw, chao])

  if (SALOES[tipo]) {
    const { chao, fila: [nome, mw, md], passo } = SALOES[tipo]
    planta.chao = chao
    sala(0, 0, L, A, chao)
    const fundo = L > 9 ? 3 : 0
    if (fundo) {
      parede(L / 2 - fundo, -A / 2, L / 2 - fundo, -0.6)
      parede(L / 2 - fundo, 0.6, L / 2 - fundo, A / 2)
      sala(L / 2 - fundo / 2, 0, fundo, A, 'cimento')
      if (A > 2.6) movel('mesaComputador', L / 2 - fundo / 2, -A / 2 + 0.8, 0)
    }
    const livre = [L - fundo - 1.6, A - 1.6]
    const [n, m] = [Math.max(1, Math.floor(livre[0] / passo[0])), Math.max(1, Math.floor(livre[1] / passo[1]))]
    for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) {
      if (n * m > 2 && q(i, j) < 0.2) continue
      const [x, y] = [-L / 2 + 0.8 + (livre[0] * (i + 0.5)) / n, -A / 2 + 0.8 + (livre[1] * (j + 0.5)) / m]
      if (Math.abs(x) + mw / 2 < L / 2 && Math.abs(y) + Math.min(mw, md) / 2 < A / 2) movel(nome, x, y, 0)
    }
    return planta
  }
  const { largo, chao, salas } = SALAS[tipo]
  planta.chao = chao
  const dobro = A > 5.2
  const fundo = dobro ? (A - CORREDOR) / 2 : A
  if (dobro) sala(0, 0, L, CORREDOR, 'ladrilho')
  for (const lado of dobro ? [-1, 1] : [-1]) {
    const n = Math.max(1, Math.round(L / largo))
    // As paredes entre as salas não são todas iguais: cada uma anda um pouco.
    const cortes = Array.from({ length: n + 1 }, (_, k) => -L / 2 + (L * k) / n + (k && k < n ? (q(lado, k) - 0.5) * (L / n) * 0.34 : 0))
    const meio = dobro ? lado * (CORREDOR / 2 + fundo / 2) : 0
    for (let k = 0; k < n; k += 1) {
      const [x0, x1] = [cortes[k], cortes[k + 1]]
      const sw = x1 - x0
      const [nome, moveis] = salas[Math.floor(q(lado, k, 3) * salas.length + k) % salas.length]
      sala((x0 + x1) / 2, meio, sw, fundo, /banh|coz|copa/.test(nome) ? 'ladrilho' : chao)
      if (k) {
        if (dobro) parede(x0, meio - fundo / 2, x0, meio + fundo / 2)
        else {
          parede(x0, -A / 2, x0, -0.5)
          parede(x0, 0.5, x0, A / 2)
        }
      }
      if (dobro) {
        // A parede do corredor, com o vão da porta.
        const y = lado * (CORREDOR / 2)
        const porta = x0 + 0.5 + q(lado, k, 4) * Math.max(0, sw - 2)
        if (porta - x0 > 0.05) parede(x0, y, porta, y)
        parede(porta + 1, y, x1, y)
      }
      let x = x0 + 0.25
      for (const [peca, mw, md] of moveis) {
        if (x + mw > x1 - 0.15 || md + 0.2 > fundo) continue
        movel(peca, x + mw / 2, lado < 0 ? meio - fundo / 2 + md / 2 + 0.15 : meio + fundo / 2 - md / 2 - 0.15, lado < 0 ? 0 : Math.PI)
        x += mw + 0.12
      }
    }
  }
  return planta
}
