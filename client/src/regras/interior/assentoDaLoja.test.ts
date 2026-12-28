import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { EPOCAS } from '../../types/mapa/epoca'
import { assentosDaSala, lugaresDoPiso } from '../vida/assentos'
import { mobiliarSala } from './aplicar'
import { modeloDeInterior } from './modelos'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { todasAsVariantes } from './variantes'

/*
 * A LOJA TEM ONDE SENTAR (volta 1 do conselho da V2, 18/12/2026): o dono pediu "tipo na loja eles se sentam na
 * cadeira", e a Loja pronta não tinha assento nenhum; o Senta da gente dizia "0 lugares". A Loja de base e toda variante
 * com balcão põem o lojista atrás do balcão (ou ao lado dele, sem corredor), e a regra de onde se senta
 * (`regras/vida/assentos.ts`) faz quem senta ali olhar para o balcão. A Casa do mercador, que pede as variantes da
 * Loja na zona da frente, também.
 *
 * A LANCHONETE (28/12/2026): a cabine tem encosto dos dois lados, e se entra nela pela ponta aberta. Com a chegada só por trás
 * do encosto, metade dos lugares ficava sem caminho e quase um quarto das cabines não servia a ninguém.
 */

const TIPOS_DO_LOJISTA = new Set(['banqueta', 'cadeiraGiratoria'])
/** O balcão liso e o da loja de conveniência, com a caixa registradora. */
const BALCOES = new Set<string | undefined>(['balcao', 'balcaoComCaixa'])
/** A parte dos lugares das cabines que tem de servir na 8x6 (medido: 95%; o que falta é o banco com outro móvel na ponta). */
const CABINES_SERVEM = 0.9
const VEZES_DA_LANCHONETE = 12

function mapaDa(sala: SalaDeProva): MapData {
  return { ...createEmptyMap('loja', 'Loja', 40, 30, GRADE_DE_PROVA), ...sala.mapa }
}

/** Os lugares do lojista na sala mobiliada e a mesa para onde cada um olha (o tipo do móvel). */
function lugaresDoLojista(map: MapData, salaId: string): { mesa: string | undefined }[] {
  const lojistas = new Set(map.props.filter((p) => p.mobilia !== undefined && TIPOS_DO_LOJISTA.has(p.mobilia)).map((p) => p.id))
  return assentosDaSala(map, salaId)
    .filter((a) => lojistas.has(a.objeto))
    .map((a) => ({ mesa: map.props.find((p) => p.id === a.mesa)?.mobilia }))
}

it('a Loja e as variantes com balcão põem o lojista, e quem senta nele olha para o balcão; a Casa do mercador também; e nas cabines da lanchonete se senta', () => {
  const loja = modeloDeInterior('loja')
  const casa = modeloDeInterior('casaInteira')
  if (loja === undefined || casa === undefined) throw new Error('sem modelo')
  const erros: string[] = []
  let conferidas = 0

  // A base numa 6x5 e cada variante com balcão na sala ideal dela, em cada época em que serve.
  const comBalcao = todasAsVariantes(loja).filter((v) => v.pecas.some((p) => p.id === 'lojista' && p.obrigatoria))
  const pedidos = [{ id: 'base', ideal: [6, 5] as const, epocas: EPOCAS, padrao: 'medio' as const }, ...comBalcao.map((v) => ({ id: v.id, ideal: v.ideal, epocas: v.epoca === 'ambas' ? EPOCAS : [v.epoca], padrao: v.padroes?.[0] ?? 'medio' }))]
  for (const pedido of pedidos) {
    const [w, h] = pedido.ideal
    const sala = salaDeProva({ nome: `${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] })
    for (const epoca of pedido.epocas) {
      let n = 0
      const r = mobiliarSala(mapaDa(sala), { salaId: sala.salaId, modeloId: 'loja', modo: 'trocar', vez: 1, opcoes: { epoca, padrao: pedido.padrao, variante: pedido.id } }, () => `m${(n += 1)}`)
      conferidas += 1
      const lugares = lugaresDoLojista(r.map, sala.salaId)
      if (lugares.length === 0) erros.push(`${pedido.id} (${epoca}) na ${sala.nome}: sem lugar do lojista; faltou ${JSON.stringify(r.faltou)}`)
      else if (!lugares.every((l) => BALCOES.has(l.mesa))) erros.push(`${pedido.id} (${epoca}): o lojista olha para ${JSON.stringify(lugares)}`)
    }
  }

  // A Casa do mercador na casa de 31x15 (a da Vila Tasmaturi): a loja da frente tem o lojista olhando para o balcão.
  const grande = salaDeProva({ nome: '31x15', pontos: retangulo(31, 15), portas: [{ aresta: 2, casa: 15 }] })
  let mercadores = 0
  for (let vez = 1; vez <= 12 && mercadores < 3; vez += 1) {
    let n = 0
    const r = mobiliarSala(mapaDa(grande), { salaId: grande.salaId, modeloId: 'casaInteira', modo: 'trocar', vez, opcoes: { epoca: 'medieval', padrao: 'medio' } }, () => `m${(n += 1)}`)
    if (r.variante !== 'casaDoMercador') continue
    mercadores += 1
    const lugares = lugaresDoLojista(r.map, grande.salaId).filter((l) => l.mesa === 'balcao')
    if (lugares.length === 0) erros.push(`Casa do mercador, vez ${vez}: nenhum lojista olhando para o balcão`)
  }

  // A lanchonete moderna na 8x6: toda cabine recebe gente, e quase todo lugar dela tem por onde se chegar.
  const lanchonete = salaDeProva({ nome: 'lanchonete 8x6', pontos: retangulo(8, 6), portas: [{ aresta: 2, casa: 4 }] })
  let [desenhados, servem] = [0, 0]
  for (let vez = 1; vez <= VEZES_DA_LANCHONETE; vez += 1) {
    let n = 0
    const r = mobiliarSala(mapaDa(lanchonete), { salaId: lanchonete.salaId, modeloId: 'taverna', modo: 'trocar', vez, opcoes: { epoca: 'moderno', padrao: 'medio', variante: 'lanchonete' } }, () => `m${(n += 1)}`)
    const cabines = new Set(r.map.props.filter((p) => p.mobilia === 'mesaDeLanchonete').map((p) => p.id))
    const ocupaveis = assentosDaSala(r.map, lanchonete.salaId).filter((a) => cabines.has(a.objeto))
    desenhados += lugaresDoPiso(r.map, 0).filter((a) => cabines.has(a.objeto)).length
    servem += ocupaveis.length
    for (const id of cabines) if (!ocupaveis.some((a) => a.objeto === id)) erros.push(`Lanchonete, vez ${vez}: a cabine ${id} não serve a ninguém`)
  }

  expect(erros).toEqual([])
  expect(desenhados, 'a lanchonete saiu sem cabine').toBeGreaterThan(0)
  expect(servem / desenhados, `lugares das cabines que servem: ${servem} de ${desenhados}`).toBeGreaterThanOrEqual(CABINES_SERVEM)
  expect(conferidas).toBeGreaterThanOrEqual(7)
  expect(mercadores, 'a Casa do mercador não saiu em 12 vezes').toBeGreaterThan(0)
})
