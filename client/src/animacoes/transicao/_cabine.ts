import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, ThreeModule } from '../../transicoes/tipos'
import { corLinear, descartarCena, semente, tela, texturaDeHalo, texturaDeMadeira, texturaDeReboco, uvDoMundo, type ParadaDoHalo } from '../../transicoes/texturas'
import { ALTURA_DO_VAO, ALTURA_DO_X, ANDAR, ELOS, ESPESSURA_DA_LAJE, GIRO_DO_PONTEIRO, LARGURA_DO_VAO, NIVEIS, PASSO_DOBRADA, PASSO_FECHADA, X_DA_DOBRA, Z_DA_GRADE, Z_DO_OLHO, alturaDaCabine, anguloDoPonteiro, fadeDaCabine, gradeFechada, luzDaLampada, poseDaCabine, type Sentido } from './_roteiroDaCabine'
import { somDaCabine } from './_somDaCabine'

/*
 * CABINE (pacote de animações): a CENA three.js da cabine subindo ou descendo um andar. O roteiro (funções
 * puras do tempo) está em `_roteiroDaCabine.ts` e o som em `_somDaCabine.ts`; aqui só a montagem e o quadro.
 * O "_" no nome diz ao script do pacote que estes arquivos são auxiliares.
 */

// ---------------------------------------------------------------------------
// Texturas (canvas em sRGB) e cores
// ---------------------------------------------------------------------------

function grao(g: CanvasRenderingContext2D, largura: number, altura: number, rnd: () => number, quantos: number, forca: number) {
  for (let i = 0; i < quantos; i++) {
    const claro = rnd() < 0.5
    g.fillStyle = claro ? `rgba(255, 240, 220, ${forca * rnd()})` : `rgba(10, 6, 4, ${forca * 1.6 * rnd()})`
    g.fillRect(Math.floor(rnd() * largura), Math.floor(rnd() * altura), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2))
  }
}

/** Tijolo velho do poço: 1 m x 2 m por ladrilho, tijolos de 25 x 6,25 cm, fuligem escorrida. Repete sem emenda. */
function texturaDeTijolo(THREE: ThreeModule): Three.CanvasTexture {
  const largura = 512
  const altura = 1024
  const [canvas, g] = tela(largura, altura)
  const rnd = semente(3407)
  g.fillStyle = '#3a312b'
  g.fillRect(0, 0, largura, altura)
  const tijolo = 128
  const fiada = 32
  const junta = 5
  for (let linha = 0; linha < altura / fiada; linha++) {
    const desloca = linha % 2 ? tijolo / 2 : 0
    for (let coluna = 0; coluna < largura / tijolo; coluna++) {
      const queimado = rnd() < 0.14 ? 0.68 : 1
      const tom = (0.8 + rnd() * 0.28) * queimado
      g.fillStyle = `rgb(${Math.round(108 * tom)}, ${Math.round(76 * tom)}, ${Math.round(63 * tom)})`
      const x = coluna * tijolo + desloca
      const y = linha * fiada
      for (const dx of [0, -largura]) g.fillRect(x + dx + junta / 2, y + junta / 2, tijolo - junta, fiada - junta)
    }
  }
  grao(g, largura, altura, rnd, 9000, 0.16)
  // Fuligem e umidade escorrendo de cima (em faixas verticais que repetem sem emenda).
  for (let i = 0; i < 26; i++) {
    const x = rnd() * largura
    const largo = 8 + rnd() * 46
    const y = rnd() * altura
    const comprido = 160 + rnd() * 520
    const alfa = 0.06 + rnd() * 0.14
    for (const dy of [0, -altura]) {
      for (const dx of [0, -largura, largura]) {
        const grad = g.createLinearGradient(0, y + dy, 0, y + dy + comprido)
        grad.addColorStop(0, `rgba(14, 10, 8, ${alfa})`)
        grad.addColorStop(1, 'rgba(14, 10, 8, 0)')
        g.fillStyle = grad
        g.fillRect(x + dx - largo / 2, y + dy, largo, comprido)
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

/** Concreto da laje e da verga: 1 m x 0,5 m, cinza morno com grão e manchas. */
function texturaDeConcreto(THREE: ThreeModule): Three.CanvasTexture {
  const [canvas, g] = tela(256, 128)
  const rnd = semente(911)
  g.fillStyle = '#5e5a54'
  g.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 18; i++) {
    const x = rnd() * 256
    const y = rnd() * 128
    const r = 10 + rnd() * 40
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, `rgba(30, 26, 22, ${0.08 + rnd() * 0.14})`)
    grad.addColorStop(1, 'rgba(30, 26, 22, 0)')
    g.fillStyle = grad
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  grao(g, 256, 128, rnd, 3200, 0.2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Ladrilho do corredor: 1 m x 1 m, 4 x 4 peças em xadrez gasto. */
function texturaDeLadrilho(THREE: ThreeModule, claro: string, escuro: string, seed: number): Three.CanvasTexture {
  const [canvas, g] = tela(256, 256)
  const rnd = semente(seed)
  g.fillStyle = '#2a2622'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? claro : escuro
      g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
    }
  }
  grao(g, 256, 256, rnd, 2600, 0.18)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** O mostrador: meia-lua creme com três marcas grandes (andar de baixo, este, o de cima) e as pequenas entre elas. */
function texturaDoMostrador(THREE: ThreeModule): Three.CanvasTexture {
  const [canvas, g] = tela(256, 154)
  const grad = g.createRadialGradient(128, 130, 20, 128, 130, 150)
  grad.addColorStop(0, '#d2c49e')
  grad.addColorStop(1, '#8f8364')
  g.fillStyle = '#2b241c'
  g.fillRect(0, 0, 256, 154)
  g.fillStyle = grad
  g.beginPath()
  g.arc(128, 130, 112, Math.PI, 2 * Math.PI)
  g.lineTo(240, 146)
  g.lineTo(16, 146)
  g.closePath()
  g.fill()
  g.strokeStyle = '#3b2f22'
  g.lineCap = 'round'
  for (let i = -8; i <= 8; i++) {
    const grande = i % 4 === 0
    const a = (i / 4) * GIRO_DO_PONTEIRO - Math.PI / 2
    const r0 = grande ? 76 : 88
    g.lineWidth = grande ? 5 : 2
    g.beginPath()
    g.moveTo(128 + r0 * Math.cos(a), 130 + r0 * Math.sin(a))
    g.lineTo(128 + 100 * Math.cos(a), 130 + 100 * Math.sin(a))
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ---------------------------------------------------------------------------
// A cena
// ---------------------------------------------------------------------------

/** O andar visto pela grade: o chão e a parede do corredor e a luz de lá. */
interface Andar {
  piso: [string, string]
  reboco: string
  luz: number
  forca: number
  arandela: number
}

const ANDAR_DO_PORAO: Andar = { piso: ['#4c564f', '#323b36'], reboco: '#5d625b', luz: 0xb4c4d0, forca: 0.55, arandela: 0x9fb2be }
const ANDAR_DE_SAIDA: Andar = { piso: ['#7a6652', '#4d4034'], reboco: '#857a6b', luz: 0xffd6a6, forca: 0.8, arandela: 0xe9c48c }
const ANDAR_DE_CIMA: Andar = { piso: ['#8a7058', '#5a4636'], reboco: '#9a8870', luz: 0xffc98c, forca: 1.1, arandela: 0xf3c27e }

const PROFUNDIDADE_DO_CORREDOR = 2.6
const MEIA_LARGURA_DO_CORREDOR = 0.95
const TETO_DO_CORREDOR = 2.7
const MEIA_LARGURA_DA_PAREDE = 1.3
const INTENSIDADE_DA_LAMPADA = 0.9
/** O halo da arandela: branco no meio, some até a borda. */
const PARADAS_DO_HALO: readonly ParadaDoHalo[] = [[0, 0.55], [0.35, 0.16], [1, 0]]

export function criarCabine(sentido: Sentido): CriarCena {
  return (THREE, { reduzirMovimento }): CenaTransicao => {
    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x000000, 0.16)
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.03, 40)
    camera.name = 'olho'
    scene.add(camera)
    const cor = (hex: number) => corLinear(THREE, hex)
    const texturas: Three.Texture[] = []
    const guardar = <T extends Three.Texture>(tex: T) => {
      texturas.push(tex)
      return tex
    }
    scene.add(new THREE.AmbientLight(cor(0x5a6478), 0.22))

    // --- Materiais ---------------------------------------------------------------
    const texTijolo = guardar(texturaDeTijolo(THREE))
    const matTijolo = new THREE.MeshStandardMaterial({ map: texTijolo, bumpMap: texTijolo, bumpScale: 1.2, roughness: 0.95 })
    const matConcreto = new THREE.MeshStandardMaterial({ map: guardar(texturaDeConcreto(THREE)), roughness: 0.96 })
    const matFerro = new THREE.MeshStandardMaterial({ color: cor(0x3d4741), roughness: 0.5, metalness: 0.45 })
    const matFerroGasto = new THREE.MeshStandardMaterial({ color: cor(0x6f6a5e), roughness: 0.42, metalness: 0.55 })
    const matLatao = new THREE.MeshStandardMaterial({ color: cor(0x7f6b4b), roughness: 0.42, metalness: 0.45 })
    const texMadeira = guardar(texturaDeMadeira(THREE, 256, 512, '#4f3322', '#22150c', 811, true))
    texMadeira.colorSpace = THREE.SRGBColorSpace
    texMadeira.wrapS = texMadeira.wrapT = THREE.RepeatWrapping
    const matMadeira = new THREE.MeshStandardMaterial({ map: texMadeira, roughness: 0.7 })
    const matMoldura = new THREE.MeshStandardMaterial({ color: cor(0x2c1d13), roughness: 0.6 })

    // --- O poço: parede de tijolo com os vãos dos dois andares ------------------------
    const andares = sentido === 1 ? [0, ANDAR] : [-ANDAR, 0]
    const baixo = andares[0] - 1.6
    const alto = andares[1] + ALTURA_DO_VAO + 1.8
    const pedaco = (x0: number, x1: number, y0: number, y1: number) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0)
      const malha = new THREE.Mesh(uvDoMundo(geo, 1, 2), matTijolo)
      malha.receiveShadow = true
      scene.add(malha)
    }
    const meioVao = LARGURA_DO_VAO / 2
    let fundoDoTrecho = baixo
    for (const y of andares) {
      pedaco(-MEIA_LARGURA_DA_PAREDE, MEIA_LARGURA_DA_PAREDE, fundoDoTrecho, y)
      pedaco(-MEIA_LARGURA_DA_PAREDE, -meioVao, y, y + ALTURA_DO_VAO)
      pedaco(meioVao, MEIA_LARGURA_DA_PAREDE, y, y + ALTURA_DO_VAO)
      fundoDoTrecho = y + ALTURA_DO_VAO
    }
    pedaco(-MEIA_LARGURA_DA_PAREDE, MEIA_LARGURA_DA_PAREDE, fundoDoTrecho, alto)

    for (const y of andares) {
      const nivel = Math.round(y / ANDAR)
      const andar = nivel < 0 ? ANDAR_DO_PORAO : nivel > 0 ? ANDAR_DE_CIMA : ANDAR_DE_SAIDA
      montarAndar(THREE, scene, y, andar, { matConcreto, matFerro, matFerroGasto, matMadeira }, guardar, cor)
    }

    // --- A cabine (anda inteira) ------------------------------------------------------
    const cabine = new THREE.Group()
    cabine.name = 'cabine'
    scene.add(cabine)
    for (const lado of [-1, 1] as const) {
      const parede = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(1.3, 2.3), 0.5, 1), matMadeira)
      parede.rotation.y = (-lado * Math.PI) / 2
      parede.position.set(lado * 0.65, 1.15, 0.85)
      parede.receiveShadow = true
      const corrimao = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.16, 12).rotateX(Math.PI / 2), matLatao)
      corrimao.position.set(lado * 0.595, 0.95, 0.85)
      corrimao.castShadow = true
      for (const y of [1.12, 2.02]) {
        const friso = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.045, 1.3), matMoldura)
        friso.position.set(lado * 0.64, y, 0.85)
        cabine.add(friso)
      }
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.08), matFerro)
      poste.position.set(lado * 0.61, 1.15, 0.2)
      poste.castShadow = true
      cabine.add(parede, corrimao, poste)
    }
    const travessa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.08), matFerro)
    travessa.position.set(0, 2.16, 0.2)
    cabine.add(travessa)
    for (const y of [0.05, 2.08]) {
      const trilho = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.025, 0.035), matFerroGasto)
      trilho.position.set(0, y, Z_DA_GRADE)
      trilho.castShadow = true
      cabine.add(trilho)
    }
    const atualizarGrade = montarGrade(THREE, cabine, matFerro, matLatao)
    const ponteiro = montarMostrador(THREE, cabine, matLatao, matMoldura, guardar)

    // A lâmpada de grade no teto, um pouco à frente do olho: ilumina a grade e joga a sombra dela na parede do poço.
    const lampada = new THREE.SpotLight(cor(0xffc98c), INTENSIDADE_DA_LAMPADA, 0, 1.05, 0.55, 2)
    lampada.name = 'lampada-da-cabine'
    lampada.position.set(0, 2.25, 1.1)
    lampada.target.position.set(0, 0.8, -0.6)
    lampada.castShadow = true
    lampada.shadow.mapSize.set(1024, 1024)
    lampada.shadow.bias = -0.0005
    lampada.shadow.normalBias = 0.02
    lampada.shadow.camera.near = 0.1
    lampada.shadow.camera.far = 6
    cabine.add(lampada, lampada.target)

    // O motor multiplica a intensidade das luzes pontuais depois de montar (luzes legadas): a base é lida no 1º quadro.
    let fatorDaLuz: number | null = null

    function atualizar(t: number) {
      const pose = poseDaCabine(t, reduzirMovimento, sentido)
      cabine.position.y = alturaDaCabine(t, reduzirMovimento, sentido)
      camera.position.set(0, pose.y, Z_DO_OLHO)
      camera.rotation.set(pose.inclinacao, 0, pose.rolagem, 'YXZ')
      atualizarGrade(gradeFechada(t))
      ponteiro.rotation.x = anguloDoPonteiro(t, reduzirMovimento, sentido)
      if (fatorDaLuz === null) fatorDaLuz = lampada.intensity / INTENSIDADE_DA_LAMPADA
      lampada.intensity = INTENSIDADE_DA_LAMPADA * fatorDaLuz * luzDaLampada(t, reduzirMovimento)
      return { fade: fadeDaCabine(t, reduzirMovimento) }
    }

    function ajustarTela(aspecto: number) {
      camera.aspect = aspecto
      camera.fov = aspecto < 0.8 ? 80 : 62
      camera.updateProjectionMatrix()
    }

    return {
      scene,
      camera,
      atualizar,
      ajustarTela,
      criarSom: (kit: KitDeSom) => somDaCabine(kit, sentido),
      descartar: () => {
        descartarCena(scene)
        for (const tex of texturas) tex.dispose()
      },
    }
  }
}

interface MateriaisDoAndar {
  matConcreto: Three.Material
  matFerro: Three.Material
  matFerroGasto: Three.Material
  matMadeira: Three.Material
}

/** O andar: laje, verga, batentes, soleira, o corredor atrás do vão e a luz dele, que entra na cabine quando ela passa. */
function montarAndar(THREE: ThreeModule, scene: Three.Scene, y: number, andar: Andar, mats: MateriaisDoAndar, guardar: <T extends Three.Texture>(tex: T) => T, cor: (hex: number) => Three.Color) {
  const laje = new THREE.Mesh(uvDoMundo(new THREE.BoxGeometry(2 * MEIA_LARGURA_DA_PAREDE, ESPESSURA_DA_LAJE, 0.05).translate(0, y - ESPESSURA_DA_LAJE / 2, 0.025), 1, 0.5), mats.matConcreto)
  const verga = new THREE.Mesh(uvDoMundo(new THREE.BoxGeometry(LARGURA_DO_VAO + 0.2, 0.14, 0.04).translate(0, y + ALTURA_DO_VAO + 0.07, 0.02), 1, 0.5), mats.matConcreto)
  laje.receiveShadow = verga.receiveShadow = true
  const soleira = new THREE.Mesh(new THREE.BoxGeometry(LARGURA_DO_VAO + 0.1, 0.025, 0.1), mats.matFerroGasto)
  soleira.position.set(0, y - 0.0085, 0.05)
  scene.add(laje, verga, soleira)
  for (const lado of [-1, 1]) {
    const batente = new THREE.Mesh(new THREE.BoxGeometry(0.05, ALTURA_DO_VAO, 0.05), mats.matFerro)
    batente.position.set(lado * (LARGURA_DO_VAO / 2 + 0.025), y + ALTURA_DO_VAO / 2, 0.025)
    batente.receiveShadow = true
    scene.add(batente)
  }

  const p = PROFUNDIDADE_DO_CORREDOR
  const m = MEIA_LARGURA_DO_CORREDOR
  const texPiso = guardar(texturaDeLadrilho(THREE, andar.piso[0], andar.piso[1], 300 + Math.round(y * 10)))
  const texReboco = guardar(texturaDeReboco(THREE, andar.reboco, 77 + Math.round(y * 10)))
  texReboco.colorSpace = THREE.SRGBColorSpace
  const matPiso = new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.6 })
  const matReboco = new THREE.MeshStandardMaterial({ map: texReboco, roughness: 0.92 })
  const piso = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(2 * m, p).rotateX(-Math.PI / 2), 1, 1, 'x', 'z'), matPiso)
  piso.position.set(0, y, -p / 2)
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(2 * m, p).rotateX(Math.PI / 2), matReboco)
  teto.position.set(0, y + TETO_DO_CORREDOR, -p / 2)
  const fundo = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(2 * m, TETO_DO_CORREDOR), 1, 1), matReboco)
  fundo.position.set(0, y + TETO_DO_CORREDOR / 2, -p)
  scene.add(piso, teto, fundo)
  for (const lado of [-1, 1]) {
    const parede = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(p, TETO_DO_CORREDOR), 1, 1), matReboco)
    parede.rotation.y = (-lado * Math.PI) / 2
    parede.position.set(lado * m, y + TETO_DO_CORREDOR / 2, -p / 2)
    scene.add(parede)
  }
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.95, 0.05), mats.matMadeira)
  porta.position.set(0.3, y + 0.975, -p + 0.03)
  const macaneta = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mats.matFerroGasto)
  macaneta.position.set(0.0, y + 1.0, -p + 0.07)
  // A arandela acesa no fundo: o ponto de luz que diz "tem gente morando ali".
  const arandela = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ color: cor(andar.arandela) }))
  arandela.position.set(-0.5, y + 1.72, -p + 0.014)
  // O halo da arandela no reboco: soma luz (não esconde o que está atrás) e não escreve profundidade.
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ map: guardar(texturaDeHalo(THREE, PARADAS_DO_HALO)), color: cor(andar.arandela), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  halo.position.set(-0.5, y + 1.72, -p + 0.01)
  scene.add(porta, macaneta, arandela, halo)

  // A luz do teto do corredor, perto do vão, apontada para o fundo: acende o chão, a porta e o reboco.
  const luz = new THREE.SpotLight(cor(andar.luz), andar.forca, 0, 1.1, 0.8, 2)
  luz.name = 'luz-do-andar'
  luz.position.set(0, y + 2.55, -0.45)
  luz.target.position.set(0, y + 0.5, -p)
  scene.add(luz, luz.target)
}

/**
 * A grade sanfonada: 12 barras chatas e a tesoura de elos entre elas, em duas
 * malhas instanciadas (duas chamadas de desenho). Devolve quem a abre e fecha.
 */
function montarGrade(THREE: ThreeModule, cabine: Three.Group, matFerro: Three.Material, matLatao: Three.Material): (fecha: number) => void {
  const barras = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 1.98, 0.02), matFerro, ELOS + 1)
  const elos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 1, 0.005), matFerro, ELOS * NIVEIS * 2)
  barras.name = 'grade-barras'
  elos.name = 'grade-elos'
  for (const malha of [barras, elos]) {
    malha.castShadow = true
    // As instâncias andam: a esfera de recorte calculada uma vez ficaria velha.
    malha.frustumCulled = false
    cabine.add(malha)
  }
  const puxador = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.12, 0.04), matLatao)
  puxador.castShadow = true
  cabine.add(puxador)

  const matriz = new THREE.Matrix4()
  const posicao = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  const escala = new THREE.Vector3(1, 1, 1)
  const euler = new THREE.Euler()
  const eixo = new THREE.Vector3(1, 1, 1)
  let ultimo = -1
  return (fecha: number) => {
    if (fecha === ultimo) return
    ultimo = fecha
    const passo = PASSO_DOBRADA + (PASSO_FECHADA - PASSO_DOBRADA) * fecha
    const xDa = (i: number) => X_DA_DOBRA - i * passo
    for (let i = 0; i <= ELOS; i++) {
      matriz.compose(posicao.set(xDa(i), 1.06, Z_DA_GRADE), giro.identity(), eixo.set(1, 1, 1))
      barras.setMatrixAt(i, matriz)
    }
    let n = 0
    for (let i = 0; i < ELOS; i++) {
      const dx = xDa(i + 1) - xDa(i)
      const comprimento = Math.hypot(dx, ALTURA_DO_X)
      const angulo = Math.atan2(dx, ALTURA_DO_X)
      for (let j = 0; j < NIVEIS; j++) {
        const yMeio = 0.2 + j * ALTURA_DO_X + ALTURA_DO_X / 2
        for (const [sinal, z] of [[-1, 0.012], [1, 0.024]] as const) {
          giro.setFromEuler(euler.set(0, 0, sinal * angulo))
          escala.set(1, comprimento, 1)
          matriz.compose(posicao.set(xDa(i) + dx / 2, yMeio, Z_DA_GRADE + z), giro, escala)
          elos.setMatrixAt(n++, matriz)
        }
      }
    }
    barras.instanceMatrix.needsUpdate = true
    elos.instanceMatrix.needsUpdate = true
    puxador.position.set(xDa(ELOS) + 0.01, 1.08, Z_DA_GRADE + 0.03)
  }
}

/** O mostrador de andar na parede da direita: chapa de latão, meia-lua creme e o ponteiro. Devolve o pivô do ponteiro. */
function montarMostrador(THREE: ThreeModule, cabine: Three.Group, matLatao: Three.Material, matMoldura: Three.Material, guardar: <T extends Three.Texture>(tex: T) => T): Three.Object3D {
  const chapa = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.26), matLatao)
  chapa.position.set(0.638, 1.45, 0.55)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshStandardMaterial({ map: guardar(texturaDoMostrador(THREE)), roughness: 0.55 }))
  face.rotation.y = -Math.PI / 2
  face.position.set(0.631, 1.47, 0.55)
  const pivo = new THREE.Group()
  pivo.name = 'ponteiro'
  pivo.position.set(0.628, 1.47 - 0.041, 0.55)
  const agulha = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.072, 0.006), matMoldura)
  agulha.position.y = 0.036
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12).rotateZ(Math.PI / 2), matMoldura)
  pivo.add(agulha, eixo)
  cabine.add(chapa, face, pivo)
  return pivo
}

