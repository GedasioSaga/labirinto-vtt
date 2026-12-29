/**
 * O PINTOR: uma cena entra, um azulejo de 256 x 256 em RGBA sai. Tudo em bytes, sem canvas: é o mesmo na página
 * (dentro do Worker) e na folha de provas do node.
 *
 * Ordem: relevo e dobras, pedras soltas, a luz de tudo isso numa conta só, água e lava, peças e plantas, ligações,
 * facho. O campo se refaz sozinho no pedaço que o azulejo pede.
 */
import { ALT, BOCA, CANAIS, DENTRO, DE_AGUA, DE_LAVA, FRIA, OCLUSAO, QUENTE, QUINA, SOMBRA, criarCampo } from './campo.js'
import { caixaDaLigacao, caixaDaLuz } from './caverna.js'
import { LADO_DO_AZULEJO as S, NIVEIS, ladoEmQuadrados } from './cena.js'
import { Blocos, alargar, entre, mistura, ruido, suave, tocam } from './contas.js'
import { COR_FRIA, COR_QUENTE, ROCHAS } from './cores.js'
import { criarPecas } from './pintorDasPecas.js'
import { pintarLigacao } from './pintorDasLigacoes.js'
import { N, enrugar, fendaDoGomo, gomo, lerCampo, porPedra, qualGomo } from './pintorDaRocha.js'
import { BLOCO, ROLOU, soltosDoBloco } from './soltos.js'

const [SX, SY] = [0.537, 0.844]
/** Quanto da caverna se vê sem luz nenhuma. */
const PENUMBRA = 0.95

export function criarPintor({ objetos, ladrilhos }) {
  const chaos = new Map(ladrilhos.map((l) => [l.id, prepararLadrilho(l)]))
  const pecas = criarPecas(objetos)
  const campo = criarCampo()
  const soltos = new Map()
  let cena = null
  let perto = null

  // Os mesmos rascunhos para todos os azulejos: alocar megabytes a cada um seria o trabalho do coletor de lixo.
  const canais = Array.from({ length: CANAIS }, () => new Float32Array(N * N))
  const R = Object.fromEntries(['h', 'massa', 'topo', 'fenda', 'tom', 'solta', 'claro'].map((k) => [k, new Float32Array(N * N)]))
  const cor = new Float32Array(S * S * 3)

  return { trocarCena, pintarAzulejo, campo }

  /** `mudou` vem de `oQueMudou` da cena; sem ele, é outra caverna. */
  function trocarCena(nova, mudou = null) {
    cena = nova
    campo.trocar(nova)
    if (!mudou) {
      campo.sujar([0, 0, nova.largura, nova.altura])
      soltos.clear()
    } else {
      for (const c of mudou.campo) campo.sujar(c)
      for (const chave of soltos.keys()) {
        const [i, j] = [Math.floor(chave / 4096), chave % 4096]
        const caixa = doBloco(i, j)
        if (mudou.tudo.some((c) => tocam(c, caixa))) soltos.delete(chave)
      }
    }
    perto = new Blocos(16)
    for (const l of nova.ligacoes) perto.por(alargar(caixaDaLigacao(l), 3), { ordem: 3, ligacao: l })
    for (const o of nova.objetos) perto.por([o.x - 2, o.y - 2, o.x + 2, o.y + 2], { ordem: 1, peca: o })
    for (const l of nova.luzes) perto.por(alargar(caixaDaLuz(l), 1), { ordem: 2, luz: l })
  }

  /** O bloco e a volta onde as pedras dele podem ter rolado. */
  function doBloco(i, j) {
    return alargar([i * BLOCO, j * BLOCO, (i + 1) * BLOCO, (j + 1) * BLOCO], ROLOU)
  }

  function soltosPerto([x0, y0, x1, y1]) {
    const lista = []
    for (let j = Math.max(0, Math.floor(y0 / BLOCO)); j * BLOCO < Math.min(y1, cena.altura); j += 1) {
      for (let i = Math.max(0, Math.floor(x0 / BLOCO)); i * BLOCO < Math.min(x1, cena.largura); i += 1) {
        const chave = i * 4096 + j
        let bloco = soltos.get(chave)
        if (!bloco) {
          campo.garantir(doBloco(i, j))
          soltos.set(chave, (bloco = soltosDoBloco(campo, cena, i, j)))
        }
        for (const c of bloco) lista.push(c)
      }
    }
    return lista
  }

  function pintarAzulejo(nivel, i, j) {
    const lado = ladoEmQuadrados(nivel)
    const px = S / lado
    const T = { nivel, i, j, px, passo: lado / S, x0: i * lado, y0: j * lado }
    T.caixa = [T.x0, T.y0, T.x0 + lado, T.y0 + lado]
    campo.garantir(alargar(T.caixa, 1))
    const { aparencia, grao } = cena
    const tinta = ROCHAS[aparencia.rocha]
    lerCampo(campo, T, canais)
    R.solta.fill(0)
    enrugar(T, canais, R, { enrugada: aparencia.enrugada, s: (grao * 37) & 255 })
    // De longe, só as pedras que ainda dão um pixel; o bloco inteiro custa caro no mapa todo.
    const doChao = soltosPerto(alargar(T.caixa, ROLOU + 1.2)).filter((c) => (c.tipo === 'pedra' ? c.r * px > 0.7 : c.tam * px > 5))
    for (const c of doChao) if (c.tipo === 'pedra') porPedra(T, canais, R, c)
    acender(T, tinta)
    molhar(T, tinta)
    const coisas = perto.perto(T.caixa).sort((a, b) => a.ordem - b.ordem)
    for (const c of doChao) if (c.tipo === 'peca') pecas.desenhar(T, cor, R.claro, canais, c.peca, c.x, c.y, c.tam, c.pedra ? tinta.pedra : null)
    for (const c of coisas) if (c.peca) pecas.desenhar(T, cor, R.claro, canais, c.peca.tipo, c.peca.x, c.peca.y, 1, null)
    for (const { luz } of coisas) if (luz && luz.tipo !== 'facho') pecas.desenhar(T, cor, R.claro, canais, luz.tipo, luz.x, luz.y, 1, null)
    for (const { ligacao } of coisas) if (ligacao) pintarLigacao(T, cor, R.claro, canais, ligacao, tinta)
    for (const { luz } of coisas) if (luz && luz.tipo === 'facho') pintarFacho(T, luz)
    const bytes = new Uint8ClampedArray(S * S * 4)
    for (let q = 0, o = 0, c = 0; q < S * S; q += 1, o += 4, c += 3) {
      bytes[o] = cor[c]
      bytes[o + 1] = cor[c + 1]
      bytes[o + 2] = cor[c + 2]
      bytes[o + 3] = 255
    }
    return bytes
  }

  // -------------------------------------------------------------- a luz de pedra e chão

  function acender(T, tinta) {
    const { x0, y0, passo, px, nivel, i: ti, j: tj } = T
    const { h, massa, topo, fenda, tom, solta, claro } = R
    const alt = canais[ALT]
    const sombra = canais[SOMBRA]
    const oclusao = canais[OCLUSAO]
    const quente = canais[QUENTE]
    const fria = canais[FRIA]
    const agua = canais[DE_AGUA]
    const lava = canais[DE_LAVA]
    const { umidade } = cena.aparencia
    const doChao = chaos.get(tinta.ladrilho)[nivel]
    const daLaje = chaos.get(tinta.ladrilhoDaLaje)[nivel]
    const mascara = doChao.lado - 1
    const perto1 = entre((px - 10) / 22, 0, 1)
    const forca = tinta.contraste
    const dentro = canais[DENTRO]
    const quina = canais[QUINA]
    const solta3 = tinta.pedra.map((v, c) => mistura(v, tinta.chao[c], 0.34))
    for (let j = 0; j < S; j += 1) {
      const Y = tj * S + j
      const y = y0 + (j + 0.5) * passo
      for (let i = 0; i < S; i += 1) {
        const q = j * N + i
        const o = (j * S + i) * 3
        const X = ti * S + i
        const x = x0 + (i + 0.5) * passo
        const a = alt[q]
        const some = suave(-2.8, -3.9, a)
        // No fundo do abismo a borda faz sombra em tudo: sem este alívio os patamares virariam um preto só.
        const alivio = 1 - 0.6 * suave(-1.15, -1.5, a)
        const nx = (h[q] - h[q + 1]) * px
        const ny = (h[q] - h[q + N]) * px
        // A inclinação satura: pedra virada para a sombra fica escura, nunca preta.
        const quanto = 1 / (1 + 0.28 * Math.sqrt(nx * nx + ny * ny))
        const [ux, uy] = [nx * quanto, ny * quanto]
        const sol = (0.8 - (ux * SX + uy * SY) * 0.6) / Math.sqrt(ux * ux + uy * uy + 1)
        const m = massa[q]
        const t = topo[q]
        const s = solta[q]

        // O ladrilho do programa em dois cortes, um deitado sobre o outro: a mancha que escolhe nunca se repete.
        const largo = ruido(x * 0.23, y * 0.23 + 60)
        const fino = ruido(x * 0.9 + 12, y * 0.9)
        const qual = suave(-0.06, 0.06, largo + fino * 0.35)
        const alto = suave(0.35, 0.8, a) * (1 - m)
        const lad = alto > 0.5 || t > 0.5 ? daLaje.luz : doChao.luz
        const l1 = lad[((Y & mascara) * doChao.lado) + (X & mascara)]
        const l2 = lad[(((X + 91) & mascara) * doChao.lado) + ((mascara - (Y & mascara)) & mascara)]
        const veio = 1 + (mistura(l1, l2, qual) - 1) * forca

        const manchas = entre(0.5 + largo * 1.1 + fino * 0.5, 0, 1)
        // Pedra virada para a sombra ainda recebe a luz do chão: a dobra dela tem de aparecer.
        const ambiente = (0.24 + m * 0.12 + 0.92 * sol) * (1 - (0.5 - m * 0.26) * sombra[q] * alivio) * (1 - (0.58 - m * 0.3) * oclusao[q] * alivio) * PENUMBRA
        const aberto = (1 - 0.5 * sombra[q]) * (1 - 0.5 * oclusao[q]) * PENUMBRA
        claro[q] = aberto
        // Umidade: manchas escuras no chão e um brilho frio nas dobras viradas para a luz.
        const molha = umidade * Math.max(suave(0.02, 0.4, ruido(x * 0.3 + 80, y * 0.3) + fino * 0.3), suave(-1, -0.05, agua[q]))
        const brilho = molha * suave(0.86, 1.12, sol) * 26 * (0.4 + m)
        const f = 0.2 + 0.8 * fenda[q]
        const pedraTom = 1 + tom[q] * 0.34 + largo * 0.22 + (s ? 0.1 : 0)
        // A lava do poço acende os patamares de baixo para cima.
        const deBaixo = lava[q] > 0 ? 1 + 1.5 * suave(-1.6, -2.7, a) : 1
        const lq = quente[q] * (0.35 + 0.75 * sol) * 1.15 * deBaixo
        const lf = fria[q] * (0.35 + 0.75 * sol) * 0.95
        // Quanto mais fundo o andar, mais escuro; quanto mais dentro da rocha, mais ela se apaga: o olho fica na caverna.
        const fundo = (a < 0 ? 1 - 0.3 * suave(0, -1.1, a) - 0.36 * suave(-1.2, -2.4, a) : 1 + 0.05 * a) * (1 + quina[q] * 0.6)
        const naParede = (a < 0 ? 1 - 0.3 * suave(-0.1, -1, a) - 0.3 * suave(-1.1, -2.4, a) : 1) * (1 + quina[q] * 0.75)
        const longe = t * (1.12 - 0.5 * suave(0.6, 3, dentro[q])) + 1 - t
        for (let c = 0; c < 3; c += 1) {
          let v = mistura(mistura(tinta.chao[c], tinta.chao2[c], manchas), tinta.laje[c] * (0.94 + manchas * 0.12), alto) * veio * (1 - molha * 0.28) * fundo
          if (m > 0) {
            const base = s ? solta3 : tinta.face
            const p = mistura(mistura(tinta.funda[c], base[c], f) * pedraTom * (1 + (veio - 1) * 0.5 * perto1), tinta.topo[c] * (1 + largo * 0.24) * (1 + (veio - 1) * 0.9) * longe, t)
            v = mistura(v, p * naParede, m)
          }
          const luz = v * ambiente + brilho * [0.75, 0.95, 1.1][c] + v * lq * COR_QUENTE[c] + v * lf * COR_FRIA[c]
          cor[o + c] = mistura(luz, tinta.breu[c], some)
        }
      }
    }
  }

  // -------------------------------------------------------------- água e lava

  function molhar(T, tinta) {
    const { x0, y0, passo, px } = T
    const agua = canais[DE_AGUA]
    const lava = canais[DE_LAVA]
    const alt = canais[ALT]
    const quente = canais[QUENTE]
    const boca = canais[BOCA]
    const fina = entre((px - 6) / 16, 0, 1)
    for (let j = 0; j < S; j += 1) {
      const y = y0 + (j + 0.5) * passo
      for (let i = 0; i < S; i += 1) {
        const q = j * N + i
        const w = agua[q]
        const l = lava[q]
        if (w < -0.6 && l < -0.7) continue
        const x = x0 + (i + 0.5) * passo
        const o = (j * S + i) * 3
        const fundo = suave(-1.75, -3, alt[q])
        // No abismo o líquido fica lá embaixo, depois do último patamar.
        const noPoco = suave(0.12, -0.05, boca[q])
        const enche = 1 - noPoco * (1 - suave(-2.75, -3.3, alt[q]))
        if (w >= -0.6) {
          const seca = R.solta[q] && w < 0.5 ? 0 : 1
          // A margem molhada escurece antes de a água começar.
          const margem = suave(-0.6, 0, w) * 0.34 * (1 - suave(0, 0.05, w))
          const cobre = suave(-0.02, 0.05, w) * seca * enche
          const n = ruido(x * 1.3 + ruido(x * 0.6, y * 0.6) * 2, y * 2.1) + ruido(x * 3.7, y * 5.1) * 0.4 * fina
          const profundo = suave(0.05, 1.9, w + n * 0.25)
          const fio = suave(0.16, 0.05, Math.abs(w - 0.09)) * 0.16 + suave(0.33, 0.44, n) * 0.12 * fina
          for (let c = 0; c < 3; c += 1) {
            const chao = cor[o + c] * (1 - margem)
            const dentro = mistura(chao * tinta.raso[c], tinta.agua[c] * (0.92 + n * 0.16) * (0.35 + 0.65 * R.claro[q]) + quente[q] * COR_QUENTE[c] * 30, 0.35 + profundo * 0.6)
            cor[o + c] = mistura(chao, dentro * (1 - fundo * 0.55) + fio * [150, 178, 190][c] * (1 - fundo * 0.7), cobre)
          }
        }
        if (l >= -0.7) {
          const cobre = suave(-0.03, 0.08, l) * (R.solta[q] && l < 0.6 ? 0 : 1) * enche
          // O chão torrado em volta: escuro, com a beira em brasa.
          const torrado = suave(-0.7, -0.05, l) * (1 - cobre) * (1 - noPoco * 0.6)
          for (let c = 0; c < 3; c += 1) cor[o + c] = cor[o + c] * (1 - torrado * 0.45) + torrado * torrado * [120, 46, 16][c] * 0.55
          if (!cobre) continue
          const [tx, ty] = [ruido(x * 0.5, y * 0.5 + 9) * 1.6, ruido(x * 0.5 + 33, y * 0.5) * 1.6]
          gomo((x + tx) * 0.75, (y + ty) * 0.75, 17, 0.8)
          const placa = (qualGomo() % 97) / 97
          // A lava corre em largos: onde ela passa a casca se abre, longe dali os veios são finos e meio apagados.
          const corre = suave(-0.22, 0.34, ruido(x * 0.17 + 5, y * 0.17 + 40) + ruido(x * 0.6, y * 0.6 + 21) * 0.25)
          const veio = (1 - suave(0.02, 0.1 + corre * 0.2 + placa * 0.05, fendaDoGomo() + ruido(x * 4, y * 4) * 0.05 * fina)) * (0.55 + corre * 0.45)
          const mexe = 0.9 + ruido(x * 1.7, y * 1.7 + 8) * 0.28
          const quenteAqui = Math.max(veio, Math.max(suave(0.5, 0.02, l), noPoco * suave(1, 0.45, enche)) * 0.9, corre * corre * (0.55 + placa * 0.2)) * mexe
          const cascaLuz = 0.8 + placa * 0.5 + ruido(x * 5, y * 5) * 0.3 * fina
          for (let c = 0; c < 3; c += 1) {
            const casca = [66, 38, 34][c] * cascaLuz
            const brasa = quenteAqui < 0.6 ? mistura(casca, [198, 84, 38][c], quenteAqui / 0.6) : mistura([198, 84, 38][c], [255, 204, 116][c], Math.min(1, (quenteAqui - 0.6) / 0.4))
            cor[o + c] = mistura(cor[o + c], brasa * (1 - fundo * [0.04, 0.16, 0.24][c]), cobre)
          }
        }
      }
    }
  }

  // -------------------------------------------------------------- o facho que cai de cima

  function pintarFacho(T, l) {
    const { x0, y0, passo } = T
    const [cx, cy] = [Math.cos(l.giro), Math.sin(l.giro)]
    const tinge = l.cor === 'fria' ? [176, 206, 255] : [255, 236, 196]
    for (let j = 0; j < S; j += 1) {
      const y = y0 + (j + 0.5) * passo - l.y
      for (let i = 0; i < S; i += 1) {
        const x = x0 + (i + 0.5) * passo - l.x
        const t = x * cx + y * cy
        const u = y * cx - x * cy
        const d = Math.sqrt(x * x + y * y)
        const o = (j * S + i) * 3
        const q = j * N + i
        const mancha = suave(l.raio * 1.3, l.raio * 0.45, d) * l.forca
        // A luz vem estreita de cima e se abre até o chão; as riscas são a poeira parada.
        const meia = l.raio * mistura(1, 0.42, entre(t / l.comprimento, 0, 1))
        const risca = 0.72 + ruido(u * 2.3 + 11, t * 0.09) * 0.7 + ruido(u * 6, t * 0.2 + 7) * 0.25
        const feixe = t > -l.raio ? suave(meia * 1.15, meia * 0.35, Math.abs(u)) * suave(-l.raio * 0.8, l.raio * 0.5, t) * suave(l.comprimento, l.comprimento * 0.25, t) * risca * l.forca : 0
        if (!mancha && !feixe) continue
        const escuro = 1 - suave(-1.2, -3, canais[ALT][q]) * 0.85
        for (let c = 0; c < 3; c += 1) cor[o + c] = cor[o + c] * (1 + mancha * 0.8 * (tinge[c] / 255) * escuro) + tinge[c] * (feixe * 0.2 + mancha * 0.1 * escuro)
      }
    }
  }
}

/** Só a luz do ladrilho, em volta de 1, e as versões menores dela: a cor é a da rocha escolhida. */
function prepararLadrilho({ w, pixels }) {
  const luz = new Float32Array(w * w)
  let soma = 0
  for (let q = 0; q < w * w; q += 1) soma += luz[q] = pixels[q * 4] * 0.3 + pixels[q * 4 + 1] * 0.59 + pixels[q * 4 + 2] * 0.11
  const media = soma / (w * w)
  for (let q = 0; q < w * w; q += 1) luz[q] /= media
  const niveis = [{ lado: w, luz }]
  for (let n = 1; n < NIVEIS; n += 1) {
    const cima = niveis[n - 1]
    const lado = cima.lado / 2
    const menor = new Float32Array(lado * lado)
    for (let j = 0; j < lado; j += 1) for (let i = 0; i < lado; i += 1) menor[j * lado + i] = (cima.luz[j * 2 * cima.lado + i * 2] + cima.luz[j * 2 * cima.lado + i * 2 + 1] + cima.luz[(j * 2 + 1) * cima.lado + i * 2] + cima.luz[(j * 2 + 1) * cima.lado + i * 2 + 1]) / 4
    niveis.push({ lado, luz: menor })
  }
  return niveis
}
