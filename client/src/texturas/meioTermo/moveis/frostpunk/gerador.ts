/**
 * O GERADOR CENTRAL (31/12/2026), visto de cima: anéis de ferro que sobem até a boca de onde sai a coluna de vapor, oito contrafortes, as fornalhas em
 * volta que pulsam juntas e a coroa de dentes que gira devagar por baixo da passarela. É o coração do bairro: o laranja dele é o único tom quente grande.
 *
 * Congelado, a coroa para, as fornalhas viram buraco preto e o gelo escorre pelos anéis. Destruído, um gomo inteiro caiu.
 */
import { passoSuave } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { COBRE, dentro, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { ACO_ESCURO, noConeAlto, porCacos, porCorrimao, sujo } from '../dieselpunk/apoio'
import { formaDaRoda } from '../engrenagem'
import { anel, barra, caixa, menos, poligono, type Forma, type Ponto } from '../formas'
import type { MateriaisDoMovel } from '../contexto'
import { BRASA, BRASA_CLARA, FULIGEM, juntos, naMedida, porCanoFino, porRebites, rebitesEmRoda, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emPontos, monte, porGelo, porNeve, porNeveNoPe, roda, salpicado } from './apoio'

type Quadro = 'aceso' | 'congelado' | 'destruido'
interface DoGerador { readonly lado: number; readonly aneis: number; readonly alto: number; readonly quadro: Quadro }

/** O gomo que caiu, em partes do raio. */
const gomo = (r: number): Forma => poligono([[0, 0], [r * 1.3, -r * 0.18], [r * 1.3, r * 1.3], [r * 0.3, r * 1.3]])
const emLados = (r: number, quantos: number, giro = 0): Forma => poligono(Array.from({ length: quantos }, (_nada, i): Ponto => [Math.cos((i / quantos) * VOLTA + giro) * r, Math.sin((i / quantos) * VOLTA + giro) * r]))

/** As placas do anel: a junta entre elas, os rebites e o escorrido de ferrugem. */
const emPlacas = (quantas: number, r: number, fundo: number) => (x: number, y: number, s: Float32Array, _z: number, topo: boolean): void => {
  if (!topo) return
  const u = naRepeticao((Math.atan2(y, x) / VOLTA) * quantas, 1)
  const d = Math.hypot(x, y)
  s[3] -= 0.26 * dentro(Math.abs(u - 0.5) * ((VOLTA * d) / quantas) - 0.8, 0.7)
  s[3] -= 0.18 * passoSuave(r - fundo + 5, r - fundo, d)
}

const COROA_S = 34
const FORNALHAS = 8

/** Só o aro dentado: o meio fica aberto, e ele cabe inteiro na canaleta entre os dois primeiros anéis. */
function porCoroa(o: Obra, fora: number, dentroDela: number, m: MateriaisDoMovel, z: number): void {
  const dentes = Math.round((VOLTA * fora) / 26)
  const aro = menos(formaDaRoda({ cx: 0, cy: 0, dentes, modulo: (2 * fora) / (dentes + 2), perfil: 'reto', fase: 0 }, 1), roda(dentroDela))
  o.bloco(aro, z, z + 5, m.friso, 400, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.36, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.12 * dentro(Math.abs(Math.hypot(x, y) - dentroDela - 5) - 1, 1) } })
}

function porBocas(o: Obra, r: number, tam: number, z: number, acesas: boolean, m: MateriaisDoMovel, camada: number): void {
  for (let i = 0; i < FORNALHAS; i += 1) {
    const q = o.em(0, 0, ((i + 0.5) / FORNALHAS) * VOLTA)
    q.bloco(caixa(r - tam * 0.72, -tam - 3, r + tam * 0.72, tam + 3, 4), z, z + 7, m.friso, 300 + i * 4, { camada, bisel: 1.8, contorno: 0.5, metal: 0.28 })
    q.chapa(caixa(r - tam * 0.42, -tam, r + tam * 0.46, tam, 3), z + 7.2, acesas ? BRASA : FULIGEM, 301 + i * 4, {
      camada, contorno: 0.5,
      pincel: (_x, _y, s) => { if (acesas) { puxar(s, BRASA_CLARA, 0.5); s[4] = 0.6 } },
    })
    for (const t of [-0.5, 0, 0.5]) q.bloco(caixa(r - tam * 0.42, t * tam - 1.4, r + tam * 0.46, t * tam + 1.4, 0.6), z + 7.2, z + 9, m.corpo, 302 + i * 4, { camada, bisel: 0.7, contorno: 0.44 })
  }
}

const gerador = ({ lado, aneis, alto, quadro }: DoGerador): Desenho => (o, _a, _b, { m, apagada }) => {
  const R = (lado * 56) / 2 - 8
  const aceso = quadro === 'aceso' && apagada !== true
  const cai = (forma: Forma): Forma => (quadro === 'destruido' ? menos(forma, gomo(R)) : forma)
  const gela = quadro === 'congelado' ? 0.46 : 0
  // A base de concreto e ferro, com os contrafortes que passam dela.
  o.sombra(emLados(R, 16), 16)
  o.bloco(emLados(R * 0.98, 16, VOLTA / 32), 0, 8, ACO_ESCURO, 1, { camada: 1, bisel: 3, contorno: 0.5, metal: 0.14, pincel: juntos(emPlacas(24, R, R * 0.16), sujo('gasta', 1), comGeada(0.3 + gela, 1), salpicado(quadro === 'aceso' ? 0.1 : 0.46, 1, 60)) })
  porRebites(o, rebitesEmRoda(0, 0, R * 0.945, 48, 2), 8, ACO_ESCURO, 2, 1)
  for (let i = 0; i < FORNALHAS; i += 1) {
    if (quadro === 'destruido' && (i === 0 || i === 1)) continue
    const q = o.em(0, 0, (i / FORNALHAS) * VOLTA)
    const viga = poligono([[R * 0.55, -R * 0.075], [R, -R * 0.045], [R, R * 0.045], [R * 0.55, R * 0.075]])
    q.sombra(viga, 14, 0.24, true)
    q.bloco(viga, 8, 26, m.corpo, 10 + i, { camada: 2, bisel: 2.6, contorno: 0.5, metal: 0.2, pincel: juntos(sujo('gasta', 10 + i), comGeada(gela, i)) })
    porRebites(q, emPontos([0.62, 0.74, 0.86, 0.96].map((t): Ponto => [R * t, 0]), 2), 26, m.corpo, 20 + i, 2)
  }
  // Os anéis, cada um menor e mais alto, com uma faixa de cobre entre eles.
  const [fora, boca] = [R * 0.8, R * 0.24]
  porBocas(o, R * 0.87, R * 0.062, 8, aceso, m, 3)
  const degrau = (fora - boca) / aneis
  for (let i = 0; i < aneis; i += 1) {
    const r = fora - degrau * i
    const [z0, z1] = [12 + (alto * i) / aneis, 12 + (alto * (i + 1)) / aneis]
    o.sombra(cai(roda(r)), 13, 0.26, true)
    o.bloco(cai(roda(r)), z0, z1, m.corpo, 40 + i * 6, { camada: 4 + i, bisel: 2.8, contorno: 0.5, metal: 0.2, pincel: juntos(emPlacas(20 - i * 3, r, degrau), noConeAlto(r, 0.34), sujo('gasta', 42 + i), comGeada(gela, 40 + i)) })
    porRebites(o, cai(rebitesEmRoda(0, 0, r - 5, 40 - i * 7, 1.8)), z1, m.corpo, 42 + i * 6, 4 + i)
    if (i === 0) {
      // A canaleta da coroa de dentes, entre o 1º e o 2º anel.
      o.chapa(cai(anel(0, 0, r - degrau * 0.42, r - degrau * 0.42, r - degrau, r - degrau)), z1 + 0.3, FULIGEM, 44, { camada: 4, contorno: 0.5 })
      if (aceso) o.chapa(anel(0, 0, r - degrau * 0.8, r - degrau * 0.8, r - degrau * 1.02, r - degrau * 1.02), z1 + 0.5, BRASA, 45, { camada: 4, alfa: 0.85, suave: 4, contorno: 0, pincel: (_x, _y, s) => { s[4] = 0.5 } })
    } else o.bloco(cai(anel(0, 0, r - 9, r - 9, r - 15, r - 15)), z1, z1 + 2.4, COBRE, 45 + i * 6, { camada: 4 + i, bisel: 1.2, contorno: 0.46, metal: 0.36, pincel: comGeada(gela, 60 + i) })
  }
  const topo = 12 + alto
  const camada = 5 + aneis
  // Os canos de cobre que sobem em par até a boca.
  for (const [i, t] of [0.12, 0.38, 0.63, 0.87].entries()) {
    if (quadro === 'destruido' && i === 0) continue
    const q = o.em(0, 0, t * VOLTA)
    for (const lado2 of [-1, 1]) porCanoFino(q, [[fora - degrau * 1.08, lado2 * R * 0.045], [boca + 6, lado2 * R * 0.032]], R * 0.02 + 1.2, topo - 6, COBRE, 120 + i * 6 + lado2, { camada: camada - 1 })
  }
  // A passarela em volta da boca, com o corrimão.
  const g = boca + R * 0.09
  o.sombra(roda(g), 7, 0.24, true)
  o.bloco(anel(0, 0, g, g, boca - 2, boca - 2), topo, topo + 3, m.friso, 150, { camada, bisel: 1, contorno: 0.48, metal: 0.24, pincel: (x, y, s) => { const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 44, 1); s[3] -= 0.22 * dentro(Math.abs(u - 0.5) - 0.16, 0.08) } })
  if (quadro !== 'destruido') porCorrimao(o, Array.from({ length: 17 }, (_nada, i): Ponto => [Math.cos((i / 16) * VOLTA) * g, Math.sin((i / 16) * VOLTA) * g]), topo + 8, 160, camada, ACO_ESCURO)
  // A boca: o lábio grosso, o claro do fogo lá no fundo e a grelha em cruz, com o olho aberto no meio.
  o.bloco(menos(roda(boca), roda(boca * 0.68)), topo, topo + 14, m.corpo, 200, { camada: camada + 1, bisel: 3.4, contorno: 0.52, metal: 0.26, pincel: juntos(noConeAlto(boca, 0.36), comGeada(gela, 90), (x, y, s) => { puxar(s, FULIGEM, 0.5 * passoSuave(boca * 0.86, boca * 0.7, Math.hypot(x, y))) }) })
  o.chapa(roda(boca * 0.7), topo + 1, aceso ? BRASA : FULIGEM, 201, { camada: camada + 1, contorno: 0.6, pincel: (x, y, s) => { const d = Math.hypot(x, y) / (boca * 0.7); if (aceso) { puxar(s, BRASA_CLARA, 0.8 * passoSuave(0.8, 0.1, d)); s[4] = 0.7 * passoSuave(1.05, 0.4, d) } s[3] -= 0.3 * passoSuave(0.6, 1, d + (x + y) * -0.004) } })
  for (let i = 0; i < 4; i += 1) o.em(0, 0, 0.4 + (i / 4) * VOLTA).bloco(barra(boca * 0.26, 0, boca * 0.72, 0, boca * 0.09), topo + 6, topo + 10, m.friso, 203, { camada: camada + 1, bisel: 1, contorno: 0.48, metal: 0.3 })
  o.bloco(anel(0, 0, boca * 0.31, boca * 0.31, boca * 0.18, boca * 0.18), topo + 6, topo + 11, m.friso, 204, { camada: camada + 1, bisel: 1, contorno: 0.48, metal: 0.3 })
  if (quadro === 'aceso') { porNeveNoPe(o, R * 0.97, 500, 9, 0.12); return }
  if (quadro === 'congelado') {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * VOLTA + 0.5 * sorte(i + 9)
      const q = o.em(0, 0, a)
      porGelo(q, monte(R * (0.42 + 0.2 * sorte(i)), 0, R * (0.2 + 0.1 * sorte(i + 3)), R * 0.07, 600 + i, 0.3), topo - 4, 5, 610 + i, camada)
      porNeve(q, monte(R * 0.75, R * 0.1, R * 0.15, R * 0.09, 640 + i, 0.24), 12 + alto / aneis, 650 + i, { camada: camada - 1, alto: 6 })
    }
    porNeve(o, monte(-boca * 0.2, boca * 0.12, boca * 0.5, boca * 0.36, 680), topo + 8, 681, { camada: camada + 2, alto: 6 })
    porNeveNoPe(o, R * 0.95, 500, 15, 0.2)
    return
  }
  // O que caiu: as chapas tortas no chão do gomo, o cano arrancado e a neve que entrou.
  porCacos(o, Array.from({ length: 9 }, (_nada, i): Ponto => { const a = 0.1 + 1.1 * sorte(i + 70); const d = R * (0.35 + 0.6 * sorte(i + 80)); return [Math.cos(a) * d, Math.sin(a) * d] }), m.corpo, 700, 4, R * 0.075)
  for (const [i, [x, y, ang]] of ([[0.62, 0.34, 0.5], [0.44, 0.66, 1.9], [0.84, 0.5, 2.6]] as const).entries()) {
    const q = o.em(R * x, R * y, ang)
    q.sombra(caixa(-R * 0.13, -R * 0.06, R * 0.13, R * 0.06, 3), 8)
    q.bloco(poligono([[-R * 0.14, -R * 0.06], [R * 0.08, -R * 0.07], [R * 0.14, R * 0.02], [R * 0.02, R * 0.07], [-R * 0.13, R * 0.05]]), 8, 13, m.corpo, 720 + i, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.2, pincel: juntos(sujo('quebrada', 720 + i), salpicado(0.3, i)) })
  }
  porCanoFino(o, [[R * 0.3, R * 0.2], [R * 0.52, R * 0.46], [R * 0.5, R * 0.74]], R * 0.03, 10, COBRE, 740, { camada: 4 })
  for (let i = 0; i < 4; i += 1) porNeve(o, monte(R * (0.4 + 0.42 * sorte(i + 90)), R * (0.12 + 0.6 * sorte(i + 95)), R * 0.15, R * 0.09, 760 + i), 8, 770 + i, { camada: 4, alto: 7 })
  porNeveNoPe(o, R * 0.95, 500, 11, 0.17)
}

function doGerador(feitio: DoGerador): VersaoDaMaquina {
  const { lado, aneis, quadro } = feitio
  const R = (lado * 56) / 2 - 8
  const medida = naMedida(lado, lado)
  if (quadro !== 'aceso') return medida.versao(gerador(feitio))
  const degrau = (R * 0.8 - R * 0.24) / aneis
  // A coroa anda na canaleta, por baixo do 2º anel: só os dentes aparecem.
  const coroa: Desenho = (o, _a, _b, { m }) => porCoroa(o, R * 0.8 - degrau * 0.46, R * 0.8 - degrau * 0.82, m, 14 + feitio.alto / aneis)
  return medida.versao(gerador(feitio), { pecas: [{ desenhar: coroa, animacao: medida.gira(0, 0, COROA_S) }], vapor: { x: 0, y: 0, coluna: true } })
}

export const geradorCentral: VersoesDaMaquina = {
  medio: doGerador({ lado: 10, aneis: 3, alto: 74, quadro: 'aceso' }),
  baixo: doGerador({ lado: 8, aneis: 2, alto: 46, quadro: 'aceso' }),
  alto: doGerador({ lado: 12, aneis: 4, alto: 104, quadro: 'aceso' }),
  congelado: doGerador({ lado: 10, aneis: 3, alto: 74, quadro: 'congelado' }),
  destruido: doGerador({ lado: 10, aneis: 3, alto: 74, quadro: 'destruido' }),
}
