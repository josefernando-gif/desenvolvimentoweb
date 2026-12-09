// ============================================================
// utils.js — validadores e formatadores compartilhados
// ============================================================

/**
 * Converte uma entrada monetária livre em string BRL formatada.
 * Retorna "Não informado" quando vazio ou null quando inválido.
 */
function formatarMoedaManual(valorTexto) {
    const limpo = String(valorTexto ?? "").trim();
    if (!limpo) return "Não informado";

    const somenteDigitos = limpo.replace(/[^\d,.-]/g, "");
    if (!somenteDigitos) return null;

    let numero;
    if (somenteDigitos.includes(",")) {
        numero = Number(somenteDigitos.replace(/\./g, "").replace(",", "."));
    } else {
        const partes = somenteDigitos.split(".");
        if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) {
            numero = Number(somenteDigitos.replace(/\./g, ""));
        } else {
            numero = Number(somenteDigitos);
        }
    }

    if (!Number.isFinite(numero) || numero < 0) return null;

    return numero.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

/**
 * Valida e padroniza placa brasileira (antiga AAA-1234 ou Mercosul AAA-1D23).
 */
function validarPlaca(valor) {
    const texto = String(valor ?? "").trim().toUpperCase();
    if (!texto) return { valida: true, valor: "" };

    const semHifen = texto.replace(/[^A-Z0-9]/g, "");
    const padraoBR = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;
    if (!padraoBR.test(semHifen)) {
        return {
            valida: false,
            erro: "Placa inválida. Use o formato ABC-1234 ou ABC1D23 (ou deixe em branco)."
        };
    }

    return { valida: true, valor: `${semHifen.slice(0, 3)}-${semHifen.slice(3)}` };
}

/**
 * Valida quilometragem opcional (número finito >= 0).
 */
function validarKm(valor) {
    const texto = String(valor ?? "").trim();
    if (!texto) return { valida: true, valor: "" };

    const num = Number(texto);
    if (!Number.isFinite(num) || num < 0) {
        return {
            valida: false,
            erro: "Informe uma quilometragem válida (maior ou igual a zero)."
        };
    }

    return { valida: true, valor: String(Math.round(num)) };
}

export {
    formatarMoedaManual,
    validarPlaca,
    validarKm
};
