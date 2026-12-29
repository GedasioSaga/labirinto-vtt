import type { MapData, TipoMobilia } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { objetosDoComodo } from '../citados'
import { noPoligono } from '../gradeDaSala'
import { modeloDeInterior } from '../modelos'
import { FAMILIA_DO_MOVEL, type FamiliaDoMovel } from '../regua/moveis'
import { modeloPeloNome, modeloSugerido } from '../sugestao'
import type { ComodoAchado } from './comodosAchados'

/*
 * O QUE CADA CÔMODO PARECE SER (27/12/2026, a casa com as paredes do dono): o palpite que a tela mostra ao lado do cômodo
 * e o dono troca. Vale primeiro o que ele disse (o nome da Sala, o texto escrito dentro), depois o móvel que já está lá,
 * e só então o tamanho e as portas. O nome da CASA ("Taverna do Javali") diz o cômodo principal dela, no lugar da sala de
 * estar. Pura.
 */

/** De onde saiu o palpite; a frase é da tela (`components/interior/rotulosDosComodos.ts`). */
export type PorqueParece =
  | { readonly de: 'nome' | 'texto' | 'casa'; readonly escrito: string }
  | { readonly de: 'movel'; readonly tipo: TipoMobilia }
  | { readonly de: 'casaDeUm' | 'corredor' | 'apertado' | 'daRua' | 'maior' | 'pequeno' | 'pertoDaSala' | 'resto' }

export interface Palpite {
  readonly comodoId: string
  /** `null` = melhor deixar como está: o corredor e o canto apertado. */
  readonly modelo: string | null
  readonly porque: PorqueParece
}

type MapaDasPistas = Pick<MapData, 'regions' | 'props' | 'drawings'>

const SEM_PISTA: Omit<Palpite, 'comodoId'> = { modelo: null, porque: { de: 'apertado' } }

const SALA = 'salaDeEstar'
const COZINHA = 'cozinha'
const BANHEIRO = 'banheiro'
const QUARTO = 'quarto'
const DEPOSITO = 'deposito'

/** Corredor: estreito, comprido e com duas saídas. */
const LARGURA_DO_CORREDOR = 2
const PROPORCAO_DO_CORREDOR = 2.5
/** Abaixo disto, em casas, nenhum modelo cabe direito. */
const MENOR_COM_MOVEL = 4
/** O cômodo pequeno: banheiro ou depósito. */
const MAIOR_PEQUENO = 8
/** A cozinha sem nome pede ao menos isto, em casas. */
const MENOR_COZINHA = 9
/** Do segundo quarto em diante, maior que isto, em casas, é sala. */
const MAIOR_QUARTO = 40
/** Acima disto o arranjo do quarto fica num canto e sobra chão vazio; a cozinha e a sala enchem (medido em 27/12/2026). */
const MAIOR_QUARTO_CHEIO = 64

const MODELO_DA_FAMILIA: Readonly<Partial<Record<FamiliaDoMovel, string>>> = { cama: QUARTO, cozinha: COZINHA, frio: COZINHA, banheiro: BANHEIRO, oficina: 'ferraria', animal: 'estabulo' }
/** Os que dizem o cômodo e não estão nas famílias da régua, ou estão numa que não diz (o caixão não faz um templo). */
const MODELO_DO_MOVEL: Readonly<Partial<Record<TipoMobilia, string>>> = {
  balcao: 'loja', balcaoDeTaverna: 'taverna', altar: 'templo', altarRedondo: 'templo', latrinaDeCela: 'cela', tinaDeMadeira: BANHEIRO, redeDeDormir: QUARTO,
  leitoHospitalar: 'hospital', mesaDeCirurgia: 'hospital', bancadaDeRadio: 'salaDeRadio', radarDeParede: 'salaDeRadio',
}

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

function modeloDoMovel(tipo: TipoMobilia): string | undefined {
  const familia = FAMILIA_DO_MOVEL.get(tipo)
  return MODELO_DO_MOVEL[tipo] ?? (familia === undefined ? undefined : MODELO_DA_FAMILIA[familia])
}

/** O texto escrito no chão do cômodo que diz o que ele é. */
function textoDeDentro(map: MapaDasPistas, c: ComodoAchado): { readonly modelo: string; readonly escrito: string } | undefined {
  for (const d of map.drawings) {
    if (d.kind !== 'text' || pisoDe(d) !== pisoDe(c.regiao)) continue
    const p = { x: d.x, y: d.y }
    if (!noPoligono(p, c.regiao.points) || c.buracos.some((b) => noPoligono(p, b, 0))) continue
    const modelo = modeloPeloNome(d.text)
    if (modelo !== undefined) return { modelo, escrito: d.text }
  }
  return undefined
}

/** O modelo que mais móveis do cômodo dizem; empate, o do primeiro móvel. */
function peloMovel(map: MapaDasPistas, c: ComodoAchado): { readonly modelo: string; readonly tipo: TipoMobilia } | undefined {
  const votos = new Map<string, { n: number; tipo: TipoMobilia }>()
  for (const p of objetosDoComodo(map, c.regiao)) {
    if (p.mobilia === undefined) continue
    const modelo = modeloDoMovel(p.mobilia)
    if (modelo === undefined) continue
    const antes = votos.get(modelo)
    votos.set(modelo, { n: (antes?.n ?? 0) + 1, tipo: antes?.tipo ?? p.mobilia })
  }
  const melhor = [...votos].sort((a, b) => b[1].n - a[1].n)[0]
  return melhor === undefined ? undefined : { modelo: melhor[0], tipo: melhor[1].tipo }
}

/** O que o próprio cômodo diz, sem olhar os outros. */
function peloQueTem(map: MapaDasPistas, c: ComodoAchado): Omit<Palpite, 'comodoId'> | undefined {
  const nome = c.emprestada ? '' : (c.regiao.room?.name ?? '')
  const peloNome = modeloPeloNome(nome)
  if (peloNome !== undefined) return { modelo: peloNome, porque: { de: 'nome', escrito: nome } }
  const texto = textoDeDentro(map, c)
  if (texto !== undefined) return { modelo: texto.modelo, porque: { de: 'texto', escrito: texto.escrito } }
  const movel = peloMovel(map, c)
  if (movel !== undefined) return { modelo: movel.modelo, porque: { de: 'movel', tipo: movel.tipo } }
  return undefined
}

/** O que está escrito sobre o cômodo: o texto que deu o palpite ou, sem ele, o nome da Sala dele. Diz a versão do modelo (`comAVersaoDoNome`). */
export function oEscritoDoComodo(porque: PorqueParece, c: ComodoAchado): string {
  if (porque.de === 'nome' || porque.de === 'texto' || porque.de === 'casa') return porque.escrito
  return c.emprestada ? '' : (c.regiao.room?.name ?? '')
}

function ehCorredor(c: ComodoAchado): boolean {
  const [menor, maior] = [Math.min(c.colunas, c.linhas), Math.max(c.colunas, c.linhas)]
  return menor <= LARGURA_DO_CORREDOR && maior >= menor * PROPORCAO_DO_CORREDOR && c.portas.length >= 2
}

const menorPrimeiro = (a: ComodoAchado, b: ComodoAchado): number => a.casas - b.casas

/** O palpite de cada cômodo, na ordem da lista. O modelo que não é da época vira depósito. `nomeDaCasa`: o da Sala que a casa é. */
export function oQueParecem(map: MapaDasPistas, comodos: readonly ComodoAchado[], epoca: Epoca, nomeDaCasa = ''): Palpite[] {
  const palpites = new Map<string, Omit<Palpite, 'comodoId'>>()
  for (const c of comodos) {
    const dito = peloQueTem(map, c)
    if (dito !== undefined) palpites.set(c.id, dito)
    else if (comodos.length === 1) palpites.set(c.id, { modelo: modeloSugerido('', c.casas), porque: { de: 'casaDeUm' } })
    else if (ehCorredor(c)) palpites.set(c.id, { modelo: null, porque: { de: 'corredor' } })
    else if (c.casas < MENOR_COM_MOVEL) palpites.set(c.id, { modelo: null, porque: { de: 'apertado' } })
  }
  const semPalpite = (): ComodoAchado[] => comodos.filter((c) => !palpites.has(c.id))
  const ja = (modelo: string): ComodoAchado | undefined => comodos.find((c) => palpites.get(c.id)?.modelo === modelo)

  // A "Sala 3" não diz mais que o tamanho: o porquê segue sendo a porta da rua.
  const principal = modeloPeloNome(nomeDaCasa) ?? SALA
  const peloNomeDaCasa = principal !== SALA
  if (ja(principal) === undefined) {
    const daRua = semPalpite().filter((c) => c.portas.some((p) => p.daRua))
    const maior = [...(daRua.length > 0 ? daRua : semPalpite())].sort(menorPrimeiro).pop()
    if (maior !== undefined && peloNomeDaCasa) palpites.set(maior.id, { modelo: principal, porque: { de: 'casa', escrito: nomeDaCasa } })
    else if (maior !== undefined && maior.casas > MAIOR_PEQUENO) palpites.set(maior.id, { modelo: SALA, porque: { de: daRua.length > 0 ? 'daRua' : 'maior' } })
  }
  for (const c of semPalpite()) if (c.casas <= MAIOR_PEQUENO) palpites.set(c.id, { modelo: ja(BANHEIRO) === undefined ? BANHEIRO : DEPOSITO, porque: { de: 'pequeno' } })
  if (ja(COZINHA) === undefined && semPalpite().length >= 2) {
    const sala = ja(principal)
    const servem = semPalpite().filter((c) => c.casas >= MENOR_COZINHA).sort(menorPrimeiro)
    // Só o menor serve de quarto: a cozinha vai para um dos grandes.
    const doQuarto = ja(QUARTO) === undefined && servem.length > 1 && servem[0].casas <= MAIOR_QUARTO_CHEIO && servem[1].casas > MAIOR_QUARTO_CHEIO
    const daCozinha = doQuarto ? servem.slice(1) : servem
    const colada = daCozinha.find((c) => sala !== undefined && c.vizinhos.includes(sala.id))
    const cozinha = colada ?? daCozinha[0]
    if (cozinha !== undefined) palpites.set(cozinha.id, { modelo: COZINHA, porque: { de: colada === undefined ? 'resto' : 'pertoDaSala' } })
  }
  // Uma casa sem quarto é mais estranha que um quarto grande: o menor que sobra é quarto em qualquer tamanho.
  for (const c of semPalpite().sort(menorPrimeiro)) palpites.set(c.id, { modelo: c.casas <= MAIOR_QUARTO || ja(QUARTO) === undefined ? QUARTO : SALA, porque: { de: 'resto' } })

  return comodos.map((c) => {
    const { modelo, porque } = palpites.get(c.id) ?? SEM_PISTA
    const daEpoca = modelo === null ? undefined : modeloDeInterior(modelo)?.epoca
    return { comodoId: c.id, modelo: modelo !== null && daEpoca !== 'ambas' && daEpoca !== epoca ? DEPOSITO : modelo, porque }
  })
}
