/** As faltas do que só a capital tem, por uma conta à parte da que põe cada coisa no lugar. Tudo zero = pronta. */
import { aguaEm, campoDoEstado } from '../agua.js'
import { tamanhoDaCasa } from '../cidade.js'
import { caixaDosPontos, cantosDoRetangulo, comprimento, cruzamentoDosTrechos, distanciaDoRetangulo, retangulosSeTocam } from '../contas.js'
import { partesDaMuralha, tracosDaMuralha } from '../muralha.js'
import { linhaDaRua } from '../ruas.js'
import { pilaresDoAqueduto } from './aqueduto.js'
import { foraDoEixo } from './capital.js'
import { cantosDoMonumento } from './obstaculos.js'
import { MONUMENTOS, temAguaNaFrente } from './monumentos.js'

/** A porta do monumento fica a no máximo tanto da rua; o porto, a tanto da água. */
const [ATE_A_RUA, ATE_A_AGUA] = [2, 7]

export function faltasDoImperio(estado) {
  const faltas = { monumentoNaRua: 0, monumentoNaAgua: 0, monumentoSobreposto: 0, monumentoNoMuro: 0, monumentoSemRua: 0, monumentoNoAqueduto: 0, casaNoAqueduto: 0, pilarNaRua: 0, palacioPartido: 0, foraDoEixo: 0 }
  const campo = campoDoEstado(estado)
  const segs = estado.ruas.flatMap((r) => {
    const l = linhaDaRua(r)
    return l.slice(1).map((b, i) => ({ a: l[i], b, r: r.largura / 2, caixa: caixaDosPontos([l[i], b], r.largura / 2 + 3) }))
  })
  const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m).flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i], b, r: m.largura / 2 }))))
  const canos = estado.aquedutos.flatMap((a) => a.p.slice(1).map((b, i) => ({ a: a.p[i], b, r: a.largura / 2 })))
  const obras = estado.monumentos.map((m) => ({ m, P: cantosDoMonumento(m) }))
  const passaEm = (P, lista) => lista.some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r)
  // A obra que recebe a água encosta nele por construção.
  const acabaEm = (c, P) => distanciaDoRetangulo(P, c.b, [c.b[0] + 0.01, c.b[1]]) < 1.2
  for (const [i, { m, P }] of obras.entries()) {
    const caixa = caixaDosPontos(P)
    const perto = segs.filter((s) => s.caixa[0] < caixa[2] && s.caixa[2] > caixa[0] && s.caixa[1] < caixa[3] && s.caixa[3] > caixa[1])
    if (passaEm(P, perto)) faltas.monumentoNaRua += 1
    if (passaEm(P, muros)) faltas.monumentoNoMuro += 1
    if (passaEm(P, canos.filter((c) => !acabaEm(c, P)))) faltas.monumentoNoAqueduto += 1
    if (obras.some((o, k) => k > i && retangulosSeTocam(P, o.P)) || estado.casas.some((c) => comprimento(c[1] - m.x, c[2] - m.y) < (m.w + m.d) / 2 + 12 && retangulosSeTocam(P, cantosDoRetangulo(c[1], c[2], c[3], ...tamanhoDaCasa(c))))) faltas.monumentoSobreposto += 1
    const frente = [P[3], P[2]]
    const naFrente = perto.some((s) => distanciaDoRetangulo([frente[0], frente[1], frente[1], frente[0]].map((v, k) => (k < 2 ? v : [v[0] - Math.sin(m.giro) * 0.1, v[1] + Math.cos(m.giro) * 0.1])), s.a, s.b) - s.r < ATE_A_RUA)
    if (!naFrente) faltas.monumentoSemRua += 1
    if (campo) {
      if (P.some(([x, y]) => aguaEm(campo, x, y) > 0) || aguaEm(campo, m.x, m.y) > 0) faltas.monumentoNaAgua += 1
      else if (temAguaNaFrente(m.tipo) && !(aguaEm(campo, m.x - Math.sin(m.giro) * (m.d / 2 + ATE_A_AGUA), m.y + Math.cos(m.giro) * (m.d / 2 + ATE_A_AGUA)) > 0)) faltas.monumentoNaAgua += 1
    }
    if (m.tipo === 'palacio' && (m.w !== MONUMENTOS.palacio.w || m.d !== MONUMENTOS.palacio.d || P.some(([x, y]) => x < 0 || y < 0 || x > estado.largura || y > estado.altura))) faltas.palacioPartido += 1
  }
  for (const c of estado.casas) if (passaEm(cantosDoRetangulo(c[1], c[2], c[3], ...tamanhoDaCasa(c)), canos)) faltas.casaNoAqueduto += 1
  for (const a of estado.aquedutos) for (const p of pilaresDoAqueduto(estado, a)) if (passaEm(cantosDoRetangulo(p.x, p.y, p.giro, 1.4, 2), segs)) faltas.pilarNaRua += 1
  const avenida = estado.ruas.find((r) => r.avenida)
  if (avenida && estado.monumentos.some((m) => m.tipo === 'palacio')) {
    if (avenida.p.some((p) => foraDoEixo(estado, p) > 0.5)) faltas.foraDoEixo += 1
    // Em cada muro que a avenida cruza há um portão bem no eixo; o do círculo vizinho não é com ela.
    const eixo = linhaDaRua(avenida)
    const cruza = (m) => tracosDaMuralha(estado, m).some((l) => l.slice(1).some((b, i) => eixo.slice(1).some((d, k) => cruzamentoDosTrechos(l[i], b, eixo[k], d))))
    for (const m of estado.muralhas) if (cruza(m) && !partesDaMuralha(estado, m).portoes.some((p) => p.vao > avenida.largura && foraDoEixo(estado, [p.x, p.y]) < 0.5)) faltas.foraDoEixo += 1
  }
  return faltas
}
