import { buscarFotoVeiculo } from "./api-imagens.js";
import { listarMarcas, listarModelos, listarAnos, consultarPreco } from "./api-fipe.js";

const ITENS_POR_PAGINA = 24;
const MARCAS_POPULARES = [
    "volkswagen", "chevrolet", "fiat", "toyota", "hyundai", "ford",
    "honda", "jeep", "renault", "nissan", "mitsubishi", "peugeot",
    "citroen", "bmw", "mercedes", "audi", "byd", "chery"
];
const grade = document.getElementById("grade-catalogo-fipe");
const status = document.getElementById("status-catalogo-fipe");
const campoBusca = document.getElementById("busca-catalogo-fipe");
const seletorMarca = document.getElementById("marca-catalogo-fipe");
const botaoTodas = document.getElementById("carregar-todas-marcas");
const semModelos = document.getElementById("sem-modelos-fipe");
const botaoAnterior = document.getElementById("pagina-fipe-anterior");
const botaoProxima = document.getElementById("pagina-fipe-proxima");
const statusPagina = document.getElementById("pagina-fipe-status");
const modelosPorMarca = new Map();
const requisicoesModelosPorMarca = new Map();
const precosPorModelo = new Map();
let marcas = [];
let marcasPopulares = [];
let modoMarca = "todas";
let paginaAtual = 0;
let requisicaoCatalogo = 0;

function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function criarElemento(tag, texto, classe) {
    const elemento = document.createElement(tag);
    if (texto !== undefined) elemento.textContent = texto;
    if (classe) elemento.className = classe;
    return elemento;
}

function categoriaDoModelo(nome) {
    const texto = normalizar(nome);
    if (/\b(suv|cross|compass|creta|tracker|kicks|renegade|duster|sportage|tucson|tiggo)\b/.test(texto)) return "SUV";
    if (/\b(cabine|pickup|pick.up|hilux|ranger|amarok|toro|saveiro|montana|strada|s10|frontier|l200)\b/.test(texto)) return "Picape";
    if (/\b(sedan|sedan|corolla|civic|sentra|virtus|cruze|city|320i|classe)\b/.test(texto)) return "Sedã";
    if (/\b(hatch|gol|polo|onix|hb20|argo|uno|ka|fit|208|yaris)\b/.test(texto)) return "Hatch";
    return "Outros";
}

async function executarComLimite(itens, limite, trabalho) {
    let indice = 0;
    const trabalhadores = Array.from({ length: Math.min(limite, itens.length) }, async () => {
        while (indice < itens.length) {
            const atual = itens[indice];
            indice += 1;
            await trabalho(atual);
        }
    });
    await Promise.all(trabalhadores);
}

function listaMarcasAtuais() {
    if (modoMarca === "populares") return marcasPopulares;
    if (modoMarca === "todas") return marcas;
    return marcas.filter((marca) => marca.codigo === modoMarca);
}

function modelosDaSelecao() {
    const modelos = [];
    for (const marca of listaMarcasAtuais()) {
        for (const modelo of modelosPorMarca.get(marca.codigo) || []) {
            modelos.push({ marca, modelo });
        }
    }

    const termo = normalizar(campoBusca.value.trim());
    if (!termo) return modelos;
    return modelos.filter(({ marca, modelo }) => normalizar(`${marca.nome} ${modelo.nome}`).includes(termo));
}

function criarCard({ marca, modelo }) {
    const artigo = criarElemento("article", undefined, "card-carro card-fipe");
    const quadroFoto = criarElemento("div", "Buscando foto pública...", "foto-fipe-placeholder");
    quadroFoto.setAttribute("aria-live", "polite");
    artigo.append(quadroFoto);

    const conteudo = criarElemento("div", undefined, "conteudo-card-carro");
    conteudo.append(criarElemento("span", categoriaDoModelo(modelo.nome), "etiqueta-carro"));
    conteudo.append(criarElemento("h3", `${marca.nome} ${modelo.nome}`));
    conteudo.append(criarElemento("p", "Modelo encontrado no catálogo brasileiro FIPE", "descricao-carro"));

    const preco = criarElemento("strong", "Carregando preço FIPE...", "preco-carro");
    const ano = criarElemento("span", "", "ano-carro");
    const consultar = criarElemento("button", "Tentar consultar FIPE", "acao-card-carro");
    consultar.type = "button";
    conteudo.append(preco, ano, consultar);
    artigo.append(conteudo);
    const card = { artigo, quadroFoto, marca, modelo, preco, ano, consultar };
    consultar.addEventListener("click", () => carregarPreco(card));
    return card;
}

async function carregarPreco(card) {
    const { marca, modelo, preco, ano, consultar } = card;
    const chave = `${marca.codigo}:${modelo.codigo}`;
    consultar.disabled = true;
    consultar.textContent = "Consultando FIPE...";
    preco.textContent = "Carregando preço FIPE...";
    ano.textContent = "";

    try {
        let dados = precosPorModelo.get(chave);
        if (!dados) {
            const anos = await listarAnos(marca.codigo, modelo.codigo);
            const anosValidos = anos.filter((item) => /^\d{4}(?:\s|$)/.test(item.nome));
            const anoMaisRecente = [...(anosValidos.length ? anosValidos : anos)]
                .sort((a, b) => Number(b.nome.match(/^\d{4}/)?.[0] || 0) - Number(a.nome.match(/^\d{4}/)?.[0] || 0))[0];
            if (!anoMaisRecente) throw new Error("Não há anos disponíveis para este modelo.");
            const consulta = await consultarPreco(marca.codigo, modelo.codigo, anoMaisRecente.codigo);
            dados = { valor: consulta.Valor, ano: anoMaisRecente.nome };
            precosPorModelo.set(chave, dados);
        }
        preco.textContent = dados.valor;
        ano.textContent = `Ano/modelo FIPE: ${dados.ano}`;
        consultar.textContent = "Preço FIPE atualizado";
    } catch (erro) {
        console.warn(`Não foi possível consultar a FIPE para ${marca.nome} ${modelo.nome}:`, erro);
        preco.textContent = "Preço FIPE indisponível";
        ano.textContent = erro.message;
        consultar.textContent = "Tentar novamente";
    } finally {
        consultar.disabled = false;
    }
}

async function carregarFotos(cards, idRequisicao) {
    await executarComLimite(cards, 3, async (card) => {
        try {
            const foto = await buscarFotoVeiculo(card.marca.nome, card.modelo.nome);
            if (idRequisicao !== requisicaoCatalogo) return;
            card.quadroFoto.replaceChildren();

            if (!foto) {
                card.quadroFoto.textContent = "Nenhuma foto pública identificada para este modelo";
                return;
            }

            const imagem = criarElemento("img");
            imagem.className = "imagem-carro";
            imagem.src = foto.url;
            imagem.alt = `${card.marca.nome} ${card.modelo.nome}; foto de referência do modelo, consulte a página de origem para versão e licença`;
            imagem.loading = "lazy";
            imagem.addEventListener("error", () => {
                card.quadroFoto.replaceChildren();
                card.quadroFoto.textContent = "Foto pública indisponível";
            }, { once: true });

            const atribuicao = criarElemento("div", undefined, "credito-imagem");
            atribuicao.append(document.createTextNode(`${foto.autor} · `));
            if (foto.urlLicenca && /^https?:\/\//i.test(foto.urlLicenca)) {
                const linkLicenca = criarElemento("a", foto.licenca, "link-licenca-imagem");
                linkLicenca.href = foto.urlLicenca;
                linkLicenca.target = "_blank";
                linkLicenca.rel = "noopener noreferrer";
                atribuicao.append(linkLicenca);
            } else {
                atribuicao.append(document.createTextNode(foto.licenca));
            }
            const origem = criarElemento("a", "Ver imagem original", "link-imagem-origem");
            origem.href = foto.pagina;
            origem.target = "_blank";
            origem.rel = "noopener noreferrer";
            origem.title = foto.titulo;
            card.quadroFoto.append(imagem, atribuicao, origem);
        } catch (erro) {
            console.warn(`Não foi possível buscar uma foto para ${card.marca.nome} ${card.modelo.nome}:`, erro);
            if (idRequisicao === requisicaoCatalogo) {
                card.quadroFoto.textContent = "Serviço público de imagens indisponível";
            }
        }
    });
}

function renderizarCatalogo() {
    const modelos = modelosDaSelecao();
    const totalPaginas = Math.ceil(modelos.length / ITENS_POR_PAGINA);
    paginaAtual = Math.min(paginaAtual, Math.max(0, totalPaginas - 1));
    const inicio = paginaAtual * ITENS_POR_PAGINA;
    const itens = modelos.slice(inicio, inicio + ITENS_POR_PAGINA);
    const idRequisicao = ++requisicaoCatalogo;
    grade.replaceChildren();
    semModelos.hidden = modelos.length > 0;

    const cards = itens.map((item) => {
        const card = criarCard(item);
        grade.append(card.artigo);
        return card;
    });

    botaoAnterior.disabled = paginaAtual === 0;
    botaoProxima.disabled = paginaAtual >= totalPaginas - 1;
    statusPagina.textContent = modelos.length
        ? `Página ${paginaAtual + 1} de ${totalPaginas} · ${modelos.length.toLocaleString("pt-BR")} versões FIPE`
        : "0 versões FIPE";
    status.textContent = `${modelos.length.toLocaleString("pt-BR")} versões disponíveis para esta seleção. As fotos públicas são carregadas por página.`;
    carregarFotos(cards, idRequisicao);
    carregarPrecos(cards, idRequisicao);
}

async function carregarPrecos(cards, idRequisicao) {
    let concluidos = 0;
    await executarComLimite(cards, 2, async (card) => {
        await carregarPreco(card);
        concluidos += 1;
        if (idRequisicao === requisicaoCatalogo) {
            statusPagina.textContent = `Consultando FIPE: ${concluidos} de ${cards.length} · ${modelosDaSelecao().length.toLocaleString("pt-BR")} versões`;
        }
    });
    if (idRequisicao !== requisicaoCatalogo) return;
    const total = modelosDaSelecao().length;
    const paginas = Math.ceil(total / ITENS_POR_PAGINA);
    statusPagina.textContent = total
        ? `Página ${paginaAtual + 1} de ${paginas} · ${total.toLocaleString("pt-BR")} versões FIPE`
        : "0 versões FIPE";
}

async function carregarModelosDaMarca(marca) {
    if (modelosPorMarca.has(marca.codigo)) return;
    if (requisicoesModelosPorMarca.has(marca.codigo)) {
        return requisicoesModelosPorMarca.get(marca.codigo);
    }

    const requisicao = listarModelos(marca.codigo)
        .then((modelos) => {
            modelosPorMarca.set(marca.codigo, modelos);
            return modelos;
        })
        .finally(() => requisicoesModelosPorMarca.delete(marca.codigo));
    requisicoesModelosPorMarca.set(marca.codigo, requisicao);
    return requisicao;
}

async function carregarModelosDasMarcas(lista, mensagem) {
    const pendentes = lista.filter((marca) => !modelosPorMarca.has(marca.codigo));
    if (pendentes.length === 0) {
        renderizarCatalogo();
        return;
    }

    let concluidos = 0;
    const falhas = [];
    status.textContent = `${mensagem} 0 de ${pendentes.length} marcas carregadas...`;
    await executarComLimite(pendentes, 2, async (marca) => {
        try {
            await carregarModelosDaMarca(marca);
        } catch (erro) {
            console.warn(`Falha ao carregar modelos de ${marca.nome}:`, erro);
            falhas.push(marca.nome);
        } finally {
            concluidos += 1;
            status.textContent = `${mensagem} ${concluidos} de ${pendentes.length} marcas carregadas...`;
        }
    });

    renderizarCatalogo();
    if (falhas.length > 0) {
        status.textContent += ` Não foi possível consultar ${falhas.length} marca(s): ${falhas.join(", ")}.`;
        status.classList.add("status-catalogo-erro");
    } else {
        status.classList.remove("status-catalogo-erro");
    }
}

function popularBrandList() {
    const encontradas = [];
    for (const termo of MARCAS_POPULARES) {
        const marca = marcas.find((item) => normalizar(item.nome).includes(termo));
        if (marca && !encontradas.some((item) => item.codigo === marca.codigo)) encontradas.push(marca);
    }
    return encontradas;
}

async function iniciar() {
    try {
        marcas = await listarMarcas();
        marcasPopulares = popularBrandList();
        seletorMarca.replaceChildren();

        const populares = document.createElement("option");
        populares.value = "populares";
        populares.textContent = "Marcas mais populares";
        seletorMarca.append(populares);

        const todas = document.createElement("option");
        todas.value = "todas";
        todas.textContent = `Todas as marcas (${marcas.length})`;
        seletorMarca.append(todas);

        const grupo = document.createElement("optgroup");
        grupo.label = "Filtrar por marca";
        for (const marca of marcas) {
            const opcao = document.createElement("option");
            opcao.value = marca.codigo;
            opcao.textContent = marca.nome;
            grupo.append(opcao);
        }
        seletorMarca.append(grupo);

        seletorMarca.value = "todas";
        status.textContent = `${marcas.length} marcas disponíveis na API FIPE. Carregando o catálogo completo...`;
        await carregarModelosDasMarcas(marcas, "Carregando modelos de todas as marcas...");
    } catch (erro) {
        console.error(erro);
        status.textContent = `Não foi possível carregar o catálogo FIPE: ${erro.message}`;
        status.classList.add("status-catalogo-erro");
    }
}

campoBusca.addEventListener("input", () => {
    paginaAtual = 0;
    renderizarCatalogo();
});

seletorMarca.addEventListener("change", async () => {
    modoMarca = seletorMarca.value;
    paginaAtual = 0;
    if (modoMarca === "todas") {
        await carregarModelosDasMarcas(marcas, "Carregando catálogo de todas as marcas...");
    } else if (modoMarca === "populares") {
        await carregarModelosDasMarcas(marcasPopulares, "Carregando modelos populares...");
    } else {
        const marca = marcas.find((item) => item.codigo === modoMarca);
        if (marca) await carregarModelosDasMarcas([marca], `Carregando modelos de ${marca.nome}...`);
    }
});

botaoTodas.addEventListener("click", async () => {
    modoMarca = "todas";
    seletorMarca.value = "todas";
    paginaAtual = 0;
    await carregarModelosDasMarcas(marcas, "Carregando catálogo de todas as marcas...");
});

botaoAnterior.addEventListener("click", () => {
    if (paginaAtual === 0) return;
    paginaAtual -= 1;
    renderizarCatalogo();
});

botaoProxima.addEventListener("click", () => {
    paginaAtual += 1;
    renderizarCatalogo();
    document.getElementById("catalogo-fipe").scrollIntoView({ behavior: "smooth", block: "start" });
});

iniciar();
