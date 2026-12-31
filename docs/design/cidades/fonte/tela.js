/**
 * A TELA: a câmera, os gestos do mestre em cima do mapa e o que se risca por cima dos azulejos (o traço que ele
 * está puxando, as casas que vão sair, o que está escolhido). Só redesenha quando algo mudou.
 */
import { paisagemNaTela } from './azulejos.js'
import { caixaDosPontos, comprimento, curva, dentroDoContorno, entre, enxugar, medirLinha } from './contas.js'
import { CORES_DA_AGUA, campoPronto, lembrarCampo } from './agua.js'
import { TINTA_DA_CAVERNA } from './altas/luzDaCaverna.js'
import { TEM_PINCEL } from './altas/painelDoAlto.js'
import { criarBarcos, criarTelinhas } from './barcos.js'
import { TAMANHO_DO_MARCO, casasNoCaminho, contornoDaCasa, estaAberta, linhaDaRua, lugarDaCasa, noPonto, raioDoMarco, tracosDaMuralha } from './cidade.js'
import { PX } from './cena.js'
import { criarCarrosNaTela } from './hoje/carrosNaTela.js'
import { contornoDaGrande, grandeNoPonto } from './grandes/obrasGrandes.js'
import { lotesNoCaminho, lotesNoContorno, noPontoDeHoje } from './hoje/gestosDeHoje.js'
import { carrosNaJanela } from './hoje/transito.js'
import { TINTA_DA_NOITE } from './hoje/noite.js'
import { CLASSES, linhaDaVia } from './hoje/vias.js'
import { criarMoinhosNaTela } from './branca/moinhosNaTela.js'
import { TINTAS_DA_HORA } from './hora.js'
import { ilhaCabe } from './ilhas/gestosDasIlhas.js'
import { desenharPlanta } from './ilhas/plantaNaTela.js'
import { contornoDaIlha, terrasDoEstado } from './ilhas/terras.js'
import { AGUA_DA_CAPITAL } from './imperio/capital.js'
import { encaixar, larguraDaVia, ondeCabe } from './imperio/gestosDoImperio.js'
import { MONUMENTOS } from './imperio/monumentos.js'
import { cantosDoMonumento } from './imperio/obstaculos.js'
import { naRota } from './porto.js'
import { FEITIOS } from './ruas.js'
import { criarVeuDaTempestade } from './terreno/veuDaTempestade.js'
import { criarVeuDaAgua } from './veuDaAgua.js'

const ZOOM_MAXIMO = PX * 2
/** A distância de onde a jogadora olha a ficha dela. */
const ZOOM_DELA = 26
const PASSO_DA_RODA = 0.0016
/** Quanto o dedo pode tremer e ainda ser um clique, em pixels. */
const TREMOR = 4
/** Altura que a barra das ferramentas cobre embaixo: a cidade inteira cabe acima dela. */
const BARRA = 66
const LATAO = '#f3ba66'
const BRASA = '#f0897f'
const TINTA_DO_CHAO = { paralelepipedo: '#a39d92', cascalho: '#b9a888', 'terra-batida': '#c2a06d', lajotas: '#cfc8b8' }
const DE_RISCAR = ['bairro', 'rua', 'muralha', 'agua', 'cais', 'terreno', 'monumento']
const TERRA = '#8fae6b'
/** O que o traço do Terraço ou do Cavar deixa: chão mais alto, chão mais baixo, caverna aberta ou rocha. */
const TINTA_DO_TERRENO = { puxar: '#d9c9a0', subir: '#e6dcc4', descer: '#5d6b78', novo: '#e6dcc4', alargar: '#c3a586', tunel: '#c3a586', tapar: '#4a454c' }
const TINTA_DA_VIA = { rua: '#77777a', avenida: '#77777a', viaduto: '#a9a59b', trilho: '#8d8476', passarela: '#cfd6d4', rio: '#4c8aa0' }
/** Quanto a noite leva para cair, em milissegundos. */
const ANOITECE_EM = 420
/** A água anda a 30 quadros por segundo: mais que isso ninguém nota, e a página fica livre para o resto. */
const ESPERA_DA_AGUA = 33
/** Sem carro à vista, a tela olha de novo neste ritmo: parada de vez, ela nunca veria o próximo chegar. */
const ESPERA_PELO_CARRO = 250
/** Enchendo a cidade, o mapa mostra os bairros novos neste ritmo: a cada um, desenhar levava três vezes o tempo de construir. */
const RITMO_DA_OBRA = 700
/** A alça redonda da ilha: o raio que se vê e o que o dedo alcança, em pixels. */
const ALCA = { raio: 15, alcance: 22 }

export function criarTela({ canvas, mesa, conta, azulejos, jogadora, objetos, aoRiscar, aoMostrar }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)')
  const camera = { x: 0, y: 0, z: 6 }
  const alvo = { x: 0, y: 0, z: 6 }
  let tamanho = { L: 1, A: 1, dpr: 1 }
  let pedido = 0
  let ultimo = 0
  let vendo = 'mestre'
  /** Onde o mestre estava olhando antes de passar para a tela da jogadora. */
  let deOndeSaiu = null
  /** O mapa que está na tela. O da mesa pode já ser outro: a conta ainda não entregou a cena nova. */
  let mapa = { largura: mesa.estado.largura, altura: mesa.estado.altura }
  let naTela = null
  /** A troca de cena à espera da vez, e quantas vezes a vista mudou (resposta de outra vista não vale). */
  let pendente = null
  let mostrando = false
  /** Quando a última cena chegou e o relógio da seguinte, que durante a obra espera um pouco. */
  let mostrou = 0
  let proxima = 0
  let estadia = 0
  let mouse = null
  let arrasto = null
  /** O traço em andamento: `livre` acompanha o arrasto; senão, cada clique é uma quina. */
  let traco = null
  let espaco = false
  let previa = null
  const veu = criarVeuDaAgua(pedir)
  const tempestade = criarVeuDaTempestade()
  const telinhas = criarTelinhas(objetos)
  const desenharBarcos = criarBarcos(telinhas)
  const carros = criarCarrosNaTela(telinhas)
  /** De 0, dia, a 1, noite. */
  let escuro = 0
  let tintaDoEscuro = TINTA_DA_NOITE
  const girarMoinhos = criarMoinhosNaTela()
  let moinhos = null
  /** A ilha que ele arrasta pela alça: `{ id, dx, dy, cabe, soltou }`. Solta, o risco espera a cidade nova chegar. */
  let ilhaNaMao = null
  /** Onde o monumento da vez cabe, guardado enquanto o ponteiro não anda. */
  let encaixe = { estado: null, agora: '', lugar: null }
  let margens = { estado: null, de: new Map() }
  let rotas = []
  /** De que cidade são as rotas: a mesa já pode estar em outra enquanto a cena nova não chega. */
  let rotasDeHoje = false
  let relogioDaAgua = 0
  /** O clique que veio antes de a página saber onde a costa nova passa. */
  let toque = null

  new ResizeObserver(medir).observe(canvas)
  medir()
  ouvirOMouse()

  return { pedir, trocarCidade, trocarAgua: veu.trocar, trocarMoinhos: (novos) => { moinhos = novos }, trocarTempestade: tempestade.trocar, largarIlhaSolta, verComo, inteira, zoom, tecla, soltarTecla, largarTraco, deslocar, meio: () => ({ x: camera.x, y: camera.y }) }

  // -------------------------------------------------------------- câmera

  function medir() {
    const caixa = canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const primeira = tamanho.L === 1
    tamanho = { L: Math.max(1, caixa.width), A: Math.max(1, caixa.height), dpr }
    Object.assign(canvas, { width: Math.round(tamanho.L * dpr), height: Math.round(tamanho.A * dpr) })
    if (primeira) inteira(true)
    // Mudar o tamanho apaga o canvas: sem redesenhar já, a tela pisca.
    else {
      cancelAnimationFrame(pedido)
      quadro(performance.now())
    }
  }

  function zoomDaCidade() {
    return Math.min(tamanho.L / mapa.largura, Math.max(1, tamanho.A - BARRA) / mapa.altura)
  }
  function zoomMinimo() {
    return zoomDaCidade() * 0.7
  }

  function inteira(jaLa = false) {
    const z = zoomDaCidade() * 0.98
    if (vendo === 'jogadora') {
      if (jogadora.chegou()) Object.assign(alvo, jogadora.onde(performance.now()), { z: ZOOM_DELA })
    } else Object.assign(alvo, { x: mapa.largura / 2, y: mapa.altura / 2 + BARRA / 2 / z, z })
    if (jaLa) Object.assign(camera, alvo)
    pedir()
  }

  /** Aproxima mantendo o ponto do mapa debaixo do cursor (ou do meio da tela). */
  function zoom(vezes, px = tamanho.L / 2, py = tamanho.A / 2) {
    const z = entre(alvo.z * vezes, zoomMinimo(), ZOOM_MAXIMO)
    const [dx, dy] = [px - tamanho.L / 2, py - tamanho.A / 2]
    alvo.x += dx / alvo.z - dx / z
    alvo.y += dy / alvo.z - dy / z
    alvo.z = z
    segurar()
    pedir()
  }

  function deslocar(dx, dy) {
    alvo.x += dx / alvo.z
    alvo.y += dy / alvo.z
    segurar()
    pedir()
  }

  function segurar() {
    alvo.x = entre(alvo.x, 0, mapa.largura)
    alvo.y = entre(alvo.y, 0, mapa.altura)
  }

  function noMapa(px, py) {
    return [camera.x + (px - tamanho.L / 2) / camera.z, camera.y + (py - tamanho.A / 2) / camera.z]
  }

  // -------------------------------------------------------------- a cidade mudou

  function trocarCidade(efeito) {
    if (vendo !== 'mestre') return
    previa = null
    pendente = { efeito }
    clearTimeout(proxima)
    if (mostrando) return
    const falta = mesa.obra() === null ? 0 : mostrou + RITMO_DA_OBRA - performance.now()
    if (falta > 0) proxima = setTimeout(mostrar, falta)
    else mostrar()
  }

  /** Pede à conta a cena da cidade de agora. Uma por vez: gestos seguidos viram uma troca só. */
  function mostrar() {
    const { efeito } = pendente
    const minha = estadia
    const versao = azulejos.novaVersao()
    pendente = null
    // A onda da barragem se vê de longe: o mapa inteiro entra na tela antes dela.
    if (efeito && efeito.horas) inteira()
    mostrando = true
    const { estado } = mesa
    conta.mostrar(estado, { versao, semQuintal: mesa.obra() !== null, querCampo: Boolean(estado.agua) && !campoPronto(estado) }, ({ largura, altura, caixas, agua, erro, ...resto }) => {
      if (minha !== estadia) return
      mostrando = false
      mostrou = performance.now()
      if (erro) {
        mesa.dizer('Não deu para desenhar a cidade deste jeito. Ctrl+Z traz a de antes.', 'ruim')
        if (pendente) trocarCidade(pendente.efeito)
        return
      }
      if (agua && agua.campo) lembrarCampo(estado, agua.campo)
      veu.trocar(agua)
      // Vazio é que são as mesmas: na cidade cheia elas pesam, e quase nenhum gesto as muda.
      rotas = resto.rotas || rotas
      rotasDeHoje = resto.deHoje
      moinhos = resto.moinhos
      tempestade.trocar(resto.tempestade)
      if (ilhaNaMao && ilhaNaMao.soltou && estado === mesa.estado) ilhaNaMao = null
      mesa.passagens = resto.passagens || {}
      const outroMapa = !naTela || naTela.largura !== largura || naTela.altura !== altura
      const primeira = !naTela
      mapa = { largura, altura, borda: resto.borda }
      naTela = mapa
      if (outroMapa && !primeira) {
        azulejos.limpar(versao)
        inteira(true)
      }
      azulejos.trocarCena(mapa, outroMapa ? null : caixas, semMovimento.matches && efeito ? { ...efeito, dura: 0 } : efeito, versao)
      if (pendente) trocarCidade(pendente.efeito)
      aoMostrar()
      if (toque && estado === mesa.estado) {
        const p = toque
        toque = null
        tocar(p)
      }
      pedir()
    })
  }

  /** A página já sabe onde é mar nesta cidade? Fazer essa conta aqui travaria a tela. */
  function sabeDaAgua() {
    return !mesa.estado.agua || campoPronto(mesa.estado) !== null
  }

  function verComo(quem) {
    largarTraco()
    vendo = quem
    naTela = null
    estadia += 1
    pendente = null
    mostrando = false
    clearTimeout(proxima)
    azulejos.limpar()
    veu.trocar(null)
    tempestade.trocar(null, true)
    rotas = []
    moinhos = null
    ilhaNaMao = null
    conta.limpar()
    if (quem === 'jogadora') {
      deOndeSaiu = { ...alvo }
      jogadora.entrar(mesa.estado, (ficha) => {
        Object.assign(alvo, { x: ficha.x, y: ficha.y, z: ZOOM_DELA })
        Object.assign(camera, alvo)
        pedir()
      })
    } else {
      jogadora.irEmbora()
      Object.assign(alvo, deOndeSaiu)
      Object.assign(camera, deOndeSaiu)
      trocarCidade(null)
    }
    arrumarCursor()
    pedir()
  }

  // -------------------------------------------------------------- mouse

  function ouvirOMouse() {
    canvas.addEventListener('pointerdown', aoDescer)
    canvas.addEventListener('pointermove', aoMover)
    canvas.addEventListener('pointerup', aoSubir)
    canvas.addEventListener('pointercancel', () => { largarTraco(); arrasto = null })
    canvas.addEventListener('pointerleave', () => { mouse = null; pedir() })
    canvas.addEventListener('dblclick', aoClicarDuasVezes)
    // Trocou de janela com a tecla no fundo: o `keyup` nunca chega e a ficha andaria sozinha.
    window.addEventListener('blur', () => { espaco = false; jogadora.sair() })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      const passo = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      // A câmera dela não sai da ficha: a roda aproxima no meio, não no cursor.
      if (vendo === 'jogadora') zoom(Math.exp(-passo * PASSO_DA_RODA))
      else zoom(Math.exp(-passo * PASSO_DA_RODA), e.offsetX, e.offsetY)
    }, { passive: false })
  }

  /** As cidades de hoje têm via alta, plataforma e lote: o que está debaixo do ponto é outra conta. */
  function oQueHa(x, y) {
    const grande = grandeNoPonto(mesa.estado, x, y)
    if (grande) return grande
    return (mesa.estado.tema ? noPontoDeHoje : noPonto)(mesa.estado, x, y)
  }

  function riscando() {
    return vendo === 'mestre' && DE_RISCAR.includes(mesa.ferramenta)
  }

  function aoDescer(e) {
    if (arrasto) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    if (e.button === 0 && !espaco && naAlca(e.offsetX, e.offsetY)) {
      arrasto = { id: e.pointerId, x: e.offsetX, y: e.offsetY, ilha: true }
      ilhaNaMao = { id: mesa.escolhido.id, dx: 0, dy: 0, cabe: true, soltou: false }
      arrumarCursor()
      return
    }
    const mover = e.button !== 0 || espaco || !riscando()
    arrasto = { id: e.pointerId, x: e.offsetX, y: e.offsetY, mover, botao: e.button, andou: false }
    if (!mover && !traco) traco = { livre: true, pontos: [noMapa(e.offsetX, e.offsetY)] }
    arrumarCursor()
  }

  function aoMover(e) {
    mouse = { x: e.offsetX, y: e.offsetY }
    if (arrasto && arrasto.ilha) {
      if (arrasto.id === e.pointerId) Object.assign(ilhaNaMao, { dx: (e.offsetX - arrasto.x) / camera.z, dy: (e.offsetY - arrasto.y) / camera.z, cabe: null })
      pedir()
      return
    }
    if (!arrasto) arrumarCursor()
    if (arrasto && arrasto.id === e.pointerId) {
      if (!arrasto.andou && comprimento(e.offsetX - arrasto.x, e.offsetY - arrasto.y) > TREMOR) {
        arrasto.andou = true
        arrumarCursor()
      }
      if (arrasto.andou && arrasto.mover) {
        camera.x = alvo.x -= (e.offsetX - arrasto.x) / alvo.z
        camera.y = alvo.y -= (e.offsetY - arrasto.y) / alvo.z
        segurar()
        Object.assign(camera, { x: alvo.x, y: alvo.y })
        Object.assign(arrasto, { x: e.offsetX, y: e.offsetY })
      } else if (arrasto.andou && traco && traco.livre) {
        const p = noMapa(e.offsetX, e.offsetY)
        const u = traco.pontos[traco.pontos.length - 1]
        if (comprimento(p[0] - u[0], p[1] - u[1]) > 0.4) {
          traco.pontos.push(p)
          previa = null
        }
      }
    }
    if (traco && !traco.livre) previa = null
    pedir()
  }

  function aoSubir(e) {
    if (!arrasto || arrasto.id !== e.pointerId) return
    if (arrasto.ilha) {
      soltarIlha()
      return
    }
    const { mover, andou, botao } = arrasto
    arrasto = null
    arrumarCursor()
    const p = noMapa(e.offsetX, e.offsetY)
    if (mover) {
      if (!andou && botao === 0 && !espaco) tocar(p)
      return
    }
    if (traco.livre && (andou || umCliqueBasta())) terminarTraco()
    else if (traco.livre) {
      traco.livre = false
      previa = null
      aoRiscar(traco)
    } else {
      // O segundo clique do duplo cai no mesmo lugar: não é quina nova.
      const u = traco.pontos[traco.pontos.length - 1]
      if (fechaNoComeco(p)) terminarTraco(true)
      else if (comprimento(p[0] - u[0], p[1] - u[1]) * camera.z > TREMOR) traco.pontos.push(p)
      previa = null
      if (traco) aoRiscar(traco)
    }
    pedir()
  }

  /** Onde a alça da ilha ou do monumento escolhido está na tela, ou `null`. */
  function alcaDaIlha() {
    const e = mesa.escolhido
    if (vendo !== 'mestre' || !e || !['ilha', 'monumento'].includes(e.tipo) || mesa.ferramenta !== 'mover' || outroMapaNaMesa()) return null
    const terras = e.tipo === 'ilha' && terrasDoEstado(mesa.estado)
    const ilha = e.tipo === 'monumento' ? mesa.estado.monumentos.find((m) => m.id === e.id) : terras && terras.ilhas.get(e.id)
    return ilha ? [(ilha.x - camera.x) * camera.z + tamanho.L / 2, (ilha.y - camera.y) * camera.z + tamanho.A / 2] : null
  }
  function naAlca(x, y) {
    const alca = alcaDaIlha()
    return alca !== null && comprimento(x - alca[0], y - alca[1]) < ALCA.alcance
  }
  function soltarIlha() {
    const { id, dx, dy } = ilhaNaMao
    arrasto = null
    if (comprimento(dx, dy) * camera.z <= TREMOR) ilhaNaMao = null
    else {
      ilhaNaMao.soltou = true
      mesa.mudar(mesa.escolhido.tipo, id, { dx, dy })
    }
    arrumarCursor()
    pedir()
  }
  /** A conta respondeu que ali ela não cabe: o risco sai. */
  function largarIlhaSolta() {
    if (ilhaNaMao && ilhaNaMao.soltou) ilhaNaMao = null
  }
  /** A margem de uma ilha para riscar por cima do mapa: varre a ilha inteira, por isso fica guardada enquanto a cidade não muda. */
  function margemDaIlha(id) {
    if (margens.estado !== mesa.estado) margens = { estado: mesa.estado, de: new Map() }
    if (!margens.de.has(id)) {
      const riscos = contornoDaIlha(mesa.estado, id)
      if (!riscos.length) return riscos
      margens.de.set(id, riscos)
    }
    return margens.de.get(id)
  }

  /** O pincel deixa uma mancha e o farol nasce onde ele clicou; o resto precisa de um traço. */
  function umCliqueBasta() {
    return (mesa.ferramenta === 'agua' && mesa.aguaNova().jeito === 'pincel') || umPonto() || (mesa.ferramenta === 'terreno' && !['puxar', 'tunel', 'novo'].includes(mesa.terrenoNovo().faz))
  }
  /** A largura do pincel que está na mão, ou `null`. */
  function pincelNaMao() {
    if (mesa.ferramenta === 'agua') return mesa.aguaNova().jeito === 'pincel' ? mesa.aguaNova().tamanho : null
    if (mesa.ferramenta !== 'terreno') return null
    const { faz, tamanho: largo } = mesa.terrenoNovo()
    return TEM_PINCEL[faz] ? largo : null
  }
  /** Água por contorno ou andar novo: o traço dá a volta e se fecha. */
  function pedeContorno() {
    return (mesa.ferramenta === 'agua' && mesa.aguaNova().jeito === 'contorno') || (mesa.ferramenta === 'terreno' && !TEM_PINCEL[mesa.terrenoNovo().faz])
  }
  function eOFarol() {
    return mesa.ferramenta === 'cais' && mesa.novo.cais.feitio === 'farol'
  }
  /** O farol e o monumento nascem onde ele clicou: não há traço para mostrar. */
  function umPonto() {
    return eOFarol() || mesa.ferramenta === 'monumento'
  }
  /** Onde o monumento vai parar. A conta do chão só se refaz quando o ponteiro anda ou a cidade muda. */
  function lugarDoMonumento(chave, achar) {
    if (!sabeDaAgua()) return undefined
    const agora = `${chave}|${Math.round(mouse ? mouse.x : 0)}|${Math.round(mouse ? mouse.y : 0)}|${camera.z}`
    if (encaixe.estado !== mesa.estado || encaixe.agora !== agora) encaixe = { estado: mesa.estado, agora, lugar: achar() }
    return encaixe.lugar
  }

  function aoClicarDuasVezes(e) {
    if (traco) {
      terminarTraco()
      return
    }
    if (vendo !== 'mestre' || mesa.ferramenta !== 'mover' || !sabeDaAgua()) return
    const coisa = oQueHa(...noMapa(e.offsetX, e.offsetY))
    if (coisa && coisa.tipo === 'casa') mesa.abrir(coisa.id, !estaAberta(mesa.estado.casas.find((c) => lugarDaCasa(c).n === coisa.id)))
  }

  function tocar([x, y]) {
    if (vendo === 'jogadora') jogadora.tocar(x, y)
    else if (!sabeDaAgua()) toque = [x, y]
    // Com a chave ligada no cartão da muralha, cada clique nela põe ou tira uma arma.
    else if (mesa.armando && mesa.ferramenta === 'mover' && mesa.escolhido?.tipo === 'muralha') mesa.mudar('muralha', mesa.escolhido.id, { arma: [x, y] })
    else if (mesa.ferramenta === 'apagar') {
      const coisa = oQueHa(x, y)
      if (!coisa) mesa.dizer('Não há nada para apagar aqui.')
      // Um bairro inteiro nunca some num clique solto: o botão dele fica no cartão.
      else if (coisa.tipo === 'bairro') mesa.dizer(`Clique ${mesa.estado.tema ? 'numa construção ou numa via' : 'numa casa, numa rua ou na muralha'}. Para apagar o bairro inteiro, escolha o bairro com Mover.`)
      else if (coisa.tipo === 'ilha') mesa.dizer('Clique numa casa, numa rua ou na muralha. Para apagar a ilha inteira, escolha a ilha com Mover.')
      else mesa.apagar(coisa, { x, y })
    } else mesa.escolher(oQueHa(x, y))
  }

  function fechaNoComeco(p) {
    const fecha = { bairro: true, muralha: true, agua: mesa.aguaNova().jeito === 'contorno', terreno: pedeContorno() }[mesa.ferramenta]
    return (fecha && traco.pontos.length > 2 && comprimento(p[0] - traco.pontos[0][0], p[1] - traco.pontos[0][1]) * camera.z < 12)
  }

  function terminarTraco(fechar = false) {
    const pontos = fechar ? [...traco.pontos, traco.pontos[0]] : traco.pontos
    const fim = pontos[pontos.length - 1]
    traco = null
    previa = null
    aoRiscar(null)
    // A onda sai de onde ele acabou de soltar.
    const onde = { x: fim[0], y: fim[1] }
    if (mesa.ferramenta === 'bairro') mesa.porBairro(pontos, onde)
    else if (mesa.ferramenta === 'rua') mesa.porRua(pontos, onde)
    else if (mesa.ferramenta === 'agua') mesa.porAgua(pontos, onde)
    else if (mesa.ferramenta === 'terreno') mesa.porTerreno(pontos, onde)
    else if (mesa.ferramenta === 'monumento') mesa.porMonumento(...fim)
    else if (eOFarol()) mesa.porMarco('farol', ...fim)
    else if (mesa.ferramenta === 'cais') mesa.porCais(pontos, onde)
    else mesa.porMuralha(pontos, onde)
    pedir()
  }

  function largarTraco() {
    if (ilhaNaMao && !ilhaNaMao.soltou) {
      ilhaNaMao = null
      arrasto = null
      arrumarCursor()
      pedir()
      return true
    }
    if (!traco) return false
    traco = null
    previa = null
    aoRiscar(null)
    pedir()
    return true
  }

  // -------------------------------------------------------------- teclado (só com o mapa em foco)

  function tecla(e) {
    if (e.key === ' ') {
      espaco = true
      arrumarCursor()
      return true
    }
    if (traco && e.key === 'Enter') {
      if (traco.pontos.length > 1) terminarTraco()
      return true
    }
    if (traco && e.key === 'Backspace') {
      if (traco.pontos.length > 1) traco.pontos.pop()
      else largarTraco()
      previa = null
      pedir()
      return true
    }
    if (vendo === 'jogadora') return jogadora.tecla(e.key, true)
    const rumo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (rumo) deslocar(rumo[0] * 90, rumo[1] * 90)
    return Boolean(rumo)
  }

  function soltarTecla(e) {
    if (e.key === ' ') {
      espaco = false
      arrumarCursor()
    }
    if (vendo === 'jogadora') jogadora.tecla(e.key, false)
  }

  function arrumarCursor() {
    const mao = arrasto && (arrasto.ilha || (arrasto.mover && arrasto.andou)) ? 'grabbing' : espaco ? 'grab' : mouse && naAlca(mouse.x, mouse.y) ? 'move' : null
    canvas.style.cursor = mao || (vendo === 'jogadora' ? 'pointer' : riscando() ? 'crosshair' : mesa.ferramenta === 'apagar' ? 'pointer' : 'grab')
  }

  // -------------------------------------------------------------- o quadro

  function pedir() {
    if (!pedido) pedido = requestAnimationFrame(quadro)
  }

  function quadro(agora) {
    pedido = 0
    const dt = Math.min(60, agora - ultimo || 16)
    ultimo = agora
    let mexendo = false
    const vazia = vendo === 'jogadora' && !jogadora.chegou()
    if (vendo === 'jogadora' && !vazia) {
      const andando = jogadora.quadro(agora)
      const p = jogadora.onde(agora)
      if (andando) Object.assign(alvo, { x: p.x, y: p.y })
      mexendo = andando
    }
    // A câmera persegue o alvo: a roda de várias voltas seguidas vira um movimento só.
    const k = semMovimento.matches ? 1 : 1 - Math.exp(-dt / 48)
    for (const eixo of ['x', 'y', 'z']) {
      const falta = alvo[eixo] - camera[eixo]
      if (Math.abs(falta) * (eixo === 'z' ? 200 / camera.z : camera.z) < 0.3) camera[eixo] = alvo[eixo]
      else {
        camera[eixo] += falta * k
        mexendo = true
      }
    }
    const { L, A, dpr } = tamanho
    const escala = camera.z * dpr
    const vista = { x: camera.x - (L * dpr) / 2 / escala, y: camera.y - (A * dpr) / 2 / escala, escala }
    ctx.fillStyle = '#0c0c0e'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Trocando de vista a tela fica escura: nada da cidade do mestre pode aparecer na dela.
    const { prontos } = vazia ? { prontos: false } : azulejos.desenhar(ctx, vista)
    if (mapa.borda && vendo !== 'jogadora') perderDeVista(vista)
    let espera = vazia ? 0 : (rotasDeHoje ? moverOTransito : moverAAgua)(vista, agora / 1000)
    const troveja = !vazia && tempestade.viva()
    if (troveja) {
      tempestade.desenhar(ctx, vista, mapa, agora / 1000, semMovimento.matches)
      if (!semMovimento.matches) espera = ESPERA_DA_AGUA
    }
    if (cairANoite(dt)) mexendo = true
    if (!vazia && escuro > 0) {
      azulejos.anoitecer(ctx, vista, escuro, mesa.estado.luz ?? 0, tintaDoEscuro)
      carros.acender(ctx, vista, mapa, azulejos.cobrir, escuro * (mesa.estado.luz ?? 0))
    }
    if (troveja && tempestade.viva() && !semMovimento.matches) tempestade.faiscar(ctx, vista, mapa, agora / 1000)
    if (vazia) ctx.fillRect(0, 0, canvas.width, canvas.height)
    else if (vendo === 'jogadora') jogadora.desenhar(ctx, vista, agora)
    else if (mesa.planta) desenharPlanta(ctx, vista, mapa, mesa.planta)
    else if (!outroMapaNaMesa()) riscos(vista)
    canvas.toggleAttribute('data-pronto', prontos && !mexendo && !azulejos.ondaViva() && !mostrando && !pendente)
    if (mexendo || azulejos.ondaViva()) pedir()
    else if (espera) {
      clearTimeout(relogioDaAgua)
      relogioDaAgua = setTimeout(pedir, Math.max(0, espera - (performance.now() - agora)))
    }
  }

  /** O fim da paisagem: a areia vai para o escuro em vez de acabar numa beirada. */
  function perderDeVista(vista) {
    const [x, y, w, h] = paisagemNaTela(mapa, vista)
    const some = mapa.borda * 0.6 * vista.escala
    const { width: L, height: A } = canvas
    // Cada lado pinta só a faixa dele: quatro pinceladas da tela inteira pesavam em todo quadro de quem arrasta.
    for (const [de, ate, visivel, faixa] of [
      [[x, 0], [x + some, 0], x + some > 0, [0, 0, x + some, A]], [[x + w, 0], [x + w - some, 0], x + w - some < L, [x + w - some, 0, L - x - w + some, A]],
      [[0, y], [0, y + some], y + some > 0, [0, 0, L, y + some]], [[0, y + h], [0, y + h - some], y + h - some < A, [0, y + h - some, L, A - y - h + some]],
    ]) {
      if (!visivel) continue
      const g = ctx.createLinearGradient(...de, ...ate)
      for (const [p, a] of [[0, 1], [0.35, 0.62], [0.7, 0.18], [1, 0]]) g.addColorStop(p, `rgba(12, 12, 14, ${a})`)
      ctx.fillStyle = g
      ctx.fillRect(...faixa)
    }
  }

  /** As ondas e os barcos por cima dos azulejos; devolve quanto esperar pelo quadro seguinte (0: nada se mexe). Sem movimento, os barcos param onde estão. */
  function moverAAgua(vista, segundo) {
    const parado = semMovimento.matches
    const t = parado ? 0 : segundo
    // Enquanto a onda da barragem corre, o véu já é o da cidade alagada: ondularia rua ainda seca.
    const ondas = !parado && !azulejos.alagando() && veu.aVista(vista, canvas, tamanho.dpr)
    if (ondas) veu.desenhar(ctx, vista, tamanho.dpr, t, mapa, azulejos.cobrir)
    const barcos = desenharBarcos(ctx, vista, vendo === 'jogadora' ? jogadora.barcos(t) : rotas.map((rota) => ({ peca: rota.peca, ...naRota(rota, t) })))
    const giram = girarMoinhos(ctx, vista, moinhos, parado ? null : segundo)
    return !parado && (ondas || barcos || giram) ? ESPERA_DA_AGUA : 0
  }

  function moverOTransito(vista, segundo) {
    const parado = semMovimento.matches
    const t = parado ? 0 : segundo
    const dela = vendo === 'jogadora'
    const { x, y, escala } = vista
    const andam = carros.desenhar(ctx, vista, mapa, dela ? jogadora.barcos(t) : carrosNaJanela(rotas, t, [x, y, x + canvas.width / escala, y + canvas.height / escala]), azulejos.cobrir)
    if (parado || andam === null || !(dela || rotas.length)) return 0
    return andam ? ESPERA_DA_AGUA : ESPERA_PELO_CARRO
  }

  /** Um passo do dia para a noite, ou de volta; devolve se ainda falta. */
  function cairANoite(dt) {
    const { noite, hora, relevo } = mesa.estado
    const alvoDaNoite = noite || hora ? 1 : 0
    const alvoDaTinta = !alvoDaNoite ? tintaDoEscuro : TINTAS_DA_HORA[hora] || (relevo ? TINTA_DA_CAVERNA : TINTA_DA_NOITE)
    // De dia a tinta nova entra sem aparecer; já escuro, ela caminha: do fim de tarde para a noite não há salto.
    if (escuro === 0) tintaDoEscuro = alvoDaTinta
    if (escuro === alvoDaNoite && tintaDoEscuro.every((v, k) => v === alvoDaTinta[k])) return false
    const passo = semMovimento.matches ? 1 : dt / ANOITECE_EM
    escuro = alvoDaNoite ? Math.min(1, escuro + passo) : Math.max(0, escuro - passo)
    tintaDoEscuro = tintaDoEscuro.map((v, k) => (v < alvoDaTinta[k] ? Math.min(alvoDaTinta[k], v + passo * 255) : Math.max(alvoDaTinta[k], v - passo * 255)))
    return true
  }

  /** A mesa já tem outra cidade e a tela ainda mostra a de antes: riscar por cima apontaria para o lugar errado. */
  function outroMapaNaMesa() {
    return mapa.largura !== mesa.estado.largura || mapa.altura !== mesa.estado.altura
  }

  // -------------------------------------------------------------- por cima do mapa do mestre

  function riscos({ x, y, escala }) {
    const { dpr } = tamanho
    const caminho = (p, fecha) => {
      ctx.beginPath()
      for (const [a, b] of p) ctx.lineTo((a - x) * escala, (b - y) * escala)
      if (fecha) ctx.closePath()
    }
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' })
    /** Risco claro com beira escura: aparece em cima de telha, grama e pedra. */
    const riscar = (cor, grossura) => {
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)'
      ctx.lineWidth = (grossura + 2) * dpr
      ctx.stroke()
      ctx.strokeStyle = cor
      ctx.lineWidth = grossura * dpr
      ctx.stroke()
    }
    const roda = (cx, cy, raio) => {
      ctx.beginPath()
      ctx.arc((cx - x) * escala, (cy - y) * escala, raio * escala, 0, Math.PI * 2)
    }
    const linhasDoMuro = (m) => (mesa.estado.agua ? tracosDaMuralha(mesa.estado, m) : [m.fechada ? [...m.p, m.p[0]] : m.p])
    const contornar = (coisa, cor, grossura = 2) => {
      if (coisa.tipo === 'ilha') {
        ctx.beginPath()
        for (const [a, b] of margemDaIlha(coisa.id)) {
          ctx.moveTo((a[0] - x) * escala, (a[1] - y) * escala)
          ctx.lineTo((b[0] - x) * escala, (b[1] - y) * escala)
        }
        riscar(cor, grossura)
        return
      }
      if (coisa.tipo === 'grande') {
        const linha = contornoDaGrande(mesa.estado, coisa.id)
        if (linha) caminho(linha, true)
        if (linha) riscar(cor, grossura)
        return
      }
      const lista = { casa: mesa.estado.casas, rua: mesa.estado.ruas, muralha: mesa.estado.muralhas, bairro: mesa.estado.bairros, marco: mesa.estado.marcos, elevada: mesa.estado.elevadas, rio: mesa.estado.aguas, monumento: mesa.estado.monumentos, aqueduto: mesa.estado.aquedutos }[coisa.tipo] || []
      const v = lista.find((c) => (coisa.tipo === 'casa' ? lugarDaCasa(c).n : c.id) === coisa.id)
      if (!v) return
      if (coisa.tipo === 'casa') {
        caminho(contornoDaCasa(mesa.estado, v, 0.12), true)
        riscar(cor, grossura)
      } else if (coisa.tipo === 'bairro') {
        caminho(v.contorno, true)
        ctx.setLineDash([9 * dpr, 7 * dpr])
        riscar(cor, grossura)
        ctx.setLineDash([])
      } else if (coisa.tipo === 'monumento') {
        caminho(cantosDoMonumento(v), true)
        riscar(cor, grossura)
      } else if (coisa.tipo === 'marco') {
        roda(v.x, v.y, raioDoMarco(v))
        riscar(cor, grossura)
      } else {
        // O traço dele pode ter saído do mapa; o contorno acaba na moldura, como a muralha pintada.
        ctx.save()
        ctx.beginPath()
        ctx.rect(-x * escala, -y * escala, mesa.estado.largura * escala, mesa.estado.altura * escala)
        ctx.clip()
        for (const linha of coisa.tipo === 'muralha' ? linhasDoMuro(v) : [coisa.tipo === 'aqueduto' ? v.p : (mesa.estado.tema ? linhaDaVia : linhaDaRua)(v)]) {
          for (const lado of [1, -1]) {
            caminho(paralela(linha, (lado * v.largura) / 2), false)
            riscar(cor, grossura)
          }
        }
        ctx.restore()
      }
    }
    const sabe = sabeDaAgua()
    if (mesa.escolhido && (sabe || mesa.escolhido.tipo !== 'muralha')) contornar(mesa.escolhido, LATAO)
    if (mesa.escolhido?.tipo === 'monumento') riscarMonumentoNaMao(caminho, riscar)
    else riscarIlhaNaMao(contornar, escala)
    riscarAlca()
    if (mouse && vendo === 'mestre' && mesa.ferramenta === 'monumento') {
      const { tipo } = mesa.novoDaqui().monumento
      const [mx, my] = noMapa(mouse.x, mouse.y)
      // Em cima do que acabou de nascer não há contorno: o vermelho ali diria que o clique que deu certo não coube.
      const acabouDeNascer = mesa.escolhido?.tipo === 'monumento' && sabe && oQueHa(mx, my)?.id === mesa.escolhido.id
      const lugar = acabouDeNascer ? undefined : lugarDoMonumento(tipo, () => encaixar(mesa.estado, tipo, mx, my))
      if (lugar !== undefined) {
        caminho(cantosDoMonumento(lugar || { ...MONUMENTOS[tipo], x: mx, y: my, giro: 0 }), true)
        riscar(lugar ? LATAO : BRASA, 2)
      }
    }
    // O tamanho do que vai sair do pincel, ou do farol, antes do clique.
    if (mouse && !traco && (eOFarol() || pincelNaMao())) {
      roda(...noMapa(mouse.x, mouse.y), eOFarol() ? TAMANHO_DO_MARCO.farol : pincelNaMao() / 2)
      riscar(LATAO, 1.5)
    }
    if (mouse && !arrasto && !traco && sabe && (mesa.ferramenta === 'mover' || mesa.ferramenta === 'apagar')) {
      const coisa = oQueHa(...noMapa(mouse.x, mouse.y))
      if (coisa && !['bairro', 'agua', 'ilha'].includes(coisa.tipo)) contornar(coisa, mesa.ferramenta === 'apagar' ? BRASA : 'rgba(255, 250, 238, 0.85)', 1.5)
    }
    if (traco) riscarTraco({ caminho, riscar, x, y, escala })
  }

  /** No arrasto, o contorno do monumento já no lugar onde ele vai parar; vermelho, debaixo do ponteiro, onde não cabe. */
  function riscarMonumentoNaMao(caminho, riscar) {
    const m = ilhaNaMao && mesa.estado.monumentos.find((v) => v.id === ilhaNaMao.id)
    if (!m) return
    const { id, dx, dy } = ilhaNaMao
    const lugar = lugarDoMonumento(`na mão ${id}`, () => ondeCabe(mesa.estado, id, { dx, dy }))
    ilhaNaMao.cabe = lugar !== null
    caminho(cantosDoMonumento(lugar || { ...m, x: m.x + dx, y: m.y + dy }), true)
    ctx.fillStyle = lugar === null ? 'rgba(240, 137, 127, 0.2)' : 'rgba(243, 186, 102, 0.2)'
    ctx.fill()
    riscar(lugar === null ? BRASA : LATAO, 2.5)
  }

  /** No arrasto, a margem da ilha no lugar para onde vai: vermelha onde não cabe. */
  function riscarIlhaNaMao(contornar, escala) {
    if (ilhaNaMao) {
      const { id, dx, dy } = ilhaNaMao
      ilhaNaMao.cabe ??= ilhaCabe(mesa.estado, id, { dx, dy })
      ctx.save()
      ctx.translate(dx * escala, dy * escala)
      contornar({ tipo: 'ilha', id }, ilhaNaMao.cabe ? LATAO : BRASA, 2.5)
      ctx.restore()
    }
  }

  /** A alça redonda no meio do que está escolhido. */
  function riscarAlca() {
    const { dpr } = tamanho
    const alca = alcaDaIlha()
    if (!alca) return
    const { dx, dy, cabe } = ilhaNaMao || { dx: 0, dy: 0, cabe: true }
    const [px, py] = [(alca[0] + dx * camera.z) * dpr, (alca[1] + dy * camera.z) * dpr]
    ctx.beginPath()
    ctx.arc(px, py, ALCA.raio * dpr, 0, Math.PI * 2)
    ctx.fillStyle = cabe === false ? BRASA : LATAO
    ctx.fill()
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.8)'
    ctx.lineWidth = 1.5 * dpr
    ctx.stroke()
    // As quatro setas de quem se arrasta para qualquer lado.
    const [haste, ponta] = [8 * dpr, 3 * dpr]
    ctx.beginPath()
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [fx, fy] = [px + a * haste, py + b * haste]
      ctx.moveTo(px, py)
      ctx.lineTo(fx, fy)
      ctx.moveTo(fx - a * ponta + b * ponta, fy - b * ponta + a * ponta)
      ctx.lineTo(fx, fy)
      ctx.lineTo(fx - a * ponta - b * ponta, fy - b * ponta - a * ponta)
    }
    ctx.lineWidth = 1.8 * dpr
    ctx.stroke()
  }

  function riscarTraco({ caminho, riscar, x, y, escala }) {
    const { dpr } = tamanho
    const tipo = mesa.ferramenta
    if (!previa) previa = preverTraco(tipo)
    const { linha, saem } = previa
    // As casas do caminho desbotam: é o que ele vai perder se soltar agora.
    ctx.fillStyle = 'rgba(236, 228, 206, 0.62)'
    for (const c of saem) {
      caminho(contornoDaCasa(mesa.estado, c), true)
      ctx.fill()
    }
    const contorna = pedeContorno()
    const pincel = pincelNaMao()
    const tinta = tipo === 'terreno' ? TINTA_DO_TERRENO[mesa.terrenoNovo().faz] : tipo === 'agua' ? tintaDaAgua() : null
    if (tipo === 'bairro' || contorna) {
      caminho(linha, true)
      if (contorna) {
        ctx.globalAlpha = 0.45
        ctx.fillStyle = tinta
      } else ctx.fillStyle = 'rgba(243, 186, 102, 0.16)'
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.setLineDash([9 * dpr, 7 * dpr])
      riscar(LATAO, 2)
      ctx.setLineDash([])
    } else if (pincel) {
      // Um clique só já é uma mancha: a linha de um ponto precisa de comprimento para a tinta sair.
      caminho(linha.length > 1 ? linha : [linha[0], [linha[0][0] + 0.01, linha[0][1]]], false)
      ctx.globalAlpha = 0.6
      ctx.strokeStyle = tinta
      ctx.lineWidth = pincel * escala
      ctx.stroke()
      ctx.globalAlpha = 1
    } else if (!umPonto()) {
      const largura = larguraDoTraco(tipo)
      caminho(linha, false)
      ctx.strokeStyle = 'rgba(12, 10, 8, 0.5)'
      ctx.lineWidth = largura * escala + 3 * dpr
      ctx.stroke()
      ctx.strokeStyle = tipo === 'rua' && mesa.estado.tema ? TINTA_DA_VIA[mesa.viaNova()] : tipo === 'rua' ? TINTA_DO_CHAO[mesa.novoDaqui().rua.chao] : tipo === 'cais' ? TINTA_DO_CHAO[FEITIOS[mesa.novo.cais.feitio].chao] : '#b9b3a6'
      ctx.lineWidth = largura * escala
      ctx.stroke()
    }
    if (!traco.livre || tipo === 'bairro' || tipo === 'muralha' || contorna) {
      const cabeca = traco.pontos[0]
      const fecha = mouse && fechaNoComeco(noMapa(mouse.x, mouse.y))
      for (const p of traco.livre ? [cabeca] : traco.pontos) {
        ctx.beginPath()
        ctx.arc((p[0] - x) * escala, (p[1] - y) * escala, (p === cabeca && fecha ? 8 : 4) * dpr, 0, Math.PI * 2)
        ctx.fillStyle = LATAO
        ctx.fill()
        ctx.strokeStyle = 'rgba(12, 10, 8, 0.8)'
        ctx.lineWidth = 1.5 * dpr
        ctx.stroke()
      }
    }
  }

  function tintaDaAgua() {
    if (mesa.aguaNova().faz === 'terra') return TERRA
    return `rgb(${CORES_DA_AGUA.find((c) => c.id === (mesa.estado.agua || AGUA_DA_CAPITAL).cor).tom})`
  }
  function larguraDoTraco(tipo) {
    if (mesa.estado.tema) return tipo === 'rua' ? CLASSES[mesa.viaNova()].largura : 1.6
    return tipo === 'cais' ? FEITIOS[mesa.novo.cais.feitio].largura : tipo === 'rua' ? larguraDaVia(mesa.novoDaqui().rua) : mesa.novo[tipo].largura
  }

  /** O traço como vai ficar (a mesma conta do gesto) e as casas no caminho dele. */
  function preverTraco(tipo) {
    const pontos = traco.livre || !mouse ? traco.pontos : [...traco.pontos, noMapa(mouse.x, mouse.y)]
    if (tipo === 'bairro' && mesa.estado.tema) return { linha: pontos, saem: pontos.length > 2 ? lotesNoContorno(mesa.estado, pontos, mesa.novo.hoje[mesa.estado.tema].bairro.nivel) : [] }
    if (tipo === 'bairro' || umPonto()) return { linha: pontos, saem: [] }
    if (tipo === 'agua') return preverMancha(pontos, pincelNaMao(), mesa.aguaNova().faz === 'agua')
    // O chão que muda de andar leva as casas dele; abrir a rocha só tira a fachada que estava nela.
    if (tipo === 'terreno') return preverMancha(pontos, pincelNaMao(), true)
    // A avenida sai reta de ponta a ponta, e o aqueduto, em lances retos.
    const via = tipo === 'rua' && mesa.estado.monumentos ? mesa.novoDaqui().rua.via : null
    const enxuto = via === 'avenida' && pontos.length > 1 ? [pontos[0], pontos[pontos.length - 1]] : enxugar(pontos, via === 'aqueduto' ? 2.5 : tipo === 'rua' ? 0.6 : 1.5)
    const linha = tipo === 'rua' && (!via || via === 'rua') && enxuto.length > 1 ? curva(enxuto) : enxuto
    const saem = linha.length > 1 && medirLinha(linha).total > 1 ? mesa.estado.tema ? lotesNoCaminho(mesa.estado, linha, tipo, { via: mesa.viaNova() }) : casasNoCaminho(mesa.estado, linha, larguraDoTraco(tipo), tipo === 'muralha') : []
    return { linha, saem }
  }

  /** As casas que a mancha vai levar: as de dentro do pincel ou do contorno. */
  function preverMancha(pontos, largura, leva) {
    const enxuto = enxugar(pontos, 0.5)
    if (largura) {
      const linha = enxuto.length > 1 ? curva(enxuto, 1) : enxuto
      return { linha, saem: leva && linha.length > 1 ? casasNoCaminho(mesa.estado, linha, largura) : [] }
    }
    if (!leva || pontos.length < 3) return { linha: pontos, saem: [] }
    const [x0, y0, x1, y1] = caixaDosPontos(enxuto)
    return { linha: pontos, saem: mesa.estado.casas.filter((c) => {
      const { x, y } = lugarDaCasa(c)
      return x > x0 && x < x1 && y > y0 && y < y1 && dentroDoContorno(enxuto, x, y)
    }) }
  }
}

/** A linha deslocada para o lado: as duas beiras de uma rua ou de um muro. */
function paralela(linha, d) {
  return linha.map((p, i) => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(linha.length - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]
  })
}
