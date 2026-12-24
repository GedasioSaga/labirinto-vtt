/**
 * AS PEÇAS DO MECANISMO (pedido de 01/12/2026: "que nem no puzzle você cria um
 * acervo de itens pré-prontos"): a peça que falta na fechadura Mecanismo da
 * porta. Engrenagens de tamanhos e metais diferentes, a roda catraca, a
 * manivela, a mola, o eixo dentado e a polia. Mesmo traço das peças de
 * encaixe: quadro de 48 x 48, contorno na própria cor a ~50%, um risco de luz
 * no alto à esquerda, poucas cores por peça.
 *
 * Os furos são furos de verdade (`fill-rule="evenodd"`): no PNG da mochila o
 * fundo aparece por eles, como numa engrenagem de metal.
 *
 * Puro: sem React, sem disco.
 */
import type { IdDaPecaDeMecanismo } from '../tipos'
import { caminhoDaRoda, caminhoDoPoligono, COR_DO_VAO, METAIS, tom, type Metal } from './tracos'

const ACO: Metal = { cor: '#a3adb5', escuro: '#454c52', luz: '#e1e6ea' }
const COBRE: Metal = { cor: '#b5694c', escuro: '#5c3324', luz: '#e3a48a' }
const OSSO = METAIS.osso

function n(valor: number): string {
  return String(Math.round(valor * 100) / 100)
}

/** O círculo como subcaminho (para somar furos a um contorno com `evenodd`). */
function circulo(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`
}

/** O arco de luz no alto à esquerda de um círculo de raio `r` em (cx, cy). */
function luzNoAlto(cx: number, cy: number, r: number, cor: string, largura = 1.6): string {
  const a = { x: cx + Math.sin(-1.15) * r, y: cy - Math.cos(-1.15) * r }
  const b = { x: cx + Math.sin(-0.3) * r, y: cy - Math.cos(-0.3) * r }
  return `<path d="M${n(a.x)} ${n(a.y)}A${n(r)} ${n(r)} 0 0 1 ${n(b.x)} ${n(b.y)}" stroke="${cor}" stroke-width="${largura}" fill="none" stroke-linecap="round" opacity=".8"/>`
}

/** A engrenagem grande de aço: dezesseis dentes, o aro, o cubo e quatro furos entre os raios. */
function engrenagemGrande(): string {
  const furos = [0.25, 0.75, 1.25, 1.75].map((volta) => circulo(24 + Math.sin(volta * Math.PI) * 10.6, 24 - Math.cos(volta * Math.PI) * 10.6, 3.7)).join('')
  return (
    `<path d="${caminhoDaRoda(24, 24, 16, 21.5, 18.4)}${furos}${circulo(24, 24, 3.3)}" fill="${ACO.cor}" fill-rule="evenodd" stroke="${ACO.escuro}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24" r="15.6" fill="none" stroke="${tom(ACO.cor, 0.74)}" stroke-width="1.4"/>` +
    `<circle cx="24" cy="24" r="5.6" fill="none" stroke="${tom(ACO.cor, 0.74)}" stroke-width="1.4"/>` +
    luzNoAlto(24, 24, 17, ACO.luz)
  )
}

/** O pinhão de latão: pequeno, sete dentes largos e o furo quadrado. */
function pinhao(): string {
  const latao = METAIS.latao
  return (
    `<path d="${caminhoDaRoda(24, 24, 7, 14.5, 10.4)}M20.6 20.6h6.8v6.8h-6.8Z" fill="${latao.cor}" fill-rule="evenodd" stroke="${latao.escuro}" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="24" cy="24" r="7.2" fill="none" stroke="${tom(latao.cor, 0.72)}" stroke-width="1.4"/>` +
    luzNoAlto(24, 24, 8.6, latao.luz)
  )
}

/** A engrenagem dupla de bronze: a grande atrás e a pequena por cima, no mesmo eixo, vistas de leve de lado. */
function engrenagemDupla(): string {
  const bronze = METAIS.bronze
  const clara = tom(bronze.cor, 1.16)
  return (
    `<path d="${caminhoDaRoda(26, 26, 12, 19.5, 16.2)}" fill="${bronze.cor}" stroke="${bronze.escuro}" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="26" cy="26" r="12.4" fill="none" stroke="${tom(bronze.cor, 0.7)}" stroke-width="1.4"/>` +
    `<path d="${caminhoDaRoda(22.5, 22.5, 8, 11, 8.2)}${circulo(22.5, 22.5, 2.9)}" fill="${clara}" fill-rule="evenodd" stroke="${bronze.escuro}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<circle cx="22.5" cy="22.5" r="5.2" fill="none" stroke="${tom(bronze.cor, 0.78)}" stroke-width="1.2"/>` +
    luzNoAlto(22.5, 22.5, 6.6, bronze.luz, 1.4)
  )
}

/** A roda catraca: dentes de serra (sobe devagar, cai de vez), o furo sextavado e a lingueta de latão que segura. */
function rodaCatraca(): string {
  const ferro = METAIS.ferroNegro
  const latao = METAIS.latao
  const dentes = 12
  const passo = (Math.PI * 2) / dentes
  const ponto = (raio: number, angulo: number) => `${n(23 + Math.sin(angulo) * raio)} ${n(27 - Math.cos(angulo) * raio)}`
  let serra = ''
  for (let k = 0; k < dentes; k++) {
    const base = k * passo
    serra += `${k === 0 ? 'M' : 'L'}${ponto(15, base)}L${ponto(18.8, base + passo * 0.8)}L${ponto(15, base + passo * 0.9)}`
  }
  return (
    `<path d="${serra}Z${caminhoDoPoligono(23, 27, 6, 4.2)}" fill="${ferro.cor}" fill-rule="evenodd" stroke="${ferro.escuro}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<circle cx="23" cy="27" r="9.6" fill="none" stroke="${tom(ferro.cor, 0.7)}" stroke-width="1.4"/>` +
    luzNoAlto(23, 27, 12, ferro.luz) +
    // A lingueta: o pino no canto e o braço largo dela descendo até o vão entre dois dentes da roda.
    `<path d="M41.6 7.4C37.6 8 33.8 10.4 31.2 13.8L35.4 15.6C37.2 13.2 39.6 11.6 42.6 11.2Z" fill="${latao.cor}" stroke="${latao.escuro}" stroke-width="1.7" stroke-linejoin="round"/>` +
    `<circle cx="41.4" cy="9.2" r="3" fill="${latao.cor}" stroke="${latao.escuro}" stroke-width="1.7"/><circle cx="41.4" cy="9.2" r="1" fill="${latao.escuro}"/>`
  )
}

/** A manivela de latão: o encaixe quadrado, o braço curvo e o punho de osso. */
function manivelaDeLatao(): string {
  const latao = METAIS.latao
  const braco = 'M14 14C22 13.5 30 19 31.6 30.5'
  return (
    `<path d="${braco}" stroke="${latao.escuro}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="${braco}" stroke="${latao.cor}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<path d="M16.4 13.6C22.6 13.6 28 17.4 30.2 24" stroke="${latao.luz}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".75"/>` +
    `<rect x="28.2" y="31" width="7.4" height="13" rx="3.7" transform="rotate(-24 31.9 37.5)" fill="${OSSO.cor}" stroke="${OSSO.escuro}" stroke-width="1.8"/>` +
    `<path d="M30.4 33.6l1.6 7" stroke="${OSSO.luz}" stroke-width="1.2" stroke-linecap="round" opacity=".9" transform="rotate(-24 31.9 37.5)"/>` +
    `<circle cx="31.6" cy="30.5" r="2.4" fill="${latao.cor}" stroke="${latao.escuro}" stroke-width="1.5"/>` +
    `<rect x="7.6" y="8.6" width="11" height="11" rx="2.4" fill="${latao.cor}" stroke="${latao.escuro}" stroke-width="2"/>` +
    `<rect x="11.2" y="12.2" width="3.8" height="3.8" rx=".6" fill="${COR_DO_VAO}"/>` +
    `<path d="M9.6 12c.4-1 1-1.6 2-1.8" stroke="${latao.luz}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
  )
}

/** A mola de aço deitada na diagonal: as voltas de trás mais escuras, as da frente claras, um gancho em cada ponta. */
function mola(): string {
  const voltas = 7
  const x0 = 12
  const passo = 3.6
  const alto = 17.5
  const baixo = 30.5
  let tras = ''
  let frente = ''
  for (let k = 0; k < voltas; k++) {
    const x = x0 + k * passo
    // A volta da frente desce da esquerda para a direita; a de trás sobe para a próxima.
    frente += `M${n(x)} ${alto}Q${n(x + passo * 0.95)} 24 ${n(x + passo * 0.5)} ${baixo}`
    if (k < voltas - 1) tras += `M${n(x + passo * 0.5)} ${baixo}Q${n(x + passo * 0.35)} 24 ${n(x + passo)} ${alto}`
  }
  const fim = x0 + (voltas - 1) * passo + passo * 0.5
  const ganchos = `M${x0} ${alto}C${x0 - 4} ${alto} ${x0 - 6} 21 ${x0 - 5} 24.5M${n(fim)} ${baixo}C${n(fim + 4)} ${baixo} ${n(fim + 6)} 27 ${n(fim + 5)} 23.5`
  return (
    `<g transform="rotate(-38 24 24)" fill="none" stroke-linecap="round">` +
    `<path d="${tras}" stroke="${ACO.escuro}" stroke-width="3.6"/><path d="${tras}" stroke="${tom(ACO.cor, 0.72)}" stroke-width="1.8"/>` +
    `<path d="${frente}${ganchos}" stroke="${ACO.escuro}" stroke-width="4"/><path d="${frente}${ganchos}" stroke="${ACO.cor}" stroke-width="2.2"/>` +
    `<path d="${frente}" stroke="${ACO.luz}" stroke-width=".9" opacity=".7" transform="translate(-.5 -.6)"/>` +
    `</g>`
  )
}

/** O eixo dentado deitado na diagonal: a barra, a fileira de dentes de um lado, o colar e a ponta quadrada. */
function eixoDentado(): string {
  const ferro = METAIS.ferro
  let dentes = ''
  for (let x = 14; x <= 33; x += 3.2) dentes += `M${n(x)} 21.4l.7-3.6h1.6l.7 3.6`
  return (
    `<g transform="rotate(-40 24 24)">` +
    `<path d="${dentes}" fill="${ferro.cor}" stroke="${ferro.escuro}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<rect x="6" y="21" width="36" height="6.4" rx="1.6" fill="${ferro.cor}" stroke="${ferro.escuro}" stroke-width="1.8"/>` +
    `<path d="M9 22.9H39" stroke="${ferro.luz}" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>` +
    `<rect x="8" y="18.6" width="4.4" height="11.2" rx="1.4" fill="${tom(ferro.cor, 0.86)}" stroke="${ferro.escuro}" stroke-width="1.6"/>` +
    `<rect x="39.4" y="20" width="5.6" height="8.4" rx="1" fill="${tom(ferro.cor, 0.86)}" stroke="${ferro.escuro}" stroke-width="1.6"/>` +
    `</g>`
  )
}

/** A polia de cobre: o aro com o sulco fundo, os três furos e o eixo. */
function polia(): string {
  const furos = [0, 2 / 3, 4 / 3].map((volta) => circulo(24 + Math.sin(volta * Math.PI + 0.5) * 7.6, 24 - Math.cos(volta * Math.PI + 0.5) * 7.6, 2.9)).join('')
  return (
    `<circle cx="24" cy="24" r="19" fill="${COBRE.cor}" stroke="${COBRE.escuro}" stroke-width="2"/>` +
    `<circle cx="24" cy="24" r="15.6" fill="none" stroke="${tom(COBRE.cor, 0.5)}" stroke-width="3"/>` +
    `<path d="${circulo(24, 24, 13)}${furos}${circulo(24, 24, 2.6)}" fill="${tom(COBRE.cor, 1.1)}" fill-rule="evenodd" stroke="${COBRE.escuro}" stroke-width="1.4"/>` +
    `<circle cx="24" cy="24" r="4.6" fill="none" stroke="${COBRE.escuro}" stroke-width="1.3"/>` +
    luzNoAlto(24, 24, 17.6, COBRE.luz, 1.4)
  )
}

/** A tampa de latão de um fusível deitado: o cilindro, o friso e o risco de luz. */
function tampa(x: number): string {
  const latao = METAIS.latao
  return (
    `<rect x="${x}" y="15.6" width="9.6" height="16.8" rx="2.4" fill="${latao.cor}" stroke="${latao.escuro}" stroke-width="1.8"/>` +
    `<path d="M${n(x + 4.8)} 16.8V31.2" stroke="${tom(latao.cor, 0.7)}" stroke-width="1.2"/><path d="M${n(x + 2)} 19H${n(x + 7.6)}" stroke="${latao.luz}" stroke-width="1.4" stroke-linecap="round"/>`
  )
}

/** O fusível de porcelana, na diagonal: o corpo branco com a faixa vermelha e as tampas de latão. */
function fusivel(): string {
  return (
    `<g transform="rotate(-38 24 24)"><rect x="10" y="14.4" width="28" height="19.2" rx="4" fill="#ddd6c6" stroke="#6f6a5e" stroke-width="1.8"/>` +
    `<rect x="21" y="14.8" width="6" height="18.4" fill="#a8483a"/><path d="M14.6 18.2H33" stroke="#f7f2e6" stroke-width="2" stroke-linecap="round"/>${tampa(3.4)}${tampa(35)}</g>`
  )
}

/** O fusível de vidro: o tubo claro com o fio inteiro à vista. */
function fusivelDeVidro(): string {
  return (
    `<g transform="rotate(-38 24 24)"><rect x="10" y="16.4" width="28" height="15.2" rx="3" fill="#9db8b4" fill-opacity=".62" stroke="#48605d" stroke-width="1.8"/>` +
    `<path d="M12 24Q17 20.6 20.4 24T28 24T36 24" stroke="#c9843c" stroke-width="1.8" fill="none"/><path d="M14.6 19.4H33" stroke="#eef6f3" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>${tampa(3.4)}${tampa(35)}</g>`
  )
}

/** A chave de faca: as duas lâminas de cobre, a travessa e o punho escuro. */
function chaveDeFaca(): string {
  const lamina = (x: number): string => `<rect x="${x}" y="5" width="6.2" height="25" rx="1.6" fill="${COBRE.cor}" stroke="${COBRE.escuro}" stroke-width="1.8"/><path d="M${n(x + 2)} 8V27" stroke="${COBRE.luz}" stroke-width="1.3" stroke-linecap="round"/>`
  return (
    `${lamina(12.4)}${lamina(29.4)}<rect x="8.6" y="26.4" width="30.8" height="8" rx="2.4" fill="#4a403a" stroke="#241d1a" stroke-width="1.8"/>` +
    `<rect x="19.6" y="33" width="8.8" height="12" rx="3.6" fill="#7c3a2e" stroke="#391812" stroke-width="1.8"/><path d="M11.6 28.8H36" stroke="#85776d" stroke-width="1.3" stroke-linecap="round"/><path d="M22.4 35.6V41" stroke="#c07463" stroke-width="1.4" stroke-linecap="round"/>`
  )
}

/** A ponte de cobre: a barra curta dobrada, com um parafuso em cada pé. */
function ponteDeCobre(): string {
  const pe = (x: number): string => `<circle cx="${x}" cy="30" r="4.4" fill="${ACO.cor}" stroke="${ACO.escuro}" stroke-width="1.6"/><path d="M${n(x - 2.6)} 31.6l5.2-3.2" stroke="${ACO.escuro}" stroke-width="1.6"/>`
  return (
    `<path d="M4.6 23.4H14.4L18 13.6H30L33.6 23.4H43.4V36.6H28.8L25.6 24H22.4L19.2 36.6H4.6Z" fill="${COBRE.cor}" stroke="${COBRE.escuro}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M6.8 25.6H15.8L19.4 15.8H28.4" stroke="${COBRE.luz}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${pe(12)}${pe(36)}`
  )
}

export const ARTE_DAS_PECAS_DE_MECANISMO: Readonly<Record<IdDaPecaDeMecanismo, string>> = {
  'mec-engrenagem-aco': engrenagemGrande(),
  'mec-pinhao-latao': pinhao(),
  'mec-engrenagem-dupla': engrenagemDupla(),
  'mec-roda-catraca': rodaCatraca(),
  'mec-manivela-latao': manivelaDeLatao(),
  'mec-mola': mola(),
  'mec-eixo-dentado': eixoDentado(),
  'mec-polia-cobre': polia(),
  'mec-fusivel': fusivel(),
  'mec-fusivel-vidro': fusivelDeVidro(),
  'mec-chave-faca': chaveDeFaca(),
  'mec-ponte-cobre': ponteDeCobre(),
}
