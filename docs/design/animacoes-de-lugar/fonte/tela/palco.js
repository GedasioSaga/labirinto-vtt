// O PALCO: uma tela, um relógio. Monta a animação, toca, pula, e avisa a cada quadro quem quiser copiar a imagem.
import { criarLugar } from '../criar.js'
import { motorDe } from '../motor.js'

const NITIDEZ = Math.min(1.5, window.devicePixelRatio || 1)
const LARGURA_MAXIMA = 1920

export function criarPalco(canvas, { aoQuadro, aoMudar }) {
  motorDe(canvas)?.segura()
  let lugar = null
  let vez = 0
  let quadro = 0
  let inicio = 0
  const palco = {
    fase: 'vazio', t: 0, duracaoS: 1,
    /** Monta a cena e, se `tocar`, começa. `em`: em que segundo parar quando não toca (sem isso, o repouso). A imagem anterior fica até a nova estar pronta. */
    async mostrar({ estilo, imagem, opcoes, tocar = true, em = null }) {
      const minha = ++vez
      cancelAnimationFrame(quadro)
      lugar?.descartar()
      medir()
      const novo = criarLugar(estilo, canvas, imagem, opcoes)
      lugar = novo
      mudar('montando')
      // Se o palco mudar de tamanho no meio da montagem, a cena recomeça: espera a última.
      let pronta
      do { pronta = novo.pronto; await pronta } while (minha === vez && pronta !== novo.pronto)
      if (minha !== vez) return
      palco.duracaoS = novo.duracaoS
      if (tocar) palco.repetir()
      else { palco.t = em ?? novo.duracaoS; pintar(); mudar(em === null ? 'repouso' : 'capa') }
    },
    repetir() {
      if (!lugar) return
      cancelAnimationFrame(quadro)
      palco.t = 0
      inicio = 0
      mudar('tocando')
      quadro = requestAnimationFrame(andar)
    },
    /** Direto para o fim, em qualquer instante. */
    pular() {
      if (palco.fase !== 'tocando') return
      cancelAnimationFrame(quadro)
      palco.t = palco.duracaoS
      pintar()
      mudar('repouso')
    },
    /** O palco mudou de tamanho: refaz a cena parada no mesmo instante. */
    async ajustar() {
      if (!lugar || !medir(true)) return
      if (palco.fase === 'montando') { lugar.ajustarTela(...tamanho()); return }
      const minha = ++vez
      cancelAnimationFrame(quadro)
      await lugar.ajustarTela(...tamanho())
      if (minha !== vez) return
      if (palco.fase === 'tocando') { inicio = 0; quadro = requestAnimationFrame(andar) } else pintar()
    },
    /** Volta ao mapa: solta a cena. */
    fechar() { vez++; cancelAnimationFrame(quadro); lugar?.descartar(); lugar = null; mudar('vazio') },
  }
  const mudar = (fase) => { palco.fase = fase; aoMudar(palco) }
  function tamanho() {
    const w = Math.min(LARGURA_MAXIMA, Math.round(canvas.clientWidth * NITIDEZ))
    return [Math.max(2, w), Math.max(2, Math.round((w * canvas.clientHeight) / Math.max(1, canvas.clientWidth)))]
  }
  function medir(so = false) {
    const [w, h] = tamanho()
    if (canvas.width === w && canvas.height === h) return false
    if (!so) { canvas.width = w; canvas.height = h }
    return true
  }
  function pintar() { lugar.atualizar(palco.t); aoQuadro(palco) }
  function andar(agora) {
    // O relógio nasce no primeiro quadro: o tempo de montar a cena não come o começo dela.
    if (inicio === 0) inicio = agora - palco.t * 1000
    palco.t = Math.min(palco.duracaoS, (agora - inicio) / 1000)
    pintar()
    if (palco.t >= palco.duracaoS) mudar('repouso')
    else quadro = requestAnimationFrame(andar)
  }
  return palco
}
