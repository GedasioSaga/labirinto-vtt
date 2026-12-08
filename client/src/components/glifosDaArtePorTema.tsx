/**
 * Os ícones das peças novas do plano de arte por tema (28/11/2026, `docs/design/arte-temas/PLANO.md`, lotes L01 a
 * L03): um desenho por objeto na grade de 24 do `Icon` (`icons.tsx`), de cima ou de frente como o objeto se lê
 * melhor. Moram aqui para não crescer o `glifoDoMovel` nem o da leva de 24/11, que chama este no fim.
 */
import type { ReactNode } from 'react'
import type { TipoMobilia } from '../types/map'

export function glifoDaArtePorTema(tipo: TipoMobilia): ReactNode {
  switch (tipo) {
    case 'placaDePressao':
      // A laje quadrada solta no chão, a fresta em volta e o anel do meio.
      return (
        <>
          <rect x="4" y="4" width="16" height="16" /><rect x="7" y="7" width="10" height="10" /><circle cx="12" cy="12" r="2" />
        </>
      )
    case 'escadaDeMao':
      // Os dois banzos e os degraus.
      return (
        <>
          <path d="M8 3v18M16 3v18" /><path d="M8 7h8M8 11h8M8 15h8M8 19h8" />
        </>
      )
    case 'correntePendurada':
      // O gancho no teto, os elos descendo e o gancho da ponta.
      return (
        <>
          <path d="M9 3h6" /><path d="M12 3v2" /><rect x="10.5" y="5" width="3" height="4" rx="1.5" /><rect x="10.5" y="9.5" width="3" height="4" rx="1.5" />
          <path d="M12 13.5v2a3 3 0 1 1-3 3" />
        </>
      )
    case 'portaoDeJaula':
      // A soleira, os dois postes e as barras da folha.
      return (
        <>
          <path d="M3 4h18" /><path d="M5 4v16M19 4v16" /><path d="M5 9h14M5 17h14" /><path d="M9.5 4v16M14.5 4v16" />
        </>
      )
    case 'laminaPendular':
      // A viga, o braço e a lâmina em meia-lua.
      return (
        <>
          <path d="M3 4h18" /><circle cx="12" cy="6" r="1.2" /><path d="M12 7.2V15" /><path d="M6 15c2 5 10 5 12 0-3 1.5-9 1.5-12 0z" />
        </>
      )
    case 'pecaDeXadrez':
      // O peão de frente: a bola, o colar e a base larga.
      return (
        <>
          <circle cx="12" cy="6.5" r="3" /><path d="M9.5 10.5h5" /><path d="M10.5 10.5 9 17h6l-1.5-6.5" /><path d="M6.5 20.5h11l-1-3.5h-9z" />
        </>
      )
    // A onda 2 (L04 a L06).
    case 'carrinhoDeMina':
      // A tina de lado: a boca larga, o fundo estreito, as duas rodas e o trilho.
      return (
        <>
          <path d="M3 7h18l-2 9H5z" /><circle cx="8" cy="18" r="2" /><circle cx="16" cy="18" r="2" /><path d="M2 21h20" />
        </>
      )
    case 'trilhoDeMina':
      // Os dois trilhos de cima e os dormentes atravessados.
      return (
        <>
          <path d="M8 2v20M16 2v20" /><path d="M5 5h14M5 10h14M5 15h14M5 20h14" />
        </>
      )
    case 'escoraDeMina':
      // Os dois esteios, a trave por cima e o teto de rocha.
      return (
        <>
          <path d="M3 4l3 2 4-1 4 1 4-1 3 1" /><path d="M4 8h16" /><path d="M6 8v13M18 8v13" />
        </>
      )
    case 'pilhaDeMinerio':
      // O monte de pedras quebradas, uma no alto.
      return (
        <>
          <path d="M3 20l3-6 4 1 2-4 4 2 3 3 2 4z" /><path d="M10 11l2-4 3 2-1 3" />
        </>
      )
    case 'cano':
      // O tubo deitado com os dois flanges.
      return (
        <>
          <path d="M4 9h16M4 15h16" /><path d="M4 7v10M7 7v10M17 7v10M20 7v10" />
        </>
      )
    case 'saidaDeEsgoto':
      // A boca do tubo na parede, o fio de água e a poça.
      return (
        <>
          <path d="M3 3h18" /><path d="M9 3v6h6V3" /><path d="M12 9v7" /><ellipse cx="12" cy="18.5" rx="6" ry="2.5" />
        </>
      )
    case 'comporta':
      // Os dois pilares, a folha baixada e o volante em cima.
      return (
        <>
          <path d="M4 4v17M20 4v17" /><rect x="7" y="9" width="10" height="10" /><circle cx="12" cy="5" r="2" /><path d="M12 7v2" />
        </>
      )
    case 'fonteDeParede':
      // A parede, a bica, o fio de água e o cocho em meia-lua.
      return (
        <>
          <path d="M3 3h18" /><path d="M12 3v4" /><path d="M10 7h4" /><path d="M12 7v6" /><path d="M5 13h14a7 7 0 0 1-14 0z" />
        </>
      )
    // A onda 3 (L07 a L09).
    case 'rodaDeCarroca':
      // O aro, o cubo e os raios em cruz e em xis.
      return (
        <>
          <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2" /><path d="M12 3v7M12 14v7M3 12h7M14 12h7M6 6l4.5 4.5M13.5 13.5L18 18M18 6l-4.5 4.5M10.5 13.5L6 18" />
        </>
      )
    case 'bancoDeTronco':
      // O tronco deitado, com os anéis na ponta e os dois tocos por baixo.
      return (
        <>
          <path d="M5 8h14M5 14h14" /><ellipse cx="19" cy="11" rx="2" ry="3" /><path d="M5 8a2 3 0 0 0 0 6" /><path d="M7 14v5M16 14v5" />
        </>
      )
    case 'casinhaDeCachorro':
      // O telhado de duas águas, as paredes e a porta em arco.
      return (
        <>
          <path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M9 20v-4a3 3 0 0 1 6 0v4" />
        </>
      )
    case 'bonecoDeNeve':
      // As duas bolas de neve, o cachecol e os dois braços de graveto.
      return (
        <>
          <circle cx="12" cy="7" r="4" /><circle cx="12" cy="16" r="6" /><path d="M8.5 11h7" /><path d="M6 14l-3-2M18 14l3-2" />
        </>
      )
    case 'iglu':
      // A cúpula de blocos, as fiadas e o túnel da porta.
      return (
        <>
          <path d="M2 20a10 10 0 0 1 20 0z" /><path d="M4 15h16M7 11h10" /><path d="M9 20v-3a3 3 0 0 1 6 0v3" />
        </>
      )
    case 'treno':
      // Os dois patins enrolados na frente e o estrado de ripas.
      return (
        <>
          <path d="M7 21V6a3 3 0 0 0-3-3M17 21V6a3 3 0 0 1 3-3" /><path d="M7 9h10M7 13h10M7 17h10" />
        </>
      )
    case 'portalMagico':
      // O anel de pedra em pé, o redemoinho em espiral e a soleira.
      return (
        <>
          <circle cx="12" cy="11" r="8" /><path d="M12 11a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 0 1 6 6" /><path d="M5 21h14" />
        </>
      )
    case 'respiradouroVulcanico':
      // O cone, a boca da cratera e dois fios de vapor.
      return (
        <>
          <path d="M3 20l6-9h6l6 9z" /><ellipse cx="12" cy="11" rx="3" ry="1" /><path d="M11 8c-1-2 1-3 0-5M14 8c-1-2 1-3 0-5" />
        </>
      )
    case 'estacaComCranio':
      // A estaca cravada e o crânio na ponta, com as duas órbitas.
      return (
        <>
          <path d="M12 12v10" /><path d="M8 6a4 4 0 0 1 8 0v2l-1 2H9L8 8z" /><circle cx="10.5" cy="6.5" r="0.8" /><circle cx="13.5" cy="6.5" r="0.8" />
        </>
      )
    case 'pilarDeOssos':
      // O fuste de ossos amarrados entre a base e o capitel.
      return (
        <>
          <path d="M7 3h10M7 21h10" /><path d="M9 3v18M15 3v18" /><path d="M9 8h6M9 13h6M9 18h6" />
        </>
      )
    case 'engrenagem':
      // A roda com os dentes em volta e o furo do eixo.
      return (
        <>
          <circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
        </>
      )
    case 'relogioDePe':
      // A caixa alta, o mostrador no alto e o pêndulo embaixo.
      return (
        <>
          <path d="M8 2h8v20H8z" /><circle cx="12" cy="7" r="2.5" /><path d="M12 11v6" /><circle cx="12" cy="18" r="1.5" />
        </>
      )
    case 'caldeiraAVapor':
      // O tambor deitado, a chaminé e o fio de vapor.
      return (
        <>
          <rect x="4" y="10" width="16" height="9" rx="4.5" /><path d="M7 10V5h3v5" /><path d="M8.5 3c1-1 0-2 1-2" /><path d="M14 19v2M18 19v2" />
        </>
      )
    case 'automato':
      // A cabeça redonda, o tronco de chapa e os braços de corda.
      return (
        <>
          <circle cx="12" cy="5" r="3" /><path d="M8 10h8v7H8z" /><path d="M10 17v5M14 17v5M8 11l-3 4M16 11l3 4" />
        </>
      )
    case 'mostradorDeRelogio':
      // O mostrador grande, os dois ponteiros e as quatro marcas.
      return (
        <>
          <circle cx="12" cy="12" r="9" /><path d="M12 12V6M12 12l4 2" /><path d="M12 3v1.5M21 12h-1.5M12 21v-1.5M3 12h1.5" />
        </>
      )
    case 'esferaArmilar':
      // Os anéis cruzados no pé.
      return (
        <>
          <circle cx="12" cy="10" r="7" /><ellipse cx="12" cy="10" rx="7" ry="2.5" /><ellipse cx="12" cy="10" rx="2.5" ry="7" /><path d="M12 17v3M8 21h8" />
        </>
      )
    case 'painelDeValvulas':
      // A chapa e os dois volantes das válvulas.
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="1" /><circle cx="8.5" cy="12" r="3" /><circle cx="15.5" cy="12" r="3" /><path d="M8.5 9v6M5.5 12h6M15.5 9v6M12.5 12h6" />
        </>
      )
    case 'posteDeLuzModerno':
      // O poste alto, o braço e a luminária na ponta.
      return (
        <>
          <path d="M8 22V4h8" /><path d="M14 4v2h4V4" /><path d="M5 22h6" />
        </>
      )
    case 'semaforo':
      // A caixa dos três focos no poste.
      return (
        <>
          <rect x="8" y="2" width="8" height="15" rx="2" /><circle cx="12" cy="6" r="1.5" /><circle cx="12" cy="9.5" r="1.5" /><circle cx="12" cy="13" r="1.5" /><path d="M12 17v5" />
        </>
      )
    case 'hidrante':
      // O corpo, o chapéu, as duas bocas e a porca do alto.
      return (
        <>
          <path d="M8 21h8M9 21V9h6v12" /><path d="M8 9a4 4 0 0 1 8 0" /><path d="M6 13h3M15 13h3" /><path d="M12 3v2" />
        </>
      )
    case 'placaDeTransito':
      // O octógono do Pare no poste.
      return (
        <>
          <path d="M9 2h6l4 4v6l-4 4H9l-4-4V6z" /><path d="M12 16v6" />
        </>
      )
    case 'lixeiraDeRua':
      // O cesto, a tampa e a alça.
      return (
        <>
          <path d="M5 7h14" /><path d="M7 7l1 14h8l1-14" /><path d="M10 10v8M14 10v8" /><path d="M10 7V5h4v2" />
        </>
      )
    case 'carroModerno':
      // O carro de hoje de lado: o capô curto, a cabine longa e as duas rodas.
      return (
        <>
          <path d="M3 16v-4l3-1 3-4h6l3 4 3 1v4z" /><circle cx="7.5" cy="17" r="2" /><circle cx="16.5" cy="17" r="2" /><path d="M9 11h6" />
        </>
      )
    case 'coneDeTransito':
      // O cone com as duas faixas e a base.
      return (
        <>
          <path d="M5 21h14" /><path d="M8 21l3-17h2l3 17" /><path d="M9.5 13h5M8.7 17h6.6" />
        </>
      )
    case 'pontoDeOnibus':
      // O teto, as colunas, o painel de fundo e o banco.
      return (
        <>
          <path d="M2 6h20l-2 2H4z" /><path d="M4 8v13M20 8v13" /><path d="M6 10h12v6H6z" /><path d="M6 18h12" />
        </>
      )
    case 'esfinge':
      // O plinto, o corpo deitado e a cabeça com o toucado.
      return (
        <>
          <path d="M2 21h20M3 21v-3h18v3" /><path d="M5 18v-4c0-2 2-3 4-3h5" /><path d="M14 18v-7V7l2-2 2 2v11" />
        </>
      )
    case 'colunaEgipcia':
      // O fuste amarrado e o capitel aberto em sino.
      return (
        <>
          <path d="M7 21h10" /><path d="M9 21V9h6v12" /><path d="M5 5c2 3 12 3 14 0" /><path d="M6 3h12" /><path d="M9 12h6M9 15h6" />
        </>
      )
    case 'barracaDeEspeciarias':
      // O toldo nos varais, o estrado e os montes de especiaria.
      return (
        <>
          <path d="M3 4h18l-1 4H4z" /><path d="M5 8v13M19 8v13" /><path d="M4 16h16" /><path d="M7 16a2 2 0 0 1 4 0M13 16a2 2 0 0 1 4 0" />
        </>
      )
    case 'ossadaGigante':
      // A espinha, as costelas em arco e o crânio na ponta.
      return (
        <>
          <path d="M6 12h15" /><path d="M9 12c0-3 1-5 2-6M13 12V6M17 12c0-3-1-5-2-6M9 12c0 3 1 5 2 6M13 12v6M17 12c0 3-1 5-2 6" /><circle cx="4" cy="12" r="2" />
        </>
      )
    case 'pintura':
      // O quadro pendurado: o prego, o cordão em V, a moldura, a janela e o morro da paisagem.
      return (
        <>
          <circle cx="12" cy="3" r="1" /><path d="M8 7l4-3.2L16 7" /><rect x="4" y="7" width="16" height="13" /><rect x="6.5" y="9.5" width="11" height="8" /><path d="M6.5 16l3.5-3.5 2.5 2 2-1.5 3 3" />
        </>
      )
    // As alavancas (07/12/2026), de frente como o desenho do mapa.
    case 'alavancaDeParede':
      // A placa, a fenda em arco, o cubo e o cabo inclinado com a bola.
      return (
        <>
          <rect x="5" y="4" width="11" height="17" rx="1" /><path d="M6.6 11.4a6 6 0 0 1 7.8 0" /><circle cx="10.5" cy="16" r="1.5" /><path d="M11.3 14.7l5-8.2" /><circle cx="17.5" cy="5" r="2.2" />
        </>
      )
    case 'alavancaDeChao':
      // O piso, a base em trapézio, o setor em arco e o cabo comprido com o punho.
      return (
        <>
          <path d="M3 21h18" /><path d="M8 21l1-6h6l1 6" /><path d="M7.5 12a5 5 0 0 1 9 0" /><path d="M12 15l3.2-8.6" /><rect x="14.5" y="1.5" width="3" height="6" rx="1.5" transform="rotate(20 16 4.5)" />
        </>
      )
    case 'painelDeAlavancas':
      // A chapa e as três fendas, com as bolas em cima, embaixo e em cima.
      return (
        <>
          <rect x="2" y="5" width="20" height="14" rx="1" /><path d="M7 8v8M12 8v8M17 8v8" /><circle cx="7" cy="8.5" r="1.8" /><circle cx="12" cy="15.5" r="1.8" /><circle cx="17" cy="8.5" r="1.8" />
        </>
      )
    case 'manivelaDeValvula':
      // A roda de raios com o manípulo e os canos que descem até o piso dos dois lados.
      return (
        <>
          <circle cx="12" cy="10" r="6.5" /><circle cx="12" cy="10" r="1.5" /><path d="M12 3.5v5M12 11.5v5M5.5 10h5M13.5 10h5" /><path d="M5.5 10H3v11M18.5 10H21v11" /><circle cx="16.6" cy="5.4" r="1.2" />
        </>
      )
    // O esgoto (08/12/2026), de cima como o desenho do mapa.
    case 'fungosPequenos':
      // O casulo grande com o furo no alto e dois menores encostados.
      return (
        <>
          <circle cx="10" cy="10" r="6" /><circle cx="9" cy="9" r="1.6" /><circle cx="17.5" cy="14.5" r="3.5" /><circle cx="8.5" cy="19" r="2.5" />
        </>
      )
    case 'fungosMedios':
      // Cinco casulos de tamanhos diferentes, dois abertos.
      return (
        <>
          <circle cx="11" cy="8" r="5" /><circle cx="10.3" cy="7.3" r="1.3" /><circle cx="18.5" cy="9" r="3" /><circle cx="6" cy="15" r="3.5" /><circle cx="15" cy="16" r="4" /><circle cx="14.4" cy="15.4" r="1" /><circle cx="8" cy="21" r="1.8" />
        </>
      )
    case 'fungosGrandes':
      // A colônia: o anel úmido em volta e os casulos amontoados.
      return (
        <>
          <ellipse cx="12" cy="12.5" rx="10.5" ry="9.5" strokeDasharray="2 2" /><circle cx="10" cy="8" r="4" /><circle cx="16.5" cy="10" r="3" /><circle cx="6.5" cy="13" r="3" /><circle cx="13" cy="15" r="3.5" /><circle cx="18" cy="16" r="2" /><circle cx="8.5" cy="18.5" r="2" />
        </>
      )
    case 'degrausParaOCanal':
      // Os quatro degraus que descem para a água, entre as duas beiras.
      return (
        <>
          <path d="M6 2v16M18 2v16" /><path d="M6 6h12M6 10h12M6 14h12" /><path d="M3 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0" />
        </>
      )
    case 'cisterna':
      // A borda de blocos, a boca e o brilho da água no fundo.
      return (
        <>
          <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6.5" /><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M5 5l2.5 2.5M16.5 16.5L19 19M19 5l-2.5 2.5M7.5 16.5L5 19" /><path d="M12.5 13.5l2.5-1" />
        </>
      )
    default:
      return null
  }
}
