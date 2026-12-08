const CHAVE = 'disparo_registros_v1';
const $ = id => document.getElementById(id);

// ---------- armazenamento (trocar por chamadas à API depois) ----------
function mesDe(iso) { return iso.slice(0, 7); }
function mesAtual() { return new Date().toISOString().slice(0, 7); }

function carregar() {
    let dados = [];
    try { dados = JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { }
    // regra do mês: some tudo que não for do mês corrente
    const atuais = dados.filter(r => mesDe(r.enviadoEm) === mesAtual());
    if (atuais.length !== dados.length) salvar(atuais);
    return atuais;
}
function salvar(dados) { localStorage.setItem(CHAVE, JSON.stringify(dados)); }

// ---------- números ----------
function normalizar(bruto) {
    let d = bruto.replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.length === 10 || d.length === 11) d = '55' + d;
    if (d.length < 12 || d.length > 15) return null;
    return '+' + d;
}
function formatar(n) {
    const m = n.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : n;
}

// ---------- envio (simulado) ----------
function enviar() {
    const partes = $('numeros').value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    const validos = [], invalidos = [];
    partes.forEach(p => { const n = normalizar(p); n ? validos.push(n) : invalidos.push(p); });
    const unicos = [...new Set(validos)];
    const texto = $('mensagem').value.trim();
    const res = $('resultado');
    res.className = '';

    if (!unicos.length) { res.className = 'erro'; res.textContent = 'Nenhum número válido.'; return; }
    if (!texto) { res.className = 'erro'; res.textContent = 'Escreva a mensagem.'; return; }

    const dados = carregar();
    const agora = new Date().toISOString();
    unicos.forEach(n => dados.push({
        id: crypto.randomUUID(), numero: n, mensagem: texto, enviadoEm: agora,
        status: 'enviada', respostas: [], naoLida: false
    }));
    salvar(dados);

    let msg = `✅ ${unicos.length} mensagem(ns) registrada(s) (simulado).`;
    if (validos.length > unicos.length) msg += ` ${validos.length - unicos.length} duplicado(s) ignorado(s).`;
    res.textContent = msg;
    if (invalidos.length) {
        const p = document.createElement('div');
        p.className = 'erro';
        p.textContent = 'Inválidos: ' + invalidos.join(', ');
        res.appendChild(p);
    }
    $('numeros').value = '';
    atualizar();
}

// ---------- registros ----------
function fmtData(iso) { return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }

function celula(tr, texto) { const td = document.createElement('td'); td.textContent = texto; tr.appendChild(td); return td; }

function desenhar() {
    const dados = carregar();
    const filtro = $('busca').value.replace(/\D/g, '');
    const lista = dados.filter(r => !filtro || r.numero.includes(filtro)).sort((a, b) => b.enviadoEm.localeCompare(a.enviadoEm));
    const wrap = $('tabelaWrap');
    wrap.textContent = '';
    if (!lista.length) { const d = document.createElement('div'); d.className = 'vazio'; d.textContent = 'Nenhum registro neste mês.'; wrap.appendChild(d); return; }

    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Número</th><th>Enviada em</th><th>Mensagem</th><th>Status</th><th>Resposta</th><th></th></tr></thead>';
    const tb = document.createElement('tbody');
    lista.forEach(r => {
        const tr = document.createElement('tr');
        if (r.naoLida) tr.className = 'nova';
        celula(tr, formatar(r.numero));
        celula(tr, fmtData(r.enviadoEm));
        celula(tr, r.mensagem.length > 60 ? r.mensagem.slice(0, 60) + '…' : r.mensagem);
        const st = celula(tr, '');
        const s = document.createElement('span'); s.className = 'status' + (r.respostas.length ? ' respondeu' : '');
        s.textContent = r.respostas.length ? 'respondeu' : r.status; st.appendChild(s);
        const rp = celula(tr, '');
        r.respostas.forEach(x => {
            const b = document.createElement('div'); b.className = 'resposta';
            b.textContent = fmtData(x.em) + '\n' + x.texto; rp.appendChild(b);
        });
        const ac = celula(tr, '');
        if (r.naoLida) {
            const bl = document.createElement('button'); bl.className = 'sec'; bl.textContent = 'Marcar como lida';
            bl.onclick = () => { const d = carregar(); d.find(x => x.id === r.id).naoLida = false; salvar(d); atualizar(); };
            ac.appendChild(bl);
        }
        const bs = document.createElement('button'); bs.className = 'sec'; bs.textContent = 'Simular resposta'; bs.classList.add('ml');
        bs.onclick = () => simularResposta(r.id);
        ac.appendChild(bs);
        tb.appendChild(tr);
    });
    t.appendChild(tb);
    wrap.appendChild(t);
}

// ---------- resposta (simulada; no real virá do webhook) ----------
const EXEMPLOS = ['Olá! Tenho interesse, pode me explicar melhor?', 'Qual o valor?', 'Pode me ligar amanhã à tarde?', 'PARAR'];
function simularResposta(id) {
    const d = carregar();
    const r = d.find(x => x.id === id); if (!r) return;
    r.respostas.push({ em: new Date().toISOString(), texto: EXEMPLOS[Math.floor(Math.random() * EXEMPLOS.length)] });
    r.naoLida = true;
    salvar(d);
    toast(`Nova resposta de ${formatar(r.numero)}`);
    atualizar();
}

function toast(t) { const e = $('toast'); e.textContent = t; e.style.display = 'block'; setTimeout(() => e.style.display = 'none', 4000); }

function atualizar() {
    const dados = carregar();
    const n = dados.filter(r => r.naoLida).length;
    $('badge').textContent = n; $('badge').hidden = n === 0;
    $('contadorMes').textContent = `${dados.length} envio(s) neste mês`;
    desenhar();
}

// ---------- abas e eventos ----------
function aba(qual) {
    $('telaEnviar').hidden = qual !== 'enviar'; $('telaRegistros').hidden = qual !== 'registros';
    $('tabEnviar').classList.toggle('ativa', qual === 'enviar'); $('tabRegistros').classList.toggle('ativa', qual === 'registros');
}
$('tabEnviar').onclick = () => aba('enviar');
$('tabRegistros').onclick = () => aba('registros');
$('optin').onchange = () => $('btnEnviar').disabled = !$('optin').checked;
$('btnEnviar').onclick = enviar;
$('busca').oninput = desenhar;
window.addEventListener('storage', atualizar);
atualizar();
