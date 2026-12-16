/**
 * A VISTA DO JOGADOR, a regra: nomes e alturas de prédio de verdade, o secreto igual para todos e o contorno
 * verdadeiro do olhar para baixo (os três "pronto quando" do conselho que a regra decide sozinha).
 */
import { describe, expect, it } from 'vitest'
import type { AberturaParaBaixo, AlturaDoPiso } from '../types/map'
import { areaQueDaParaVer, areaVistaDeCima, caixaDe, contornoVerdadeiro, dentroDoPoligono, quemApareceDeCima } from './olharParaBaixo'
import { andaresNaImagem, avisoDoSecreto, comporRetrato, divisasIguais, FUMACA_DO_RETRATO, MAX_ANDARES_DO_RETRATO, nivelDoAndar, ordemDosAndares } from './vistaDoPredio'

/** "Prédio alto": SUB, SOLO e N01 a N11, com o N07 secreto. */
const NOMES = ['SUB', 'SOLO', ...Array.from({ length: 11 }, (_, i) => `N${String(i + 1).padStart(2, '0')}`)]
const predioAlto = (secreto = 'N07') => {
  const andares = ordemDosAndares(NOMES.map((rotulo) => ({ rotulo, secreto: rotulo === secreto })), [])
  return andaresNaImagem(andares, divisasIguais(andares.map((a) => a.rotulo)))
}

describe('Retrato do prédio: nomes de até 4 letras e até 20 andares', () => {
  it('lê a altura de SUB, SOLO, N07, B2, 7F e não inventa altura para L', () => {
    expect(['SUB', 'SOLO', 'T', 'N07', 'B2', 'SUB2', '7F', '2SS', 'L'].map(nivelDoAndar)).toEqual([-1, 0, 0, 7, -2, -2, 7, -2, null])
    const alto = predioAlto()
    expect(alto.map((a) => a.rotulo)).toEqual(['N11', 'N10', 'N09', 'N08', 'N07', 'N06', 'N05', 'N04', 'N03', 'N02', 'N01', 'SOLO', 'SUB'])
    expect(alto[alto.length - 1]?.y1).toBe(1)
    const vinteECinco = Array.from({ length: 25 }, (_, i) => ({ rotulo: `N${i}`, secreto: false }))
    expect(ordemDosAndares(vinteECinco, [])).toHaveLength(MAX_ANDARES_DO_RETRATO)
  })

  it('o secreto no meio: o número entrega (N06 para N08) até "Sem número", que vale igual para todos', () => {
    const alto = predioAlto()
    expect(avisoDoSecreto(alto, undefined)).toEqual({ tipo: 'entrega', de: 'N06', para: 'N08' })
    expect(avisoDoSecreto(alto, 'semNumero')).toEqual({ tipo: 'naoEntrega' })
    // Bia conhece tudo menos o secreto; Caio só o N08 e o SOLO; Nina achou o secreto. Os nomes que leem são os mesmos.
    const conhece = { bia: (r: string) => r !== 'N07', caio: (r: string) => r === 'N08' || r === 'SOLO', nina: () => true }
    const imagens = Object.values(conhece).map((sabe) => comporRetrato(alto, sabe, 'N08', 'semNumero'))
    for (const pedacos of imagens) for (const p of pedacos) if (p.tipo === 'aceso') expect(p.nome).toBe(/\d/.test(p.rotulo) ? '' : p.rotulo)
    // Quem não achou o secreto nem recebe o pedaço dele; a fumaça tem sempre a mesma altura.
    const caio = imagens[1] ?? []
    expect(caio.some((p) => p.rotulo === 'N07')).toBe(false)
    expect(imagens[0]?.some((p) => p.rotulo === 'N07')).toBe(false)
    expect(imagens[2]?.some((p) => p.rotulo === 'N07')).toBe(true)
    for (const p of caio.filter((x) => x.tipo === 'fumaca')) expect(p.d1 - p.d0).toBeCloseTo(FUMACA_DO_RETRATO, 6)
  })
})

/** O ponto está a menos de um centésimo de px de algum lado do polígono. */
function naBorda(p: { x: number; y: number }, poligono: readonly { x: number; y: number }[]): boolean {
  return poligono.some((a, i) => {
    const b = poligono[(i + 1) % poligono.length] ?? a
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) < 0.01
  })
}

describe('Olhar para baixo: o contorno verdadeiro', () => {
  const CASA = 50
  const sacada = (altura: AlturaDoPiso, deOnde: AberturaParaBaixo['deOnde']): AberturaParaBaixo => ({
    id: 'a', tipo: 'sacada', fundo: 'andar', mostrar: 'parada', deOnde, altura, cenaDeBaixo: 's-baixo', prumo: { x: 40, y: -30 },
    pontos: [{ x: 300, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 300 }, { x: 300, y: 300 }],
  })
  const buraco = (altura: AlturaDoPiso, deOnde: AberturaParaBaixo['deOnde']): AberturaParaBaixo => ({
    ...sacada(altura, deOnde), tipo: 'buraco', pontos: [{ x: 80, y: 120 }, { x: 180, y: 100 }, { x: 200, y: 200 }, { x: 140, y: 170 }, { x: 90, y: 230 }],
  })

  it('em Baixa, Média e Alta, nas duas aberturas e com a ficha em toda a volta, nada do que ela vê fica fora da área pintada', () => {
    for (const altura of ['baixa', 'media', 'alta'] as const) {
      for (const deOnde of ['beira', 'qualquer'] as const) {
        for (const a of [sacada(altura, deOnde), buraco(altura, deOnde)]) {
          const contorno = contornoVerdadeiro(a, CASA)
          for (let gx = -2; gx <= 14; gx += 1) {
            for (let gy = -2; gy <= 10; gy += 1) {
              for (const p of areaVistaDeCima(a, { x: gx * CASA + 25, y: gy * CASA + 25 }, CASA)) {
                // A borda da área conta: a folga é de um centésimo de px.
                expect(dentroDoPoligono(p, contorno) || naBorda(p, contorno), `${altura} ${deOnde} ${a.tipo} (${gx},${gy})`).toBe(true)
              }
            }
          }
        }
      }
    }
  })

  it('a área pintada fica cortada pelas paredes: só sobre o chão das salas à mostra, e sem sala é o contorno inteiro', () => {
    const a = sacada('media', 'beira')
    const contorno = contornoVerdadeiro(a, CASA)
    const c = caixaDe(contorno)
    const meio = (c.x0 + c.x1) / 2
    // A adega acaba numa parede no meio do contorno; do outro lado, uma sala secreta que nunca entra.
    const retangulo = (x0: number, x1: number) => [{ x: x0, y: c.y0 - 100 }, { x: x1, y: c.y0 - 100 }, { x: x1, y: c.y1 + 100 }, { x: x0, y: c.y1 + 100 }]
    const area = areaQueDaParaVer(a, CASA, [{ points: retangulo(c.x0 - 100, meio) }, { points: retangulo(meio, c.x1 + 100), secret: true }])
    expect(area).toHaveLength(1)
    const xs = (area[0] ?? []).map((p) => p.x)
    expect(Math.max(...xs)).toBeCloseTo(meio, 6)
    expect(Math.min(...xs)).toBeCloseTo(c.x0, 6)
    for (const p of area[0] ?? []) expect(dentroDoPoligono(p, contorno) || naBorda(p, contorno)).toBe(true)
    expect(areaQueDaParaVer(a, CASA, [])).toEqual([contorno])
  })

  it('Imagem parada nunca mostra quem está lá; Ao vivo mostra só quem cai dentro da abertura', () => {
    const a = sacada('media', 'beira')
    const guarda = { id: 'guarda', x: 440, y: 170 }
    const longe = { id: 'longe', x: 1400, y: 900 }
    expect(quemApareceDeCima(a, { x: 400, y: 320 }, [guarda, longe], CASA)).toEqual([])
    expect(quemApareceDeCima({ ...a, mostrar: 'aoVivo' }, { x: 400, y: 320 }, [guarda, longe], CASA).map((f) => f.id)).toEqual(['guarda'])
  })
})
