// Consultas da Tabela FIPE pelo serviço público da BrasilAPI.
const API_BASE = "https://brasilapi.com.br/api/fipe";
const API_HISTORICO = "https://tabelafipe.info/api/v1/veiculos";
const TIMEOUT_MS = 15000;
const TIPO_VEICULO = "carros";

async function requisicao(url) {
    let ultimaFalha;

    for (let tentativa = 0; tentativa < 3; tentativa += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

        try {
            const resposta = await fetch(url, { signal: controller.signal });
            if (resposta.status === 429 || resposta.status >= 500) {
                ultimaFalha = new Error(`Erro ao consultar a API FIPE (HTTP ${resposta.status}).`);
                if (tentativa < 2) {
                    await new Promise((resolve) => setTimeout(resolve, 700 * (2 ** tentativa)));
                    continue;
                }
                throw ultimaFalha;
            }
            if (!resposta.ok) {
                throw new Error(`Erro ao consultar a API FIPE (HTTP ${resposta.status}).`);
            }
            return await resposta.json();
        } catch (erro) {
            ultimaFalha = erro.name === "AbortError"
                ? new Error("Tempo limite excedido ao consultar a API FIPE.")
                : erro;
            if (tentativa === 2 || !/HTTP 429|HTTP 5\d\d|Tempo limite/.test(ultimaFalha.message)) {
                throw ultimaFalha;
            }
        } finally {
            clearTimeout(timer);
        }
    }

    throw ultimaFalha;
}

async function listarMarcas() {
    const dados = await requisicao(`${API_BASE}/marcas/v1/${TIPO_VEICULO}`);
    return dados.map((marca) => ({
        codigo: String(marca.valor),
        nome: marca.nome
    }));
}

async function listarModelos(marca) {
    const dados = await requisicao(`${API_BASE}/veiculos/v1/${TIPO_VEICULO}/${encodeURIComponent(marca)}`);
    return dados.map((modelo) => ({
        codigo: String(modelo.valor),
        nome: modelo.modelo
    }));
}

async function listarAnos(marca, modelo) {
    const dados = await requisicao(
        `${API_BASE}/anos/v1/${TIPO_VEICULO}/${encodeURIComponent(marca)}/${encodeURIComponent(modelo)}`
    );
    return dados.map((ano) => ({
        codigo: String(ano.valor),
        nome: ano.nome
    }));
}

async function consultarPreco(marca, modelo, ano) {
    const dados = await requisicao(
        `${API_BASE}/detalhes/v1/${TIPO_VEICULO}/${encodeURIComponent(marca)}/${encodeURIComponent(modelo)}/${encodeURIComponent(ano)}`
    );
    return {
        ...dados,
        Valor: dados.valor,
        CodigoFipe: dados.codigoFipe,
        MesReferencia: dados.mesReferencia,
        Combustivel: dados.combustivel
    };
}

async function consultarHistorico(codigoFipe) {
    try {
        const codigo = codigoFipe.replace("-", "");
        return await requisicao(`${API_HISTORICO}/${codigo}`);
    } catch (erro) {
        console.warn("Histórico externo indisponível:", erro);
        return null;
    }
}

export {
    listarMarcas,
    listarModelos,
    listarAnos,
    consultarPreco,
    consultarHistorico
};
