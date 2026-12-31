/**
 * OS CÔMODOS DA BASE MOBILIADOS: cada uso tem o que encosta na parede e o que fica no meio. O móvel nunca para na frente de uma porta, nunca entra
 * em outro, e o que fecharia o caminho entre duas portas sai. Tudo em casas; a sala é uma caixa reta. Puro.
 */
import type { TipoMobilia } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { girado, meio, type ObjetoDaBase, type Obra, type Reto } from './obra'

/** Um móvel da lista: o tipo, a versão e quantos. O que encosta na parede tem o encosto no norte da peça. */
interface Item {
  readonly tipo: TipoMobilia
  readonly quantos: number
  readonly versao?: string
  /** Quanto espaço deixar até o próximo da mesma parede. */
  readonly vao?: number
}

interface Arrumacao {
  readonly parede: readonly Item[]
  /** No meio: um só, com as cadeiras em volta; ou fileiras que enchem a sala. */
  readonly meio?: { readonly tipo: TipoMobilia; readonly versao?: string; readonly fileiras?: Ponto; readonly cadeiras?: TipoMobilia; readonly tapete?: TipoMobilia }
  /** O que é do chão: não barra e pode ficar embaixo do resto. */
  readonly chao: string
}

const i = (tipo: TipoMobilia, quantos = 1, versao?: string, vao?: number): Item => ({ tipo, quantos, ...(versao === undefined ? {} : { versao }), ...(vao === undefined ? {} : { vao }) })

export const USOS_DO_COMODO = {
  guerra: { chao: 'taco-espinha', meio: { tipo: 'mesaDeMapas', versao: 'deGuerra', cadeiras: 'cadeiraDeEspaldarAlto', tapete: 'tapeteComBarra' }, parede: [i('painelDeComando', 1, 'ligado'), i('bandeiraComprida', 2), i('mapaDeParede'), i('estanteDeRolos'), i('estanteDeLivros'), i('globoTerrestre'), i('periscopio', 1, 'emUso'), i('radarDeParede')] },
  gabinete: { chao: 'taco-espinha', meio: { tipo: 'escrivaninha', cadeiras: 'poltrona', tapete: 'tapeteComBarra' }, parede: [i('estanteDeLivros', 2), i('quadroDePatentes'), i('bandeiraComprida', 2), i('cofre'), i('navioNaGarrafa'), i('globoTerrestre'), i('sofa'), i('mapaDeParede')] },
  quarto: { chao: 'assoalho-claro', meio: undefined, parede: [i('camaDeDossel'), i('criadoMudo', 1), i('guardaRoupa'), i('espelhoDeParede'), i('bauDeViagem'), i('poltrona')] },
  mapas: { chao: 'taco-espinha', meio: { tipo: 'mesaDeNavegacao', cadeiras: 'banqueta' }, parede: [i('estanteDeRolos', 2), i('mapaDeParede'), i('bussolaDeAmpulheta'), i('telescopio'), i('pilhaDeLivros')] },
  dormitorio: { chao: 'assoalho-claro', meio: { tipo: 'mesaQuadrada', cadeiras: 'banqueta' }, parede: [i('beliche', 5, 'daTropa', 0.6), i('armarioDeFerro', 2), i('beliche', 5, 'daTropa', 0.6), i('bauDeViagem', 2), i('cabideDeParede')] },
  banho: { chao: 'azulejo-branco', parede: [i('chuveiroColetivo', 3, undefined, 0.2), i('piaDupla'), i('vasoSanitarioModerno', 2), i('cestoDeRoupa')] },
  refeitorio: { chao: 'lajotas', meio: { tipo: 'bancadaDeRancho', versao: 'servida', fileiras: [5.2, 3] }, parede: [i('aparador', 2), i('barrilNoCavalete'), i('bandeiraComprida', 2), i('quadroDeAvisos'), i('prateleiraDePotes')] },
  cozinha: { chao: 'lajotas', meio: { tipo: 'mesaDeCorte' }, parede: [i('fogaoALenhaDeFerro', 2), i('pia'), i('prateleiraDePratos'), i('barril', 2), i('sacosDeGrao'), i('ganchoComCarne')] },
  despensa: { chao: 'lajotas', parede: [i('prateleiraDeDeposito', 2), i('barrisDeitados'), i('sacosDeGrao', 2), i('barrilDePeixe'), i('pilhaDeCaixas')] },
  leitos: { chao: 'azulejo-branco', meio: { tipo: 'carrinhoDeEmergencia' }, parede: [i('leitoHospitalar', 4, undefined, 1.1), i('armarioDeRemedios'), i('leitoHospitalar', 4, undefined, 1.1), i('pia'), i('biomboHospitalar')] },
  cirurgia: { chao: 'azulejo-branco', meio: { tipo: 'mesaDeCirurgia' }, parede: [i('armarioDeRemedios', 2), i('pia'), i('bandejaDeInstrumentos'), i('suporteDeSoro'), i('cilindroDeOxigenio')] },
  remedios: { chao: 'azulejo-branco', parede: [i('gaveteiroDeBoticario'), i('prateleiraDeFrascos', 2), i('armarioDeRemedios'), i('mesa')] },
  armas: { chao: 'concreto', meio: { tipo: 'bancadaDeFerramentas' }, parede: [i('armarioDeArmas', 4, 'cheio', 0.2), i('caixasDeMunicao', 2, 'daMarinha'), i('suporteDeArmas', 2), i('manequimComArmadura')] },
  municao: { chao: 'concreto', parede: [i('caixasDeMunicao', 3, 'daMarinha'), i('pilhaDeBalasDeCanhao', 3, 'noBerco', 0.3), i('barrilDePolvora', 3, undefined, 0.2), i('prateleiraDeDeposito')] },
  polvora: { chao: 'concreto', meio: { tipo: 'barrilDePolvora', fileiras: [1.9, 1.7] }, parede: [i('pilhaDeBalasDeCanhao', 4, 'noBerco', 0.4), i('caixasDeMunicao', 3, 'daMarinha'), i('placaDePerigo')] },
  guarda: { chao: 'lajotas-escuras', meio: { tipo: 'mesaDoCarcereiro', cadeiras: 'cadeira' }, parede: [i('quadroDeChaves'), i('armarioDeArmas', 1, 'cheio'), i('bancoDePedra'), i('lanternaGradeada')] },
  cela: { chao: 'tijolo-de-cela', parede: [i('catreDeFerro'), i('latrinaDeCela'), i('grilhoesDeParede'), i('esteiraDePalha')] },
  radio: { chao: 'taco-espinha', meio: { tipo: 'mesaDeComunicacoes', cadeiras: 'cadeiraGiratoria' }, parede: [i('bancadaDeRadio'), i('painelDeComando', 1, 'ligado'), i('radarDeParede'), i('consoleDeControle', 1, 'ligado'), i('mapaDeParede'), i('rackDeServidor')] },
  gerador: { chao: 'chapa-antiderrapante', meio: { tipo: 'geradorDeFora', versao: 'ligado' }, parede: [i('quadroDeDisjuntores'), i('caixaDeForca'), i('tanqueDeCombustivel'), i('canosDeParede')] },
  oficina: { chao: 'chao-de-metal', meio: { tipo: 'motorDeAeronave' }, parede: [i('bancadaDeInventor'), i('tornoDeVolante'), i('guinchoDeMotor'), i('bancadaDeFerramentas'), i('pilhaDeCaixas'), i('carrinhoDeFerramentas'), i('morsaDePoste')] },
  deposito: { chao: 'concreto', parede: [i('prateleiraDeDeposito', 3), i('pilhaDeCaixas', 2), i('cordasEnroladas'), i('paletesDeMadeira', 2, undefined, 0.2), i('barril', 3, undefined, 0.1)] },
  hangar: { chao: 'chapa-antiderrapante', meio: { tipo: 'planadorAVapor' }, parede: [i('bancadaDeFerramentas', 2), i('caixoteDeFerramentas', 2), i('heliceDeAeronave'), i('tanqueDeCombustivel'), i('motorDeAeronave')] },
  salaDaCasa: { chao: 'assoalho-claro', meio: { tipo: 'mesa', cadeiras: 'cadeira' }, parede: [i('lareira'), i('fogao'), i('pia'), i('armario'), i('estanteDeLivros'), i('barril')] },
  quartoDaCasa: { chao: 'assoalho-claro', parede: [i('camaDeCasal'), i('criadoMudo'), i('guardaRoupa'), i('bau')] },
  saguao: { chao: 'laje-de-base', meio: { tipo: 'estatuaDoAlmirante', versao: 'deBronze' }, parede: [i('bandeiraComprida', 4, undefined, 1.6), i('armarioDeArmas', 2, 'cheio'), i('bancoDeEncosto', 2), i('quadroDeAvisos')] },
  mirante: { chao: 'laje-de-base', meio: { tipo: 'mastroDeSinais', versao: 'comBandeiras' }, parede: [i('telescopio', 2), i('caixasDeMunicao', 1, 'daMarinha'), i('lanternaDeSinais', 2), i('bancoDeEncosto')] },
} as const satisfies Record<string, Arrumacao>
export type UsoDoComodo = keyof typeof USOS_DO_COMODO

/** Quanto do chão a parede toma de cada lado, e o vão livre na frente de uma porta. */
const DA_PAREDE = 0.28
const LARGURA_DA_PASSAGEM = 1.7
const FUNDO_DA_PASSAGEM = 1.5
const VAO_ENTRE_MOVEIS = 0.25
const PASSO_DA_VISTORIA = 0.5
/** A folga da vistoria: o corpo de quem anda e mais um pouco, para o vão não depender de onde a grade cai. */
const CORPO = 0.58

interface Caixinha {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}
const caixa = ([x, y]: Ponto, w: number, h: number): Caixinha => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 })
const batem = (a: Caixinha, b: Caixinha, folga = 0): boolean => a.x0 < b.x1 + folga && a.x1 > b.x0 - folga && a.y0 < b.y1 + folga && a.y1 > b.y0 - folga

/** O lado da sala em que a porta está: 0 = norte, 1 = leste, 2 = sul, 3 = oeste; `null` = não é desta sala. */
function ladoDaPorta({ de, ate }: Reto, [x, y]: Ponto): 0 | 1 | 2 | 3 | null {
  if (x > de[0] - 0.1 && x < ate[0] + 0.1) {
    if (Math.abs(y - de[1]) < 0.1) return 0
    if (Math.abs(y - ate[1]) < 0.1) return 2
  }
  if (y > de[1] - 0.1 && y < ate[1] + 0.1) {
    if (Math.abs(x - ate[0]) < 0.1) return 1
    if (Math.abs(x - de[0]) < 0.1) return 3
  }
  return null
}

/** De porta em porta se anda? Vistoria em quadrados de meia casa, com o corpo de quem anda. */
function passa({ x0, y0, x1, y1 }: Caixinha, moveis: readonly Caixinha[], portas: readonly Ponto[]): boolean {
  if (portas.length < 1) return true
  const [L, A] = [Math.max(1, Math.floor((x1 - x0) / PASSO_DA_VISTORIA)), Math.max(1, Math.floor((y1 - y0) / PASSO_DA_VISTORIA))]
  const livre = Array.from({ length: L * A }, (_, q) => {
    const [x, y] = [x0 + ((q % L) + 0.5) * PASSO_DA_VISTORIA, y0 + (Math.floor(q / L) + 0.5) * PASSO_DA_VISTORIA]
    return !moveis.some((m) => x > m.x0 - CORPO && x < m.x1 + CORPO && y > m.y0 - CORPO && y < m.y1 + CORPO)
  })
  const daCasa = ([x, y]: Ponto): number => Math.min(L - 1, Math.max(0, Math.floor((x - x0) / PASSO_DA_VISTORIA))) + Math.min(A - 1, Math.max(0, Math.floor((y - y0) / PASSO_DA_VISTORIA))) * L
  const visto = new Set([daCasa(portas[0])])
  const fila = [...visto]
  for (let q = fila.pop(); q !== undefined; q = fila.pop()) {
    const [c, l] = [q % L, Math.floor(q / L)]
    for (const [dc, dl] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [nc, nl] = [c + dc, l + dl]
      const v = nl * L + nc
      if (nc < 0 || nl < 0 || nc >= L || nl >= A || visto.has(v) || !livre[v]) continue
      visto.add(v)
      fila.push(v)
    }
  }
  // Chega a cada porta e a pelo menos um terço do chão: a sala não fica cortada ao meio.
  return portas.every((p) => visto.has(daCasa(p))) && visto.size >= Math.min(4, livre.filter(Boolean).length * 0.34)
}

const DO_CHAO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['tapeteComBarra'])

/** Os móveis de um cômodo, já no lugar deles na planta. `vazio` = quanto da mobília falta (0 a 1), nas bases abandonadas e destruídas. */
export function mobiliar(o: Obra, uso: UsoDoComodo, sala: Reto, portas: readonly Ponto[], vazio = 0, andar?: number): void {
  const { parede, meio: noMeio }: Arrumacao = USOS_DO_COMODO[uso]
  const dentro: Caixinha = { x0: sala.de[0] + DA_PAREDE, y0: sala.de[1] + DA_PAREDE, x1: sala.ate[0] - DA_PAREDE, y1: sala.ate[1] - DA_PAREDE }
  const daqui = portas.flatMap((p) => {
    const lado = ladoDaPorta(sala, p)
    return lado === null ? [] : [{ p, lado }]
  })
  const FORA: readonly Ponto[] = [[0, 1], [-1, 0], [0, -1], [1, 0]]
  const passagens = daqui.map(({ p, lado }) => {
    const [dx, dy] = FORA[lado]
    return caixa([p[0] + dx * FUNDO_DA_PASSAGEM * 0.5, p[1] + dy * FUNDO_DA_PASSAGEM * 0.5], dx === 0 ? LARGURA_DA_PASSAGEM : FUNDO_DA_PASSAGEM, dy === 0 ? LARGURA_DA_PASSAGEM : FUNDO_DA_PASSAGEM)
  })
  const pes = daqui.map(({ p, lado }): Ponto => [p[0] + FORA[lado][0] * 0.8, p[1] + FORA[lado][1] * 0.8])
  const postos: { readonly objeto: ObjetoDaBase; readonly caixa: Caixinha }[] = []
  const cabe = (c: Caixinha, folga = VAO_ENTRE_MOVEIS): boolean => c.x0 >= dentro.x0 - 0.01 && c.y0 >= dentro.y0 - 0.01 && c.x1 <= dentro.x1 + 0.01 && c.y1 <= dentro.y1 + 0.01 && !passagens.some((p) => batem(c, p)) && !postos.some((p) => !DO_CHAO.has(p.objeto.tipo) && batem(c, p.caixa, folga))
  const por = (tipo: TipoMobilia, em: Ponto, giro: number, lados: Ponto, versao: string | undefined, c: Caixinha): void => void postos.push({ objeto: { tipo, em, giro, lados, ...(versao === undefined ? {} : { versao }), ...(andar === undefined ? {} : { andar }) }, caixa: c })

  // O meio primeiro: é o que diz para que serve a sala.
  if (noMeio !== undefined && o.sorte() >= vazio * 0.6) {
    const [w, h] = o.tamanho(noMeio.tipo, noMeio.versao)
    const deitado = dentro.x1 - dentro.x0 >= dentro.y1 - dentro.y0 === w >= h
    const giro = deitado ? 0 : 90
    const [lw, lh] = deitado ? [w, h] : [h, w]
    const [cx, cy] = meio(sala)
    if (noMeio.fileiras === undefined) {
      const em: Ponto = [cx, cy]
      const c = caixa(em, lw, lh)
      if (cabe(c, 0) && lw < dentro.x1 - dentro.x0 - 1.8 && lh < dentro.y1 - dentro.y0 - 1.8) {
        if (noMeio.tapete !== undefined) {
          const [tw, th] = o.tamanho(noMeio.tapete)
          const k = Math.min(1.25, (dentro.x1 - dentro.x0 - 0.6) / (deitado ? tw : th), (dentro.y1 - dentro.y0 - 0.6) / (deitado ? th : tw))
          por(noMeio.tapete, em, giro, [tw * k, th * k], undefined, c)
        }
        por(noMeio.tipo, em, giro, [w, h], noMeio.versao, c)
        if (noMeio.cadeiras !== undefined) {
          const [kw, kh] = o.tamanho(noMeio.cadeiras)
          const porLado = Math.max(1, Math.floor(w / 1.1))
          for (let k = 0; k < porLado; k += 1) {
            for (const lado of [-1, 1] as const) {
              const t = ((k + 0.5) / porLado - 0.5) * w
              const d = (h / 2 + kh / 2 + 0.06) * lado
              const onde: Ponto = deitado ? [cx + t, cy + d] : [cx + d, cy + t]
              const cc = caixa(onde, kw, kh)
              // A cadeira olha para a mesa: o sul da peça vira para ela.
              if (cabe(cc, 0.02)) por(noMeio.cadeiras, onde, girado((deitado ? (lado === 1 ? 180 : 0) : lado === 1 ? 90 : 270) + o.torto(0, 7)), [kw, kh], undefined, cc)
            }
          }
        }
      }
    } else {
      const [px, py] = deitado ? noMeio.fileiras : [noMeio.fileiras[1], noMeio.fileiras[0]]
      const [larga, funda] = [dentro.x1 - dentro.x0 - 1.6, dentro.y1 - dentro.y0 - 1.6]
      const [nx, ny] = [Math.floor((larga - lw) / px) + 1, Math.floor((funda - lh) / py) + 1]
      for (let l = 0; l < ny; l += 1) {
        for (let k = 0; k < nx; k += 1) {
          const em: Ponto = [cx + (k - (nx - 1) / 2) * px, cy + (l - (ny - 1) / 2) * py]
          const c = caixa(em, lw, lh)
          if (o.sorte() >= vazio && cabe(c)) por(noMeio.tipo, em, girado(giro + o.torto(0, 2)), [w, h], noMeio.versao, c)
        }
      }
    }
  }

  // As paredes: a de frente para a porta recebe o que mais importa, e as outras seguem numa ordem que muda de sala para sala.
  const principal = daqui.length === 0 ? 0 : (daqui[0].lado + 2) % 4
  const ordem = [principal, ...(o.sorte() < 0.5 ? [1, 3] : [3, 1]).map((d) => (principal + d) % 4), (principal + 2) % 4]
  const cursor = ordem.map(() => o.entre(0.05, 0.5))
  let vez = 0
  for (const { tipo, quantos, versao, vao = o.entre(0.15, 0.5) } of parede) {
    const [w, h] = o.tamanho(tipo, versao)
    let faltam = quantos
    // Os iguais ficam juntos na mesma parede; o tipo seguinte muda de parede.
    for (let tentativa = 0; tentativa < ordem.length && faltam > 0; tentativa += 1) {
      const k = (vez + tentativa) % ordem.length
      const lado = ordem[k]
      const emPe = lado % 2 === 1
      const comprido = emPe ? dentro.y1 - dentro.y0 : dentro.x1 - dentro.x0
      while (faltam > 0 && cursor[k] + w <= comprido) {
        const t = cursor[k] + w / 2
        const em: Ponto = lado === 0 ? [dentro.x0 + t, dentro.y0 + h / 2] : lado === 2 ? [dentro.x0 + t, dentro.y1 - h / 2] : lado === 1 ? [dentro.x1 - h / 2, dentro.y0 + t] : [dentro.x0 + h / 2, dentro.y0 + t]
        const c = emPe ? caixa(em, h, w) : caixa(em, w, h)
        if (!cabe(c)) {
          cursor[k] += 0.4
          continue
        }
        cursor[k] += w + vao
        faltam -= 1
        if (o.sorte() >= vazio) por(tipo, em, lado * 90, [w, h], versao, c)
      }
    }
    vez += 1
  }

  // O que fecha a passagem sai, do último para o primeiro.
  const solidos = (): Caixinha[] => postos.filter((p) => !DO_CHAO.has(p.objeto.tipo)).map((p) => p.caixa)
  while (postos.length > 0 && !passa(dentro, solidos(), pes)) postos.pop()
  for (const { objeto } of postos) o.objetos.push({ ...objeto, em: [Math.round(objeto.em[0] * 100) / 100, Math.round(objeto.em[1] * 100) / 100] })
}
