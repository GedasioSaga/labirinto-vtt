/**
 * A TELA DA JOGADORA: a ficha dela andando, a tocha e a névoa por cima. Tudo o que se pinta aqui sai do pacote de
 * `olhar`; a caverna do mestre só é consultada para o passo (o que segura a ficha), como o mestre faria.
 */
import { CELULAS } from './caverna.js'
import { entre } from './contas.js'
import { andar, andares, caminhoAte, comecoDaFicha } from './passo.js'
import { TOCHA_DELA, aberturaDa, clareza, criarConhecido, criarVisao, olhar, receber } from './vista.js'

const TEMPO_DO_PASSO = 80
const TEMPO_DA_NEVOA = 180
/** Quanto a névoa espera pelos azulejos antes de abrir assim mesmo, em milissegundos. */
const PACIENCIA = 700
const ESCURO = '#0c0c0e'
/** Quanto se vê do que ela já viu e não está vendo agora. */
const LEMBRANCA = 0.5
const TINTA_DA_FICHA = '#5fb0a8'

const RUMOS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }

export function criarJogadora({ azulejos, aoMudar, dizer }) {
  const tela = () => document.createElement('canvas').getContext('2d')
  const [nevoa, velha, mistura] = [tela(), tela(), tela()]
  let mundo = null
  let visao = null
  let conhecido = null
  let ficha = null
  let de = null
  let passo = 0
  let caminho = []
  let abriu = 0
  /** A névoa nova espera os azulejos do que ela acabou de ver: abrir antes mostraria rocha onde há chão. */
  let espera = null
  const teclas = new Set()

  return { entrar, sair, tecla, tocar, quadro, onde, desenhar, cena: () => conhecido && conhecido.cena }

  /** Entra (ou volta) com a caverna de agora. Se ela mudou, a memória recomeça; a ficha fica por perto de onde estava. */
  function entrar(estado, perto) {
    const mesma = mundo && mundo.estado === estado
    if (!mesma) {
      mundo = andares(estado)
      visao = criarVisao(estado)
      conhecido = criarConhecido(aberturaDa(estado))
      const { x, y } = ficha || perto
      ficha = comecoDaFicha(mundo, x, y)
      for (const c of [nevoa, velha, mistura]) Object.assign(c.canvas, { width: conhecido.L, height: conhecido.A })
      nevoa.fillStyle = ESCURO
      nevoa.fillRect(0, 0, conhecido.L, conhecido.A)
    }
    de = null
    if (!ficha) {
      dizer('Ainda não há chão para a ficha. Volte e cave um lugar.')
      azulejos.trocarCena(conhecido.cena, null)
      return null
    }
    verAgora(true)
    return ficha
  }

  function sair() {
    teclas.clear()
    caminho = []
  }

  function verAgora(primeira = false) {
    const pacote = olhar(visao, ficha)
    const { cena, mudou } = receber(conhecido, pacote)
    if (primeira) azulejos.trocarCena(cena, null)
    else if (mudou.tudo.length) azulejos.trocarCena(cena, mudou, { x: ficha.x, y: ficha.y, vivo: true })
    espera = { pacote, caixas: [...(espera ? espera.caixas : []), ...(primeira ? [[0, 0, cena.largura, cena.altura]] : mudou.tudo)], desde: performance.now() }
  }

  function abrirNevoa({ pacote }, agora) {
    velha.globalCompositeOperation = 'copy'
    velha.drawImage(nevoa.canvas, 0, 0)
    const claro = clareza(conhecido, pacote, LEMBRANCA)
    const img = nevoa.createImageData(conhecido.L, conhecido.A)
    for (let q = 0; q < claro.length; q += 1) {
      img.data[q * 4] = 12
      img.data[q * 4 + 1] = 12
      img.data[q * 4 + 2] = 14
      img.data[q * 4 + 3] = 255 - claro[q]
    }
    nevoa.putImageData(img, 0, 0)
    abriu = agora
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

  /** Um clique em lugar conhecido leva a ficha até lá, por onde der para passar. */
  function tocar(x, y) {
    if (!ficha) return
    const rota = caminhoAte(mundo, visao.vistas, ficha, x, y)
    if (!rota || !rota.length) {
      if (!rota) dizer('Ela não consegue ir até aí.')
      return
    }
    caminho = rota
    aoMudar()
  }

  /** Um quadro da ficha: devolve se ainda há movimento. */
  function quadro(agora) {
    if (!ficha) return false
    if (de && agora - passo >= TEMPO_DO_PASSO) de = null
    if (!de) {
      const antes = ficha
      if (teclas.size) ficha = empurrar()
      else if (caminho.length) ficha = caminho.shift()
      if (ficha !== antes) {
        de = antes
        passo = agora
        verAgora()
      }
    }
    if (espera && (azulejos.emDia(espera.caixas) || agora - espera.desde > PACIENCIA)) {
      abrirNevoa(espera, agora)
      espera = null
    }
    return de !== null || espera !== null || agora - abriu < TEMPO_DA_NEVOA
  }

  function empurrar() {
    const [dx, dy] = [...teclas].reduce((s, t) => [s[0] + RUMOS[t][0], s[1] + RUMOS[t][1]], [0, 0]).map((v) => entre(v, -1, 1) / CELULAS)
    if (!dx && !dy) return ficha
    const r = andar(mundo, ficha, dx, dy)
    if (r.ficha) return r.ficha
    // Encostou na diagonal: desliza pelo lado que estiver livre.
    if (dx && dy) for (const [u, v] of [[dx, 0], [0, dy]]) { const lado = andar(mundo, ficha, u, v); if (lado.ficha) return lado.ficha }
    dizer(r.motivo)
    return ficha
  }

  function onde(agora) {
    if (!de || !ficha) return ficha
    const t = entre((agora - passo) / TEMPO_DO_PASSO, 0, 1)
    return { x: de.x + (ficha.x - de.x) * t, y: de.y + (ficha.y - de.y) * t }
  }

  function desenhar(ctx, { x, y, escala }, agora) {
    const p = onde(agora)
    const naTela = (u, v) => [(u - x) * escala, (v - y) * escala]
    const { largura, altura } = conhecido.cena
    if (p) {
      // A luz da tocha dela, por cima da pedra e por baixo da névoa. Ela clareia a pedra sem estourar a que já está clara,
      // e o preto do abismo continua preto. O cinza médio do fim não muda nada.
      const [px, py] = naTela(p.x, p.y)
      const r = TOCHA_DELA * escala
      const g = ctx.createRadialGradient(px, py, 0, px, py, r)
      g.addColorStop(0, 'rgb(236, 204, 166)')
      g.addColorStop(0.5, 'rgb(171, 155, 142)')
      g.addColorStop(1, 'rgb(128, 128, 128)')
      ctx.globalCompositeOperation = 'soft-light'
      ctx.fillStyle = g
      ctx.fillRect(px - r, py - r, r * 2, r * 2)
      ctx.globalCompositeOperation = 'source-over'
    }
    const t = entre((agora - abriu) / TEMPO_DA_NEVOA, 0, 1)
    let nuvem = nevoa.canvas
    if (t < 1) {
      // Mistura exata das duas névoas: somar uma por cima da outra piscaria o que está escondido.
      mistura.globalCompositeOperation = 'copy'
      mistura.globalAlpha = 1 - t
      mistura.drawImage(velha.canvas, 0, 0)
      mistura.globalCompositeOperation = 'lighter'
      mistura.globalAlpha = t
      mistura.drawImage(nevoa.canvas, 0, 0)
      nuvem = mistura.canvas
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(nuvem, ...naTela(0, 0), largura * escala, altura * escala)
    // A beira esticada da névoa deixava um fio claro no fim do mapa.
    ctx.strokeStyle = ESCURO
    ctx.lineWidth = 4
    ctx.strokeRect(...naTela(0, 0), largura * escala, altura * escala)
    if (p) desenharFicha(ctx, ...naTela(p.x, p.y), Math.max(5, 0.42 * escala), Boolean(ficha.sobre))
  }
}

/** Em cima da ponte a sombra dela cai mais longe. */
function desenharFicha(ctx, px, py, r, noAlto) {
  const longe = noAlto ? 0.7 : 0.25
  ctx.beginPath()
  ctx.arc(px + r * longe * 0.6, py + r * longe, r * 1.08, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(10, 28, 40, 0.4)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(px, py, r, 0, Math.PI * 2)
  ctx.fillStyle = TINTA_DA_FICHA
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, r * 0.16)
  ctx.strokeStyle = '#fff'
  ctx.stroke()
}
