/**
 * A COR DO MÓVEL NA EDIÇÃO EM MASSA (22/12/2026, item 26). No móvel com textura a "Cor" é o MATERIAL do 1º lugar dele
 * (a madeira da cadeira, a pedra do poço), o mesmo que a ficha oferece em amostras (`components/MaterialDaPeca.tsx`);
 * no de linhas, é a cor livre do preenchimento. Pura, fora o estilo do mapa aberto (`meioTermoLigado`).
 */
import { MATERIAIS, LUGARES_DE_MATERIAL, ehMaterial, materialMaisPerto, type IdDoMaterial } from '../../texturas/meioTermo/materiais'
import type { Prop } from '../../types/map'
import { meioTermoLigado } from '../estiloDoMapa'
import { ehMovelVazado, normalizarCorDoMovel } from '../mobilia'
import { formaDoMoinho } from '../mobilia/cataVento'
import { saiComTextura } from '../mobilia/desenhoDoMovel'
import { formaDaPonte, lugarDaPonteNaForma } from '../mobilia/ponte'

/** O material do 1º lugar do móvel: o nome do lugar, o que dá para escolher e o que vale agora. */
export interface MaterialDoMovel {
  /** "Madeira", "Pedra", "Mourões"... */
  readonly lugar: string
  readonly opcoes: readonly IdDoMaterial[]
  readonly marcado: IdDoMaterial | null
}

/** O 1º lugar muda o desenho na forma de agora? A ponte de pedra não mostra a madeira, e o moinho de torre tem cores dele. */
function lugarValeNaForma(prop: Prop, lugar: string): boolean {
  if (prop.mobilia === 'ponte') return lugarDaPonteNaForma(formaDaPonte(prop.mobiliaForma), lugar)
  if (prop.mobilia === 'moinho') return formaDoMoinho(prop.mobiliaForma) === 'classico'
  return true
}

/** O material que a "Cor" muda neste móvel; `null` = não é móvel com textura, ou o 1º lugar não é escolha. */
export function materialDoMovel(prop: Prop): MaterialDoMovel | null {
  if (prop.mobilia === undefined || !saiComTextura(prop, meioTermoLigado())) return null
  const lugar = LUGARES_DE_MATERIAL[prop.mobilia].at(0)
  if (lugar === undefined || !lugarValeNaForma(prop, lugar.id)) return null
  const opcoes = lugar.opcoes.filter(ehMaterial)
  if (opcoes.length < 2) return null
  const marcado = materialMaisPerto(normalizarCorDoMovel(prop.mobiliaCor), lugar)
  return { lugar: lugar.nome, opcoes, marcado: ehMaterial(marcado) ? marcado : null }
}

/** A cor muda alguma coisa no desenho deste objeto? A imagem importada, o móvel vazado e o de linhas sem preencher, não. */
export function movelAceitaCor(prop: Prop): boolean {
  if (prop.mobilia === undefined) return false
  if (materialDoMovel(prop) !== null) return true
  return !saiComTextura(prop, meioTermoLigado()) && !ehMovelVazado(prop.mobilia) && prop.mobiliaPreenchido !== false
}

/** As amostras que servem a TODOS os móveis: `null` quando algum não é de material, ou quando não há opção em comum. */
export function materialEmComum(moveis: readonly Prop[]): MaterialDoMovel | null {
  const [primeiro, ...outros] = moveis.map(materialDoMovel)
  if (primeiro === undefined || primeiro === null) return null
  let { lugar, opcoes, marcado } = primeiro
  for (const outro of outros) {
    if (outro === null) return null
    opcoes = opcoes.filter((opcao) => outro.opcoes.includes(opcao))
    if (outro.lugar !== lugar) lugar = 'Material'
    if (outro.marcado !== marcado) marcado = null
  }
  return opcoes.length === 0 ? null : { lugar, opcoes, marcado }
}

/** A cor que grava o material: o tom oficial dele, o mesmo que a ficha do móvel grava. */
export function corDoMaterial(id: IdDoMaterial): string {
  return MATERIAIS[id].hex
}
