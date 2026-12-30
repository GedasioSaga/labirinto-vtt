// O PINTOR DE FUNDO: pinta os lugares, o móvel, as coisas do balcão e cada imagem da vitrine fora da linha da página, para nada travar o
// mouse. Recebe um pedido, devolve a folha pronta.
import { CORES, PALCO, luzDoLugar, pintarBalcao, pintarMiniatura, pintarMovel, pintarParede } from '../arte/cenarios.js'
import { PECAS } from '../arte/balanca.js'
import { pintarItem } from '../arte/itens.js'
import { criarPena, noCanvas } from '../arte/pena.js'
import { CENARIOS } from '../conta/cenarios.js'
import { expor, olharImagem } from './expor.js'

/** Imagem maior que isto encolhe ao entrar: na vitrine ela nunca passa disso, e a memória agradece. */
const LADO_MAX = 900
const COISAS_NA_MINIATURA = 8
/** O desenho que representa cada categoria, para quem chega sem imagem. */
const DA_CATEGORIA = { arma: 'espadaCurta', armadura: 'escudo', ferramenta: 'martelo', remedio: 'pocaoVermelha', erva: 'ervaSeca', comida: 'queijo', bebida: 'cerveja', livro: 'livroVerde', papel: 'pergaminho', joia: 'anelOuro', tecido: 'seda', casa: 'panela', curiosidade: 'mascara', segredo: 'gazua' }

const folhaDe = (w, h) => { const f = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); return [f, f.getContext('2d')] }
/** Guardadas pelo nome: a promessa da imagem já olhada. */
const imagens = new Map()
async function abrir(blob) {
  const bruta = await createImageBitmap(blob)
  const e = Math.min(1, LADO_MAX / Math.max(bruta.width, bruta.height))
  const [inteira, a] = folhaDe(bruta.width * e, bruta.height * e)
  a.imageSmoothingQuality = 'high'
  a.drawImage(bruta, 0, 0, inteira.width, inteira.height)
  bruta.close()
  const [limpa, b] = folhaDe(inteira.width, inteira.height)
  const dados = a.getImageData(0, 0, inteira.width, inteira.height)
  const visto = olharImagem(dados.data, inteira.width, inteira.height)
  b.putImageData(dados, 0, 0)
  return { inteira, limpa, ...visto }
}
/** O desenho do catálogo posto num papel, para quando o mestre o quer emoldurado. */
function desenhoEmPapel(id) {
  const [inteira, ctx] = folhaDe(420, 420)
  ctx.fillStyle = '#e6d6b0'; ctx.fillRect(0, 0, 420, 420)
  desenhar(ctx, id, 38, 34, 344)
  return { inteira, limpa: inteira, tipo: 'foto', caixa: [0, 0, 420, 420], luz: 0.6, quadradinhos: false }
}
function desenhar(ctx, id, x, y, lado) {
  ctx.save(); ctx.translate(x, y); ctx.scale(lado / 100, lado / 100)
  noCanvas(ctx, pintarItem(id))
  ctx.restore()
}

const cobrir = (ctx, img, w, h) => { const c = Math.max(w / img.width, h / img.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, (w - img.width * c) / 2, (h - img.height * c) / 2, img.width * c, img.height * c) }
const comPassos = (w, h, matriz, passos) => { const [f, ctx] = folhaDe(w, h); ctx.setTransform(...matriz); noCanvas(ctx, passos); return f }

const FAZ = {
  async parede({ lugar, semente, fundo, w, h, e }) {
    const matriz = [e, 0, 0, e, -PALCO.esq * e, 0]
    const dela = fundo && (await imagens.get(fundo))
    if (!dela) return { folha: comPassos(w, h, matriz, pintarParede(lugar, semente)) }
    const [f, ctx] = folhaDe(w, h)
    // A janela mostra só o meio da parede: a imagem cobre o que se vê, e as pontas repetem a beirada dela.
    const vista = 2008 * e
    ctx.filter = 'blur(12px)'; cobrir(ctx, dela.inteira, w, h); ctx.filter = 'none'
    ctx.save(); ctx.translate((w - vista) / 2, 0); ctx.beginPath(); ctx.rect(0, 0, vista, h); ctx.clip(); cobrir(ctx, dela.inteira, vista, h); ctx.restore()
    const luz = criarPena()
    luzDoLugar(luz, CORES[lugar])
    ctx.setTransform(...matriz)
    noCanvas(ctx, luz.passos)
    return { folha: f }
  },
  movel: ({ lugar, linhas, altura, tabua, vazado, w, h, e, x }) => ({ folha: comPassos(w, h, [e, 0, 0, e, -x * e, 0], pintarMovel(lugar, { linhas, altura, tabua, vazado })) }),
  balcao: ({ lugar, semente, w, h, e, y }) => ({ folha: comPassos(w, h, [e, 0, 0, e, -PALCO.esq * e, -y * e], pintarBalcao(lugar, semente)) }),
  miniatura({ lugar, w, h }) {
    // Pintada no dobro e reduzida: contorno fino num quadro pequeno vira serrilhado.
    const e = (h * 2) / 900
    const grande = comPassos(w * 2, h * 2, [e, 0, 0, e, w, 0], pintarMiniatura(lugar, CENARIOS[lugar].prateleiras.flatMap(([, ids]) => ids).slice(0, COISAS_NA_MINIATURA), pintarItem))
    const [f, ctx] = folhaDe(w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(grande, 0, 0, w, h)
    return { folha: f }
  },
  peca: ({ nome, e }) => ({ folha: comPassos(PECAS[nome].w * e, PECAS[nome].h * e, [e, 0, 0, e, 0, 0], PECAS[nome].pintar()) }),
  async foto({ imagem, nome, tipo, jeito, modo, w, h, e }) {
    const [f, ctx] = folhaDe(w, h)
    const daCategoria = (c, x, y, lado) => desenhar(c, DA_CATEGORIA[tipo] ?? DA_CATEGORIA.curiosidade, x, y, lado)
    const desenho = imagem?.startsWith('desenho:') ? imagem.slice(8) : null
    if (desenho && (modo === 'mini' || jeito !== 'moldura')) {
      const lado = modo === 'mini' ? Math.min(w, h) * 0.96 : Math.min(w * 0.9, (h - Math.max(5 * e, h * 0.045)) * 1.02)
      const pe = modo === 'mini' ? h / 2 + lado * 0.48 : h - Math.max(5 * e, h * 0.045)
      desenhar(ctx, desenho, (w - lado) / 2, pe - lado * 0.97, lado)
      return { folha: f, luz: 0.5 }
    }
    const img = desenho ? desenhoEmPapel(desenho) : imagem ? await imagens.get(imagem) : null
    expor(ctx, img ?? null, { nome, expor: jeito, modo, e }, daCategoria, w, h)
    return { folha: f, luz: img?.luz ?? 0.6 }
  },
}

self.onmessage = async ({ data }) => {
  if (data.faz === 'guardar') {
    // Arquivo que o navegador não abre como imagem vira "sem imagem", e a página é avisada.
    const aberta = abrir(data.blob).catch(() => null)
    imagens.set(data.nome, aberta)
    const img = await aberta
    self.postMessage({ id: data.id, serve: img !== null })
    return
  }
  const { folha, luz } = await FAZ[data.faz](data)
  const pronta = folha.transferToImageBitmap()
  self.postMessage({ id: data.id, pronta, luz }, [pronta])
}
