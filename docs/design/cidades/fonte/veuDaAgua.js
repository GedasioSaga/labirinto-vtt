/**
 * O VÉU DA ÁGUA: o que se mexe no mar, por cima dos azulejos parados. Onda que chega na praia e volta, brilho do sol,
 * espuma no quebra-mar e no pé das pontes. É uma camada de WebGL2: sem placa de vídeo que dê conta, a água fica parada e
 * continua completa, porque o desenho dela está nos azulejos.
 */
import { paisagemNaTela } from './azulejos.js'
import { entre } from './contas.js'

/** Quadrados por pixel: daqui para longe as ondas somem devagar, e no fim não se desenha mais nada. */
const LONGE_DEMAIS = 1.4
/** Casas da janela em que se pergunta se há água à vista. */
const SONDAS = 14
/** De quanto em quanto se pergunta à placa de vídeo se o programa ficou pronto, em ms. */
const ESPERA_DA_PLACA = 40

const VERTICE = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAGMENTO = `#version 300 es
precision highp float;
precision highp int;
uniform highp isampler2D campo;
uniform sampler2D obras;
uniform sampler2D margem;
uniform ivec2 malha;
uniform vec2 canto;
uniform float passo, porPixel, altura, t, ondas;
out vec4 saida;

const vec3 ESPUMA = vec3(0.94, 0.95, 0.92);
const vec3 SOL = vec3(1.0, 0.98, 0.9);
vec4 soma = vec4(0.0);

void por(vec3 cor, float a) {
  a = clamp(a, 0.0, 1.0);
  soma = vec4(cor * a, a) + soma * (1.0 - a);
}
float sorte(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.y);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y);
}
float casa(ivec2 q) {
  return float(texelFetch(campo, clamp(q, ivec2(0), malha - 1), 0).r) / 256.0;
}
/** Distância até a margem, positiva na água: a mesma conta de aguaEm. */
float funda(vec2 p) {
  vec2 v = p / passo - 0.5;
  ivec2 q = ivec2(floor(v));
  vec2 f = v - vec2(q);
  return mix(mix(casa(q), casa(q + ivec2(1, 0)), f.x), mix(casa(q + ivec2(0, 1)), casa(q + ivec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 p = canto + vec2(gl_FragCoord.x, altura - gl_FragCoord.y) * porPixel;
  float f = funda(p);
  if (f < -1.6) { saida = vec4(0.0); return; }
  vec2 uv = p / (passo * vec2(malha));
  float pedra = clamp(texture(margem, uv).r * 255.0, 0.0, 1.0);
  float areia = 1.0 - pedra;
  // De longe o risco fino vira chuvisco: some antes disso.
  float fino = smoothstep(0.34, 0.12, porPixel);
  float medio = smoothstep(1.0, 0.36, porPixel);

  if (f > 0.0) {
    float fundo = smoothstep(0.5, 6.0, f);
    float marola = ruido(p * 0.21 + vec2(t * 0.11, t * 0.07)) * 0.66 + ruido(p * 0.47 - vec2(t * 0.14, -t * 0.06)) * 0.34;
    por(vec3(0.02, 0.15, 0.22), smoothstep(0.46, 0.2, marola) * 0.13 * fundo * ondas);
    por(vec3(0.8, 0.95, 0.93), smoothstep(0.54, 0.82, marola) * 0.13 * fundo * ondas);

    float fio = abs(ruido(p * vec2(0.85, 1.45) + vec2(t * 0.24, -t * 0.13)) - ruido(p * vec2(1.05, 1.7) - vec2(t * 0.18, t * 0.22) + 9.0));
    float mancha = smoothstep(0.5, 0.82, ruido(p * 0.17 + vec2(t * 0.05, 3.0)));
    por(SOL, smoothstep(0.055, 0.0, fio) * (0.1 + 0.5 * mancha) * smoothstep(1.5, 5.0, f) * fino * ondas);

    // A rede de luz no fundo do raso.
    float rede = abs(ruido(p * 1.05 + vec2(t * 0.16, t * 0.11) + 40.0) - ruido(p * 1.3 - vec2(t * 0.13, t * 0.17) + 71.0));
    por(vec3(0.93, 1.0, 0.94), smoothstep(0.075, 0.0, rede) * smoothstep(5.2, 1.6, f) * smoothstep(0.2, 1.2, f) * 0.22 * fino);

    // As ondas vêm do fundo para a margem, em fila, e a crista se rasga em pedaços.
    float torto = (ruido(p * 0.15) - 0.5) * 2.4 + (ruido(p * 0.5) - 0.5) * 0.7;
    float fase = f / 2.35 + t * 0.17 + torto;
    float atras = fract(fase);
    float rasgo = smoothstep(0.32, 0.62, ruido(p * 0.8 + vec2(floor(fase) * 7.3, 0.0)));
    float crista = smoothstep(0.0, 0.05, atras) * smoothstep(0.34, 0.05, atras);
    por(ESPUMA, crista * rasgo * smoothstep(5.4, 1.0, f) * smoothstep(0.0, 0.5, f) * mix(0.66, 0.34, pedra) * medio * ondas);

    // Na pedra ela bate e fica: espuma que incha e murcha.
    float bate = 0.5 + 0.5 * sin(t * 1.35 + ruido(p * 0.13) * 12.0);
    por(ESPUMA, pedra * smoothstep(1.3, 0.1, f - bate * 0.35) * smoothstep(0.25, 0.7, ruido(p * 1.5 + vec2(t * 0.35, 0.0))) * (0.35 + 0.5 * bate) * medio * ondas);
    float obra = texture(obras, uv).r;
    por(ESPUMA, smoothstep(0.3, 0.95, obra + (ruido(p * 1.3 + vec2(t * 0.4, -t * 0.25)) - 0.5) * 0.9) * (0.4 + 0.45 * bate) * step(0.01, obra) * medio * ondas);
  }

  // Na areia a água sobe depressa, para, e escorre de volta deixando a espuma para trás.
  float ciclo = fract(t / 5.2 + ruido(p * 0.06) * 1.8);
  float alto = ciclo < 0.32 ? sin(ciclo / 0.32 * 1.5708) : 1.0 - smoothstep(0.0, 1.0, (ciclo - 0.32) / 0.68);
  float linha = 0.12 - (0.25 + 1.15 * ondas) * alto + (ruido(p * 0.9) - 0.5) * 0.35;
  float molhado = smoothstep(linha, linha + 0.3, f) * smoothstep(0.5, -0.1, f) * areia;
  por(vec3(0.6, 0.8, 0.79), molhado * 0.5 * medio);
  float vai = ciclo < 0.32 ? 1.0 : 1.0 - 0.75 * (ciclo - 0.32) / 0.68;
  float larga = max(0.17, porPixel * 1.2);
  por(ESPUMA, smoothstep(larga, 0.0, abs(f - linha - larga * 0.4)) * areia * vai * 0.85 * medio * smoothstep(0.0, 0.15, ondas));

  saida = soma * smoothstep(${LONGE_DEMAIS.toFixed(1)}, 0.7, porPixel);
}`

/** `aoFicarPronta`: a primeira água já pode se mexer, e a tela precisa de um quadro novo. */
export function criarVeuDaAgua(aoFicarPronta) {
  const tela = document.createElement('canvas')
  let gl = null
  let recorte = null
  let agua = null
  let onde = null
  let programa = null

  return { trocar, desenhar, aVista }

  /** A placa de vídeo só é chamada na primeira cidade com água: abrir a página numa cidade seca não paga por ela. */
  function abrir() {
    // Placa emulada pela CPU engasgaria a página inteira por causa de um enfeite.
    gl = tela.getContext('webgl2', { alpha: true, antialias: false, depth: false, failIfMajorPerformanceCaveat: true })
    recorte = document.createElement('canvas').getContext('2d')
    if (!gl) return
    tela.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      programa = null
    })
    tela.addEventListener('webglcontextrestored', ligar)
    ligar()
  }

  function ligar() {
    // Perguntar cedo demais pelo programa para a página até ele ficar pronto: com a extensão, espera-se sem parar nada.
    const extensao = gl.getExtension('KHR_parallel_shader_compile')
    const p = gl.createProgram()
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]]) {
      const s = gl.createShader(tipo)
      gl.shaderSource(s, codigo)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    const esperar = () => {
      if (gl.isContextLost()) return
      if (extensao && !gl.getProgramParameter(p, extensao.COMPLETION_STATUS_KHR)) setTimeout(esperar, ESPERA_DA_PLACA)
      else aprontar(p)
    }
    esperar()
  }

  function aprontar(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return
    gl.useProgram(p)
    onde = Object.fromEntries(['campo', 'obras', 'margem', 'malha', 'canto', 'passo', 'porPixel', 'altura', 't', 'ondas'].map((n) => [n, gl.getUniformLocation(p, n)]))
    ;['campo', 'obras', 'margem'].forEach((nome, k) => {
      gl.activeTexture(gl.TEXTURE0 + k)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      const filtro = k ? gl.LINEAR : gl.NEAREST
      for (const [qual, valor] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, qual, valor)
      gl.uniform1i(onde[nome], k)
    })
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    programa = p
    if (!agua) return
    subir()
    aoFicarPronta()
  }

  /** `{ cor, ondas, campo?, doVeu?, espuma? }`: sem campo, a costa é a de antes; `doVeu` é a água de hoje, na seca e na cheia. `null` seca. */
  function trocar(nova) {
    if (!nova) agua = null
    else {
      agua = { ...agua, ...nova }
      if (nova.campo && !gl) abrir()
      else if (nova.campo && programa) subir()
    }
  }
  function subir() {
    const { L, A, d, beira } = agua.doVeu || agua.campo
    const camadas = [[gl.R16I, gl.RED_INTEGER, gl.SHORT, d], [gl.R8, gl.RED, gl.UNSIGNED_BYTE, agua.espuma], [gl.R8, gl.RED, gl.UNSIGNED_BYTE, beira]]
    camadas.forEach(([dentro, forma, tipo, dados], k) => {
      gl.activeTexture(gl.TEXTURE0 + k)
      gl.texImage2D(gl.TEXTURE_2D, 0, dentro, L, A, 0, forma, tipo, dados)
    })
  }

  /** Há água nesta janela, de um tamanho em que a onda se vê? */
  function aVista({ x, y, escala }, { width, height }, dpr) {
    if (!agua || !programa || !agua.ondas || dpr / escala > LONGE_DEMAIS) return false
    const { L, A, d, passo } = agua.doVeu || agua.campo
    for (let j = 0; j < SONDAS; j += 1) {
      for (let i = 0; i < SONDAS; i += 1) {
        const [u, v] = [Math.floor((x + ((i + 0.5) / SONDAS) * (width / escala)) / passo), Math.floor((y + ((j + 0.5) / SONDAS) * (height / escala)) / passo)]
        if (u >= 0 && v >= 0 && u < L && v < A && d[v * L + u] > 0) return true
      }
    }
    return false
  }

  /** Um quadro das ondas no segundo `t`. `cobrir(ctx, vista)` tira de cima delas o que o azulejo tem por cima da água. */
  function desenhar(ctx, vista, dpr, t, mapa, cobrir) {
    const { width, height } = ctx.canvas
    const [L, A] = [Math.max(1, Math.round(width / dpr)), Math.max(1, Math.round(height / dpr))]
    if (tela.width !== L || tela.height !== A) {
      Object.assign(tela, { width: L, height: A })
      Object.assign(recorte.canvas, { width: L, height: A })
    }
    const { ondas } = agua
    const campo = agua.doVeu || agua.campo
    const daqui = { ...vista, escala: vista.escala / dpr }
    gl.viewport(0, 0, L, A)
    gl.uniform2i(onde.malha, campo.L, campo.A)
    gl.uniform2f(onde.canto, vista.x, vista.y)
    gl.uniform1f(onde.passo, campo.passo)
    gl.uniform1f(onde.porPixel, 1 / daqui.escala)
    gl.uniform1f(onde.altura, A)
    // O relógio dá a volta antes de o número perder as casas pequenas.
    gl.uniform1f(onde.t, t % 5200)
    gl.uniform1f(onde.ondas, entre(ondas, 0, 1) * 1.25)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    recorte.globalCompositeOperation = 'copy'
    recorte.drawImage(tela, 0, 0)
    recorte.globalCompositeOperation = 'destination-out'
    cobrir(recorte, daqui)
    ctx.save()
    ctx.beginPath()
    ctx.rect(...paisagemNaTela(mapa, vista))
    ctx.clip()
    ctx.drawImage(recorte.canvas, 0, 0, width, height)
    ctx.restore()
  }
}
