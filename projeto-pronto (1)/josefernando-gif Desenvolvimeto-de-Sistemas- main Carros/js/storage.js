// ============================================================
// storage.js — banco de dados IndexedDB
// ============================================================

const DB_NAME = "sistemaCarros";
const DB_VERSION = 1;
const STORE = "veiculos";

let dbPromise = null;

function abrirDB() {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE)) {
                const store = db.createObjectStore(STORE, {
                    keyPath: "id",
                    autoIncrement: true
                });
                store.createIndex("marca", "marca", { unique: false });
                store.createIndex("criadoEm", "criadoEm", { unique: false });
            }
        };

        req.onsuccess = () => {
            const db = req.result;
            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };
            resolve(db);
        };
        req.onerror = () => {
            dbPromise = null;
            reject(req.error);
        };
    });

    return dbPromise;
}

function normalizarId(id) {
    const num = Number(id);
    return Number.isNaN(num) ? id : num;
}

// ---------- operações ----------
async function obterVeiculos() {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const store = tx.objectStore(STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
    });
}

async function obterVeiculoPorId(id) {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const store = tx.objectStore(STORE);
        const req = store.get(normalizarId(id));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
    });
}

async function adicionarVeiculo(veiculo) {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const agora = new Date().toISOString();

        const historicoInicial = Array.isArray(veiculo.historicoPrecos)
            ? veiculo.historicoPrecos
            : (veiculo.preco
                ? [{
                    data: agora,
                    preco: veiculo.preco,
                    referencia: veiculo.referencia || "Cadastro inicial"
                }]
                : []);

        const novo = {
            ...veiculo,
            criadoEm: agora,
            atualizadoEm: agora,
            historicoPrecos: historicoInicial
        };

        const req = store.add(novo);
        req.onsuccess = () => resolve({ ...novo, id: req.result });
        req.onerror = () => reject(req.error);
    });
}

async function editarVeiculo(id, novosDados) {
    const db = await abrirDB();
    const key = normalizarId(id);

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const getReq = store.get(key);

        getReq.onsuccess = () => {
            const atual = getReq.result;
            if (!atual) return reject(new Error("Veículo não encontrado"));

            const atualizado = {
                ...atual,
                ...novosDados,
                id: key,
                atualizadoEm: new Date().toISOString()
            };

            const putReq = store.put(atualizado);
            putReq.onsuccess = () => resolve(atualizado);
            putReq.onerror = () => reject(putReq.error);
        };
        getReq.onerror = () => reject(getReq.error);
    });
}

async function removerVeiculo(id) {
    const db = await abrirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const req = store.delete(normalizarId(id));
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
    });
}

// backup opcional
async function salvarVeiculos(veiculos) {
    for (const v of veiculos) {
        if (v.id) await editarVeiculo(v.id, v);
        else await adicionarVeiculo(v);
    }
}

export {
    obterVeiculos,
    obterVeiculoPorId,
    adicionarVeiculo,
    editarVeiculo,
    removerVeiculo,
    salvarVeiculos
};
