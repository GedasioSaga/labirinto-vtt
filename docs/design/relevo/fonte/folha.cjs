// Folha de provas sem navegador: a mesma conta e o mesmo pintor da página, direto do node para PNG.
// Rodar da raiz do repositório:
//   node docs/design/relevo/fonte/folha.cjs <pasta de saída> [cena:vista[:nivel[:x,y,largura,altura[:hora[:nevoa]]]] ...]
// Sem pedidos: as 3 cenas nos 3 jeitos de ver, de longe.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { pecas, pintorNoNode, daRaiz, PASTA } = require('./montar.cjs')

const sharp = daRaiz('sharp')

async function main() {
  const [saida, ...pedidos] = process.argv.slice(2)
  if (!saida) throw new Error('diga a pasta de saída')
  fs.mkdirSync(saida, { recursive: true })
  const trazer = (nome) => import(pathToFileURL(path.join(PASTA, nome)).href)
  const { CENAS, mapaGrande } = await trazer('cenas.js')
  const { mudarMapa } = await trazer('relevo.js')
  const { CRESCE, MARGEM_DE_CIMA, SUBIDA, VISTAS, veuEntre } = await trazer('vistas.js')
  const { LUZES, cenaDoMestre, criarPintor, ladoEmQuadrados } = pintorNoNode()
  const pintor = criarPintor(pecas())

  /** Um recorte da tela, em quadrados, num nível do pintor: azulejos por baixo, pontes por cima. */
  async function recortar(estado, vista, nivel, caixa) {
    const cena = cenaDoMestre(estado)
    pintor.trocarCena(cena)
    const lado = ladoEmQuadrados(nivel)
    const margem = vista === 'inclinada' ? MARGEM_DE_CIMA : 0
    const [x, y, w, h] = caixa || [0, -margem, cena.largura, cena.altura + margem]
    const passo = lado / 256
    const [L, A] = [Math.round(w / passo), Math.round(h / passo)]
    const [i0, i1] = [Math.floor(x / lado), Math.ceil((x + w) / lado)]
    const [j0, j1] = [Math.floor((y + margem) / lado), Math.ceil((y + h + margem) / lado)]
    const fatias = new Map()
    let ms = 0
    let quantos = 0
    let pior = 0
    for (let j = j0; j < j1; j += 1) {
      for (let i = i0; i < i1; i += 1) {
        const t = performance.now()
        const partes = pintor.pintarAzulejo(vista, nivel, i, j)
        const d = performance.now() - t
        ms += d
        pior = Math.max(pior, d)
        quantos += 1
        for (const f of partes) {
          if (!fatias.has(f.z)) fatias.set(f.z, [])
          fatias.get(f.z).push({ i, j, ...f })
        }
      }
    }
    const niveis = [...fatias.keys()].sort((a, b) => a - b)
    const foco = Math.max(...niveis)
    const [cx, cy] = [x + w / 2, y + h / 2]
    const camadas = []
    for (const z of niveis) {
      // Entre uma fatia e outra passa um véu: é a névoa que apaga os andares de baixo.
      if (vista === 'andares' && camadas.length) {
        const n = veuEntre(estado.nevoa, foco, niveis[niveis.indexOf(z) - 1], z)
        const [r, g, b] = LUZES[estado.hora].nevoa
        camadas.push({ input: { create: { width: L, height: A, channels: 4, background: { r, g, b, alpha: n } } }, left: 0, top: 0 })
      }
      const k = vista === 'andares' ? 1 + CRESCE * z : 1
      for (const f of fatias.get(z)) {
        const [mx, my] = [f.i * lado + f.x * passo, f.j * lado - margem + f.y * passo]
        const [tx, ty] = [cx + (mx - cx) * k, cy + (my - cy) * k]
        await colar(camadas, f, Math.round((tx - x) / passo), Math.round((ty - y) / passo), k, L, A)
      }
    }
    for (const p of cena.pontes) {
      const f = pintor.pintarPonte(p, nivel, vista)
      const k = vista === 'andares' ? 1 + CRESCE * f.z : 1
      await colar(camadas, f, Math.floor((cx + (f.x - cx) * k - x) / passo), Math.floor((cy + (f.y - cy) * k - y) / passo), k, L, A)
    }
    const png = await sharp({ create: { width: L, height: A, channels: 3, background: '#121214' } }).composite(camadas).png().toBuffer()
    return { png, L, A, ms: ms / quantos, pior, quantos, SUBIDA }
  }

  /** Uma imagem solta, recortada ao que cabe na folha. */
  async function colar(camadas, f, left, top, k, L, A) {
    let img = sharp(Buffer.from(f.px.buffer), { raw: { width: f.L, height: f.A, channels: 4 } })
    let [w, h] = [f.L, f.A]
    if (k !== 1) {
      ;[w, h] = [Math.ceil(f.L * k) + 1, Math.ceil(f.A * k) + 1]
      img = img.resize(w, h, { fit: 'fill' })
    }
    const [x0, y0, x1, y1] = [Math.max(0, -left), Math.max(0, -top), Math.min(w, L - left), Math.min(h, A - top)]
    if (x1 <= x0 || y1 <= y0) return
    const inteira = await img.png({ compressionLevel: 0 }).toBuffer()
    camadas.push({ input: await sharp(inteira).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).png({ compressionLevel: 0 }).toBuffer(), left: left + x0, top: top + y0 })
  }

  const lista = pedidos.length ? pedidos : CENAS.flatMap((c) => VISTAS.map((v) => `${c.id}:${v}:2`))
  for (const pedido of lista) {
    const [id, vista, nivel = '1', caixa, hora, nevoa] = pedido.split(':')
    let estado = id === 'grande' ? mapaGrande() : CENAS.find((c) => c.id === id).fazer()
    if (hora) estado = mudarMapa(estado, { hora }).estado
    if (nevoa) estado = mudarMapa(estado, { nevoa: Number(nevoa) }).estado
    const r = await recortar(estado, vista, Number(nivel), caixa ? caixa.split(',').map(Number) : null)
    const nome = `${id}-${vista}-n${nivel}${caixa ? `-${caixa.replaceAll(',', '_')}` : ''}${hora ? `-${hora}` : ''}.png`
    fs.writeFileSync(path.join(saida, nome), r.png)
    console.log(`${nome}: ${r.L}x${r.A}, ${r.quantos} azulejos, ${r.ms.toFixed(0)} ms cada (pior ${r.pior.toFixed(0)})`)
  }
}

main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})
