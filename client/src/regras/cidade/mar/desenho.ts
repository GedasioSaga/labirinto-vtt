/**
 * O DESENHO DA CIDADE COM MAR (P46): a costa, as ilhas, o cais e as pontes nascem um depois do outro, e cada um mede a margem que o
 * de antes deixou. No fim vira a planta que `pronta/obra.ts` ergue. As medidas e as folgas são as do protótipo aprovado
 * (`docs/design/cidades/fonte/gestosDaAgua.js`). Em casas, no quadro do desenho. Pura.
 */
import type { FeitioDaObra, ObraDaRua, TravessiaDaRua } from '../../../types/mapa/cidadeDoMar'
import { caixaDosPontos, curto, enxugar, medirLinha, type Ponto } from '../contas'
import type { MedidasDaMuralha } from '../muralha'
import type { BairroDaPlanta, MarcoDaPlanta, MuroDaPlanta, PlantaDaCidade, RuaDaPlanta } from '../pronta/plano'
import type { ChaoDaRua } from '../ruas'
import { aguaEm, fazerCampo, type CaisDoPlano, type CampoDoMar, type FormaDoMar, type MarDoPlano } from './campo'
import { curva } from './curvas'
import { passarDaMoldura } from './margem'
import { murosEmTerra, type MuroNaAgua } from './muroNaAgua'
import { FEITIOS_DO_CAIS, linhaDoCais, linhaDoPier, obraNoMar } from './travessias'

/** O traço da rua e o do bairro perdem o que muda menos que isto, em casas. */
const TOLERANCIA_DA_RUA = 0.6
const TOLERANCIA_DA_AGUA = 0.5
const TOLERANCIA_DO_MURO = 1.5
const MENOR_RUA = 4
const MENOR_CAIS = 5
const MENOR_CONTORNO = 4
/** Bairro fechado por menos que isto não nasce. */
const MENOR_BAIRRO = 8

export interface JeitoDaRua {
  readonly largura?: number
  readonly chao?: ChaoDaRua
}

export interface DesenhoDoMar {
  readonly largura: number
  readonly altura: number
  readonly ruas: readonly RuaDaPlanta[]
  /** Contorno de mar ou de terra. */
  readonly porContorno: (traco: readonly Ponto[], faz: 'agua' | 'terra', beira: FormaDoMar['beira']) => void
  /** Pincelada de mar ou de terra: o rio, a pedra solta. */
  readonly porPincel: (traco: readonly Ponto[], faz: 'agua' | 'terra', tamanho: number, beira: FormaDoMar['beira']) => void
  readonly porForma: (forma: FormaDoMar) => void
  /** O número da rua no desenho, ou `null` se ela ficou curta demais. */
  readonly porRua: (traco: readonly Ponto[], jeito?: JeitoDaRua) => number | null
  /** Cais, píer ou quebra-mar; `false` = não há margem para ele aqui. */
  readonly porCais: (traco: readonly Ponto[], feitio: Exclude<FeitioDaObra, 'costao'>) => boolean
  readonly porMuro: (traco: readonly Ponto[], medidas: MedidasDaMuralha, naAgua: MuroNaAgua) => void
  readonly porBairro: (bairro: BairroDaPlanta) => void
  readonly porMarco: (tipo: MarcoDaPlanta['tipo'], lugar: Ponto) => void
  readonly trocarTravessia: (rua: number, travessia: TravessiaDaRua | undefined) => void
  readonly campo: () => CampoDoMar
  /** A rua com a curva que a tela desenha. */
  readonly linhaDa: (rua: number) => readonly Ponto[]
  /** O que a rua virou na água, em casas andadas na linha. */
  readonly obraDa: (rua: number) => ObraDaRua | undefined
  readonly planta: () => PlantaDaCidade
}

const curtos = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]): Ponto => [curto(x), curto(y)])

/** `margem` = a do mar que já está no mapa, quando o desenho é de uma ilha só: nenhuma forma o muda. */
export function comecarODesenho(base: MarDoPlano['base'], largura: number, altura: number, ruasGrandes: number, margem?: (cais: readonly CaisDoPlano[]) => CampoDoMar): DesenhoDoMar {
  const formas: FormaDoMar[] = []
  const ruas: RuaDaPlanta[] = []
  const linhas: (readonly Ponto[])[] = []
  const muros: { readonly traco: readonly Ponto[]; readonly medidas: MedidasDaMuralha; readonly naAgua: MuroNaAgua }[] = []
  const bairros: BairroDaPlanta[] = []
  const marcos: MarcoDaPlanta[] = []
  let [semCais, comCais]: (CampoDoMar | null)[] = [null, null]

  const caisDoDesenho = (): { p: readonly Ponto[]; largura: number }[] => ruas.filter((r) => r.feitio === 'cais').map((r) => ({ p: r.traco, largura: r.largura }))
  const medir = (cais: readonly CaisDoPlano[]): CampoDoMar => (margem === undefined ? fazerCampo({ base, formas }, largura, altura, cais) : margem(cais))
  const campoDaCosta = (): CampoDoMar => (semCais ??= medir([]))
  const campo = (): CampoDoMar => {
    const cais = caisDoDesenho()
    if (cais.length === 0) return campoDaCosta()
    return (comCais ??= medir(cais))
  }
  const porForma = (forma: FormaDoMar): void => {
    formas.push({ ...forma, p: passarDaMoldura(curtos(enxugar(forma.p, TOLERANCIA_DA_AGUA)), largura, altura) })
    semCais = null
    comCais = null
  }
  const guardar = (rua: RuaDaPlanta): number => {
    ruas.push(rua)
    linhas.push(rua.feitio === 'cais' ? rua.traco : curva(rua.traco))
    return ruas.length - 1
  }
  const obraDa = (k: number): ObraDaRua | undefined => obraNoMar(campo(), { ...ruas[k], linha: linhas[k] }, 1)

  return {
    largura, altura, ruas, porForma, campo, obraDa,
    porContorno: (traco, faz, beira) => {
      const [x0, y0, x1, y1] = caixaDosPontos(traco)
      if (traco.length > 2 && x1 - x0 >= MENOR_CONTORNO && y1 - y0 >= MENOR_CONTORNO) porForma({ faz, p: traco, beira })
    },
    porPincel: (traco, faz, tamanho, beira) => porForma({ faz, p: traco, raio: tamanho / 2, beira }),
    porRua: (traco, { largura: larga = 3, chao = 'paralelepipedo' } = {}) => {
      const p = curtos(enxugar(traco, TOLERANCIA_DA_RUA))
      return p.length < 2 || medirLinha(p).total < MENOR_RUA ? null : guardar({ traco: p, largura: larga, chao })
    },
    porCais: (traco, feitio) => {
      const { largura: larga, chao } = FEITIOS_DO_CAIS[feitio]
      const p = curtos(enxugar(traco, TOLERANCIA_DA_AGUA))
      if (p.length < 2 || medirLinha(p).total < MENOR_CAIS) return false
      const linha = feitio === 'cais' ? linhaDoCais(campoDaCosta(), p, larga) : feitio === 'pier' ? linhaDoPier(campo(), p) : p
      if (linha === null) return false
      guardar({ traco: linha, largura: larga, chao, feitio })
      if (feitio === 'cais') comCais = null
      return true
    },
    porMuro: (traco, medidas, naAgua) => { muros.push({ traco: curtos(enxugar(traco, TOLERANCIA_DO_MURO)), medidas, naAgua }) },
    porBairro: (bairro) => {
      const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
      // O bairro não passa da moldura do desenho.
      if (x1 - x0 >= MENOR_BAIRRO && y1 - y0 >= MENOR_BAIRRO) bairros.push({ ...bairro, contorno: bairro.contorno.map(([x, y]): Ponto => [Math.min(largura, Math.max(0, x)), Math.min(altura, Math.max(0, y))]) })
    },
    porMarco: (tipo, [x, y]) => { marcos.push({ tipo, x: curto(x), y: curto(y) }) },
    trocarTravessia: (k, travessia) => {
      const { travessia: _antes, ...rua } = ruas[k]
      ruas[k] = travessia === undefined ? rua : { ...rua, travessia }
    },
    linhaDa: (k) => linhas[k],
    planta: () => ({
      largura, altura, ruasGrandes, ruas, bairros,
      muralhas: muros.flatMap(({ traco, medidas, naAgua }) => murosEmTerra(campo(), traco, medidas.largura, naAgua).map((t): MuroDaPlanta => ({ traco: t, medidas }))),
      mar: { base, formas, marcos },
    }),
  }
}

/** Há terra a mais de `folga` casas da areia? É o que a cidade de anéis pergunta antes de pôr rua e bairro. */
export const secoNoCampo = (campo: CampoDoMar) => (x: number, y: number, folga: number): boolean => aguaEm(campo, x, y) < -3.4 - folga
