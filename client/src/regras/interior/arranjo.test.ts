import { describe, expect, it } from 'vitest'
import { arranjar, type Arranjo } from './arranjo'
import { faixaLivre } from './faixaLivre'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, noPoligono, OPOSTO, vizinha, type GradeDaSala, gradeDaSala } from './gradeDaSala'
import { dividirEmZonas, recortesDasZonas } from './zonas'
import { MODELOS_DE_INTERIOR, modeloDeInterior, type ModeloDeInterior, type PapelDaPeca } from './modelos'
import { EPOCAS, PADROES_DA_ZONA } from '../../types/mapa/epoca'
import { formaDeL, retangulo, salaDeProva, salaGrandeSorteada, salaSorteada, type SalaDeProva } from './salasDeProva.fixture'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { RegionPoint } from '../../types/map'
import { tocaACaixa } from './paredeTorta'
import { varianteDoModelo } from './variantes'
import { arranjarNaSala } from './casaInteira'
import { CASA_INTEIRA } from './modelos/casaInteira'

/*
 * Os 2 testes da I1 (PARTE-4): "nunca bloqueia porta" (200 sementes) e "cabe de 3x3 a 20x20". A conferência aqui não
 * usa o estado do arranjo: lê os móveis como vão ao mapa (centro, giro e pegada em px), refaz as casas que a pegada
 * de verdade cobre e mede a sobreposição pela pegada, não pela casa (a peça "junto" anda até a beira do móvel e entra
 * na sobra do bloco dele; a peça da parede torta gira e entra na sobra da borda).
 */

/** Os cantos da pegada no quadro da grade, em casas, encolhidos 1 px. */
function cantosNaGrade(g: GradeDaSala, p: Arranjo['pecas'][number]): RegionPoint[] {
  return cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
}

/** As casas que a pegada cobre de verdade (-1 = fora da grade). */
function casasDoMovel(g: GradeDaSala, cantos: readonly RegionPoint[]): number[] {
  const xs = cantos.map((c) => c.x)
  const ys = cantos.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.floor(Math.min(...ys)); l <= Math.floor(Math.max(...ys)); l += 1) {
    for (let c = Math.floor(Math.min(...xs)); c <= Math.floor(Math.max(...xs)); c += 1) {
      if (!tocaACaixa(cantos, c, l, c + 1, l + 1)) continue
      out.push(l < 0 || c < 0 || c >= g.colunas || l >= g.linhas ? -1 : l * g.colunas + c)
    }
  }
  return out
}

/** Dois quadriláteros convexos se sobrepõem (encostar não conta): separação por eixos. */
function sobrepoem(a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean {
  for (const q of [a, b]) {
    for (let k = 0; k < 4; k += 1) {
      const ex = -(q[(k + 1) % 4].y - q[k].y)
      const ey = q[(k + 1) % 4].x - q[k].x
      const pa = a.map((p) => p.x * ex + p.y * ey)
      const pb = b.map((p) => p.x * ex + p.y * ey)
      const tam = Math.hypot(ex, ey)
      if (Math.max(...pa) <= Math.min(...pb) + 0.01 * tam || Math.max(...pb) <= Math.min(...pa) + 0.01 * tam) return false
    }
  }
  return true
}

/**
 * As costas na divisa frente a frente (volta 3 do conselho, 18/12/2026): a divisa entre duas zonas da Casa inteira aceita
 * costas nas mesmas casas dos dois lados, então o móvel de uma zona fica de costas para o da outra, nunca de costas para
 * o vão. Conta os pares de casas vizinhas de zonas diferentes, os que aceitam costas e os desencontrados.
 */
function costasNaDivisa(g: GradeDaSala): { pares: number; comCostas: number; desencontradas: number } {
  const pedidas = Array.from({ length: 7 }, (_, k) => ({ onde: k === 0 ? ('entrada' as const) : k % 2 === 1 ? ('frente' as const) : ('fundo' as const), peso: 1 }))
  const d = dividirEmZonas(g, pedidas)
  const out = { pares: 0, comCostas: 0, desencontradas: 0 }
  if (d === null) return out
  const recortes = recortesDasZonas(g, d, { costasNaDivisa: true })
  const dona = new Int32Array(g.dentro.length).fill(-1)
  d.zonas.forEach((z, k) => {
    for (let l = 0; l < z.r.ch; l += 1) for (let c = 0; c < z.r.cw; c += 1) dona[(z.r.l + l) * g.colunas + z.r.c + c] = k
  })
  const local = (i: number, k: number): number => (Math.floor(i / g.colunas) - d.zonas[k].r.l) * d.zonas[k].r.cw + (i % g.colunas) - d.zonas[k].r.c
  for (let i = 0; i < dona.length; i += 1) {
    const a = dona[i]
    if (a < 0 || g.dentro[i] === 0) continue
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      const b = j < 0 ? -1 : dona[j]
      if (b < 0 || b === a || g.dentro[j] === 0) continue
      const daqui = (recortes[a].encosto[local(i, a)] & BIT_DO_LADO[lado]) !== 0
      const dela = (recortes[b].encosto[local(j, b)] & BIT_DO_LADO[OPOSTO[lado]]) !== 0
      out.pares += 1
      if (daqui) out.comCostas += 1
      if (daqui !== dela) out.desencontradas += 1
    }
  }
  return out
}

interface Defeitos {
  fora: number
  sobreposta: number
  chaoSobMovel: number
  naFaixa: number
  portaSemCaminho: number
  semChegada: number
}

/**
 * O papel de cada peça posta, pela variante que a pôs. Na Casa inteira, pela zona: as peças saem zona a zona, na ordem
 * de `Arranjo.zonas`, e cada zona diz o modelo e a variante dela (sem isso, a mesa cercada de cadeiras da cozinha
 * contava como "sem chegada").
 */
function papeisDasPecas(modelo: ModeloDeInterior, arranjo: Arranjo): (PapelDaPeca | undefined)[] {
  const papel = (m: ModeloDeInterior | undefined, variante: string | undefined, peca: string): PapelDaPeca | undefined =>
    m === undefined ? undefined : varianteDoModelo(m, variante).pecas.find((x) => x.id === peca.split(':')[0])?.papel
  if (arranjo.zonas === undefined) return arranjo.pecas.map((p) => papel(modelo, arranjo.variante, p.peca))
  const out: (PapelDaPeca | undefined)[] = []
  for (const z of arranjo.zonas) {
    const daZona = modeloDeInterior(z.modelo)
    for (let k = 0; k < z.pecas; k += 1) out.push(papel(daZona, z.variante, arranjo.pecas[out.length].peca))
  }
  return out
}

/** Confere um arranjo pelos móveis que saem dele. */
function conferir(sala: SalaDeProva, modelo: ModeloDeInterior, arranjo: Arranjo): Defeitos {
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${sala.nome}`)
  const poligono = sala.mapa.regions[0].points
  const contorno = (g.poligono ?? []).map((p) => ({ x: (p.x - g.quadro.origem.x) / g.lado, y: (p.y - g.quadro.origem.y) / g.lado }))
  const casaInteiraNaSala = (i: number): boolean => {
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    return [{ x: c + 0.05, y: l + 0.05 }, { x: c + 0.95, y: l + 0.05 }, { x: c + 0.95, y: l + 0.95 }, { x: c + 0.05, y: l + 0.95 }].every((q) => noPoligono(q, contorno, 0))
  }
  const faixa = faixaLivre(g)
  const d: Defeitos = { fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
  const bloqueada = new Uint8Array(g.dentro.length)
  const casasDe: number[][] = []
  const cantosDe = arranjo.pecas.map((p) => cantosNaGrade(g, p))
  arranjo.pecas.forEach((p, k) => {
    const casas = casasDoMovel(g, cantosDe[k])
    casasDe.push(casas)
    const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    // Fora: um canto fora do contorno, ou uma casa fora da sala que não é a sobra da borda (a sub-sala, por exemplo).
    if (casas.includes(-1) || !cantos.every((c) => noPoligono(c, poligono)) || casas.some((i) => i >= 0 && g.dentro[i] === 0 && casaInteiraNaSala(i))) d.fora += 1
    for (let j = 0; j < k; j += 1) {
      if (!sobrepoem(cantosDe[k], cantosDe[j])) continue
      const chao = Number(ehMovelDoChao(p.tipo)) + Number(ehMovelDoChao(arranjo.pecas[j].tipo))
      if (chao === 1) d.chaoSobMovel += 1
      else d.sobreposta += 1
    }
    if (ehMovelDoChao(p.tipo)) return
    for (const i of casas) {
      if (i < 0 || g.dentro[i] === 0) continue
      bloqueada[i] = 1
      if (faixa.reservada[i] === 1) d.naFaixa += 1
    }
  })
  for (let i = 0; i < bloqueada.length; i += 1) if (g.ocupada[i] === 1) bloqueada[i] = 1
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = [g.portas[0].ancora].filter((i) => bloqueada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j < 0 || (g.barra[i] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || bloqueada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  }
  for (const porta of g.portas) if (alcancada[porta.ancora] === 0) d.portaSemCaminho += 1
  const papeis = papeisDasPecas(modelo, arranjo)
  arranjo.pecas.forEach((p, k) => {
    const papel = papeis[k]
    // A mesa se usa pelas cadeiras em volta: quem precisa de chegada é a cadeira (o id dela termina em ':cadeira').
    const mesaCercada = papel === 'mesaComCadeiras' && !p.peca.endsWith(':cadeira')
    if (ehMovelDoChao(p.tipo) || papel === 'enfeite' || mesaCercada) return
    const chega = casasDe[k].some((i) => i >= 0 && g.dentro[i] === 1 && LADOS.some((lado) => {
      const j = vizinha(g, i, lado)
      return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1
    }))
    if (!chega) d.semChegada += 1
  })
  return d
}

describe('arranjo dos interiores (I1 e I2, os 12 modelos)', () => {
  it('teste 1, nunca bloqueia porta: 200 sementes, 12 modelos nas 2 épocas e 3 padrões, salas de 3x3 a 20x20 e em L, de 1 a 4 portas; e a Casa inteira em salas de 96 casas para cima', () => {
    const total: Defeitos = { fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
    const exemplos: string[] = []
    let pecas = 0
    const versoes = new Set<string>()
    const divisas = { pares: 0, comCostas: 0, desencontradas: 0 }
    for (let semente = 1; semente <= 200; semente += 1) {
      const sala = salaSorteada(semente)
      // A Casa inteira só aparece na sala de 96 casas livres para cima: a dela é outra, do mesmo sorteio.
      const casa = salaGrandeSorteada(semente)
      const gDaCasa = gradeDaSala(casa.mapa, casa.salaId)
      if (gDaCasa !== null) {
        const n = costasNaDivisa(gDaCasa)
        divisas.pares += n.pares
        divisas.comCostas += n.comCostas
        divisas.desencontradas += n.desencontradas
      }
      for (const [daVez, modelos] of [[sala, MODELOS_DE_INTERIOR], [casa, [CASA_INTEIRA]]] as const) {
        const g = gradeDaSala(daVez.mapa, daVez.salaId)
        expect(g, daVez.nome).not.toBeNull()
        if (g === null) continue
        for (const modelo of modelos) {
          const arranjo = arranjarNaSala(g, modelo, { semente, epoca: EPOCAS[semente % 2], padrao: PADROES_DA_ZONA[semente % 3] })
          pecas += arranjo.pecas.length
          if (modelo.casaInteira === true) versoes.add(arranjo.variante ?? '')
          const d = conferir(daVez, modelo, arranjo)
          for (const chave of Object.keys(total) as (keyof Defeitos)[]) total[chave] += d[chave]
          if (Object.values(d).some((v) => v > 0) && exemplos.length < 5) exemplos.push(`${modelo.nome} (${arranjo.variante}) na ${daVez.nome}, semente ${semente}: ${JSON.stringify(d)}`)
        }
      }
    }
    expect(exemplos).toEqual([])
    expect(total).toEqual({ fora: 0, sobreposta: 0, chaoSobMovel: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 })
    expect(pecas).toBeGreaterThan(200 * 12 * 2)
    // As 5 versões da Casa inteira passaram pelo laço (cada uma serve a uma época e a uma riqueza).
    expect([...versoes].sort()).toEqual((CASA_INTEIRA.variantes ?? []).map((v) => v.id).sort())
    // As costas na divisa ficam frente a frente nas duas zonas, e a divisa aceita costas de verdade (não é vazio).
    expect(divisas.desencontradas, `costas desencontradas na divisa (de ${divisas.pares} pares)`).toBe(0)
    expect(divisas.comCostas).toBeGreaterThan(divisas.pares / 4)
  }, 60_000)

  it('teste 2, cabe de 3x3 a 20x20: a principal sai ou é nomeada em faltou; mesma semente, mesmo arranjo; 20x20 em até 50 ms', () => {
    const salas = [
      salaDeProva({ nome: '3x3', pontos: retangulo(3, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '4x3', pontos: retangulo(4, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '6x5', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 2 }] }),
      salaDeProva({ nome: 'L 8x7', pontos: formaDeL(8, 7), portas: [{ aresta: 5, casa: 3 }, { aresta: 3, casa: 1 }] }),
      salaDeProva({ nome: '20x20', pontos: retangulo(20, 20), portas: [{ aresta: 2, casa: 9 }, { aresta: 1, casa: 4 }] }),
    ]
    for (const sala of salas) {
      const g = gradeDaSala(sala.mapa, sala.salaId)
      if (g === null) throw new Error(sala.nome)
      for (const modelo of MODELOS_DE_INTERIOR) {
        for (const epoca of EPOCAS) {
          const a = arranjar(g, modelo, { semente: 7, epoca })
          const principal = varianteDoModelo(modelo, a.variante).principal
          const temPrincipal = a.pecas.some((p) => p.peca === principal) || a.faltou.some((f) => f.peca === principal)
          expect(temPrincipal, `${modelo.nome} (${epoca}) na ${sala.nome}`).toBe(true)
          expect(arranjar(g, modelo, { semente: 7, epoca })).toEqual(a)
        }
      }
    }
    const grande = salas[4]
    const tempos: number[] = []
    for (let k = 0; k < 6; k += 1) {
      for (const modelo of MODELOS_DE_INTERIOR) {
        const t0 = performance.now()
        const g = gradeDaSala(grande.mapa, grande.salaId)
        if (g !== null) arranjar(g, modelo, { semente: k + 1 })
        if (k > 0) tempos.push(performance.now() - t0)
      }
    }
    tempos.sort((x, y) => x - y)
    const mediana = tempos[Math.floor(tempos.length / 2)]
    console.info(`20x20: mediana ${mediana.toFixed(1)} ms, pior ${tempos[tempos.length - 1].toFixed(1)} ms`)
    expect(mediana).toBeLessThanOrEqual(50)
  })

  it('cada variante tem a sua peça principal na sala ideal, sem defeito', () => {
    const erros: string[] = []
    let variantes = 0
    for (const modelo of MODELOS_DE_INTERIOR) {
      for (const v of modelo.variantes ?? []) {
        variantes += 1
        const [w, h] = v.ideal
        const sala = salaDeProva({ nome: `${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] })
        const g = gradeDaSala(sala.mapa, sala.salaId)
        if (g === null) throw new Error(sala.nome)
        for (const epoca of v.epoca === 'ambas' ? EPOCAS : [v.epoca]) {
          const a = arranjar(g, modelo, { semente: 1, epoca, padrao: v.padroes?.[0] ?? 'medio', variante: v.id })
          const d = conferir(sala, modelo, a)
          if (!a.pecas.some((p) => p.peca === v.principal)) erros.push(`${v.codigo} ${v.nome} (${epoca}): sem a principal; faltou ${JSON.stringify(a.faltou)}`)
          if (Object.values(d).some((n) => n > 0)) erros.push(`${v.codigo} ${v.nome} (${epoca}): ${JSON.stringify(d)}`)
        }
      }
    }
    expect(erros).toEqual([])
    expect(variantes).toBeGreaterThanOrEqual(60)
  })
})
