// AS CATORZE ANIMAÇÕES, na ordem da bandeja.
import * as casa from './deCasa'
import * as fora from './deFora'
import * as forca from './deForca'
import { LETREIRO } from '../pintura/letreiros'
import { MATERIAIS } from '../pintura/materiais'
import { PROGRAMAS_BASE, TELA } from '../pintura/base'
import type { IdDoLugar } from '../dados'
import type { Estilo } from '../motor/tipos'

export const ESTILOS: readonly Estilo[] = [casa.moldura, casa.mapa, fora.nevoa, fora.caverna, casa.porta, fora.cidade, fora.mar, fora.floresta, forca.ruina, forca.vitral, forca.perigo, forca.maquina, forca.sonho, casa.lembranca]

/** Menos movimento: a luz chega por planos, do perto para o longe. Nada anda. */
const calma = `${TELA} uniform float uAbre;
void main(){ vec2 uv=clamp(naImagem(px),0.,1.); float d=caixa(px,uR,0.); vec3 f=foto(uv); float o=longe(uv)*.55+.10*(1.-claro(f)); float a=smoothstep(o-.05,o+.40,uAbre*1.05); vec3 s=mix(uCor*.18,uCor*.5,claro(f)); f=mix(mix(vec3(.03,.026,.022),s,smoothstep(0.,.35,uAbre)),f,a); cor=vec4(mix(f,leito(px,.4)*uAbre,clamp(d+.5,0.,1.)),1.); }`
export const PROGRAMAS: Record<string, string> = Object.assign({ calma, letreiro: LETREIRO, graos: PROGRAMAS_BASE.grao }, MATERIAIS, ...ESTILOS.map((e) => e.programas))
export const estiloDe = (id: IdDoLugar): Estilo => ESTILOS.find((e) => e.info.id === id) ?? ESTILOS[0]
