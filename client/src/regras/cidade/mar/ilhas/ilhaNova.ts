/** A ILHA NOVA (P58): o bairro contornado no mar nasce com terra e praia em volta e, depois das casas, com um píer. Pura. */
import { caixaDosPontos, comprimento, distanciaDaLinha, enxugar, numeroDoTexto, type Ponto } from '../../contas'
import { fazerGestoDaRua } from '../../gestosDaRua'
import type { ResultadoDoGesto } from '../../resultado'
import type { CenaDaCidade } from '../../terreno'
import { aguaEm, rumoDoMar, type CampoDoMar } from '../campo'
import { campoDaCena } from '../campoDaCena'
import { amostrar } from '../curvas'
import { noNivel } from '../margem'
import { comTerraNova } from './gestosDasIlhas'
import { pontoNaTerra, terrasDoMar } from './terras'

/** O menor lado do bairro: com menos que isto a frase é a do bairro pequeno. */
const MENOR_LADO = 8
/** Até onde o píer da ilha nova avança no mar. */
const PIER_DA_ILHA = 11
/** Em quantos pontos do píer se confere o mar livre. */
const PROVAS_DO_PIER = 9

export function ilhaNova(cena: CenaDaCidade, traco: readonly Ponto[], contornar: (cena: CenaDaCidade) => ResultadoDoGesto): ResultadoDoGesto {
  const contorno = enxugar(traco, 0.6)
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const terra = contorno.length < 3 || x1 - x0 < MENOR_LADO || y1 - y0 < MENOR_LADO ? null : comTerraNova(cena, contorno)
  if (terra === null) return contornar(cena)
  const bairro = contornar(terra.cena)
  // Sem bairro, a terra também não fica.
  if (bairro.bairro === undefined || bairro.cena.mar === undefined) return { ...bairro, cena }
  const fim = comPier(bairro, bairro.bairro)
  // A praia nova passa do bairro: o quintal se refaz na cidade toda.
  const { mexida: _doBairro, ...inteiro } = fim
  const casas = fim.nasceram === 1 ? '1 casa' : `${fim.nasceram} casas`
  const nota = fim === bairro ? `Ilha nova com ${casas}. Não coube um píer nela: puxe um pelo modo Cais.` : `Ilha nova com ${casas} e um píer. Puxe uma rua até outra ilha para ligar as duas.`
  const terras = terrasDoMar(bairro.cena.mar)
  const dela = terras.donoDe((x0 + x1) / 2, (y0 + y1) / 2, 9)
  return { ...inteiro, ilha: { ...terra.ilha, ...(dela === null ? {} : { em: pontoNaTerra(terras, dela) }), nota } }
}

/** O bairro com um píer: sai de uma ponta das ruas dele ou, se dali não há mar livre, de outro lado da ilha. */
function comPier(bairro: ResultadoDoGesto, numero: number): ResultadoDoGesto {
  const { cena } = bairro
  const campo = campoDaCena(cena)
  const dele = cena.bairros.find((b) => b.id === numero)
  if (campo === null || dele === undefined) return bairro
  const doBairro = cena.ruas.filter((r) => r.bairro === numero)
  const pontas = [false, true].flatMap((beco) => doBairro.filter((r) => r.beco === beco).flatMap((r) => [r.linha[0], r.linha[r.linha.length - 1]]).sort((a, b) => aguaEm(campo, b[0], b[1]) - aguaEm(campo, a[0], a[1])))
  for (const pe of [...pontas, ...amostrar([...dele.contorno, dele.contorno[0]], 3)]) {
    const traco = pierSaindoDe(cena, campo, pe)
    if (traco === null) continue
    const r = fazerGestoDaRua(cena, { tipo: 'puxarRua', id: `cidade-rua-${numeroDoTexto(traco.flat().map((v) => Math.round(v * 10)).join()).toString(36)}`, traco, largura: 2.5, chao: 'terra-batida', feitio: 'pier' })
    if (r.ruasTrocadas.length === 0) continue
    return { ...bairro, cena: r.cena, nasceram: bairro.nasceram - r.sairam + r.nasceram, ruasTrocadas: [...bairro.ruasTrocadas, ...r.ruasTrocadas], obras: [...(bairro.obras ?? []), ...(r.obras ?? [])] }
  }
  return bairro
}

/** Um píer deste pé para o mar fundo, ou `null` se no caminho há outra margem, outra obra ou a borda do mapa. */
function pierSaindoDe({ mar, ruas }: CenaDaCidade, campo: CampoDoMar, pe: Ponto): readonly Ponto[] | null {
  const margem = noNivel(campo, pe[0], pe[1], 0.5)
  if (mar === undefined || margem === null || comprimento(margem[0] - pe[0], margem[1] - pe[1]) > PIER_DA_ILHA) return null
  const rumo = rumoDoMar(campo, margem[0], margem[1])
  if (rumo === null) return null
  const em = (d: number): Ponto => [margem[0] + rumo[0] * d, margem[1] + rumo[1] * d]
  const obras = ruas.filter((r) => r.obra !== undefined).map((r) => ({ linha: r.linha, folga: r.largura / 2 + 2.5 }))
  for (const alcance of [PIER_DA_ILHA, PIER_DA_ILHA * 0.7]) {
    const livre = Array.from({ length: PROVAS_DO_PIER }, (_, k) => em((alcance * (k + 1)) / PROVAS_DO_PIER)).every(([x, y], k) =>
      x > 1 && y > 1 && x < mar.largura - 1 && y < mar.altura - 1 && aguaEm(campo, x, y) > Math.min(2, 0.4 + k * 0.4) && obras.every((o) => distanciaDaLinha(o.linha, x, y) > o.folga))
    if (livre) return [comprimento(margem[0] - pe[0], margem[1] - pe[1]) > 1.5 ? pe : em(-3), margem, em(alcance)]
  }
  return null
}

