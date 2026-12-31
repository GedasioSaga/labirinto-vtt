/** A conferência da mesa: o que nunca pode acontecer, seja qual for o gesto. Os testes e a página usam a mesma. */
import { aguaEm, campoDoEstado } from '../../cidades/fonte/agua.js'
import { caixaDosPontos, comprimento, distanciaDoRetangulo, retangulosSeTocam } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { Grade, alargar, cantosDe, longeDoRetangulo } from './geometria.js'
import { raioDoObjeto, tipoDaPeca } from './modelo.js'
import { Obra, ehNaAgua } from './obra.js'

/** Quanto uma coisa pode entrar na outra sem ninguém ver: é o arredondamento das contas. */
const PERDAO = 0.12
const quem = (c) => `${c.id}${c.mao ? ' à mão' : ''}${c.tranca ? ' trancada' : ''}${c.dona ? ` caminho de ${c.dona}` : ''}${c.especial ? ' especial' : ''}`

export function conferir(estado) {
  const erros = []
  const dizer = (o, ...ids) => { if (erros.length < 40) erros.push(`${o} ${ids.join(' ')}`) }
  const vistos = new Set()
  for (const lista of [estado.areas, estado.ruas, estado.casas, estado.objetos, estado.muros, estado.agua.formas]) for (const c of lista) {
    if (vistos.has(c.id) || c.id >= estado.proximo) dizer('número repetido', c.id)
    vistos.add(c.id)
  }
  const casas = new Grade()
  for (const c of estado.casas) {
    const P = cantosDe(c)
    const caixa = caixaDosPontos(P)
    casas.perto(...caixa, (o) => { if (retangulosSeTocam(P, cantosDe(o), -PERDAO)) dizer('casa em cima de casa', quem(c), quem(o)); return false })
    casas.por(caixa, c)
    if (![c.x, c.y, c.giro, c.w, c.d].every(Number.isFinite)) dizer('casa sem lugar', c.id)
  }
  for (const r of estado.ruas) {
    if (ehNaAgua(r)) continue
    const linha = linhaDaRua(r)
    for (let i = 1; i < linha.length; i += 1) casas.perto(...caixaDosPontos([linha[i - 1], linha[i]], r.largura / 2), (c) => {
      if (r.dona !== c.id && distanciaDoRetangulo(cantosDe(c), linha[i - 1], linha[i]) < r.largura / 2 - PERDAO) dizer('casa em cima de rua', quem(c), quem(r))
      return false
    })
  }
  for (const m of estado.muros) {
    const linha = m.fechada ? [...m.p, m.p[0]] : m.p
    for (let i = 1; i < linha.length; i += 1) casas.perto(...caixaDosPontos([linha[i - 1], linha[i]], m.largura / 2), (c) => { if (distanciaDoRetangulo(cantosDe(c), linha[i - 1], linha[i]) < m.largura / 2 - PERDAO) dizer('casa em cima de muro', c.id, m.id); return false })
  }
  const campo = campoDoEstado(estado)
  for (const c of estado.casas) if (campo && cantosDe(c).some(([x, y]) => aguaEm(campo, x, y) > 0.3)) dizer('casa na água', c.id)
  for (const o of estado.objetos) {
    if (o.peca === 'patio' || o.peca === 'mureta') continue
    const r = raioDoObjeto(o) * (tipoDaPeca(o.peca) ? 0.5 : 0.7)
    casas.perto(o.x - r, o.y - r, o.x + r, o.y + r, (c) => {
      const nela = o.w ? retangulosSeTocam(cantosDe(o), cantosDe(c), -0.3) : longeDoRetangulo(o.x, o.y, c) < r
      if (nela && !(o.peca === 'puxado' && o.casa === c.id)) dizer(`${o.peca} em cima de casa`, o.id, c.id)
      return false
    })
  }
  const obra = new Obra(estado, alargar([0, 0, estado.largura, estado.altura], 1))
  for (const c of estado.casas) if (!obra.temRua(c)) dizer(c.mao || c.tranca ? 'casa dele sem rua' : 'casa sem rua', c.id)
  return erros
}
export const longeUmaDaOutra = (a, b) => comprimento(a.x - b.x, a.y - b.y)
