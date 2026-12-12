//! O vídeo da cutscene que vai para a Galeria do site (14/11/2026): sobe em
//! pedaços de 4 MiB, com o hash conferido no caminho, e só então pede o
//! "fechar".

use std::path::Path;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};

use super::credencial::Credencial;
use super::http::{corpo_json, enviar_com_prazo, pedir_json, Corpo, Ponte};
use super::rotas::{CampanhaId, IdDeVideo, Rota};
use super::{
    erro_disco, midia_invalida, pedido_invalido, ErroNuvem, MIB, RESPOSTA_MAX_BYTES, TIPO_BINARIO,
};
use crate::net::media::TipoDeVideo;

/// Teto do vídeo que vai para a Galeria do site (decisão do mestre: 150 MB;
/// acima disso o app avisa e não sobe). O Worker confere o mesmo número.
pub const GALERIA_VIDEO_MAX_BYTES: u64 = 150 * 1024 * 1024;
/// Um pedido por pedaço de 4 MiB: o Worker e o DO têm 128 MB de memória, então
/// o vídeo nunca sobe num corpo só (tmp/cutscene-2026-11-14/LIMITES.md).
pub(super) const PEDACO_DO_VIDEO_NA_NUVEM: usize = 4 * MIB;
/// Prazo de UM pedaço (4 MiB a 1 Mbit/s = ~34 s).
pub(super) const PRAZO_DO_PEDACO: Duration = Duration::from_secs(120);
/// Título do vídeo na Galeria.
const TITULO_MAX_CARACTERES: usize = 80;

/// O andamento da subida (`{enviados, total}` em bytes), um por pedaço.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressoDoVideo {
    pub(super) enviados: u64,
    pub(super) total: u64,
}

pub(super) fn titulo_valido(bruto: &str) -> Result<String, ErroNuvem> {
    let titulo = bruto.trim();
    let quantos = titulo.chars().count();
    if quantos == 0 || quantos > TITULO_MAX_CARACTERES || titulo.chars().any(char::is_control) {
        return Err(pedido_invalido(format!(
            "O título do vídeo vai de 1 a {TITULO_MAX_CARACTERES} letras, sem quebra de linha."
        )));
    }
    Ok(titulo.to_owned())
}

/// Lê até encher `buffer` (ou o arquivo acabar). Devolve quantos bytes leu.
async fn ler_pedaco(arquivo: &mut tokio::fs::File, buffer: &mut [u8]) -> Result<usize, ErroNuvem> {
    let mut lidos = 0;
    while lidos < buffer.len() {
        let resto = buffer.get_mut(lidos..).unwrap_or_default();
        let agora = tokio::io::AsyncReadExt::read(arquivo, resto)
            .await
            .map_err(erro_disco)?;
        if agora == 0 {
            break;
        }
        lidos += agora;
    }
    Ok(lidos)
}

/// Sobe o vídeo `<appData>/midia/<id>` em pedaços de 4 MiB, com o hash
/// calculado no caminho; só pede o "fechar" (o Worker confere o hash de novo e
/// põe na Galeria) se o arquivo bate com o nome. Nada do vídeo passa pela
/// webview.
pub(super) async fn enviar_video(
    ponte: &Ponte,
    credencial: &Credencial,
    campanha: CampanhaId,
    video: IdDeVideo,
    titulo: String,
    pasta_da_mesa: &Path,
    avisar: &(dyn Fn(ProgressoDoVideo) + Sync),
) -> Result<Value, ErroNuvem> {
    let caminho = pasta_da_mesa.join(&video.id);
    let mut arquivo = tokio::fs::File::open(&caminho).await.map_err(|_| {
        ErroNuvem::novo("midia_ausente", "O vídeo não está na mídia do app.")
    })?;
    let info = arquivo.metadata().await.map_err(erro_disco)?;
    let total = info.len();
    if !info.is_file() || total == 0 {
        return Err(midia_invalida("O arquivo do vídeo está vazio ou não é arquivo."));
    }
    if total > GALERIA_VIDEO_MAX_BYTES {
        return Err(midia_invalida(format!(
            "O vídeo passa de {} MB: ele fica só na mesa e não vai para a Galeria.",
            GALERIA_VIDEO_MAX_BYTES / (1024 * 1024)
        )));
    }
    let mut hasher = Sha256::new();
    let mut buffer = vec![0_u8; PEDACO_DO_VIDEO_NA_NUVEM];
    let mut enviados: u64 = 0;
    let mut parte: u64 = 0;
    while enviados < total {
        let lidos = ler_pedaco(&mut arquivo, &mut buffer).await?;
        if lidos == 0 {
            return Err(midia_invalida("O vídeo encurtou enquanto subia."));
        }
        let pedaco = buffer.get(..lidos).unwrap_or_default();
        if parte == 0 && TipoDeVideo::dos_bytes(pedaco) != Some(video.tipo) {
            return Err(midia_invalida("O arquivo do vídeo não é do tipo do nome."));
        }
        hasher.update(pedaco);
        let rota = Rota::EnviarParteDoVideo {
            campanha: CampanhaId(campanha.0.clone()),
            video: IdDeVideo {
                id: video.id.clone(),
                tipo: video.tipo,
            },
            parte,
            tamanho: total,
        };
        let corpo = Corpo {
            bytes: pedaco.to_vec(),
            tipo: TIPO_BINARIO,
        };
        enviar_com_prazo(ponte, credencial, &rota, Some(corpo), RESPOSTA_MAX_BYTES, Some(PRAZO_DO_PEDACO)).await?;
        enviados = enviados.saturating_add(u64::try_from(lidos).unwrap_or(u64::MAX));
        parte += 1;
        avisar(ProgressoDoVideo { enviados, total });
    }
    let hash: String = hasher
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    if video.id.split_once('.').map(|(nome, _)| nome) != Some(hash.as_str()) {
        return Err(midia_invalida("O arquivo do vídeo não confere com o nome (hash)."));
    }
    let corpo = corpo_json(&serde_json::json!({ "titulo": titulo }))?;
    pedir_json(ponte, credencial, &Rota::FecharVideo { campanha, video }, Some(corpo)).await
}
