use super::*;
use crate::net::media::hash_hex;

fn chave(byte: u8) -> Chave {
    [byte; TAMANHO_DA_CHAVE]
}

fn id_de_audio(bytes: &[u8], extensao: &str) -> String {
    format!("{}.{extensao}", hash_hex(bytes))
}

fn corte() -> Arc<Corte> {
    Arc::new(Corte::default())
}

const APARELHO: IpAddr = IpAddr::V4(std::net::Ipv4Addr::new(192, 168, 0, 10));

#[test]
fn chave_nova_tem_32_bytes_e_nao_se_repete() {
    let (Some(a), Some(b)) = (nova_chave(), nova_chave()) else {
        panic!("o SO não entregou aleatoriedade");
    };
    assert_ne!(a, b);
    let hex = chave_em_hex(&a);
    assert_eq!(hex.len(), 64);
    assert_eq!(chave_do_cabecalho(hex.as_bytes()), Some(a));
    let frame: serde_json::Value = serde_json::from_str(&frame_da_chave(&a)).unwrap_or_default();
    assert_eq!(frame, serde_json::json!({ "type": "midia.chave", "chave": hex }));
}

#[test]
fn cabecalho_so_aceita_64_hex_minusculos() {
    let hex = chave_em_hex(&chave(0xab));
    assert_eq!(chave_do_cabecalho(hex.as_bytes()), Some(chave(0xab)));
    for ruim in [
        hex.to_uppercase(),
        hex[1..].to_owned(),
        format!("{hex}0"),
        format!("{}g", &hex[1..]),
        format!(" {}", &hex[1..]),
        String::new(),
    ] {
        assert_eq!(chave_do_cabecalho(ruim.as_bytes()), None, "{ruim:?}");
    }
}

/// Mutação vermelha: `a == b` (sai no primeiro byte diferente, ou nem
/// passa pelo laço) muda a contagem.
#[test]
fn comparacao_le_sempre_os_32_bytes() {
    let base = chave(7);
    let mut no_comeco = base;
    no_comeco[0] = 8;
    let mut no_fim = base;
    no_fim[TAMANHO_DA_CHAVE - 1] = 8;
    for (outra, iguais) in [(base, true), (no_comeco, false), (no_fim, false)] {
        let mut lidas = Vec::new();
        assert_eq!(chaves_iguais_contando(&base, &outra, &mut |posicao| lidas.push(posicao)), iguais);
        assert_eq!(lidas, (0..TAMANHO_DA_CHAVE).collect::<Vec<_>>());
    }
}

#[test]
fn busca_da_chave_passa_por_todas_as_conexoes() {
    let mut sons = SonsDaSala::default();
    for (cliente, byte) in [(1, 1), (2, 2), (3, 3)] {
        sons.registrar(cliente, Some(chave(byte)), None);
    }
    sons.registrar(4, None, None);
    for (procurada, esperado) in [(chave(2), Some(2)), (chave(9), None)] {
        let mut lidas = 0usize;
        assert_eq!(sons.cliente_da_chave_contando(&procurada, &mut |_| lidas += 1), esperado);
        assert_eq!(lidas, 3 * TAMANHO_DA_CHAVE, "parou antes de ler todas as chaves");
    }
}

#[test]
fn liberar_desfazer_e_esquecer() {
    let a = id_de_audio(b"a", "mp3");
    let b = id_de_audio(b"b", "ogg");
    let mut sons = SonsDaSala::default();
    assert_eq!(sons.liberar(1, std::slice::from_ref(&a)), Err(ErroDosSons::ClienteInvalido));
    sons.registrar(1, Some(chave(1)), None);
    assert_eq!(sons.liberar(1, &[a.clone(), a.clone()]), Ok(vec![a.clone()]));
    // `a` já estava: só `b` é novo, e desfazer não tira o `a`.
    let novos = sons.liberar(1, &[a.clone(), b.clone()]);
    assert_eq!(novos, Ok(vec![b.clone()]));
    sons.desfazer(1, std::slice::from_ref(&b));
    assert!(sons.esta_liberado(1, &a));
    assert!(!sons.esta_liberado(1, &b));
    assert!(!sons.esta_liberado(2, &a));
    assert_eq!(sons.esquecer(1), Some(chave(1)), "esquecer devolve a chave que morreu");
    assert!(!sons.esta_liberado(1, &a));
    assert_eq!(sons.cliente_da_chave(&chave(1)), None);
    assert_eq!(sons.esquecer(1), None);
}

/// No teto, sai a liberação mais velha e o envio nunca é recusado; a que
/// foi liberada de novo vira a mais nova. Mutação vermelha: voltar a recusar.
#[test]
fn teto_de_liberadas_tira_a_mais_velha() {
    let mut sons = SonsDaSala::default();
    sons.registrar(1, Some(chave(1)), None);
    let ids: Vec<String> = (0..LIBERADAS_MAX_POR_CONEXAO).map(|n| id_de_audio(&n.to_be_bytes(), "wav")).collect();
    for lote in ids.chunks(LIBERAR_MAX_POR_ENVIO) {
        assert!(sons.liberar(1, lote).is_ok());
        sons.confirmar(1);
    }
    // A primeira volta a tocar: vira a mais nova e não sai no despejo.
    assert_eq!(sons.liberar(1, &ids[..1]), Ok(Vec::new()));
    sons.confirmar(1);
    let mais_dois = [id_de_audio(b"mais um", "wav"), id_de_audio(b"mais dois", "wav")];
    assert_eq!(sons.liberar(1, &mais_dois), Ok(mais_dois.to_vec()));
    sons.confirmar(1);
    assert!(mais_dois.iter().all(|id| sons.esta_liberado(1, id)));
    assert!(sons.esta_liberado(1, &ids[0]), "a liberada de novo saiu");
    assert!(!sons.esta_liberado(1, &ids[1]) && !sons.esta_liberado(1, &ids[2]), "as mais velhas ficaram");
    assert!(sons.esta_liberado(1, &ids[3]));
    assert_eq!(sons.conexoes.get(&1).map(|conexao| conexao.liberadas.len()), Some(LIBERADAS_MAX_POR_CONEXAO));
}

/// Envio que falha no teto não despeja nada: `desfazer` antes de `confirmar`.
#[test]
fn envio_que_falha_no_teto_nao_despeja_nada() {
    let mut sons = SonsDaSala::default();
    sons.registrar(1, Some(chave(1)), None);
    let ids: Vec<String> = (0..LIBERADAS_MAX_POR_CONEXAO).map(|n| id_de_audio(&n.to_be_bytes(), "ogg")).collect();
    for lote in ids.chunks(LIBERAR_MAX_POR_ENVIO) {
        assert!(sons.liberar(1, lote).is_ok());
        sons.confirmar(1);
    }
    let novo = id_de_audio(b"novo", "ogg");
    let novos = sons.liberar(1, std::slice::from_ref(&novo));
    assert_eq!(novos, Ok(vec![novo.clone()]));
    sons.desfazer(1, std::slice::from_ref(&novo));
    assert!(ids.iter().all(|id| sons.esta_liberado(1, id)));
    assert!(!sons.esta_liberado(1, &novo));
}

#[test]
fn trocar_a_raiz_zera_as_liberacoes_e_a_mesma_nao() {
    let a = id_de_audio(b"a", "mp3");
    let mut sons = SonsDaSala::default();
    sons.registrar(1, Some(chave(1)), None);
    sons.definir_raiz(Some(PathBuf::from("/aventura-1/midia")));
    assert!(sons.liberar(1, std::slice::from_ref(&a)).is_ok());
    sons.definir_raiz(Some(PathBuf::from("/aventura-1/midia")));
    assert_eq!(sons.autorizar(&chave(1), &a, APARELHO), Some(PathBuf::from("/aventura-1/midia")));
    sons.definir_raiz(Some(PathBuf::from("/aventura-2/midia")));
    assert_eq!(sons.autorizar(&chave(1), &a, APARELHO), None);
    assert!(sons.liberar(1, std::slice::from_ref(&a)).is_ok());
    sons.definir_raiz(None);
    assert_eq!(sons.autorizar(&chave(1), &a, APARELHO), None);
}

/// A vez velha (pasta de rede lenta) não passa por cima da escolha nova,
/// nem de um `None`. Mutação vermelha: aplicar sem olhar a vez.
#[test]
fn vez_velha_nao_muda_a_raiz() {
    let mut sons = SonsDaSala::default();
    let lenta = sons.nova_vez();
    let rapida = sons.nova_vez();
    assert!(sons.definir_raiz_na_vez(rapida, Some(PathBuf::from("/nova/midia"))));
    assert!(!sons.definir_raiz_na_vez(lenta, Some(PathBuf::from("/velha/midia"))));
    assert_eq!(sons.raiz(), Some(Path::new("/nova/midia")));
    let outra_lenta = sons.nova_vez();
    let nenhuma = sons.nova_vez();
    assert!(sons.definir_raiz_na_vez(nenhuma, None));
    assert!(!sons.definir_raiz_na_vez(outra_lenta, Some(PathBuf::from("/velha/midia"))));
    assert_eq!(sons.raiz(), None);
}

/// Fora do túnel, a chave só vale no aparelho (`limit_key`) que abriu a
/// conexão; pelo túnel não há amarra. Mutação vermelha: não olhar o aparelho.
#[test]
fn chave_so_vale_no_aparelho_que_abriu_fora_do_tunel() {
    let a = id_de_audio(b"a", "mp3");
    let outro = IpAddr::V4(std::net::Ipv4Addr::new(192, 168, 0, 11));
    let mut sons = SonsDaSala::default();
    sons.definir_raiz(Some(PathBuf::from("/aventura/midia")));
    sons.registrar(1, Some(chave(1)), Some(APARELHO));
    sons.registrar(2, Some(chave(2)), None);
    for cliente in [1, 2] {
        assert!(sons.liberar(cliente, std::slice::from_ref(&a)).is_ok());
    }
    assert_eq!(sons.autorizar(&chave(1), &a, APARELHO), Some(PathBuf::from("/aventura/midia")));
    assert_eq!(sons.autorizar(&chave(1), &a, outro), None);
    assert_eq!(sons.autorizar(&chave(2), &a, APARELHO), Some(PathBuf::from("/aventura/midia")));
    assert_eq!(sons.autorizar(&chave(2), &a, outro), Some(PathBuf::from("/aventura/midia")));
}

#[test]
fn liberar_so_aceita_ate_32_ids_de_audio() {
    let audio = id_de_audio(b"a", "m4a");
    assert_eq!(conferir_ids_para_liberar(&[]), Ok(()));
    assert_eq!(conferir_ids_para_liberar(std::slice::from_ref(&audio)), Ok(()));
    for ruim in [id_de_audio(b"a", "png"), "../x.mp3".to_owned(), audio.to_uppercase(), format!("{audio}.mp3")] {
        assert_eq!(conferir_ids_para_liberar(&[audio.clone(), ruim.clone()]), Err(ErroDosSons::MidiaInvalida), "{ruim}");
    }
    let demais = vec![audio; LIBERAR_MAX_POR_ENVIO + 1];
    assert_eq!(conferir_ids_para_liberar(&demais), Err(ErroDosSons::LimiteDeLiberacao));
}

#[test]
fn caminho_real_tem_de_ser_exatamente_raiz_mais_id() {
    let raiz = Path::new("/aventura/midia");
    let id = id_de_audio(b"a", "mp3");
    assert!(caminho_real_confere(raiz, raiz, &id, &raiz.join(&id)));
    for real in [
        PathBuf::from("/outra/midia").join(&id),
        raiz.join("sub").join(&id),
        PathBuf::from("/aventura").join(&id),
        raiz.join(id_de_audio(b"b", "mp3")),
    ] {
        assert!(!caminho_real_confere(raiz, raiz, &id, &real), "{real:?}");
    }
    // A `midia` com outra caixa no disco: vale a grafia do disco.
    let do_disco = Path::new("/aventura/Midia");
    assert!(caminho_real_confere(raiz, do_disco, &id, &do_disco.join(&id)));
    assert!(!caminho_real_confere(raiz, do_disco, &id, &raiz.join(&id)));
    // A raiz real fora da aventura (junção no lugar da pasta da aventura).
    let fora = Path::new("/outra/midia");
    assert!(!caminho_real_confere(raiz, fora, &id, &fora.join(&id)));
    assert!(!caminho_real_confere(Path::new("/"), Path::new("/"), &id, &Path::new("/").join(&id)));
    // Junção na `midia` levando à pasta IRMÃ (mesmo pai) não passa; a
    // `MIDIA` em outra caixa, sim (auditoria, achado 4). Mutação
    // vermelha: sem conferir o nome da raiz real.
    let irma = Path::new("/aventura/outra");
    assert!(!caminho_real_confere(raiz, irma, &id, &irma.join(&id)));
    let caixa_alta = Path::new("/aventura/MIDIA");
    assert!(caminho_real_confere(raiz, caixa_alta, &id, &caixa_alta.join(&id)));
}

#[test]
fn m4a_exige_ftyp_bem_formado_com_marca_de_audio() {
    let caixa = |tamanho: u32, marca: &[u8; 4]| {
        let mut bytes = tamanho.to_be_bytes().to_vec();
        bytes.extend_from_slice(b"ftyp");
        bytes.extend_from_slice(marca);
        bytes.resize(64, 0);
        bytes
    };
    for marca in [b"M4A ", b"M4B ", b"mp42", b"isom"] {
        let bytes = caixa(32, marca);
        assert_eq!(tipo_conferido(&bytes, 64, TipoDeMidia::M4a), Some(TipoDeMidia::M4a), "{marca:?}");
    }
    // Vídeo, HEIC e AVIF começam com `ftyp`; a caixa torta também não passa.
    for (tamanho, marca, total) in [
        (32, b"mp41", 64),
        (32, b"avc1", 64),
        (32, b"heic", 64),
        (32, b"avif", 64),
        (32, b"qt  ", 64),
        (8, b"M4A ", 64),
        (30, b"M4A ", 64),
        (128, b"M4A ", 64),
    ] {
        assert_eq!(tipo_conferido(&caixa(tamanho, marca), total, TipoDeMidia::M4a), None, "{tamanho} {marca:?}");
    }
    // Só os 12 bytes do começo bastam; a caixa não pode passar do arquivo.
    assert_eq!(tipo_conferido(b"\x00\x00\x00\x20ftypM4A ", 32, TipoDeMidia::M4a), Some(TipoDeMidia::M4a));
    assert_eq!(tipo_conferido(b"\x00\x00\x00\x20ftypM4A ", 31, TipoDeMidia::M4a), None);
    assert_eq!(tipo_conferido(b"\x00\x00\x00\x20ftypM4A", 32, TipoDeMidia::M4a), None);
}

#[test]
fn tipo_vem_da_assinatura_e_tem_de_ser_o_do_id() {
    let mp3: &[u8] = b"ID3\x04\x00\x00\x00\x00\x00\x00";
    let ogg: &[u8] = b"OggS\x00\x02\x00\x00\x00\x00";
    assert_eq!(tipo_conferido(mp3, 10, TipoDeMidia::Mp3), Some(TipoDeMidia::Mp3));
    assert_eq!(tipo_conferido(mp3, 10, TipoDeMidia::Ogg), None);
    assert_eq!(tipo_conferido(ogg, 10, TipoDeMidia::Mp3), None);
    assert_eq!(tipo_conferido(b"\x89PNG\r\n\x1a\n", 8, TipoDeMidia::Png), None, "imagem nunca sai por /sons");
    assert_eq!(tipo_conferido(b"", 0, TipoDeMidia::Mp3), None);
}

fn pasta_de_teste(nome: &str) -> Result<PathBuf, std::io::Error> {
    let pasta = std::env::temp_dir().join(format!("labirinto-sons-{nome}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&pasta);
    std::fs::create_dir_all(pasta.join(PASTA_DE_MIDIA))?;
    std::fs::write(pasta.join(ARQUIVO_DA_AVENTURA), b"{}")?;
    Ok(pasta)
}

#[test]
fn le_o_audio_em_pedacos_com_hash_e_teto() -> Result<(), std::io::Error> {
    let pasta = pasta_de_teste("leitura")?;
    let raiz = raiz_da_aventura(&pasta).map_err(|e| std::io::Error::other(e.texto()))?;
    // 3 pedaços e meio: o corpo sai em pedaços e junta igual.
    let mut grande = b"ID3\x04\x00\x00\x00\x00\x00\x00".to_vec();
    grande.resize(PEDACO_DA_LEITURA * 3 + 17, 0x55);
    let id = id_de_audio(&grande, "mp3");
    std::fs::write(raiz.join(&id), &grande)?;
    let audio = ler_audio_conferido(&raiz, &id).map_err(|e| std::io::Error::other(format!("{e:?}")))?;
    assert_eq!((audio.tipo, audio.tamanho, audio.pedacos.len()), (TipoDeMidia::Mp3, u64::try_from(grande.len()).unwrap_or(0), 4));
    assert_eq!(audio.pedacos.iter().flat_map(|p| p.iter().copied()).collect::<Vec<u8>>(), grande);

    // Hash de outro conteúdo, png com nome de mp3, id de imagem, o que falta, pasta com nome de id.
    let outro = format!("{}.mp3", hash_hex(b"outra coisa"));
    std::fs::write(raiz.join(&outro), &grande)?;
    assert_eq!(ler_audio_conferido(&raiz, &outro).err(), Some(RecusaDoAudio::ConteudoNaoConfere));
    let png: &[u8] = b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR";
    let png_como_mp3 = id_de_audio(png, "mp3");
    std::fs::write(raiz.join(&png_como_mp3), png)?;
    assert_eq!(ler_audio_conferido(&raiz, &png_como_mp3).err(), Some(RecusaDoAudio::ConteudoNaoConfere));
    let png_id = id_de_audio(png, "png");
    std::fs::write(raiz.join(&png_id), png)?;
    assert_eq!(ler_audio_conferido(&raiz, &png_id).err(), Some(RecusaDoAudio::IdInvalido));
    assert_eq!(ler_audio_conferido(&raiz, &id_de_audio(b"nada", "ogg")).err(), Some(RecusaDoAudio::NaoEncontrado));
    let como_pasta = id_de_audio(b"pasta", "wav");
    std::fs::create_dir_all(raiz.join(&como_pasta))?;
    assert_eq!(ler_audio_conferido(&raiz, &como_pasta).err(), Some(RecusaDoAudio::NaoEncontrado));
    assert_eq!(ler_audio_conferido(&raiz, "../adventure.json").err(), Some(RecusaDoAudio::IdInvalido));
    std::fs::remove_dir_all(&pasta)
}

#[test]
fn audio_ate_15_mb_sai_e_um_byte_a_mais_nao() -> Result<(), std::io::Error> {
    let pasta = pasta_de_teste("teto")?;
    let raiz = raiz_da_aventura(&pasta).map_err(|e| std::io::Error::other(e.texto()))?;
    let teto = usize::try_from(TipoDeMidia::Wav.teto()).unwrap_or(usize::MAX);
    let mut wav = b"RIFF\x24\x00\x00\x00WAVEfmt ".to_vec();
    wav.resize(teto, 0);
    let id = id_de_audio(&wav, "wav");
    std::fs::write(raiz.join(&id), &wav)?;
    assert!(ler_audio_conferido(&raiz, &id).is_ok_and(|audio| audio.tamanho == TipoDeMidia::Wav.teto()));
    wav.push(0);
    let acima = id_de_audio(&wav, "wav");
    std::fs::write(raiz.join(&acima), &wav)?;
    assert_eq!(ler_audio_conferido(&raiz, &acima).err(), Some(RecusaDoAudio::GrandeDemais));
    std::fs::remove_dir_all(&pasta)
}

#[test]
fn pasta_da_aventura_tem_de_ser_pasta_absoluta_com_adventure_json() -> Result<(), std::io::Error> {
    let pasta = pasta_de_teste("aventura")?;
    let canonica = std::fs::canonicalize(&pasta)?;
    assert_eq!(raiz_da_aventura(&pasta), Ok(canonica.join(PASTA_DE_MIDIA)));
    assert_eq!(raiz_da_aventura(Path::new("aventura-relativa")), Err(ErroDosSons::PastaInvalida));
    assert_eq!(raiz_da_aventura(&pasta.join(ARQUIVO_DA_AVENTURA)), Err(ErroDosSons::PastaInvalida));
    assert_eq!(raiz_da_aventura(&pasta.join("nao-existe")), Err(ErroDosSons::PastaInvalida));
    let sem_marca = pasta.join(PASTA_DE_MIDIA);
    assert_eq!(raiz_da_aventura(&sem_marca), Err(ErroDosSons::PastaInvalida));
    std::fs::remove_dir_all(&pasta)
}

/// Junção do Windows (`mklink /J`, sem privilégio).
#[cfg(windows)]
fn juncao(link: &Path, alvo: &Path) -> Result<(), std::io::Error> {
    let saida = std::process::Command::new("cmd").args(["/C", "mklink", "/J"]).arg(link).arg(alvo).output()?;
    if saida.status.success() {
        Ok(())
    } else {
        Err(std::io::Error::other("mklink /J falhou"))
    }
}

/// Aventura com a pasta `Midia` (outra caixa) e um áudio dentro.
#[cfg(windows)]
fn aventura_com_midia_maiuscula(nome: &str) -> Result<(PathBuf, PathBuf, String), std::io::Error> {
    let pasta = std::env::temp_dir().join(format!("labirinto-sons-{nome}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&pasta);
    std::fs::create_dir_all(pasta.join("Midia"))?;
    std::fs::write(pasta.join(ARQUIVO_DA_AVENTURA), b"{}")?;
    let ogg = b"OggS\x00\x02\x00\x00\x00\x00".to_vec();
    let id = id_de_audio(&ogg, "ogg");
    std::fs::write(pasta.join("Midia").join(&id), &ogg)?;
    let raiz = raiz_da_aventura(&pasta).map_err(|e| std::io::Error::other(e.texto()))?;
    Ok((pasta, raiz, id))
}

/// `Midia` no disco e `midia` na raiz guardada: o Windows abre, a rota
/// também. Mutação vermelha: comparar com `raiz.join(id)`.
#[cfg(windows)]
#[test]
fn midia_com_outra_caixa_serve_no_windows() -> Result<(), std::io::Error> {
    let (pasta, raiz, id) = aventura_com_midia_maiuscula("caixa")?;
    assert!(raiz.ends_with(PASTA_DE_MIDIA));
    let lido = ler_audio_conferido(&raiz, &id).map(|audio| audio.tipo);
    assert_eq!(lido, Ok(TipoDeMidia::Ogg));
    std::fs::remove_dir_all(&pasta)
}

/// A `midia` vira junção para outra pasta DENTRO da aventura: a pasta e o
/// arquivo reais casam, só o `is_dir` da raiz barra. Mutação vermelha:
/// tirar o `symlink_metadata(raiz)`.
#[cfg(windows)]
#[test]
fn juncao_na_midia_nao_sai_nem_para_dentro_da_aventura() -> Result<(), std::io::Error> {
    let (pasta, raiz, id) = aventura_com_midia_maiuscula("juncao-midia")?;
    let segredos = pasta.join("segredos");
    std::fs::rename(pasta.join("Midia"), &segredos)?;
    juncao(&pasta.join(PASTA_DE_MIDIA), &segredos)?;
    let lido = ler_audio_conferido(&raiz, &id).err();
    std::fs::remove_dir(pasta.join(PASTA_DE_MIDIA))?;
    std::fs::remove_dir_all(&pasta)?;
    assert_eq!(lido, Some(RecusaDoAudio::ForaDaPasta));
    Ok(())
}

/// A pasta da aventura trocada por uma junção DEPOIS do `net_sons_aventura`:
/// a `midia` do outro lado é pasta de verdade, mas está em outra aventura.
/// Mutação vermelha: tirar a conferência do `parent`.
#[cfg(windows)]
#[test]
fn aventura_trocada_por_juncao_depois_de_aberta_nao_sai() -> Result<(), std::io::Error> {
    let (pasta, raiz, id) = aventura_com_midia_maiuscula("troca-juncao")?;
    let (outra, _, _) = aventura_com_midia_maiuscula("troca-juncao-alvo")?;
    let guardada = pasta.with_file_name(format!("labirinto-sons-troca-juncao-velha-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&guardada);
    std::fs::rename(&pasta, &guardada)?;
    juncao(&pasta, &outra)?;
    let lido = ler_audio_conferido(&raiz, &id).err();
    std::fs::remove_dir(&pasta)?;
    std::fs::remove_dir_all(&guardada)?;
    std::fs::remove_dir_all(&outra)?;
    assert_eq!(lido, Some(RecusaDoAudio::ForaDaPasta));
    Ok(())
}

fn agora_mais(base: Instant, ms: u64) -> Instant {
    base + Duration::from_millis(ms)
}

#[test]
fn taxa_por_ip_para_na_trigesima_primeira_e_volta_depois_da_janela() {
    let ip = IpAddr::from([10, 0, 0, 1]);
    let outro = IpAddr::from([10, 0, 0, 2]);
    let t0 = Instant::now();
    let mut limite = LimiteDasBuscas::default();
    for n in 0..BUSCAS_MAX_POR_IP {
        let vez = agora_mais(t0, u64::try_from(n).unwrap_or(0) * 100);
        let vaga = limite.entrar(ip, None, vez, corte());
        assert!(vaga.is_ok(), "busca {n}");
        limite.sair(vaga.unwrap_or_default());
    }
    let t3 = agora_mais(t0, 3_000);
    assert_eq!(limite.entrar(ip, None, t3, corte()), Err(Duration::from_secs(7)));
    let vaga = limite.entrar(outro, None, t3, corte());
    assert!(vaga.is_ok());
    limite.sair(vaga.unwrap_or_default());
    // A primeira sai da janela em 10 s: abre UMA vaga.
    let t10 = agora_mais(t0, 10_000);
    let vaga = limite.entrar(ip, None, t10, corte());
    assert!(vaga.is_ok());
    limite.sair(vaga.unwrap_or_default());
    assert!(limite.entrar(ip, None, t10, corte()).is_err());
}

#[test]
fn simultaneas_duas_por_chave_e_seis_na_sala() {
    let t0 = Instant::now();
    let mut limite = LimiteDasBuscas::default();
    let ip = |n: u8| IpAddr::from([10, 0, 1, n]);
    let primeira = limite.entrar(ip(1), Some(&chave(1)), t0, corte());
    assert!(primeira.is_ok());
    assert!(limite.entrar(ip(1), Some(&chave(1)), t0, corte()).is_ok());
    assert_eq!(limite.entrar(ip(1), Some(&chave(1)), t0, corte()), Err(ESPERA_DAS_SIMULTANEAS));
    for n in 2..=5 {
        assert!(limite.entrar(ip(n), Some(&chave(n)), t0, corte()).is_ok());
    }
    assert_eq!(limite.em_voo_na_sala(), BUSCAS_MAX_NA_SALA);
    assert_eq!(limite.entrar(ip(9), Some(&chave(9)), t0, corte()), Err(ESPERA_DAS_SIMULTANEAS));
    limite.sair(primeira.unwrap_or_default());
    assert!(limite.entrar(ip(9), Some(&chave(9)), t0, corte()).is_ok());
    assert_eq!(limite.entrar(ip(1), Some(&chave(1)), t0, corte()), Err(ESPERA_DAS_SIMULTANEAS), "a sala está cheia de novo");
}

/// Os limites guardam o SHA-256 da chave, nunca o segredo. Mutação
/// vermelha: guardar a chave como veio.
#[test]
fn limite_guarda_o_resumo_e_nao_a_chave() {
    let mut limite = LimiteDasBuscas::default();
    assert!(limite.entrar(IpAddr::from([10, 0, 3, 1]), Some(&chave(1)), Instant::now(), corte()).is_ok());
    assert!(limite.entrar(IpAddr::from([10, 0, 3, 1]), None, Instant::now(), corte()).is_ok());
    let guardadas: Vec<Option<ResumoDaChave>> = limite.em_voo.values().map(|busca| busca.chave).collect();
    assert!(guardadas.contains(&Some(resumo_da_chave(&chave(1)))));
    assert!(guardadas.contains(&None));
    assert!(!guardadas.contains(&Some(chave(1))), "a chave ficou guardada como veio");
}

/// Queda ou kick: as conexões que levam corpo para a chave caem; as de
/// outras chaves, não. A vaga só volta quando o corpo cai (memória junto).
#[test]
fn cortar_da_chave_derruba_so_as_buscas_dela() {
    let limite = Arc::new(Mutex::new(LimiteDasBuscas::default()));
    let ip = IpAddr::from([10, 0, 4, 1]);
    let (da_ana, outra_da_ana, do_bruno) = (corte(), corte(), corte());
    let vagas = [
        VagaDeBusca::pedir(&limite, ip, Some(&chave(1)), Instant::now(), da_ana.clone()),
        VagaDeBusca::pedir(&limite, ip, Some(&chave(1)), Instant::now(), outra_da_ana.clone()),
        VagaDeBusca::pedir(&limite, ip, Some(&chave(2)), Instant::now(), do_bruno.clone()),
    ];
    assert!(vagas.iter().all(Result::is_ok));
    assert_eq!(lock(&limite).cortar_da_chave(&chave(1)), 2);
    assert!(da_ana.cortada() && outra_da_ana.cortada());
    assert!(!do_bruno.cortada());
    assert_eq!(lock(&limite).em_voo_na_sala(), 3, "a vaga volta no drop do corpo, não no corte");
    drop(vagas);
    assert_eq!(lock(&limite).em_voo_na_sala(), 0);
}

#[test]
fn tabela_de_ips_tem_teto_e_se_limpa_com_o_tempo() {
    let t0 = Instant::now();
    let mut limite = LimiteDasBuscas::default();
    for n in 0..IPS_RASTREADOS_MAX {
        let ip = IpAddr::from(u32::try_from(n).unwrap_or(0).to_be_bytes());
        let vaga = limite.entrar(ip, None, t0, corte());
        assert!(vaga.is_ok());
        limite.sair(vaga.unwrap_or_default());
    }
    let novo = IpAddr::from([203, 0, 113, 1]);
    assert_eq!(limite.entrar(novo, None, t0, corte()), Err(JANELA_DAS_BUSCAS));
    assert_eq!(limite.ips_rastreados(), IPS_RASTREADOS_MAX);
    let depois = agora_mais(t0, 10_000);
    assert!(limite.entrar(novo, None, depois, corte()).is_ok());
    assert_eq!(limite.ips_rastreados(), 1);
}

fn vaga_de_teste(limite: &Arc<Mutex<LimiteDasBuscas>>, corte: Arc<Corte>) -> VagaDeBusca {
    let vaga = VagaDeBusca::pedir(limite, IpAddr::from([10, 0, 2, 1]), Some(&chave(1)), Instant::now(), corte);
    let Ok(vaga) = vaga else {
        panic!("a primeira busca tem vaga");
    };
    vaga
}

#[test]
fn vaga_volta_quando_o_corpo_e_solto() {
    let limite = Arc::new(Mutex::new(LimiteDasBuscas::default()));
    let corpo = CorpoDoSom::novo(VecDeque::from([Bytes::from_static(b"a")]), vaga_de_teste(&limite, corte()), PRAZO_TOTAL_DO_CORPO);
    assert_eq!(lock(&limite).em_voo_na_sala(), 1);
    drop(corpo);
    assert_eq!(lock(&limite).em_voo_na_sala(), 0);
}

fn proximo(corpo: &mut CorpoDoSom) -> Option<Result<Bytes, io::ErrorKind>> {
    let mut cx = Context::from_waker(std::task::Waker::noop());
    match futures_core::Stream::poll_next(Pin::new(corpo), &mut cx) {
        Poll::Ready(item) => item.map(|pedaco| pedaco.map_err(|erro| erro.kind())),
        Poll::Pending => panic!("o corpo do som nunca fica pendente"),
    }
}

/// Prazo total: o fluxo dá erro, solta os pedaços, e o socket da conexão
/// fica sabendo (vale até quando o hyper não pede pedaço). Mutações
/// vermelhas: não olhar o prazo no fluxo; não marcar o prazo no corte.
#[test]
fn corpo_vencido_da_erro_e_marca_o_socket() {
    let limite = Arc::new(Mutex::new(LimiteDasBuscas::default()));
    let pedacos = || VecDeque::from([Bytes::from_static(b"um"), Bytes::from_static(b"dois")]);

    let folgado = corte();
    let mut corpo = CorpoDoSom::novo(pedacos(), vaga_de_teste(&limite, folgado.clone()), PRAZO_TOTAL_DO_CORPO);
    assert!(folgado.erro().is_none());
    assert_eq!(proximo(&mut corpo), Some(Ok(Bytes::from_static(b"um"))));
    drop(corpo);

    let vencido = corte();
    let mut corpo = CorpoDoSom::novo(pedacos(), vaga_de_teste(&limite, vencido.clone()), Duration::ZERO);
    assert_eq!(vencido.erro().map(|erro| erro.kind()), Some(io::ErrorKind::TimedOut));
    assert_eq!(proximo(&mut corpo), Some(Err(io::ErrorKind::TimedOut)));
    assert!(corpo.pedacos.is_empty(), "os pedaços ficaram presos");
    drop(corpo);
    assert_eq!(lock(&limite).em_voo_na_sala(), 0);
    // Solto o corpo, o prazo FICA no socket até ele escoar (auditoria,
    // achado 1). Mutação vermelha: o `drop` do corpo tirar o prazo.
    assert_eq!(vencido.erro().map(|erro| erro.kind()), Some(io::ErrorKind::TimedOut), "o corpo solto tirou o prazo do socket");
}
