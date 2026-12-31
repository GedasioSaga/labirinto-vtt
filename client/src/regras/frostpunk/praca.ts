/** A PRAÇA DO GERADOR: o gerador no meio, a rua em volta dele, as casas de lata em anel, cada uma um pouco fora da linha, e os tubos que saem para as torres. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { comodo, obraDoFrio, type CasaPosta, type Frio, type UsoDaCasa } from './obra'

const USOS: readonly UsoDaCasa[] = ['familia', 'dormitorio', 'alojamento', 'familia', 'oficina', 'despensa', 'dormitorio', 'familia', 'alojamento']
const SUL = Math.PI / 2
const MEIO_TUBO = 5

export const plantaDaPraca: Frio = (pedido) => {
  const { tamanho, estado } = pedido
  const lado = porTamanho(tamanho, 30, 38, 48)
  const c: Ponto = [lado / 2, lado / 2]
  const o = obraDoFrio(pedido, lado, lado, { calorEm: c })
  const versao = porTamanho(tamanho, 'baixo', 'medio', 'alto')
  const raio = o.medida('geradorCentral', { versao })[0] / 2
  const no = (a: number, r: number): Ponto => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
  const anel = (r: number): Ponto[] => Array.from({ length: 33 }, (_nada, i) => no((i / 32) * Math.PI * 2, r * (1 + 0.012 * Math.sin(i * 2.3))))
  const naRua = raio + 1.9

  o.terreno()
  o.rua(1, anel(naRua))
  o.rua(1.1, [[c[0], lado - 0.8], [c[0], c[1] + naRua]])
  if (tamanho === 'grande') o.rua(0.8, anel(15.9))
  o.canteiro(anel(raio + 0.9).slice(0, -1), estado === 'parada' || estado === 'emRuina' ? 'chapa-aquecida-fria' : 'chapa-aquecida', 0.15)
  o.peca('geradorCentral', c, { versao, giro: o.deQuarto() })

  // As fatias da volta: a de baixo é a entrada, duas são dos tubos, e o resto é das casas.
  const fatias = porTamanho(tamanho, 9, 11, 10)
  const dosTubos = porTamanho(tamanho, [3, 6], [4, 7], [3, 7])
  const escala = tamanho === 'pequeno' ? 0.8 : 1
  const angulo = (i: number): number => SUL + (i / fatias) * Math.PI * 2
  for (const i of dosTubos) {
    const a = angulo(i)
    const meio = raio - 0.5 + MEIO_TUBO * escala
    o.peca('tuboGigante', no(a, meio), { giro: (a * 180) / Math.PI, vezes: escala, versao: o.escolhe(['inteiro', 'comGelo', 'vazando']) })
    o.peca('torreDeCalor', no(a, meio + MEIO_TUBO * escala + 1.7), { giro: o.deQuarto(), versao: o.escolhe(['nova', 'gasta']) })
  }
  const casas: CasaPosta[] = []
  const semTeto = estado === 'emRuina' ? 1 + Math.floor(o.sorte() * 3) : -1
  const porCasa = (a: number, r: number, i: number): void => {
    casas.push(o.casa(no(a + o.entre(-0.045, 0.045), r + o.entre(-0.3, 0.4)), c, USOS[(i + (pedido.semente % USOS.length)) % USOS.length], { larg: o.entre(4.5, 5), fundo: o.entre(3.9, 4.3), aberta: casas.length === semTeto }))
  }
  const perto = porTamanho(tamanho, 9.9, 12, 12.6)
  for (let i = 1; i < fatias; i += 1) if (!dosTubos.includes(i)) porCasa(angulo(i), perto, i)
  if (tamanho === 'grande') for (const [k, t] of [0.1, 0.18, 0.25, 0.41, 0.49, 0.57, 0.76, 0.83, 0.905].entries()) porCasa(SUL + t * Math.PI * 2, 19.6, k + 3)

  // Cada casa tem a trilha dela até a rua.
  for (const { fora } of casas) {
    const a = Math.atan2(fora[1] - c[1], fora[0] - c[0])
    const r = Math.hypot(fora[0] - c[0], fora[1] - c[1])
    o.rua(0.45, [fora, no(a, r > 15.9 ? 15.9 : naRua)], r > 15.9 ? 'passarela-com-neve' : 'neve-de-rua')
  }

  // O que fica na rua: a placa e o sino na entrada, os postes nos vãos, cada um num passo.
  o.perto('placaDeRua', [c[0] - 2.4, c[1] + naRua + 3.4], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  o.perto('sinoDeTurno', [c[0] + 2.8, c[1] + naRua + 3], { versao: o.escolhe(['tocando', 'gasto']), folga: 0.15 }, 3)
  for (const t of [0.5, 2.45, 4.6, 6.4, 8.5]) if (t < fatias) o.poste(no(angulo(t), naRua + 1.5))
  o.perto('siloComFaixa', [lado * 0.88, lado * 0.11], { versao: 'gasto', vezes: porTamanho(tamanho, 0.8, 1, 1.2), giro: o.deQuarto(), folga: 0.3 }, 6)
  o.perto('torreDeVigia', [lado * 0.09, lado * 0.09], { versao: 'comNeve', folga: 0.3 }, 5)
  o.perto('postoDeCarvao', [c[0] + lado * 0.24, lado - 3.4], { giro: o.entre(-8, 8), versao: 'cheio', folga: 0.3 }, 5)
  o.perto('trenoAVapor', [c[0] - lado * 0.25, lado - 3], { giro: 180 + o.entre(-14, 14), folga: 0.3 }, 5)
  for (const [x, y] of [[0.12, 0.2], [0.93, 0.3], [0.08, 0.86]] satisfies Ponto[]) o.perto('pilhaDeMinerio', [lado * x, lado * y], { versao: 'carvaoComNeve', vezes: o.entre(1.9, 2.6), giro: o.entre(0, 360) }, 4)
  for (const [x, y] of [[0.06, 0.4], [0.94, 0.62], [0.3, 0.04]] satisfies Ponto[]) o.perto('arvoreSeca', [lado * x, lado * y], { versao: 'comGelo', giro: o.entre(0, 360) }, 4)
  for (const [x, y] of [[0.72, 0.9], [0.27, 0.92], [0.95, 0.44]] satisfies Ponto[]) o.perto('caixoteNevado', [lado * x, lado * y], { versao: o.escolhe(['caixote', 'barril', 'trio']), giro: o.entre(0, 90) }, 3)
  o.tralha(comodo(1.2, 1.2, lado - 1.2, lado - 1.2), porTamanho(tamanho, 6, 9, 16))
  o.perto('bonecoDeNeve', [lado * 0.8, lado * 0.92], {}, 4)
  if (estado === 'emRuina') for (let i = 0; i < 5; i += 1) o.perto(o.escolhe(['escombrosDePedra', 'sucataChapas', 'vigaCaida', 'monteDeEntulho']), no(o.entre(0, 6.3), o.entre(raio + 2, lado * 0.42)), { giro: o.entre(0, 360) }, 3)
  o.neveNosCantos(porTamanho(tamanho, 22, 34, 52))
  o.beiraBrava(porTamanho(tamanho, 6, 9, 13))
  const naRuaAnda = o.casasDosCaminhos()
  return o.pronta(
    [
      { onde: { casas: naRuaAnda }, parte: 0.7, fazer: 'passeia', nome: 'Gente da praça' },
      ...casas.slice(0, 2).map(({ sala }, i) => ({ onde: { sala }, quantos: 1 + i, fazer: 'passeia' as const, nome: 'Moradores' })), // as const: um dos fazeres da gente
    ],
    [c[0], lado - 0.8],
    [no(SUL, naRua), no(-SUL, naRua), ...casas.map((casa) => casa.dentro)],
  )
}
