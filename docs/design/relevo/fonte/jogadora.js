/**
 * A TELA DA JOGADORA: a ficha dela andando e o véu por cima. Tudo o que se pinta aqui sai do pacote de
 * `vistaDaJogadora`; o relevo do mestre só é consultado para o passo (o que segura a ficha), como o mestre faria.
 */
import { entre, mistura } from './contas.js'
import { cenaDaJogadora, mudancas } from './cena.js'
import { andar, caminhoAte, celulaEm, malhaDe } from './relevo.js'
import { TUDO, semMemoria, vistaDaJogadora } from './visao.js'
import { CORES_DAS_FICHAS } from './cenas.js'
import { colunaDoMapa, doMapa } from './vistas.js'
import { dizerQueda } from './riscos.js'

const TEMPO_DO_PASSO = 140
/** Quanto tempo o véu leva para abrir ou fechar num lugar, em milissegundos. */
const TEMPO_DO_VEU = 90
const ESCURO = [12, 12, 14]
/** Quanto escurece o que ela já viu e não está vendo agora. */
const LEMBRANCA = 0.48
const RECUSA = 'Ela não consegue ir até aí.'
const RUMOS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }

export function criarJogadora({ aoVer, aoMudar, dizer }) {
  const veu = document.createElement('canvas').getContext('2d')
  let estado = null
  let M = null
  let ficha = null
  let memoria = semMemoria()
  let pacote = null
  let cena = null
  let de = null
  let passo = 0
  let caminho = []
  let comecou = null
  /** O véu de agora e o que ele quer ser, por meio quadrado: 0 = nunca viu, 1 = está vendo. */
  let agoraVe = new Float32Array(0)
  let querVer = new Float32Array(0)
  let abrindo = false
  let feito = ''
  const teclas = new Set()

  return { entrar, sair, parar, tecla, tocar, quadro, onde, veuPorCima, aviso, cena: () => cena, fichas, altura: () => pacote.ela.z }

  /** Entra (ou volta) com o relevo de agora. Outro mapa, outra memória. */
  function entrar(novo) {
    const mesmoMapa = estado && estado.semente === novo.semente && estado.largura === novo.largura && estado.altura === novo.altura
    estado = novo
    M = malhaDe(novo)
    ficha = novo.fichas.find((f) => f.dela) || { id: -1, x: novo.largura / 2, y: novo.altura / 2, camada: 'chao', cor: CORES_DAS_FICHAS[0], dela: true }
    comecou = ficha
    if (!mesmoMapa || agoraVe.length !== M.H.length) {
      memoria = semMemoria()
      agoraVe = new Float32Array(M.H.length)
      querVer = new Float32Array(M.H.length)
    }
    de = null
    cena = null
    olhar()
    agoraVe.set(querVer)
    return ficha
  }

  /** Devolve a ficha onde ela parou, se andou. */
  function sair() {
    parar()
    return ficha.x !== comecou.x || ficha.y !== comecou.y || ficha.camada !== comecou.camada ? (ficha.id < 0 ? null : ficha) : null
  }
  function parar() {
    teclas.clear()
    caminho = []
  }

  function olhar() {
    const r = vistaDaJogadora(estado, ficha, memoria)
    memoria = r.memoria
    pacote = r.pacote
    for (let q = 0; q < querVer.length; q += 1) querVer[q] = r.ve[q] ? 1 : memoria.celulas[q] ? 1 - LEMBRANCA : 0
    abrindo = true
    const antes = cena
    cena = cenaDaJogadora(pacote)
    const mudou = antes && mudancas(antes, cena)
    if (!mudou || mudou.length) aoVer(cena, mudou)
  }

  function tecla(nome, desce) {
    const chave = nome.length === 1 ? nome.toLowerCase() : nome
    if (!RUMOS[chave]) return false
    if (desce) {
      teclas.add(chave)
      caminho = []
    } else teclas.delete(chave)
    aoMudar()
    return true
  }

  /** Um clique leva a ficha até lá, só por onde ela já viu. A recusa é sempre a mesma: não conta o porquê. */
  function tocar(x, y) {
    const rota = caminhoAte(M, ficha, x, y, (a, b) => memoria.celulas[celulaEm(M, a, b)] === TUDO)
    if (!rota) {
      dizer(RECUSA)
      return
    }
    caminho = rota
    aoMudar()
  }

  /** Um quadro da ficha: devolve se ainda há movimento. */
  function quadro(agora, dt) {
    if (de && agora - passo >= TEMPO_DO_PASSO) de = null
    if (!de) {
      const antes = ficha
      if (teclas.size) {
        const [dx, dy] = [...teclas].reduce((s, t) => [s[0] + RUMOS[t][0], s[1] + RUMOS[t][1]], [0, 0]).map((v) => entre(v, -1, 1))
        ficha = andar(M, ficha, dx, dy)
        // Encostou na rocha na diagonal: desliza pelo lado que estiver livre.
        if (ficha === antes && dx && dy) ficha = andar(M, ficha, dx, 0)
        if (ficha === antes && dx && dy) ficha = andar(M, ficha, 0, dy)
      } else if (caminho.length) ficha = caminho.shift()
      if (ficha !== antes) {
        de = { ...antes, z: pacote.ela.z }
        passo = agora
        olhar()
      }
    }
    if (abrindo) {
      const k = 1 - Math.exp(-dt / TEMPO_DO_VEU)
      let falta = 0
      for (let q = 0; q < agoraVe.length; q += 1) {
        const d = querVer[q] - agoraVe[q]
        if (d === 0) continue
        if (Math.abs(d) < 0.02) agoraVe[q] = querVer[q]
        else {
          agoraVe[q] += d * k
          falta += 1
        }
      }
      abrindo = falta > 0
      feito = ''
    }
    return de !== null || abrindo || caminho.length > 0
  }

  function onde(agora) {
    if (!de) return { x: ficha.x, y: ficha.y, z: pacote.ela.z }
    const t = entre((agora - passo) / TEMPO_DO_PASSO, 0, 1)
    return { x: mistura(de.x, ficha.x, t), y: mistura(de.y, ficha.y, t), z: mistura(de.z, pacote.ela.z, t) }
  }

  function fichas(agora) {
    return [...pacote.fichas, { ...onde(agora), cor: ficha.cor, dela: true, naPonte: pacote.ela.naPonte }]
  }

  function aviso() {
    return (de || !pacote.queda ? null : dizerQueda(pacote.queda))
  }

  /**
   * O véu, feito num quadriculado grosso preso ao mapa (senão ele treme quando a câmera anda) e esticado macio. Cada
   * ponto da tela pergunta que chão se vê ali, em qualquer jeito de ver.
   */
  function veuPorCima(ctx, { x, y, escala }, v) {
    const g = Math.max(0.4, 9 / escala)
    const [i0, j0] = [Math.floor(x / g) - 1, Math.floor(y / g) - 1]
    const [L, A] = [Math.ceil(ctx.canvas.width / escala / g) + 3, Math.ceil(ctx.canvas.height / escala / g) + 3]
    const chave = `${i0}|${j0}|${L}|${A}|${v.proj.vista}|${v.proj.cx}|${v.proj.cy}`
    if (chave !== feito) {
      feito = chave
      Object.assign(veu.canvas, { width: L, height: A })
      const img = veu.createImageData(L, A)
      const linhas = Array.from({ length: A }, (_, j) => (j0 + j + 0.5) * g)
      for (let i = 0; i < L; i += 1) {
        const sx = (i0 + i + 0.5) * g
        const coluna = v.proj.vista === 'inclinada' ? colunaDoMapa(sx, linhas, v.chao) : null
        for (let j = 0; j < A; j += 1) {
          const [mx, my] = coluna ? [sx, coluna[j]] : doMapa(v.proj, sx, linhas[j], v.chao)
          const q = celulaEm(M, mx, my)
          const o = (j * L + i) * 4
          img.data[o] = ESCURO[0]
          img.data[o + 1] = ESCURO[1]
          img.data[o + 2] = ESCURO[2]
          img.data[o + 3] = q < 0 ? 0 : (1 - agoraVe[q]) * 255
        }
      }
      veu.putImageData(img, 0, 0)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(veu.canvas, (i0 * g - x) * escala, (j0 * g - y) * escala, L * g * escala, A * g * escala)
  }
}
