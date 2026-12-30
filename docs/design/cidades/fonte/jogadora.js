/**
 * A TELA DA JOGADORA: a ficha dela andando e a névoa por cima. Tudo o que se pinta aqui sai do pacote de
 * `vistaDaJogadora`, que a conta faz no lugar do mestre; daqui só sai onde a ficha está. O passo não espera a conta: a
 * página tem a malha do que segura a ficha.
 */
import { portaNaRocha } from './altas/vistaDoAlto.js'
import { dentroDoContorno, entre } from './contas.js'
import { corposComoTelhados } from './imperio/vistaDoImperio.js'
import { paredesDoPacote } from './hoje/vistaDeHoje.js'
import { ALCANCE_DOS_OLHOS, INTERVALO_DOS_BARCOS, andarNaMalha, caminhoNaMalha } from './vista.js'

/** Pixels da névoa por quadrado: a beira é macia, não precisa de mais. No mapa grande, menos: são quatro telas do tamanho dele. */
const pontosDaNevoa = (lado) => (lado > 1000 ? 1 : lado > 520 ? 2 : 4)
const TEMPO_DO_PASSO = 125
const TEMPO_DA_NEVOA = 180
const ESCURO = '#0c0c0e'
/** Quanto escurece o que ela já viu e não está vendo agora. */
const LEMBRANCA = 0.5
const TINTA_DA_FICHA = '#5fb0a8'

const RUMOS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }

export function criarJogadora({ conta, novaVersao, aoVer, aoMudar, dizer }) {
  const tela = () => document.createElement('canvas').getContext('2d')
  const [explorado, velha, nevoa, mistura] = [tela(), tela(), tela(), tela()]
  let PONTOS = 4
  let mapa = null
  /** O que segura o passo e o chão que ela já viu. */
  let malha = null
  let pisado = new Set()
  let ficha = null
  let pacote = null
  /** O que o clique e a névoa tratam como casa. */
  let telhados = []
  /** Sobe a cada entrada e saída: resposta de uma visita que acabou não vale. */
  let visita = 0
  let olhando = false
  let olharDeNovo = false
  let de = null
  let passo = 0
  let mudouANevoa = 0
  let caminho = []
  const teclas = new Set()
  /** Os barcos à vista de um lugar, de um instante a outro, e se a pergunta seguinte já saiu. */
  let vistos = { t: -1, daqui: null, barcos: [] }
  let perguntando = false

  return { entrar, sair, irEmbora, tecla, tocar, quadro, onde, desenhar, barcos, chegou: () => pacote !== null }

  /** Entra (ou volta) com a cidade de agora; a ficha fica onde estava, se o lugar ainda está livre. Outra cidade, outra memória. */
  function entrar(estado, pronto) {
    visita += 1
    const minha = visita
    olhando = false
    olharDeNovo = false
    const versao = novaVersao()
    conta.entrar(estado, { versao }, (r) => {
      if (minha !== visita) return
      if (r.erro) {
        dizer('Não deu para abrir a tela dela nesta cidade. Volte com o botão ou com Esc.')
        return
      }
      if (r.outroMapa || !mapa) {
        mapa = { largura: r.largura, altura: r.altura }
        PONTOS = pontosDaNevoa(Math.max(r.largura, r.altura))
        for (const c of [explorado, velha, nevoa, mistura]) Object.assign(c.canvas, { width: r.largura * PONTOS, height: r.altura * PONTOS })
        pisado = new Set()
      }
      malha = r.malha
      ficha = r.ficha
      de = null
      receber(r, versao)
      velha.globalCompositeOperation = 'copy'
      velha.drawImage(nevoa.canvas, 0, 0)
      pronto(ficha)
    })
  }

  function sair() {
    teclas.clear()
    caminho = []
  }
  function irEmbora() {
    sair()
    visita += 1
    pacote = null
    vistos = { t: -1, daqui: null, barcos: [] }
    perguntando = false
  }

  /** Os barcos que ela vê no segundo `t`. A conta só responde pelos que estão à vista; entre duas respostas eles deslizam. */
  function barcos(t) {
    if (!pacote || !(pacote.agua || pacote.hoje)) return []
    // Sem movimento o relógio não anda: ali só o passo dela pede outra resposta.
    if (!perguntando && (t < vistos.t || t - vistos.t >= INTERVALO_DOS_BARCOS * 0.8 || (!t && vistos.daqui !== ficha))) {
      perguntando = true
      const [minha, daqui] = [visita, ficha]
      conta.barcos({ ficha, t }, (r) => {
        if (minha !== visita) return
        perguntando = false
        vistos = { t, daqui, barcos: r.barcos || [] }
        aoMudar()
      })
    }
    const k = entre((t - vistos.t) / INTERVALO_DOS_BARCOS, 0, 1.4)
    return vistos.barcos.map(({ peca, z, de: a, ate: b }) => ({ peca, z, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, giro: a.giro + Math.atan2(Math.sin(b.giro - a.giro), Math.cos(b.giro - a.giro)) * k, anda: a.anda }))
  }

  /** Pergunta à conta o que ela vê daqui. Uma pergunta por vez: andando depressa, só o lugar de agora interessa. */
  function olhar() {
    if (olhando) {
      olharDeNovo = true
      return
    }
    olhando = true
    const minha = visita
    const versao = novaVersao()
    conta.olhar({ ficha, versao }, (r) => {
      if (minha !== visita) return
      olhando = false
      if (!r.erro) receber(r, versao)
      if (olharDeNovo) {
        olharDeNovo = false
        olhar()
      }
    })
  }

  function receber(r, versao) {
    pacote = r.pacote
    telhados = pacote.hoje ? paredesDoPacote(pacote) : pacote.corpos ? [...pacote.telhados, ...corposComoTelhados(pacote.corpos)] : pacote.telhados
    for (const q of r.pisou) pisado.add(q)
    refazerNevoa()
    aoVer(mapa, r, versao)
    aoMudar()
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
    const perto = (t) => t.raio === undefined || Math.hypot(t.x - pacote.ficha.x, t.y - pacote.ficha.y) < t.raio * 1.2 + ALCANCE_DOS_OLHOS
    const olhados = telhados.filter((t) => perto(t) && pacote.vista.some(([x, y]) => dentroDoContorno(alargar(t.cantos), x, y)))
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
    if (!pacote) return
    if (telhados.some((t) => !t.aberto && dentroDoContorno(t.cantos, x, y)) || portaNaRocha(pacote.relevo, x, y)) {
      dizer('Trancada.')
      return
    }
    const rota = caminhoNaMalha(malha, pisado, ficha, x, y)
    if (!rota) {
      dizer('Ela não consegue ir até aí.')
      return
    }
    caminho = rota
    aoMudar()
  }

  /** Um quadro da ficha: devolve se ainda há movimento. */
  function quadro(agora) {
    if (!pacote) return false
    if (de && agora - passo >= TEMPO_DO_PASSO) de = null
    if (!de) {
      const antes = ficha
      if (teclas.size) {
        const [dx, dy] = [...teclas].reduce((s, t) => [s[0] + RUMOS[t][0], s[1] + RUMOS[t][1]], [0, 0]).map((v) => entre(v, -1, 1))
        ficha = andarNaMalha(malha, ficha, dx, dy)
        // Encostou numa parede na diagonal: desliza pelo lado que estiver livre.
        if (ficha === antes && dx && dy) ficha = andarNaMalha(malha, ficha, dx, 0)
        if (ficha === antes && dx && dy) ficha = andarNaMalha(malha, ficha, 0, dy)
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
    ctx.drawImage(nuvem, -x * escala, -y * escala, mapa.largura * escala, mapa.altura * escala)
    // A beira esticada da névoa deixava um fio claro no fim do mapa.
    ctx.strokeStyle = ESCURO
    ctx.lineWidth = 4
    ctx.strokeRect(-x * escala, -y * escala, mapa.largura * escala, mapa.altura * escala)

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
  const [a, c] = [cantos[0], cantos[cantos.length >> 1]]
  const [cx, cy] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]
  return cantos.map(([x, y]) => [cx + (x - cx) * 1.12, cy + (y - cy) * 1.12])
}
