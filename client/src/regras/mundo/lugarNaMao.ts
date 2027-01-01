/**
 * O LUGAR NA MÃO: trocar o que ele é, tirar e copiar. O nome, a nota, o segredo e a cena dele moram no número do lugar, e por isso o número
 * nunca muda. E nada aqui abre às jogadoras um chão que o mestre não abriu.
 */
import type { GestoDoMundo, MundoDaCena, TipoDeLugar } from '../../types/mapa/mundo'
import { RAIO_DO_COMECO, comecoDoGrupo, ehSegredo, grupoParaEla } from './conhecido'
import { ALT, GROSSA, LARG, celula } from './base'
import type { Lugar, Mundo } from './tipos'

/** Quanto a cópia nasce para o lado, em `u`. */
const LADO_DA_COPIA = 56

/**
 * O que o grupo conhece nasce em volta da primeira capital. Se ela sai ou vira outra coisa, o começo pularia para a seguinte e a folha das
 * jogadoras se abriria lá sozinha: o começo de antes fica gravado no lugar dele.
 */
function comOMesmoComeco(cena: MundoDaCena, mundo: Mundo, depois: Lugar[]): MundoDaCena {
  const era = comecoDoGrupo(mundo), { conhecido = [] } = cena
  if (!era || era.id === comecoDoGrupo({ lugares: depois })?.id) return cena
  // Depois de "Revelar tudo" ou "Esconder tudo" o começo já não abre chão nenhum: só a bandeira do grupo precisa ficar.
  const grupo = grupoParaEla(mundo, cena), soBandeira = conhecido.some((c) => c.tipo === 'tudo' || c.tipo === 'nada')
  return { ...cena, ...(grupo && { grupo }), ...(!soBandeira && { conhecido: [{ tipo: 'nada' }, { tipo: 'abriu', pts: [era.x, era.y], raio: RAIO_DO_COMECO }, ...conhecido] }) }
}

/** O que o lugar é agora. O mundo da tela leva um segundo para se refazer, e o cartão não espera por ele. */
export function tipoAgora({ gestos = [] }: MundoDaCena, l: Lugar): TipoDeLugar {
  let { tipo } = l
  for (const g of gestos) if (g.tipo === 'lugar' && g.id === l.id) tipo = g.qual
  return tipo
}
/** Uma vila que vira cidade. O lugar que nasceu do sorteio passa a ser dele, com o mesmo número e no mesmo ponto. */
export function trocarTipoDoLugar(cena: MundoDaCena, mundo: Mundo, l: Lugar, qual: TipoDeLugar): MundoDaCena {
  if (tipoAgora(cena, l) === qual) return cena
  const { gestos = [], nomes = {}, segredos = {} } = cena, dele = gestos.some((g) => g.tipo === 'lugar' && g.id === l.id), virou: Lugar = { ...l, tipo: qual }
  const novos: GestoDoMundo[] = dele ? gestos.map((g) => (g.tipo === 'lugar' && g.id === l.id ? { ...g, qual } : g)) : [...gestos, { tipo: 'tirar', id: l.id }, { tipo: 'lugar', id: l.id, qual, x: l.x, y: l.y }]
  const depois = dele ? mundo.lugares.map((q) => (q.id === l.id ? virou : q)) : [...mundo.lugares.filter((q) => q.id !== l.id), virou]
  return {
    ...comOMesmoComeco(cena, mundo, depois), gestos: novos,
    // O nome sorteado puxa o tipo ("Ruínas de..."): o que está no mapa fica.
    nomes: { ...nomes, [l.id]: nomes[l.id] ?? l.nome },
    // O lugar misterioso é segredo sem ninguém ter dito: ao virar cidade, ele continua sendo.
    ...(ehSegredo(l, segredos) && { segredos: { ...segredos, [l.id]: true } }),
  }
}

export const tirarLugar = (cena: MundoDaCena, mundo: Mundo, l: Lugar): MundoDaCena => ({ ...comOMesmoComeco(cena, mundo, mundo.lugares.filter((q) => q.id !== l.id)), gestos: [...(cena.gestos ?? []), { tipo: 'tirar', id: l.id }] })

/** Outro do mesmo tipo, no primeiro lado que tiver terra. O nome, a nota e a cena são só do primeiro; o segredo vale para os dois. Sem terra em volta, nada. */
export function copiarLugar(cena: MundoDaCena, { terra }: Mundo, l: Lugar, id: string): MundoDaCena | null {
  const { gestos = [], segredos = {} } = cena
  for (let i = 0; i < 8; i += 1) {
    const x = Math.round(l.x + Math.cos(i * Math.PI / 4) * LADO_DA_COPIA), y = Math.round(l.y + Math.sin(i * Math.PI / 4) * LADO_DA_COPIA)
    if (x > 0 && y > 0 && x < LARG && y < ALT && terra[celula(GROSSA, x, y)] > 0) return { ...cena, gestos: [...gestos, { tipo: 'lugar', id, qual: l.tipo, x, y }], ...(ehSegredo(l, segredos) && { segredos: { ...segredos, [id]: true } }) }
  }
  return null
}
