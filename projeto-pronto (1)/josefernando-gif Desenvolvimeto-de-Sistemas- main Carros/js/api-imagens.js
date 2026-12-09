const API_COMMONS = "https://commons.wikimedia.org/w/api.php";
const cacheFotos = new Map();

function normalizar(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function palavrasUtilizaveis(texto) {
    return normalizar(texto)
        .split(/[^a-z0-9]+/)
        .filter((palavra) => palavra.length > 1);
}

function textoSemHtml(valor) {
    return new DOMParser()
        .parseFromString(valor || "", "text/html")
        .body.textContent.trim();
}

async function buscarFotoVeiculo(marca, modelo) {
    const marcaNome = marca.split(" - ").pop().trim();
    const nomeModelo = palavrasUtilizaveis(modelo)[0];
    if (!nomeModelo) return null;
    const chave = `${normalizar(marcaNome)}|${normalizar(nomeModelo)}`;
    if (cacheFotos.has(chave)) return cacheFotos.get(chave);

    const busca = `filetype:bitmap intitle:${marcaNome} intitle:${nomeModelo}`;
    const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: busca,
        gsrnamespace: "6",
        gsrlimit: "20",
        prop: "imageinfo",
        iiprop: "url|extmetadata",
        iiurlwidth: "900",
        format: "json",
        origin: "*"
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let resposta;
    try {
        resposta = await fetch(`${API_COMMONS}?${params}`, { signal: controller.signal });
    } catch (erro) {
        if (erro.name === "AbortError") {
            throw new Error("Tempo limite ao buscar fotos no Wikimedia Commons.");
        }
        throw erro;
    } finally {
        clearTimeout(timer);
    }
    if (!resposta.ok) {
        throw new Error(`O serviço público de imagens respondeu com HTTP ${resposta.status}.`);
    }

    const dados = await resposta.json();
    const marcaTokens = palavrasUtilizaveis(marcaNome);
    const modeloToken = palavrasUtilizaveis(nomeModelo)[0];
    const paginas = Object.values(dados.query?.pages || {});
    const pagina = paginas.find((item) => {
        const tokensTitulo = palavrasUtilizaveis(item.title.replace(/^File:/i, ""));
        const marcaEncontrada = marcaTokens.some((token) => tokensTitulo.includes(token));
        return marcaEncontrada && tokensTitulo.includes(modeloToken);
    });

    if (!pagina?.imageinfo?.[0]) {
        cacheFotos.set(chave, null);
        return null;
    }

    const info = pagina.imageinfo[0];
    const metadata = info.extmetadata || {};
    const foto = {
        titulo: pagina.title.replace(/^File:/i, ""),
        url: info.thumburl || info.url,
        pagina: info.descriptionurl,
        autor: textoSemHtml(metadata.Artist?.value) || "Autor não informado",
        licenca: textoSemHtml(metadata.LicenseShortName?.value) || "Consulte a licença na página da imagem",
        urlLicenca: metadata.LicenseUrl?.value
    };
    cacheFotos.set(chave, foto);
    return foto;
}

export { buscarFotoVeiculo };
