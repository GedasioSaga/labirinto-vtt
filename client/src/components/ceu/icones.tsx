import { Icon, type IconProps } from '../icons'

/** Os ícones das formas que a ferramenta Chão ganhou com as bases no céu (30/12/2026), no traço dos outros. */

export function FormaEmLIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 4.5h15v7h-8v8h-7z" />
    </Icon>
  )
}

export function FormaEmAnelIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
    </Icon>
  )
}

export function FormaLivreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 8.5L12.5 4l7 5-2.5 9.5-8.5 1z" />
      <path d="M5 8.5l2.5 1.5" />
    </Icon>
  )
}
