// Escreve o roteiro que o olhar.py pinta: os mesmos passos que a página faria, com a foto e a letra dadas por arquivo.
import path from 'node:path'
import { PROGRAMAS_BASE, VERTICE_PECA, VERTICE_TELA } from '../pintura/base.js'
import { LADO, pixelsSemImagem, planosDaImagem, quadroDeSorteio } from '../conta/planos.js'
import { encenar } from '../conta/encenar.js'
import { corDe } from '../conta/curvas.js'
import { ESTILOS, PROGRAMAS } from '../estilos/indice.js'

export const crua = (p, n) => ({ tipo: 'crua', w: n, h: n, b64: Buffer.from(p.buffer, p.byteOffset, p.byteLength).toString('base64') })
export const NOMES = { vale: ['Vila do Vale Alto', 'onde o rio faz a curva'], gruta: ['Gruta do Eco', 'a água responde'], farol: ['O Farol Velho', 'última luz antes do mar'], costa: ['Costa das Velas', ''], bosque: ['Bosque da Clareira', 'ninguém corta lenha aqui'], sem: ['A Sala Esquecida', 'não está em mapa nenhum'] }
export const DOZE = [0.02, 0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.68, 0.78, 0.88, 1]

export async function roteiro({ qual, foto, W, H, sharp, fotos, us, material, opcoes }) {
  const estilos = qual === 'todas' ? ESTILOS : [ESTILOS.find((e) => e.info.id === qual || e.apelido === qual)]
  if (!estilos[0]) throw new Error(`sem animação ${qual}: ${ESTILOS.map((e) => e.apelido).join(', ')}`)
  const arquivo = foto.includes('.') ? foto : path.join(fotos, `${foto}.webp`)
  const r = { W, H, verticeTela: VERTICE_TELA, verticePeca: VERTICE_PECA, programas: { ...PROGRAMAS_BASE, ...PROGRAMAS }, texturas: {}, texturasComuns: { uImg: 'foto', uPlanos: 'planos', uBorrada: 'borrada', uRuido: 'ruido', uBranco: 'branco' }, comuns: {}, assados: [], quadros: [] }
  let medidas = null
  if (foto !== 'sem') medidas = await sharp(arquivo).metadata()
  for (const estilo of estilos) {
    const o = { nome: NOMES[foto]?.[0] ?? 'Um lugar', linha: NOMES[foto]?.[1] ?? '', ...opcoes }
    const cor = corDe(o.cor ?? estilo.info.cor)
    const pixels = foto === 'sem' ? pixelsSemImagem(cor) : (await sharp(arquivo).resize(LADO, LADO, { fit: 'fill' }).ensureAlpha().raw().toBuffer())
    const plano = planosDaImagem(pixels)
    const e = encenar(estilo, { W, H, proporcao: medidas ? medidas.width / medidas.height : null, tons: plano, opcoes: o })
    const base = {
      foto: foto === 'sem' ? crua(new Uint8Array(pixels.buffer), LADO) : { tipo: 'arquivo', caminho: arquivo }, planos: crua(plano.planos, LADO), borrada: crua(plano.borrada, LADO), branco: crua(quadroDeSorteio(), 256),
      ...Object.fromEntries(Object.entries(e.alvos).map(([id, a]) => [id, { tipo: 'alvo', ...a }])), ...(e.letra ? { letra: { tipo: 'letreiro', ...e.letra, arquivoLinha: e.letra.arquivo } } : {}),
    }
    if (material) { r.quadros.push({ rotulo: material, texturas: base, comuns: e.comuns, assados: e.assados, ver: material, passos: [] }); continue }
    const momentos = us ?? (qual === 'todas' ? [estilo.info.forte] : DOZE)
    momentos.forEach((u, i) => {
      const t = u * e.duracaoS
      const q = e.quadro(t)
      const passos = q.passos.map((p) => ({ ...p, u: { ...q.comuns, ...p.u } }))
      r.quadros.push({ rotulo: `${qual === 'todas' ? `${estilo.info.nome}, ` : ''}${t.toFixed(2)} s`, ...(i === 0 ? { texturas: base, comuns: e.comuns, assados: e.assados } : {}), passos: [{ p: 'veu', mistura: 'cheia', u: { uVeu: [0, 0, 0, 1] } }, ...passos] })
    })
  }
  return r
}
