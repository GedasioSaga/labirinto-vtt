import { TIPOS_DE_LUGAR } from '../../types/mapa/lugares'
import { provarOsLugares } from './lugares.robo.testkit'

provarOsLugares('os lugares prontos da 1ª parte', TIPOS_DE_LUGAR.slice(0, 6))
