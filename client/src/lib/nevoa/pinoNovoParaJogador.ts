/**
 * O PINO NOVO NO RECORTE (31/12/2026). O de antes não passa por aqui. A lista do que vai é escrita campo a campo: sem a intenção que o mestre
 * escolheu, sem a regra e sem o andamento. O texto e a foto só vão depois que uma ficha DELA abriu o pino; até lá ele é a cara no mapa.
 */
import { estaTrancado, estadoPara, faltaSoAchar, fechadoPara, jaAbriu } from '../../regras/pinos/quemVe'
import { fiosPara } from '../../regras/pinos/trilha'
import type { MapData, Pin } from '../../types/map'
import type { PinoNaTela } from '../../types/mapa/pinosDeIntencao'

/** O que ela carrega do pino: `saida` já passou pela lista do que vai; `atual` é o do mestre, de agora. */
export function pinoNovoParaJogador(saida: Pin, atual: Pin, fichas: readonly string[]): Pin {
  const { estilo } = atual
  if (estilo === undefined) return saida
  const trancado = estaTrancado(atual)
  const aberto = !trancado && jaAbriu(atual, fichas)
  const nota = fichas.map((id) => atual.mesa?.notas?.[id]).find((texto) => texto !== undefined)
  const naMesa: PinoNaTela = {
    estado: estadoPara(atual, fichas),
    ...(atual.mesa?.resolvido === true ? { resolvido: true } : {}),
    ...(trancado ? { trancado: true } : {}),
    ...(nota === undefined ? {} : { nota }),
  }
  const { forma, material, icone, fotoNaCabeca, semNome, semSombra, parado } = estilo
  const cara: NonNullable<Pin['estilo']> = {
    // A intenção é do mestre: a "emboscada" não pode ir escrita no fio.
    intencao: 'algo', forma, material, icone,
    ...(fotoNaCabeca === true && saida.image !== null ? { fotoNaCabeca } : {}), ...(semNome === true ? { semNome } : {}), ...(semSombra === true ? { semSombra } : {}), ...(parado === true ? { parado } : {}),
  }
  const { nome, ...semONome } = saida
  const comNome = nome !== undefined && (semNome !== true || aberto) ? { nome } : {}
  if (aberto) return { ...semONome, ...comNome, estilo: cara, naMesa }
  const { id, x, y, kind, cor, escala, locked, camada, longe, soMarco, segredoPublico } = saida
  return {
    id, x, y, kind, description: '', image: fotoNaCabeca === true ? saida.image : null, ...comNome,
    ...(cor === undefined ? {} : { cor }), ...(escala === undefined ? {} : { escala }), ...(locked === undefined ? {} : { locked }), ...(camada === undefined ? {} : { camada }),
    ...(longe === undefined ? {} : { longe }), ...(soMarco === undefined ? {} : { soMarco }), ...(segredoPublico === undefined ? {} : { segredoPublico }),
    estilo: cara, naMesa,
  }
}

/** A loja se soma ao pino depois do recorte (`somados`). No que ela ainda não abriu, não: a marca contaria o que ele guarda. */
export function semALojaDosFechados(somados: readonly Pin[], doRecorte: readonly Pin[], map: Pick<MapData, 'pins'>, fichas: readonly string[]): Pin[] {
  const fechados = new Set(map.pins.flatMap((pin) => (fechadoPara(pin, fichas) ? [pin.id] : [])))
  if (fechados.size === 0) return [...somados]
  const antes = new Map(doRecorte.map((pin) => [pin.id, pin]))
  return somados.map((pin) => (fechados.has(pin.id) ? (antes.get(pin.id) ?? pin) : pin))
}

/** O pino usado longe dela segue como ela o lembra: a colega que o gastou lá do outro lado não conta nada aqui. Sem memória da planta, nada muda. */
export function comUsoLembrado(pins: readonly Pin[], lembrados: ReadonlyMap<string, Pin> | undefined, aVista: (pin: Pin) => boolean): readonly Pin[] {
  if (lembrados === undefined || !pins.some(({ estilo, mesa }) => estilo !== undefined && mesa?.usado === true)) return pins
  return pins.map((pin) => {
    if (pin.estilo === undefined || pin.mesa?.usado !== true || lembrados.get(pin.id)?.mesa?.usado === true || aVista(pin)) return pin
    const { usado: _usado, ...mesa } = pin.mesa
    return { ...pin, mesa }
  })
}

/** Um pino escondido que ela ainda não achou e que nada mais esconde dela. `aVista`: o ponto está na luz dela agora. NÃO sai pela rede. */
export interface PinoPorAchar {
  id: string
  aVista: boolean
}

export function pinosPorAchar(pins: readonly Pin[], fichas: readonly string[], map: MapData, chegaria: (pin: Pin) => boolean, aVista: (pin: Pin) => boolean): PinoPorAchar[] {
  if (fichas.length === 0) return []
  return pins.flatMap((pin) => (faltaSoAchar(pin, fichas, map.pinosDoMapa) && chegaria(pin) ? [{ id: pin.id, aVista: aVista(pin) }] : []))
}

/** O fio pelos pinos que ela já abriu e que estão neste recorte. */
export function comFiosVistos(recorte: MapData, map: MapData, fichas: readonly string[]): MapData {
  if (map.trilhasDePinos === undefined || fichas.length === 0) return recorte
  const doMestre = new Map(map.pins.map((pin) => [pin.id, pin]))
  const abertos = new Set(recorte.pins.flatMap(({ id }) => {
    const pin = doMestre.get(id)
    return pin !== undefined && jaAbriu(pin, fichas) ? [id] : []
  }))
  const fiosVistos = fiosPara(map.trilhasDePinos, abertos)
  return fiosVistos.length === 0 ? recorte : { ...recorte, fiosVistos }
}
