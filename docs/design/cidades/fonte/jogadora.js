/**
 * A TELA DA JOGADORA: a ficha dela andando e a névoa por cima. Tudo o que se pinta aqui sai do pacote de
 * `vistaDaJogadora`; a cidade do mestre só é consultada para o passo (o que segura a ficha), como o mestre faria.
 */
import { dentroDoContorno, entre } from './contas.js'
import { linhaDaRua } from './cidade.js'
import { caixasMudadas, cenaDaJogadora, quintaisDoEstado } from './cena.js'
import { andar, caminhoAte, lugarLivre, semMemoria, vistaDaJogadora } from './vista.js'

/** Pixels da névoa por quadrado: a beira é macia, não precisa de mais. */
const PONTOS = 4
const TEMPO_DO_PASSO = 125
const TEMPO_DA_NEVOA = 180
const ESCURO = '#0c0c0e'
/** Quanto escurece o que ela já viu e não está vendo agora. */
const LEMBRANCA = 0.5
const TINTA_DA_FICHA = '#5fb0a8'

const RUMOS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }

export function criarJogadora({ aoVer, aoMudar, dizer }) {
  const tela = () => document.createElement('canvas').getContext('2d')
  const [explorado, velha, nevoa, mistura] = [tela(), tela(), tela(), tela()]
  let estado = null
  let ficha = null
  let memoria = semMemoria()
  let pacote = null
  let cena = null
  let de = null
  let passo = 0
  let mudouANevoa = 0
  let caminho = []
  const teclas = new Set()

  return { entrar, sair, tecla, tocar, quadro, onde, desenhar }

  /** Entra (ou volta) com a cidade de agora; a ficha fica onde estava, se o lugar ainda está livre. Outra cidade, outra memória. */
  function entrar(novo) {
    const mesmoMapa = estado && estado.semente === novo.semente && estado.largura === novo.largura && estado.altura === novo.altura
    estado = novo
    if (!mesmoMapa) {
      for (const c of [explorado, velha, nevoa, mistura]) Object.assign(c.canvas, { width: novo.largura * PONTOS, height: novo.altura * PONTOS })
      memoria = semMemoria()
      ficha = null
    }
    if (!ficha) {
      const [x, y] = novo.pracas.length ? novo.pracas[0].p[0] : novo.ruas.length ? linhaDaRua(novo.ruas[0])[0] : [novo.largura / 2, novo.altura / 2]
      ficha = lugarLivre(novo, x, y)
    } else ficha = lugarLivre(novo, ficha.x, ficha.y)
    de = null
    cena = null
    olhar()
    velha.clearRect(0, 0, velha.canvas.width, velha.canvas.height)
    velha.drawImage(nevoa.canvas, 0, 0)
    return ficha
  }

  function sair() {
    teclas.clear()
    caminho = []
  }

  function olhar() {
    const r = vistaDaJogadora(estado, ficha, memoria, { enfeites: quintaisDoEstado(estado) })
    memoria = r.memoria
    pacote = r.pacote
    refazerNevoa()
    const antes = cena
    cena = cenaDaJogadora(pacote, estado.largura, estado.altura)
    const mudou = antes && caixasMudadas(antes, cena)
    if (!mudou || mudou.length) aoVer(cena, mudou)
  }

  function refazerNevoa() {
    const { width: L, height: A } = nevoa.canvas
    velha.globalCompositeOperation = 'copy'
    velha.drawImage(nevoa.canvas, 0, 0)
    const riscar = (ctx, p) => {
      ctx.beginPath()
      for (const [x, y] of p) ctx.lineTo(x * PONTOS, y * PONTOS)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    for (const ctx of [explorado, nevoa]) Object.assign(ctx, { fillStyle: '#000', strokeStyle: '#000', lineWidth: 0.7 * PONTOS, lineJoin: 'round' })
    // O telhado aparece inteiro quando um raio encosta na casa: é a casa que ela está olhando.
    const olhados = pacote.telhados.filter((t) => pacote.vista.some(([x, y]) => dentroDoContorno(alargar(t.cantos), x, y)))
    riscar(explorado, pacote.vista)
    for (const t of olhados) riscar(explorado, t.cantos)

    nevoa.globalCompositeOperation = 'source-over'
    nevoa.clearRect(0, 0, L, A)
    nevoa.fillStyle = ESCURO
    nevoa.fillRect(0, 0, L, A)
    nevoa.globalCompositeOperation = 'destination-out'
    nevoa.filter = 'blur(2px)'
    nevoa.globalAlpha = 1 - LEMBRANCA
    nevoa.drawImage(explorado.canvas, 0, 0)
    nevoa.globalAlpha = 1
    nevoa.fillStyle = '#000'
    riscar(nevoa, pacote.vista)
    for (const t of olhados) riscar(nevoa, t.cantos)
    nevoa.filter = 'none'
    mudouANevoa = performance.now()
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

  /** Um clique: casa responde que está trancada (qualquer casa); chão conhecido leva a ficha até lá. */
  function tocar(x, y) {
    if (pacote.telhados.some((t) => dentroDoContorno(t.cantos, x, y))) {
      dizer('Trancada.')
      return
    }
    const rota = caminhoAte(estado, memoria, ficha, x, y)
    if (!rota) {
      dizer('Ela não consegue ir até aí.')
      return
    }
    caminho = rota
    aoMudar()
  }

  /** Um quadro da ficha: devolve se ainda há movimento. */
  function quadro(agora) {
    if (de && agora - passo >= TEMPO_DO_PASSO) de = null
    if (!de) {
      const antes = ficha
      if (teclas.size) {
        const [dx, dy] = [...teclas].reduce((s, t) => [s[0] + RUMOS[t][0], s[1] + RUMOS[t][1]], [0, 0]).map((v) => entre(v, -1, 1))
        ficha = andar(estado, ficha, dx, dy)
        // Encostou numa parede na diagonal: desliza pelo lado que estiver livre.
        if (ficha === antes && dx && dy) ficha = andar(estado, ficha, dx, 0)
        if (ficha === antes && dx && dy) ficha = andar(estado, ficha, 0, dy)
      } else if (caminho.length) ficha = caminho.shift()
      if (ficha.x !== antes.x || ficha.y !== antes.y) {
        de = antes
        passo = agora
        olhar()
      }
    }
    return de !== null || agora - mudouANevoa < TEMPO_DA_NEVOA
  }

  function onde(agora) {
    if (!de) return ficha
    const t = entre((agora - passo) / TEMPO_DO_PASSO, 0, 1)
    return { x: de.x + (ficha.x - de.x) * t, y: de.y + (ficha.y - de.y) * t }
  }

  function desenhar(ctx, { x, y, escala }, agora) {
    const t = entre((agora - mudouANevoa) / TEMPO_DA_NEVOA, 0, 1)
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
    ctx.imageSmoothingQuality = 'medium'
    ctx.drawImage(nuvem, -x * escala, -y * escala, estado.largura * escala, estado.altura * escala)
    // A beira esticada da névoa deixava um fio claro no fim do mapa.
    ctx.strokeStyle = ESCURO
    ctx.lineWidth = 4
    ctx.strokeRect(-x * escala, -y * escala, estado.largura * escala, estado.altura * escala)

    const p = onde(agora)
    const [px, py, r] = [(p.x - x) * escala, (p.y - y) * escala, Math.max(5, 0.42 * escala)]
    ctx.beginPath()
    ctx.arc(px + r * 0.15, py + r * 0.25, r * 1.08, 0, Math.PI * 2)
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
}

/** O contorno um pouco maior, do meio para fora: o raio para na parede, não dentro da casa. */
function alargar(cantos) {
  const [cx, cy] = [(cantos[0][0] + cantos[2][0]) / 2, (cantos[0][1] + cantos[2][1]) / 2]
  return cantos.map(([x, y]) => [cx + (x - cx) * 1.12, cy + (y - cy) * 1.12])
}
