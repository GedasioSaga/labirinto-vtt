/**
 * Os ícones das peças novas do plano de arte por tema (28/11/2026, `docs/design/arte-temas/PLANO.md`, lotes L01 a
 * L03): um desenho por objeto na grade de 24 do `Icon` (`icons.tsx`), de cima ou de frente como o objeto se lê
 * melhor. Moram aqui para não crescer o `glifoDoMovel` nem o da leva de 24/11, que chama este no fim.
 */
import type { ReactNode } from 'react'
import { ehMovelDaArteNova } from '../lib/mobilia/doMovelDaArteNova/moveis'
import type { TipoMobilia } from '../types/map'
import { glifoDaArteNova } from './glifoDaArteNova'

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
    // A leva de 14/12/2026 (a fábrica e a fortaleza), de lado ou de frente, que é como estas peças se reconhecem.
    case 'tubulao':
      // O cano grosso com o flange de um lado e a boca oval do outro.
      return (
        <>
          <ellipse cx="18.5" cy="12" rx="2.5" ry="8.5" /><path d="M16.9 5.5H5M16.9 18.5H5" /><path d="M2.5 3.5H5v17H2.5z" /><path d="M11 5.5c-1.2 2-1.2 11 0 13" />
        </>
      )
    case 'tubulaoVertical':
      // O cano que sobe, com a cinta, a escotilha redonda e a seta para cima, e o anel no chão.
      return (
        <>
          <path d="M7 2.5v14.6c0 1.1 2.2 2 5 2s5-.9 5-2V2.5" /><path d="M7 15.2c-2.2.6-3.5 1.5-3.5 2.6 0 2 3.8 3.7 8.5 3.7s8.5-1.7 8.5-3.7c0-1.1-1.3-2-3.5-2.6" /><path d="M7 8.4c2.4 1.5 7.6 1.5 10 0" /><circle cx="12" cy="13.8" r="2.3" /><path d="M12 6.9V2.5M10.2 4.3 12 2.5l1.8 1.8" />
        </>
      )
    case 'feixeDeCanos':
      // Os canos lado a lado que dobram para baixo, com a braçadeira atravessada.
      return (
        <>
          <path d="M2 5h10a7 7 0 0 1 7 7v10M2 10h9a3 3 0 0 1 3 3v9M2 15h6a1 1 0 0 1 1 1v6" /><path d="M5.5 2.5v15" />
        </>
      )
    case 'chamineIndustrial':
      // A chaminé que alarga até o pé, as duas cintas, a boca e o fio de fumaça.
      return (
        <>
          <ellipse cx="12" cy="6" rx="4.2" ry="2" /><path d="M7.8 6 6 20.5h12L16.2 6" /><path d="M7.3 10.5c2.6 1.3 6.8 1.3 9.4 0M6.7 15.5c3 1.4 7.6 1.4 10.6 0" /><path d="M4 20.5h16" /><path d="M13.6 3c1-1.5 2.6.1 3.8-1.4" />
        </>
      )
    case 'caldeiraColossal':
      // O sino de ferro com a porta gradeada da fornalha e o cano no alto.
      return (
        <>
          <path d="M4.5 20.5c0-3 1.6-4.4 1.8-8.2C6.5 8.3 8.8 6 12 6s5.5 2.3 5.7 6.3c.2 3.8 1.8 5.2 1.8 8.2Z" /><path d="M9 20.5v-5h6v5M11 15.5v5M13 15.5v5" /><path d="M12 6V3.5M9.5 3.5h6.5" /><path d="M6.3 12.2c3.4 1.5 8 1.5 11.4 0" />
        </>
      )
    case 'tamborQuimico':
      // O tambor com os dois anéis e o losango do perigo.
      return (
        <>
          <ellipse cx="12" cy="5.5" rx="6" ry="2.3" /><path d="M6 5.5v13c0 1.3 2.7 2.3 6 2.3s6-1 6-2.3v-13" /><path d="M6 9c0 1.3 2.7 2.3 6 2.3S18 10.3 18 9M6 15.6c0 1.3 2.7 2.3 6 2.3s6-1 6-2.3" /><path d="m12 12.6 1.9 1.9-1.9 1.9-1.9-1.9Z" />
        </>
      )
    case 'vigaTrelicada':
      // As duas longarinas e o zigue-zague entre elas.
      return (
        <>
          <path d="M2 7h20M2 17h20M2 7v10M22 7v10" /><path d="m2 17 5-10 5 10 5-10 5 10" />
        </>
      )
    case 'guardaCorpoDeAco':
      // Os dois tubos, os três montantes e as sapatas.
      return (
        <>
          <path d="M2 6.5h20M2 12h20" /><path d="M5 6.5v12M12 6.5v12M19 6.5v12" /><path d="M3 18.5h4M10 18.5h4M17 18.5h4" />
        </>
      )
    case 'respiroBlindado':
      // O anel e a grade de barras cruzadas.
      return (
        <>
          <circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="6.2" /><path d="M9.8 6.2v11.6M14.2 6.2v11.6M6.2 9.8h11.6M6.2 14.2h11.6" />
        </>
      )
    case 'guindasteDeTorre':
      // A torre em treliça, a lança com os tirantes, o contrapeso e o gancho.
      return (
        <>
          <path d="M9 21V8M13 21V8M9 21l4-4.3-4-4.4L13 8M7 21h8" /><path d="M2 8h20M11 3 4 8M11 3l9 5M11 3v5M2 8v4h4V8" /><path d="M18 8v5.5a1.7 1.7 0 1 1-1.7 1.7" />
        </>
      )
    case 'canhaoColossal':
      // De lado: a culatra com a roda, o cano com a cinta e o anel da boca.
      return (
        <>
          <path d="m2 7 2-2h3l2 2v10l-2 2H4l-2-2z" /><circle cx="5.5" cy="12" r="1.6" /><path d="M9 8.5h8.5M9 15.5h8.5" /><path d="M13 8.5v7" /><path d="M17.5 6.5H19c1.6 0 2.8 2.4 2.8 5.5S20.6 17.5 19 17.5h-1.5z" />
        </>
      )
    case 'canhaoColossalDeFrente':
      // A boca redonda na frente e o cano que foge até a gola da fenda.
      return (
        <>
          <circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="8" r="2.4" /><path d="m13.4 7.2 5.5 7.9M7.2 13.4l7.9 5.5" /><path d="M16.2 11.2c-.4 2.6-2.4 4.6-5 5" /><path d="m21.2 12.8-8.4 8.4" /><path d="M17.2 17.2V22" />
        </>
      )
    case 'canhaoDeCasamata':
      // O escudo inclinado com a fresta e o cano em luvas.
      return (
        <>
          <path d="M2.5 20.5V7L5.5 3.5H10l3.5 17z" /><path d="m7.5 7.3.7 3" /><path d="M11.3 9.6H16v8.6h-3M16 10.9h3.2v6H16M19.2 12.2h3v3.4h-3" /><path d="M1.5 20.5h14" />
        </>
      )
    case 'canhaoDeMuralha':
      // O cano em cima da carreta em degraus, com as rodinhas.
      return (
        <>
          <path d="M4 7.5 21 3.6l1.3 5.2L5.9 13.8z" /><path d="m9.8 6.2 1.6 5.9M16.9 4.6l1.3 5.4" /><circle cx="2.9" cy="11.3" r=".9" /><path d="M16.4 10.7v7.1H2.4v-2.3h3.5v-1.7" /><circle cx="5.4" cy="19.9" r="1.9" /><circle cx="13.6" cy="19.9" r="1.9" />
        </>
      )
    case 'torretaEmDomo':
      // O domo com o vão e os dois canos apontados para o alto.
      return (
        <>
          <path d="M2 20.5h17" /><path d="M3 20.5a7.5 7.5 0 0 1 15 0" /><path d="M10.5 13c-2.5 1.9-3.5 4.4-3.5 7.5" /><path d="m12.6 13.3 6.9-5.4M15.7 15.1l5.9-4.6" /><path d="m18.5 6.7 1.9 2.4M20.7 9.3l1.8 2.3" />
        </>
      )
    case 'torreaoComCanhao':
      // A torre com as ameias, a cúpula e o cano que sai dela.
      return (
        <>
          <path d="M6.2 13 4.5 21.5h13L15.8 13" /><path d="M4 13V9h2.8v1.7h2.8V9h2.8v1.7h2.8V9H18v4z" /><path d="M6.8 8.2a4.2 4.2 0 0 1 8.4 0" /><path d="M14.2 4.8h6.8v2.7h-6" /><path d="M11 16.2v2.3" />
        </>
      )
    case 'parapeitoComAmeias':
      // O muro com as ameias e as juntas das pedras.
      return (
        <>
          <path d="M2 20V7h4v4h4V7h4v4h4V7h4v13z" /><path d="M2 15.5h20M7.5 15.5V20M15.5 15.5V20M12 11v4.5" />
        </>
      )
    case 'lanceDeDegraus':
      // Os degraus que sobem para a direita, com a linha da quina.
      return (
        <>
          <path d="M2 20.5V15h13v5.5zM5 15V9.5h13V15h-3M8 9.5V4h14v5.5h-4" /><path d="M2 18.5h13M5 13h13M8 7.5h14" />
        </>
      )
    case 'frontaoDeTemplo':
      // O triângulo, a viga, as quatro colunas e os degraus.
      return (
        <>
          <path d="M2 8.5 12 3l10 5.5z" /><path d="M3.5 8.5V11h17V8.5" /><path d="M5.5 11v7M9.8 11v7M14.2 11v7M18.5 11v7" /><path d="M3.5 18h17M2 20.5h20" />
        </>
      )
    case 'predioDeJanelas':
      // O bloco com a cobertura, as chaminés e as duas fileiras de janelas.
      return (
        <>
          <path d="M3 21h18" /><path d="M5 21V8.5h14V21" /><path d="M4 8.5v-3h16v3z" /><path d="M14.5 5.5v-3M17.5 5.5v-2" /><path d="M8 11.5v2M12 11.5v2M16 11.5v2M8 16v2M12 16v2M16 16v2" />
        </>
      )
    case 'estufaDeVidro':
      // A abóbada de caixilhos em cima do muro baixo.
      return (
        <>
          <path d="M2.5 20.5h19v-3h-19z" /><path d="M3.5 17.5V12a8.5 7.5 0 0 1 17 0v5.5" /><path d="M8 17.5V5.9M12 17.5v-13M16 17.5V5.9" /><path d="M3.5 12h17" />
        </>
      )
    // A leva de 15/12/2026.
    case 'bombaDePistao':
      // Os dois cilindros, o balancim por cima e o volante.
      return (
        <>
          <path d="M2.5 20.5h19" /><path d="M4 20.5V12h4v8.5" /><path d="M6 12V8.4" /><path d="M3.5 8.6l16-1.6" /><path d="M9.5 20.5l2.5-12.5 2.5 12.5" /><path d="M15 16.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0Z" /><path d="M18.6 7.3l-.8 9.2" />
        </>
      )
    case 'cadinhoDeFundicao':
      // O cadinho no berço, com o bico e o metal na boca.
      return (
        <>
          <path d="M5 12a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" /><path d="M7.6 9.4l3 2.4 2.6-2.8M10.6 11.8l-.4 3.6" /><path d="M17 10.5l4 1.5-4 1.5" /><path d="M8 3.5h6M11 3.5v2.5M8 20.5h6M11 20.5V18" />
        </>
      )
    case 'colunaDeDescarga':
      // A esfera no alto da coluna, com os arcos e as argolas.
      return (
        <>
          <path d="M9.5 4.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z" /><path d="M12 7v7.5" /><path d="M9.6 9h4.8M9 11.5h6M8.4 14h7.2" /><path d="M6.5 16.5h11M5.5 19h13M4.5 21.5h15" /><path d="M14.6 5.8l2.6 1.4-1.6 1.6 3.4 2.2" />
        </>
      )
    case 'cubaDeComposto':
      // A cuba redonda com o braço do misturador atravessado.
      return (
        <>
          <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z" /><path d="M6.2 12a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0-11.6 0Z" /><path d="M4.4 9.4l15.2 5.2" /><path d="M10.6 12a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0Z" /><path d="M21 13h2.5" />
        </>
      )
    case 'destiladorIndustrial':
      // O balão no queimador, a serpentina e os garrafões.
      return (
        <>
          <path d="M2.5 20.5c-.7-4.4.5-8.4 4-9.9 3.5 1.5 4.7 5.5 4 9.9Z" /><path d="M6.5 10.6V7.6c0-2 1.5-3.6 3.5-3.6h3.6c1.6 0 2.6 1.1 2.6 2.6V9" /><path d="M13.4 9h6.2v8.4h-6.2Z" /><path d="M13.4 11.8h6.2M13.4 14.6h6.2" /><path d="M17.2 20.6a1.6 1.6 0 1 0 3.2 0v-1.8h-3.2Z" />
        </>
      )
    case 'dinamoGigante':
      // O corpo do dínamo com a janela do rotor e a base.
      return (
        <>
          <rect x="4.5" y="6" width="14" height="11" rx="2" /><path d="M7 4.5v1.5M9.5 4.5v1.5M13.5 4.5v1.5M16 4.5v1.5M7 17v1.5M9.5 17v1.5M13.5 17v1.5M16 17v1.5M12.6 8.3 10.5 11.7h2.6l-2 3.4M4.5 11.5H1.5M2.5 9.5v4M18.5 10h2v3h-2M3 20.5h17" />
        </>
      )
    case 'escadaDeMarinheiro':
      // Os dois montantes e os degraus de ferro.
      return (
        <>
          <path d="M8.6 2.5 8 21.5M15.4 2.5 16 21.5" /><path d="M8.5 5.5h7M8.4 9h7.2M8.3 12.5h7.4M8.2 16h7.6M8.1 19.5h7.8" /><path d="M5 7.2h3.4M15.6 7.2H19M5 17.8h3.1M15.9 17.8H19" />
        </>
      )
    case 'quadroDeDisjuntores':
      // A caixa com as fileiras de disjuntores e a alavanca.
      return (
        <>
          <rect x="1.5" y="6" width="21" height="12" rx="1" /><circle cx="5.2" cy="12" r="2.3" /><circle cx="18.8" cy="12" r="2.3" /><path d="M5.2 12l1.2-1.3M18.8 12l1.2-1.3" /><path d="M9.3 8.2v6.6M12 8.2v6.6M14.7 8.2v6.6M8.2 8.2h2.2M10.9 8.2h2.2M13.6 8.2h2.2M8.6 15.6h1.4M11.3 15.6h1.4M14 15.6h1.4" />
        </>
      )
    case 'rodaDeEmpurrar':
      // A roda grande com as barras de empurrar em volta do eixo.
      return (
        <>
          <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.2" /><rect x="11" y="11" width="2" height="2" /><path d="M15.13 12.67 22.17 14.16M13.74 14.68 17.66 20.72M11.33 15.13 9.84 22.17M9.32 13.74 3.28 17.66M8.87 11.33 1.83 9.84M10.26 9.32 6.34 3.28M12.67 8.87 14.16 1.83M14.68 10.26 20.72 6.34" />
        </>
      )
    case 'ventiladorGigante':
      // O aro, as pás e a grade por cima.
      return (
        <>
          <path d="M2 5.5V2h3.5M18.5 2H22v3.5M22 18.5V22h-3.5M5.5 22H2v-3.5" /><circle cx="12" cy="12" r="8.6" /><circle cx="12" cy="12" r="1.5" /><path d="M12 10.3C10.5 7.8 11.4 5 14.5 4.5C15.7 6.7 14.9 9.2 13.5 10.9ZM13.5 12.9C16.4 12.8 18.4 15 17.2 17.9C14.7 17.9 13 15.9 12.2 13.8ZM10.5 12.9C9.1 15.4 6.2 16 4.3 13.6C5.6 11.4 8.1 10.9 10.3 11.3Z" />
        </>
      )
    case 'canhaoAntiaereo':
      // Os canos apontados para o alto em cima do reparo.
      return (
        <>
          <path d="M2 21h17M3.5 21v-1.8h14V21" /><path d="M7.5 19.2v-4.6l2.6-2.4h2l1.4 2.4v4.6" /><path d="M10.4 12.6 17.5 4.2M13.2 14.9l7.1-8.4" /><path d="m16.9 3.7 1.2 1M19.7 6l1.2 1" /><path d="M3.5 15.4h3.4M5.2 15.4v3.8" />
        </>
      )
    case 'canhaoDeJato':
      // O cano curto com o bocal largo e o tanque atrás.
      return (
        <>
          <rect x="2" y="6.8" width="10.4" height="8.4" rx="3.6" /><path d="M12.4 8.8 21.6 10.4v1.2l-9.2 1.6" /><path d="M14.6 8.3v5.4M17.2 8.9v4.2" /><circle cx="6.8" cy="11" r="1.7" /><circle cx="6.8" cy="18.8" r="2.4" /><path d="M21.6 12.4v1.8" />
        </>
      )
    case 'canhaoLongo':
      // O cano comprido com as cintas e a culatra.
      return (
        <>
          <path d="M2 20h8l-1.6-4H3.6z" /><path d="M3 11.6h5.4V16H3z" /><circle cx="2.2" cy="13.8" r="1.2" /><path d="M8.4 12.4 22.6 8.7v1.8L8.4 15.2z" /><path d="M10 12v2.7M12.4 11.4v2.5M15.6 10.6v2.3M22.6 8.1v2.9" />
        </>
      )
    case 'canhaoOrgao':
      // Os canos lado a lado na carreta, como tubos de órgão.
      return (
        <>
          <path d="M3 4.5h3v9H3z" /><path d="M6 6h15.5M6 9h12.5M6 12h9.5" /><path d="M10.5 4.6v8.8" /><circle cx="11" cy="18" r="4" /><path d="M11 14v8M7 18h8" /><path d="M5.6 13.6 1.8 21.6" />
        </>
      )
    case 'cupulaBlindada':
      // A cúpula com os gomos e o rasgo da fresta.
      return (
        <>
          <path d="M2 20.5h20" /><path d="M3.5 20.5a8.5 8.5 0 0 1 17 0" /><path d="M10.6 12.6c-2.3 1.9-3.4 4.5-3.4 7.9M13.4 12.6c2.3 1.9 3.4 4.5 3.4 7.9M12 12.5v8" /><path d="M10.3 12.4V9.6h3.4v2.8M9.8 9.6h4.4" /><circle cx="12" cy="8" r="0.9" />
        </>
      )
    case 'morteiroDeCerco':
      // A boca larga do morteiro na base.
      return (
        <>
          <path d="M2.5 20.5h19M4 20.5v-2.6h16v2.6" /><path d="M7.6 17.9l1.4-3.6h4.2l1.4 3.6" /><path d="M13.2 14.9a3.1 3.1 0 0 1-5.3-3.3L12.6 5.4l.4-2.4M19 6.6l-2.4 1.6-3.4 6.7" /><ellipse cx="16" cy="4.8" rx="3.4" ry="1.3" transform="rotate(34.5 16 4.8)" />
        </>
      )
    case 'prateleiraDeCanos':
      // Os canos deitados no cavalete.
      return (
        <>
          <path d="M3.25 4.5h15.5a1.25 1.25 0 0 1 0 2.5H3.25a1.25 1.25 0 0 1 0-2.5Z" /><path d="M4.75 9h15a1.75 1.75 0 0 1 0 3.5h-15a1.75 1.75 0 0 1 0-3.5Z" /><path d="M3.75 14.5h15a2.25 2.25 0 0 1 0 4.5h-15a2.25 2.25 0 0 1 0-4.5Z" /><path d="M3 21.5 5 19M9 21.5 7 19M15 21.5 17 19M21 21.5 19 19M6 7v2M18 7v2M6 12.5v2M18 12.5v2" />
        </>
      )
    case 'bussolaDeAmpulheta':
      // A esfera de vidro presa entre as duas ponteiras.
      return (
        <>
          <path d="M5 3h14M5 21h14M7.5 3v18M16.5 3v18M12 3V1.5M7.5 21v1.5M16.5 21v1.5" /><circle cx="12" cy="7.9" r="3" /><circle cx="12" cy="16.1" r="3" /><path d="M10.7 9.2 13.3 6.6M10.7 17.4 13.3 14.8M11 12h2" />
        </>
      )
    case 'bussolaDeEsfera':
      // A esfera de vidro com a agulha.
      return (
        <>
          <circle cx="12" cy="12" r="6" /><path d="M12 8.5v7" /><path d="M4.5 21 8 17.5M3 19.5 6.5 16M19.5 3 16 6.5M21 4.5 17.5 8" />
        </>
      )
    case 'bussolaDePedestal':
      // O mostrador da bússola no pedestal, com a agulha.
      return (
        <>
          <circle cx="12" cy="9.5" r="6.5" /><path d="M12 3a3 6.5 0 0 1 0 13" /><path d="M9.2 12.3 14.8 6.7" /><path d="M7.5 16.5h9M8.5 16.5v2.5h7v-2.5M6.5 21.5h11M7.5 19v2.5M16.5 19v2.5" />
        </>
      )
    case 'estanteDeBussolas':
      // A estante com as bússolas na prateleira.
      return (
        <>
          <path d="M1.5 6h21M2 6v12h20V6M2 10h20M2 14h6.5M15.5 14H22M7 6v4M12 6v4M17 6v4M8.5 10v8M15.5 10v8M3 18v1.6M21 18v1.6" /><circle cx="12" cy="14.2" r="2.4" /><path d="M12 13v2.6" /><circle cx="4.6" cy="8.4" r=".9" /><circle cx="14.6" cy="8.4" r=".9" /><circle cx="5.4" cy="12.4" r=".9" /><circle cx="18.8" cy="16.4" r=".9" />
        </>
      )
    case 'mesaDeCalibragem':
      // A mesa com a bússola, a lâmpada e o caderno.
      return (
        <>
          <path d="M2 12h20v2H2zM4 14v8M20 14v8M4 19h16M3.5 12h3M5 12V5l3.2-1.6M7.4 2.6l3.4 1.7-1.6 2.2z" /><path d="M10 6a2 2 0 0 0 0 4zM16 6a2 2 0 0 1 0 4zM10 8.5a3 3 0 0 0 6 0M13 11.5V12M13 6.2v3" /><circle cx="19" cy="9.4" r="1.6" /><path d="M21.6 12V3.6l-1.8 4.4" />
        </>
      )
    case 'mastroDeSinais':
      // O mastro com os estais, o mirante e as bandeiras.
      return (
        <>
          <path d="M4 21h16" /><path d="M12 12v9M12 12l-7 9M12 12l7 9" /><path d="M7.5 12V9h9v3z" /><path d="M7.5 12h-5M16.5 12h5" /><path d="M2.5 12v-2M21.5 12v-2" /><path d="M12 9V2.5" /><ellipse cx="12" cy="5" rx="3.8" ry="1.7" />
        </>
      )
    case 'relogioEmblema':
      // O mostrador grande com os ponteiros e a moldura.
      return (
        <>
          <path d="M3 21h18" /><path d="M4 21v-9M7 21v-9M17 21v-9M20 21v-9" /><path d="M3 12h5M16 12h5" /><path d="M4.5 12a7.5 7.5 0 0 1 15 0" /><circle cx="12" cy="12.5" r="4.4" /><path d="M12 12.5V9.6M12 12.5l1.9 1.4" /><path d="M7 19h10" />
        </>
      )
    case 'sobradoDeArdosia':
      // O sobrado com o telhado de ardósia e as janelas.
      return (
        <>
          <path d="M3 21h18" /><path d="M4.5 21v-6.5M19.5 21v-6.5" /><path d="M3 14.5h18L17 6H7.5z" /><path d="M14.5 6V3H17v3" /><path d="M8.2 12.5V11a1.3 1.3 0 0 1 2.6 0v1.5zM13.4 12.5V11a1.3 1.3 0 0 1 2.6 0v1.5z" /><path d="M8 17v2M12 17v2M16 17v2" />
        </>
      )
    case 'tanqueDeVidro':
      // O cilindro de vidro com a tampa e o líquido.
      return (
        <>
          <path d="M6 4.5h12V7H6Z" /><path d="M7.5 7v10.5M16.5 7v10.5" /><path d="M5.5 17.5h13V20h-13Z" /><path d="M10.2 9.5v6" /><path d="M14.5 4.5V2.8h3.3v1.7" /><path d="M5.5 18.8C3.8 18.8 3 19.6 3 21.5M18.5 18.8c1.7 0 2.5.8 2.5 2.7" />
        </>
      )
    // Os móveis de imagem da taverna, lote 1 (20/12/2026): a parede fica em cima nos quatro que encostam.
    case 'prateleiraDeGarrafas':
      // A tábua na parede com as garrafas e as canecas.
      return (
        <>
          <path d="M2 9h20" /><path d="M3 9v4h18V9" /><path d="M5 9V4.5h2V9M10 9V3.5h2V9M15 9V5h2V9" /><path d="M18.5 13v2.5h2V13" />
        </>
      )
    case 'bancoDeEncosto':
      // O espaldar alto na parede, o assento e os dois braços.
      return (
        <>
          <path d="M2 6h20v3H2Z" /><path d="M4 9v9h16V9" /><path d="M4 14h16" /><path d="M8 6V4M12 6V4M16 6V4" />
        </>
      )
    case 'barrilNoCavalete':
      // O barril deitado com os aros, o cavalete embaixo e a torneira a leste.
      return (
        <>
          <rect x="4" y="6" width="13" height="9" rx="3" /><path d="M7.5 6v9M13.5 6v9" /><path d="M5 15l-1 5M16 15l1 5M4.5 18h13" /><path d="M17 10.5h3v2" />
        </>
      )
    case 'lareiraDeCoifa':
      // A coifa larga na parede, a boca e o caldeirão no fogo.
      return (
        <>
          <path d="M2 4h20" /><path d="M3 4l3 6h12l3-6" /><path d="M6 10v10h12V10" /><path d="M9 20v-5h6v5" /><path d="M10 15a2 2 0 0 0 4 0" />
        </>
      )
    case 'lareiraCentral':
      // O anel de lajes, a borda de pedra e o fogo no meio.
      return (
        <>
          <circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="6" /><path d="M12 8.5c-1.8 2-2.2 3.4-1 5a1.5 1.5 0 0 0 2 0c1.2-1.6.8-3-1-5Z" />
        </>
      )
    case 'mesaRedondaDeSeis':
      // O tampo redondo e as seis cadeiras em volta.
      return (
        <>
          <circle cx="12" cy="12" r="5.5" /><circle cx="12" cy="3.5" r="1.6" /><circle cx="12" cy="20.5" r="1.6" /><circle cx="4.6" cy="7.8" r="1.6" /><circle cx="19.4" cy="7.8" r="1.6" /><circle cx="4.6" cy="16.2" r="1.6" /><circle cx="19.4" cy="16.2" r="1.6" />
        </>
      )
    default:
      return ehMovelDaArteNova(tipo) ? glifoDaArteNova(tipo) : null
  }
}
