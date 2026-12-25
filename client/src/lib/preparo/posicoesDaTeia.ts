/**
 * ONDE CADA ROSTO FICA NA PAREDE (a Teia, plano de 25/12/2026, parte 3), sem
 * tela. Quem se liga fica perto, quem não tem nada a ver fica longe, e ninguém
 * cobre ninguém.
 *
 * Sem sorteio: a mesma teia dá as mesmas posições, em qualquer ordem. Quem já
 * tem lugar (`fixos`: o que o mestre arrastou, e o que a parede já mostrou) não
 * sai dele; o rosto novo entra ao lado de quem se ligou a ele. Assim uma
 * ligação criada no quadro não embaralha a parede inteira.
 */

export interface Ponto {
  readonly x: number
  readonly y: number
}

export interface FioDaTeia {
  readonly de: string
  readonly para: string
}

/** O espaço de um rosto com o nome embaixo (o nome é mais largo que o retrato). */
const LARGURA = 148
const ALTURA = 132
/** O comprimento que um fio procura ter. */
const FIO = 175
const PASSOS = 260
/** Acima de uns 60 rostos num grupo só os passos diminuem: a conta cresce com o quadrado, e abrir não pode travar. */
const FOLEGO = 16_000
const PASSOS_SEM_COBRIR = 80
/** Folga entre um grupo e outro. */
const ENTRE_GRUPOS = 52
/** O ângulo que espalha sem repetir direção (o do miolo do girassol). */
const ANGULO = Math.PI * (3 - Math.sqrt(5))

/** Os dois rostos se cobrem (contando o nome)? */
export function cobre(a: Ponto, b: Ponto): boolean {
  return Math.abs(a.x - b.x) < LARGURA && Math.abs(a.y - b.y) < ALTURA
}

type Movel = { x: number; y: number }

/** Os vizinhos de cada um, em ordem de id (a ordem dos fios no arquivo não conta). */
function vizinhosDe(ids: readonly string[], fios: readonly FioDaTeia[]): Map<string, string[]> {
  const conjuntos = new Map(ids.map((id) => [id, new Set<string>()]))
  for (const { de, para } of fios) {
    if (de === para || !conjuntos.has(de) || !conjuntos.has(para)) continue
    conjuntos.get(de)?.add(para)
    conjuntos.get(para)?.add(de)
  }
  return new Map([...conjuntos].map(([id, vizinhos]) => [id, [...vizinhos].sort()]))
}

/** Os grupos ligados entre si, do maior ao menor; cada um começa pelo rosto com mais fios. */
function gruposDe(ids: readonly string[], vizinhos: ReadonlyMap<string, readonly string[]>): string[][] {
  const grau = (id: string) => vizinhos.get(id)?.length ?? 0
  const vistos = new Set<string>()
  const grupos: string[][] = []
  for (const inicio of [...ids].sort((a, b) => grau(b) - grau(a) || (a < b ? -1 : 1))) {
    if (vistos.has(inicio)) continue
    vistos.add(inicio)
    const grupo = [inicio]
    for (let indice = 0; indice < grupo.length; indice += 1) {
      for (const vizinho of vizinhos.get(grupo[indice] ?? '') ?? []) {
        if (vistos.has(vizinho)) continue
        vistos.add(vizinho)
        grupo.push(vizinho)
      }
    }
    grupos.push(grupo)
  }
  return grupos.sort((a, b) => b.length - a.length)
}

/** Empurra um pouco os que se cobrem, no sentido em que falta menos. `true` = ainda havia algum. */
function afastar(pontos: readonly Movel[]): boolean {
  let havia = false
  pontos.forEach((a, i) => {
    for (let j = i + 1; j < pontos.length; j += 1) {
      const b = pontos[j]
      if (b === undefined || !cobre(a, b)) continue
      havia = true
      const faltaX = LARGURA - Math.abs(a.x - b.x) + 1
      const faltaY = ALTURA - Math.abs(a.y - b.y) + 1
      if (faltaX < faltaY) {
        const lado = a.x <= b.x ? 0.5 : -0.5
        a.x -= faltaX * lado
        b.x += faltaX * lado
      } else {
        const lado = a.y <= b.y ? 0.5 : -0.5
        a.y -= faltaY * lado
        b.y += faltaY * lado
      }
    }
  })
  return havia
}

/** Um grupo inteiro, do zero: os fios puxam, todos se empurram, e cada passo anda menos que o anterior. */
function assentar(grupo: readonly string[], vizinhos: ReadonlyMap<string, readonly string[]>): Map<string, Movel> {
  const pontos = grupo.map((_, indice): Movel => ({ x: Math.cos(indice * ANGULO) * FIO * 0.7 * Math.sqrt(indice), y: Math.sin(indice * ANGULO) * FIO * 0.55 * Math.sqrt(indice) }))
  const indiceDe = new Map(grupo.map((id, indice) => [id, indice]))
  const fios = grupo.flatMap((id, i) => (vizinhos.get(id) ?? []).flatMap((outro) => ((indiceDe.get(outro) ?? -1) > i ? [[i, indiceDe.get(outro) ?? 0] as const] : [])))
  const passos = Math.min(PASSOS, Math.round(FOLEGO / grupo.length))
  for (let passo = 0; passo < passos && grupo.length > 1; passo += 1) {
    const forca = pontos.map((): Movel => ({ x: 0, y: 0 }))
    const puxar = (i: number, j: number, quanto: number, dx: number, dy: number) => {
      const a = forca[i]
      const b = forca[j]
      if (a === undefined || b === undefined) return
      a.x += dx * quanto
      a.y += dy * quanto
      b.x -= dx * quanto
      b.y -= dy * quanto
    }
    pontos.forEach((a, i) => {
      for (let j = i + 1; j < pontos.length; j += 1) {
        const b = pontos[j]
        if (b === undefined) continue
        const dx = a.x - b.x
        const dy = a.y - b.y
        const distancia2 = Math.max(dx * dx + dy * dy, 1)
        // Longe demais não se empurra: senão um grupo grande incha até sair da parede.
        if (distancia2 < FIO * FIO * 6) puxar(i, j, (FIO * FIO) / distancia2 / 2, dx, dy)
      }
      // Um fio de nada para o meio: mantém o grupo junto, e mais deitado que em pé, como a parede.
      const f = forca[i]
      if (f !== undefined) {
        f.x -= a.x * 0.012
        f.y -= a.y * 0.09
      }
    })
    for (const [i, j] of fios) {
      const a = pontos[i]
      const b = pontos[j]
      if (a === undefined || b === undefined) continue
      const dx = a.x - b.x
      const dy = a.y - b.y
      puxar(i, j, -Math.hypot(dx, dy) / FIO / 2, dx, dy)
    }
    const calor = FIO * 0.5 * (1 - passo / passos)
    pontos.forEach((ponto, i) => {
      const { x, y } = forca[i] ?? { x: 0, y: 0 }
      const tamanho = Math.max(Math.hypot(x, y), 0.001)
      ponto.x += (x / tamanho) * Math.min(tamanho, calor)
      ponto.y += (y / tamanho) * Math.min(tamanho, calor)
    })
  }
  for (let passo = 1; passo <= PASSOS_SEM_COBRIR && afastar(pontos); passo += 1) {
    if (passo % 8 !== 0) continue
    // Gente demais para o tamanho: empurrar só troca quem cobre quem. O grupo inteiro abre um pouco.
    for (const ponto of pontos) {
      ponto.x *= 1.05
      ponto.y *= 1.05
    }
  }
  return new Map(grupo.map((id, indice) => [id, pontos[indice] ?? { x: 0, y: 0 }]))
}

/** Anda em espiral (mais larga que alta, como a tela) a partir de `centro` até `serve` dizer que sim. */
function lugarLivre(centro: Ponto, passo: number, serve: (ponto: Ponto) => boolean): Ponto {
  for (let volta = 0; volta < 6000; volta += 1) {
    const raio = passo * Math.sqrt(volta)
    const ponto = { x: Math.round(centro.x + Math.cos(volta * ANGULO) * raio * 1.35), y: Math.round(centro.y + Math.sin(volta * ANGULO) * raio * 0.8) }
    if (serve(ponto)) return ponto
  }
  return centro
}

/** O lugar de cada rosto. `fixos` fica como está; o resto é arrumado em volta. */
export function arrumarTeia(ids: readonly string[], fios: readonly FioDaTeia[], fixos: ReadonlyMap<string, Ponto>): Map<string, Ponto> {
  const todos = [...new Set(ids)].sort()
  const vizinhos = vizinhosDe(todos, fios)
  const postos = new Map<string, Ponto>()
  for (const id of todos) {
    const fixo = fixos.get(id)
    if (fixo !== undefined) postos.set(id, fixo)
  }
  const livre = (ponto: Ponto) => ![...postos.values()].some((outro) => cobre(ponto, outro))
  for (const grupo of gruposDe(todos, vizinhos)) {
    if (grupo.some((id) => postos.has(id))) {
      // O grupo já está na parede: cada um que falta entra perto dos seus que já estão, começando por quem tem algum.
      let faltam = grupo.filter((id) => !postos.has(id))
      while (faltam.length > 0) {
        const id = faltam.find((cada) => vizinhos.get(cada)?.some((vizinho) => postos.has(vizinho))) ?? faltam[0]
        const perto = (vizinhos.get(id ?? '') ?? []).flatMap((vizinho) => postos.get(vizinho) ?? [])
        const soma = perto.reduce((total, ponto) => ({ x: total.x + ponto.x, y: total.y + ponto.y }), { x: 0, y: 0 })
        const centro = { x: soma.x / Math.max(perto.length, 1), y: soma.y / Math.max(perto.length, 1) }
        if (id !== undefined) postos.set(id, lugarLivre(centro, FIO * 0.45, livre))
        faltam = faltam.filter((cada) => cada !== id)
      }
      continue
    }
    const assentados = [...assentar(grupo, vizinhos)]
    const cabe = (centro: Ponto) => assentados.every(([, ponto]) => ![...postos.values()].some((outro) => Math.abs(centro.x + ponto.x - outro.x) < LARGURA + ENTRE_GRUPOS && Math.abs(centro.y + ponto.y - outro.y) < ALTURA + ENTRE_GRUPOS))
    const centro = lugarLivre({ x: 0, y: 0 }, 60, cabe)
    for (const [id, ponto] of assentados) postos.set(id, { x: Math.round(centro.x + ponto.x), y: Math.round(centro.y + ponto.y) })
  }
  return postos
}
