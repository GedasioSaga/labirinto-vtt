import type { TipoMobilia } from '../../types/map'
import { LADOS_DO_OBJETO, usoDoObjeto, type LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { blocoDaPegada, desvioAteORef, giroPara, ladoGirado, semSobrepor, tentar, type Colocada, type EstadoDoArranjo, type Posicao } from './colocacao'
import { LADOS, OPOSTO, type Lado } from './gradeDaSala'

/*
 * A MESA COM CADEIRAS (interiores prontos, I1): as cadeiras em volta de uma mesa já posta, de `min` a `max`, pelo
 * tamanho da mesa e pelo espaço. Cada cadeira fica colada à mesa, girada para ela (a frente do assento olha a mesa) e
 * com a chegada livre ao lado, que é o que a regra de sentar (`regras/vida/assentos.ts`, parte 1) reconhece como
 * assento. Os lados que servem são os da `frente` da mesa na tabela de uso; a mesa que já traz os assentos
 * desenhados (`lugares`) não pede cadeira.
 */

/** O lado para onde olha quem senta no assento (o primeiro da tabela; sem linha, o `sul` da cadeira). */
function frenteDoAssento(tipo: TipoMobilia): LadoDoObjeto {
  const uso = usoDoObjeto(tipo)
  if (uso === undefined || uso.papel !== 'assento') return 'sul'
  return uso.frente.includes('sul') ? 'sul' : (uso.frente[0] ?? 'sul')
}

/** Os lados da mesa (no quadro) em que cabe gente; nenhum se ela já traz os assentos. */
export function ladosDaMesa(mesa: Colocada): Lado[] {
  const uso = usoDoObjeto(mesa.tipo)
  if (uso !== undefined && uso.papel !== 'assento' && uso.lugares !== undefined) return []
  const frente = uso === undefined || uso.papel === 'assento' ? LADOS_DO_OBJETO : uso.frente
  return frente.map((lado) => ladoGirado(lado, mesa.pos.giro))
}

/** Os blocos colados ao lado `lado` da mesa onde a cadeira cabe, deslizando ao longo dele. */
function vagasDoLado(mesa: Posicao, lado: Lado, tipo: TipoMobilia): Posicao[] {
  const olha = OPOSTO[lado]
  const giro = giroPara(frenteDoAssento(tipo), olha)
  const { cw, ch } = blocoDaPegada(tipo, giro)
  const out: Posicao[] = []
  if (lado === 'norte' || lado === 'sul') {
    const l = lado === 'norte' ? mesa.l - ch : mesa.l + mesa.ch
    for (let c = mesa.c; c + cw <= mesa.c + mesa.cw; c += cw) out.push({ c, l, cw, ch, giro, abraca: olha })
  } else {
    const c = lado === 'oeste' ? mesa.c - cw : mesa.c + mesa.cw
    for (let l = mesa.l; l + ch <= mesa.l + mesa.ch; l += ch) out.push({ c, l, cw, ch, giro, abraca: olha })
  }
  return out
}

function embaralhar<T>(lista: T[], sorte: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i -= 1) {
    const j = Math.floor(sorte() * (i + 1))
    const t = lista[i]
    lista[i] = lista[j]
    lista[j] = t
  }
  return lista
}

/**
 * Põe até `quantas` cadeiras do `tipo` em volta da `mesa` (já posta), revezando os lados para a mesa não ficar com
 * gente de um lado só. Devolve as que entraram; quem chama desfaz se forem menos que o mínimo.
 */
export function cadeirasEmVolta(e: EstadoDoArranjo, mesa: Colocada, tipo: TipoMobilia, quantas: number, sorte: () => number): Colocada[] {
  const lados = ladosDaMesa(mesa)
  if (lados.length === 0 || quantas <= 0) return []
  // A mesa encostada (a escrivaninha, a do carcereiro) senta primeiro de frente, do lado oposto à parede.
  const encostada = mesa.pos.abraca
  const ordem = embaralhar(lados.slice(), sorte).sort((a, b) => Number(encostada !== undefined && b === OPOSTO[encostada]) - Number(encostada !== undefined && a === OPOSTO[encostada]))
  // Cada cadeira anda até a beira da MESA (a redonda de 1,25 casa num bloco de 2 ficava longe das cadeiras).
  const porLado = ordem.map((lado) => embaralhar(vagasDoLado(mesa.pos, lado, tipo).map((pos) => desvioAteORef(tipo, pos, mesa, lado)), sorte))
  const vagas: Posicao[] = []
  for (let k = 0; porLado.some((v) => k < v.length); k += 1) for (const v of porLado) if (k < v.length) vagas.push(v[k])
  const postas: Colocada[] = []
  for (const vaga of vagas) {
    if (postas.length >= quantas) break
    const pos = semSobrepor(e, tipo, vaga)
    const olha = pos.abraca ?? 'sul'
    const cadeira: Colocada = { peca: `${mesa.peca}:cadeira`, tipo, pos, chao: false, chegada: LADOS.filter((l) => l !== olha) }
    if (tentar(e, cadeira)) postas.push(cadeira)
  }
  return postas
}
