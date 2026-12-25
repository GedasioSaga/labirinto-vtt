/**
 * AS PEÇAS DOS VISUAIS DE MÁQUINA (24/12/2026, segundo lote): a lente do farol, os planetas da mesa, a boca do tubo do
 * órgão, o manípulo do ascensorista, os instrumentos do navio, as rodas de madeira do moinho, os plugues da central e os
 * discos do templo. Mesmo traço das outras: quadro de 48 x 48, contorno na própria cor a ~50%, um risco de luz no alto à
 * esquerda, poucas cores por peça.
 *
 * Puro: sem React, sem disco.
 */
import type { IdDaPecaDeMaquina } from '../tipos'
import { caminhoDaRoda, METAIS, tom, type Metal } from './tracos'

const COBRE: Metal = { cor: '#b5694c', escuro: '#5c3324', luz: '#e3a48a' }
const ESTANHO: Metal = { cor: '#b3babd', escuro: '#565d61', luz: '#eaeef0' }
const MADEIRA: Metal = { cor: '#a87a4c', escuro: '#573a20', luz: '#d8b184' }
const ARENITO: Metal = { cor: '#b8956a', escuro: '#6b5133', luz: '#e2c79f' }
const LATAO = METAIS.latao
const FERRO = METAIS.ferro
const TINTA = '#3c342a'

const n = (valor: number): string => String(Math.round(valor * 100) / 100)
const noGiro = (raio: number, graus: number, cx = 24, cy = 24): string => `${n(cx + Math.sin((graus * Math.PI) / 180) * raio)} ${n(cy - Math.cos((graus * Math.PI) / 180) * raio)}`

/** O arco de luz no alto à esquerda de um círculo de raio `r`. */
const luzNoAlto = (r: number, cor: string, largura = 1.6, cx = 24, cy = 24): string =>
  `<path d="M${noGiro(r, -66, cx, cy)}A${n(r)} ${n(r)} 0 0 1 ${noGiro(r, -17, cx, cy)}" stroke="${cor}" stroke-width="${largura}" fill="none" stroke-linecap="round" opacity=".85"/>`

/** O aro de latão com as quatro garras que prende a lente e os instrumentos. */
function aro(raio = 19.5): string {
  const garras = [45, 135, 225, 315].map((g) => `<rect x="21.4" y="${n(24 - raio - 2.4)}" width="5.2" height="6" rx="1.4" transform="rotate(${g} 24 24)" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.6"/>`).join('')
  return `${garras}<circle cx="24" cy="24" r="${raio}" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="2"/>`
}

/** A lente em degraus: o olho de boi no meio e os anéis de vidro em volta, cada um com a sua aresta clara. */
function lente(vidro: string): string {
  const escuro = tom(vidro, 0.5)
  const aneis = [15.6, 12.2, 8.8].map((r, i) => `<circle cx="24" cy="24" r="${r}" fill="${tom(vidro, 0.8 + i * 0.13)}" stroke="${escuro}" stroke-width="1.3"/>${luzNoAlto(r - 1.6, tom(vidro, 1.45), 1.1)}`).join('')
  return (
    `${aro()}${aneis}<circle cx="24" cy="24" r="5.2" fill="${tom(vidro, 1.25)}" stroke="${escuro}" stroke-width="1.2"/>` +
    `<path d="M21.2 22.4a3.4 3.4 0 0 1 2.4-1.9" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/>${luzNoAlto(17.9, LATAO.luz, 1.3)}`
  )
}

/** O planeta: a esfera pintada, a sombra de um lado e o pino de latão que a prende no braço. */
function planeta(cor: string, desenho: string, raio = 15.5): string {
  return (
    `<defs><clipPath id="p"><circle cx="24" cy="24" r="${raio}"/></clipPath></defs>` +
    `<circle cx="24" cy="24" r="${raio}" fill="${cor}"/>` +
    `<g clip-path="url(#p)">${desenho}<path d="M${n(24 + raio * 0.5)} 4C${n(24 + raio * 1.1)} 20 ${n(24 + raio * 0.5)} 36 ${n(24 - raio * 0.6)} ${n(24 + raio)}L46 46V4Z" fill="${tom(cor, 0.45)}" opacity=".42"/></g>` +
    `<circle cx="24" cy="24" r="${raio}" fill="none" stroke="${tom(cor, 0.5)}" stroke-width="2"/>` +
    luzNoAlto(raio - 3, tom(cor, 1.55), 2)
  )
}

const pinoDoPlaneta = `<circle cx="24" cy="24" r="2.6" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.3"/>`

function planetaVermelho(): string {
  const cor = '#b9604a'
  return planeta(cor, `<path d="M8 20C14 16.6 20 21 27 18.4S38 17 42 19" stroke="${tom(cor, 0.72)}" stroke-width="3" fill="none"/><path d="M7 30C15 27 21 32 29 29.4S38 29 42 31" stroke="${tom(cor, 1.22)}" stroke-width="2.4" fill="none"/><circle cx="17.4" cy="26" r="2" fill="${tom(cor, 0.68)}"/><ellipse cx="24" cy="9.6" rx="6" ry="2.6" fill="#e8dccb"/>`) + pinoDoPlaneta
}

function planetaAzul(): string {
  const cor = '#5583a4'
  return planeta(cor, `<path d="M12 17c3-3.6 8-4 9.6-1.4 1.4 2.4-1.6 3.6-1 6 .6 2.2-2.8 4-4.8 2.4C13.6 22.4 10.6 20 12 17zM29 25c3.4-1.8 7.4-.4 7.6 3 .2 3.8-4 7.6-7 6.6-3.2-1-3.8-7.8-.6-9.6z" fill="#8aa06c" stroke="${tom('#8aa06c', 0.62)}" stroke-width="1"/><path d="M10 31c5-1.6 9 .6 14-.6" stroke="#dfe9ec" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/>`) + pinoDoPlaneta
}

/** O planeta com anel: a metade de trás do anel passa por baixo da esfera, e a da frente por cima. */
function planetaComAnel(): string {
  const cor = '#c9a566'
  const anel = (de: number, ate: number, largura: number, tinta: string): string => `<path d="M${de} 24A21 6.6 0 0 1 ${ate} 24" stroke="${tinta}" stroke-width="${largura}" fill="none"/>`
  const faixa = (de: number, ate: number): string => `${anel(de, ate, 6, '#6b5230')}${anel(de, ate, 3.4, '#dcc394')}`
  return (
    `<g transform="rotate(-20 24 24)">${faixa(3, 45)}</g>` +
    planeta(cor, `<path d="M8 19H40M8 27.5H40" stroke="${tom(cor, 0.78)}" stroke-width="2.6"/><path d="M8 23H40" stroke="${tom(cor, 1.2)}" stroke-width="2"/>`, 11.6) +
    `<g transform="rotate(-20 24 24)">${faixa(45, 3)}</g>`
  )
}

/** A boca do tubo do órgão: o pedaço do corpo, o corte escuro e o lábio de cima, que é o que muda de uma para outra. */
function boca(m: Metal, labio: string): string {
  return (
    `<path d="M10 4H38V44H10Z" fill="${m.cor}" stroke="${m.escuro}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M32.4 5H37V43H32.4Z" fill="${tom(m.cor, 0.74)}"/><path d="M14 7V41" stroke="${m.luz}" stroke-width="2" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M10 9H38M10 40H38" stroke="${m.escuro}" stroke-width="1.2" opacity=".7"/>` +
    `<path d="${labio}" fill="${tom(m.cor, 1.12)}" stroke="${m.escuro}" stroke-width="1.7" stroke-linejoin="round"/>` +
    `<path d="M15.4 30.4H32.6V34.6H15.4Z" fill="#241f1b"/><path d="M15.4 36.4H32.6" stroke="${m.luz}" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>`
  )
}

/** O manípulo do ascensorista: a base redonda graduada, o braço e a bola de osso. */
function manipulo(): string {
  const graus = [-60, -30, 0, 30, 60].map((g) => `<path d="M${noGiro(17, g, 24, 27)}L${noGiro(14.4, g, 24, 27)}" stroke="${LATAO.escuro}" stroke-width="1.6" stroke-linecap="round"/>`).join('')
  return (
    `<circle cx="24" cy="27" r="18.4" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="2"/><circle cx="24" cy="27" r="11.8" fill="${tom(LATAO.cor, 0.8)}" stroke="${LATAO.escuro}" stroke-width="1.3"/>${graus}` +
    luzNoAlto(16.4, LATAO.luz, 1.5, 24, 27) +
    `<path d="M24 27L35.4 10.6" stroke="${FERRO.escuro}" stroke-width="7.4" stroke-linecap="round"/><path d="M24 27L35.4 10.6" stroke="${FERRO.cor}" stroke-width="4.2" stroke-linecap="round"/><path d="M24.6 24.4L32.6 13" stroke="${FERRO.luz}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="24" cy="27" r="5" fill="${FERRO.cor}" stroke="${FERRO.escuro}" stroke-width="1.7"/><circle cx="24" cy="27" r="1.7" fill="${FERRO.escuro}"/>` +
    `<circle cx="36.4" cy="9.2" r="6" fill="${METAIS.osso.cor}" stroke="${METAIS.osso.escuro}" stroke-width="1.8"/><path d="M33.6 7.8a3.6 3.6 0 0 1 2.4-2" stroke="#ffffff" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".9"/>`
  )
}

/** O botão de chamada: o espelho quadrado de latão, os parafusos e a tecla de marfim com a seta. */
function botaoDeSubir(): string {
  const parafusos = [[10.6, 10.6], [37.4, 10.6], [10.6, 37.4], [37.4, 37.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${tom(LATAO.cor, 0.75)}" stroke="${LATAO.escuro}" stroke-width="1"/>`).join('')
  return (
    `<rect x="5.6" y="5.6" width="36.8" height="36.8" rx="4" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="2"/><path d="M9 14V11.4Q9 9 11.4 9H28" stroke="${LATAO.luz}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".85"/>${parafusos}` +
    `<circle cx="24" cy="24" r="13" fill="${tom(LATAO.cor, 0.62)}" stroke="${LATAO.escuro}" stroke-width="1.6"/><circle cx="24" cy="24" r="10.4" fill="#e8ddc4" stroke="#7b7059" stroke-width="1.6"/>` +
    `<path d="M24 16.6L30.2 25H26.4V30.6H21.6V25H17.8Z" fill="#a8483a" stroke="#5d251c" stroke-width="1.4" stroke-linejoin="round"/>${luzNoAlto(8.7, '#ffffff', 1.3)}`
  )
}

/** Um instrumento de bordo: a caixa redonda de latão, o mostrador claro e o que ele marca. */
function instrumento(marcas: string): string {
  return `${aro()}<circle cx="24" cy="24" r="15.4" fill="#e6ddc8" stroke="${LATAO.escuro}" stroke-width="1.6"/>${marcas}${luzNoAlto(17.6, LATAO.luz, 1.4)}`
}

function barometro(): string {
  const riscos = [-120, -90, -60, -30, 0, 30, 60, 90, 120].map((g) => `<path d="M${noGiro(13.4, g)}L${noGiro(g % 60 === 0 ? 9.8 : 11.4, g)}" stroke="${TINTA}" stroke-width="${g % 60 === 0 ? 1.6 : 1}" stroke-linecap="round"/>`).join('')
  return instrumento(`<path d="M${noGiro(12.4, 60)}A12.4 12.4 0 0 1 ${noGiro(12.4, 120)}" stroke="#a8483a" stroke-width="2.2" fill="none"/>${riscos}<path d="M${noGiro(5, 140)}L${noGiro(11, -40)}" stroke="#5d251c" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2.6" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.3"/>`)
}

function cronometro(): string {
  const horas = Array.from({ length: 12 }, (_, i) => `<path d="M${noGiro(13.4, i * 30)}L${noGiro(i % 3 === 0 ? 9.6 : 11.6, i * 30)}" stroke="${TINTA}" stroke-width="${i % 3 === 0 ? 2 : 1}"/>`).join('')
  return instrumento(`${horas}<path d="M24 24L${noGiro(6.8, -58)}" stroke="${TINTA}" stroke-width="2.4" stroke-linecap="round"/><path d="M24 24L${noGiro(10.6, 62)}" stroke="${TINTA}" stroke-width="1.6" stroke-linecap="round"/><circle cx="24" cy="30.6" r="3.6" fill="none" stroke="${TINTA}" stroke-width=".9"/><path d="M24 30.6V27.8" stroke="#a8483a" stroke-width="1.1"/><circle cx="24" cy="24" r="1.9" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.1"/>`)
}

function nivelDeBolha(): string {
  return (
    `${aro()}<circle cx="24" cy="24" r="15.4" fill="#93ab6a" stroke="#4c5a34" stroke-width="1.6"/><path d="M11 24H37M24 11V37" stroke="#4c5a34" stroke-width="1"/>` +
    `<circle cx="24" cy="24" r="8" fill="none" stroke="#4c5a34" stroke-width="1.3"/><circle cx="26.6" cy="21.8" r="4.9" fill="#dce7b8" stroke="#64753f" stroke-width="1.2"/><path d="M24.2 20.8a2.8 2.8 0 0 1 1.8-1.6" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
    `<path d="M${noGiro(12.4, -66)}A12.4 12.4 0 0 1 ${noGiro(12.4, -17)}" stroke="#cbdba0" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".9"/>${luzNoAlto(17.6, LATAO.luz, 1.4)}`
  )
}

/** A roda de madeira do moinho: dentes largos de carvalho, o aro com os pinos e a cruz dos braços. */
function rodaDeMadeira(): string {
  const pinos = Array.from({ length: 10 }, (_, i) => `<circle cx="${noGiro(13.4, i * 36).split(' ')[0]}" cy="${noGiro(13.4, i * 36).split(' ')[1]}" r="1.1" fill="${MADEIRA.escuro}"/>`).join('')
  const vao = [45, 135, 225, 315].map((g) => `<path d="M${noGiro(5.6, g - 22)}L${noGiro(9.8, g - 30)}A9.8 9.8 0 0 1 ${noGiro(9.8, g + 30)}L${noGiro(5.6, g + 22)}Z" fill="#2a2620" stroke="${MADEIRA.escuro}" stroke-width="1.2" stroke-linejoin="round"/>`).join('')
  return (
    `<path d="${caminhoDaRoda(24, 24, 10, 21.5, 16.8)}" fill="${MADEIRA.cor}" stroke="${MADEIRA.escuro}" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="24" r="15.4" fill="${tom(MADEIRA.cor, 1.08)}" stroke="${tom(MADEIRA.cor, 0.7)}" stroke-width="1.3"/>${pinos}${vao}` +
    `<circle cx="24" cy="24" r="4.4" fill="${FERRO.cor}" stroke="${FERRO.escuro}" stroke-width="1.6"/><rect x="22.4" y="22.4" width="3.2" height="3.2" fill="${FERRO.escuro}"/>${luzNoAlto(14, MADEIRA.luz, 1.5)}`
  )
}

/** O carrete: dois discos de madeira e os fusos de ferro entre eles, visto de pé. */
function carrete(): string {
  const fusos = [11.4, 17.6, 23.8, 30, 36.2].map((x, i) => `<rect x="${n(x - 1.9)}" y="13" width="3.8" height="22" rx="1.4" fill="${i % 2 === 0 ? FERRO.cor : tom(FERRO.cor, 0.86)}" stroke="${FERRO.escuro}" stroke-width="1.3"/><path d="M${n(x - 0.7)} 15V33" stroke="${FERRO.luz}" stroke-width="1" opacity=".8"/>`).join('')
  const disco = (y: number): string => `<rect x="4.6" y="${y}" width="38.8" height="8.6" rx="2.6" fill="${MADEIRA.cor}" stroke="${MADEIRA.escuro}" stroke-width="1.9"/><path d="M8 ${n(y + 2.5)}H34" stroke="${MADEIRA.luz}" stroke-width="1.5" stroke-linecap="round" opacity=".85"/><path d="M10 ${n(y + 5.8)}H38" stroke="${tom(MADEIRA.cor, 0.76)}" stroke-width="1.1" stroke-linecap="round"/>`
  return `<rect x="9" y="12" width="30" height="24" fill="#2a2620"/>${fusos}${disco(5.4)}${disco(34)}`
}

/** A segurelha: a cruz de ferro forjado que leva o giro do eixo à mó de cima. */
function segurelha(): string {
  const braco = 'M20.4 20.4V11.6L15.6 5.6H32.4L27.6 11.6V20.4H36.4L42.4 15.6V32.4L36.4 27.6H27.6V36.4L32.4 42.4H15.6L20.4 36.4V27.6H11.6L5.6 32.4V15.6L11.6 20.4Z'
  return (
    `<path d="${braco}" fill="${METAIS.ferroNegro.cor}" stroke="${METAIS.ferroNegro.escuro}" stroke-width="2" stroke-linejoin="round"/><path d="M18.6 7.6H29M22.4 10.6V19M8 19V28.6M12.6 22.4H19" stroke="${METAIS.ferroNegro.luz}" stroke-width="1.5" stroke-linecap="round" opacity=".8" fill="none"/>` +
    `<circle cx="24" cy="24" r="6.6" fill="${tom(METAIS.ferroNegro.cor, 1.2)}" stroke="${METAIS.ferroNegro.escuro}" stroke-width="1.7"/><rect x="21" y="21" width="6" height="6" fill="#1d1c1a" stroke="${METAIS.ferroNegro.escuro}" stroke-width="1"/>`
  )
}

/** O plugue da telefonista: a ponta e o anel de latão, a luva colorida e a volta do cordão. */
function plugue(cor: string): string {
  const escuro = tom(cor, 0.48)
  return (
    `<path d="M14.6 33.4C9 37 7.4 42.6 13.6 43.6S24 38.6 30 42.8" stroke="${escuro}" stroke-width="5.4" fill="none" stroke-linecap="round"/><path d="M14.6 33.4C9 37 7.4 42.6 13.6 43.6S24 38.6 30 42.8" stroke="${tom(cor, 0.86)}" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-dasharray="2.2 1.7"/>` +
    `<g transform="rotate(42 24 24)"><path d="M24 -3.4C26.4 -1.8 27 .6 26.2 2.6V11H21.8V2.6C21 .6 21.6 -1.8 24 -3.4Z" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.6" stroke-linejoin="round"/><path d="M21.6 4.2H26.4" stroke="${LATAO.escuro}" stroke-width="1.5"/>` +
    `<rect x="19.4" y="10.6" width="9.2" height="5" rx="1.2" fill="${LATAO.cor}" stroke="${LATAO.escuro}" stroke-width="1.6"/><path d="M17.4 15.6H30.6L29 36.4H19Z" fill="${cor}" stroke="${escuro}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M20.4 18.4L21.4 33.6" stroke="${tom(cor, 1.5)}" stroke-width="1.8" stroke-linecap="round" opacity=".85"/><path d="M18 20.4H30.2M18.4 24.6H29.8" stroke="${escuro}" stroke-width="1.1" opacity=".7"/></g>`
  )
}

/** O disco do templo: a pedra redonda com a borda em degraus e o sinal incrustado. */
function discoDePedra(sinal: string, m: Metal = ARENITO): string {
  const talhos = Array.from({ length: 12 }, (_, i) => `<path d="M${noGiro(19, i * 30)}L${noGiro(16.2, i * 30)}" stroke="${m.escuro}" stroke-width="1.3" stroke-linecap="round"/>`).join('')
  return `<circle cx="24" cy="24" r="20.6" fill="${m.cor}" stroke="${m.escuro}" stroke-width="2.2"/>${talhos}<circle cx="24" cy="24" r="15.2" fill="${tom(m.cor, 0.84)}" stroke="${m.escuro}" stroke-width="1.5"/>${luzNoAlto(18.8, m.luz, 1.6)}${sinal}`
}

function discoDoSol(): string {
  const ouro = METAIS.ouro
  const raios = Array.from({ length: 12 }, (_, i) => `${i === 0 ? 'M' : 'L'}${noGiro(13, i * 30)}L${noGiro(7.8, i * 30 + 15)}`).join('')
  return discoDePedra(`<path d="${raios}Z" fill="${ouro.cor}" stroke="${ouro.escuro}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="24" cy="24" r="5.2" fill="${tom(ouro.cor, 1.15)}" stroke="${ouro.escuro}" stroke-width="1.4"/>${luzNoAlto(3.4, ouro.luz, 1.3)}`)
}

function discoDaAguia(): string {
  return discoDePedra(
    `<path d="M24 16.4C20.6 13 14.8 13 11.2 17.6 14.4 17.4 16 18.6 16.4 20.4 18.2 20 19.4 21 19.8 22.6L21.4 30.4 19 34.6H29L26.6 30.4 28.2 22.6C28.6 21 29.8 20 31.6 20.4 32 18.6 33.6 17.4 36.8 17.6 33.2 13 27.4 13 24 16.4Z" fill="#7f9c93" stroke="#3f5550" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<circle cx="24" cy="15.2" r="3.4" fill="#7f9c93" stroke="#3f5550" stroke-width="1.5"/><path d="M26.8 14.6L30 16.2 26.6 17" fill="${METAIS.ouro.cor}" stroke="${METAIS.ouro.escuro}" stroke-width="1"/><path d="M15 17.4C17.4 16.4 20 17 21.6 18.8" stroke="#bcd0c8" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M24 22V29" stroke="#3f5550" stroke-width="1.2"/>`,
  )
}

function discoDaChuva(): string {
  const onda = (y: number, cor: string): string => `<path d="M12.6 ${y}q2.8-3.4 5.7 0t5.7 0 5.7 0 5.7 0" stroke="${cor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  const gota = (x: number, y: number): string => `<path d="M${x} ${y}c2 2.8 2.6 4 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.2.6-2.4 2.6-5.2Z" fill="#6f98a8" stroke="#35525e" stroke-width="1.2"/>`
  return discoDePedra(`${onda(27.4, '#35525e')}${onda(26.8, '#8fb6c2')}${onda(32.8, '#35525e')}${onda(32.2, '#6f98a8')}${gota(18, 13.4)}${gota(24, 11.6)}${gota(30, 13.4)}`)
}

export const ARTE_DAS_PECAS_DE_MAQUINA: Readonly<Record<IdDaPecaDeMaquina, string>> = {
  'maq-lente-clara': lente('#a9c6c0'),
  'maq-lente-rubra': lente('#b9564a'),
  'maq-lente-ambar': lente('#d59a45'),
  'maq-planeta-vermelho': planetaVermelho(),
  'maq-planeta-azul': planetaAzul(),
  'maq-planeta-anel': planetaComAnel(),
  'maq-boca-estanho': boca(ESTANHO, 'M15.4 30.4V22C15.4 9.6 32.6 9.6 32.6 22V30.4Z'),
  'maq-boca-cobre': boca(COBRE, 'M15.4 30.4V24L24 11.6L32.6 24V30.4Z'),
  'maq-boca-latao': boca(LATAO, 'M15.4 30.4V14.6H32.6V30.4Z'),
  'maq-manipulo': manipulo(),
  'maq-botao-subir': botaoDeSubir(),
  'maq-barometro': barometro(),
  'maq-cronometro': cronometro(),
  'maq-nivel-bolha': nivelDeBolha(),
  'maq-roda-madeira': rodaDeMadeira(),
  'maq-carrete': carrete(),
  'maq-segurelha': segurelha(),
  'maq-plugue-vermelho': plugue('#b04a3c'),
  'maq-plugue-verde': plugue('#6c8d63'),
  'maq-plugue-azul': plugue('#57799a'),
  'maq-plugue-marfim': plugue('#d8cba9'),
  'maq-disco-sol': discoDoSol(),
  'maq-disco-aguia': discoDaAguia(),
  'maq-disco-chuva': discoDaChuva(),
}
