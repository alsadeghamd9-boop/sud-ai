import{c as Q,o as Ve,b as He,e as h,d as Ue,a as j,j as e,A as We,f as Ge,h as Je,F as ne,M as le,W as ke,i as ye,B as Qe,S as xe,C as Ce,P as he,T as Ye,G as Xe,k as Ze,X as ue,U as Ke,l as $e}from"./index-mhrdCClr.js";import{C as J,b as E,i as ae,c as H,f as oe,r as ce,a as Me,D as es,p as re,d as ss,e as as}from"./origin-l4_AK6mk.js";import{S as de,F as ts,B as is}from"./shopping-bag-TqaMCHwe.js";import{B as ns,P as ls,C as rs,M as os}from"./phone-BCWaSzs1.js";import{E as _e}from"./external-link-DI21QWEZ.js";import{C as cs}from"./circle-check-d3pWMccu.js";import{T as ds}from"./target-DIQ8k6cU.js";import{A as ms}from"./arrow-down-up-BlLqY6-V.js";import"./link-2-C4Tg4cAn.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const hs=[["path",{d:"M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5",key:"1osxxc"}],["path",{d:"M16 2v4",key:"4m81vk"}],["path",{d:"M8 2v4",key:"1cmpym"}],["path",{d:"M3 10h5",key:"r794hk"}],["path",{d:"M17.5 17.5 16 16.3V14",key:"akvzfd"}],["circle",{cx:"16",cy:"16",r:"6",key:"qoo3c4"}]],ps=Q("calendar-clock",hs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const xs=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}]],us=Q("circle",xs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const gs=[["path",{d:"M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",key:"1vdc57"}],["path",{d:"M5 21h14",key:"11awu3"}]],we=Q("crown",gs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const js=[["path",{d:"M5 22h14",key:"ehvnwv"}],["path",{d:"M5 2h14",key:"pdyrp9"}],["path",{d:"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22",key:"1d314k"}],["path",{d:"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2",key:"1vvvr6"}]],bs=Q("hourglass",js);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const vs=[["path",{d:"m17 2 4 4-4 4",key:"nntrym"}],["path",{d:"M3 11v-1a4 4 0 0 1 4-4h14",key:"84bu3i"}],["path",{d:"m7 22-4-4 4-4",key:"1wqhfi"}],["path",{d:"M21 13v1a4 4 0 0 1-4 4H3",key:"1rx37r"}]],Se=Q("repeat",vs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ns=[["circle",{cx:"12",cy:"8",r:"5",key:"1hypcn"}],["path",{d:"M20 21a8 8 0 0 0-16 0",key:"rfgkzh"}]],ge=Q("user-round",Ns),Pe={novo:"Novo",qualificacao:"Em análise",proposta:"Proposta",reuniao:"Reunião",fechado:"Fechado",perdido:"Perdido"},fs={proposta:"Proposta",contrato:"Contrato",aviso:"Aviso"},ks={draft:"Rascunho",sent:"Enviado",accepted:"Aceito",rejected:"Recusado"},Ae={frio:"Frio",morno:"Morno",quente:"Quente",vip:"VIP"};function q(i){return Number(i||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}function ee(i){if(!i)return"—";const C=new Date(i);return Number.isNaN(C.getTime())?String(i):C.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"})}function ze(i){if(!i)return"—";const C=new Date(i);return Number.isNaN(C.getTime())?String(i):C.toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}function n(i){return String(i||"").replace(/\uFFFD+/g,"·").replace(/\s{2,}/g," ").trim()}function ys(i,C="executivo"){var I,F;const m=He(C),r=i.contact,l=r.dossier||{},$=((I=i.systemConfig)==null?void 0:I.systemName)||"ZapFlow OS",b=((F=i.systemConfig)==null?void 0:F.operatorName)||"Equipe Comercial",k=new Date().toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}),z=i.proposals.filter(c=>["draft","sent"].includes(c.status)).reduce((c,v)=>c+Number(v.amount||0),0),x=Array.isArray(l.checklist)?l.checklist:[],T=Array.isArray(l.tags)?l.tags:[],M=[["Nome / Razão Social",n(r.name)||"—"],["Empresa / Fantasia",n(l.company)||"—"],["CPF / CNPJ",n(r.doc)||"—"],["WhatsApp / Telefone",n(r.phone)||"—"],["E-mail",n(r.email)||"—"],["Cargo / Decisor",n(l.decisionMaker||l.role)||"—"],["Cidade / UF",[n(r.city),n(l.state)].filter(Boolean).join(" / ")||"—"],["Endereço / CEP",[n(l.address),n(l.cep)].filter(Boolean).join(" · ")||"—"],["Nicho / Segmento",n(l.segment||r.niche)||"—"],["CNAE / Atividade",n(l.cnae)||"—"],["Site / Instagram",[n(l.website),n(l.instagram)].filter(Boolean).join(" · ")||"—"],["Origem / Campanha",[i.channelLabel,n(r.origin_source),n(r.origin_campaign)].filter(Boolean).join(" · ")||"Direto"],["Preferência Pagamento",n(l.paymentPref)||"—"],["Orçamento Estimado",n(l.budget)||(Number(r.deal_value)>0?q(Number(r.deal_value)):"—")]],D=[{title:"1. Perfil & Fiscal",items:[r.doc?`Doc: ${n(r.doc)}`:"CPF/CNPJ não informado",r.city?`Local: ${n(r.city)}`:"Cidade não informada",r.email?`E-mail: ${n(r.email)}`:"E-mail não informado",l.cnae?`CNAE: ${n(l.cnae)}`:`Nicho: ${n(r.niche)||"Geral"}`]},{title:"2. Origem & Rastreamento",items:[`Canal: ${i.channelLabel}`,r.origin_source?`utm_source: ${n(r.origin_source)}`:"Sem utm_source",r.origin_medium?`utm_medium: ${n(r.origin_medium)}`:"Sem utm_medium",r.origin_campaign?`Campanha: ${n(r.origin_campaign)}`:`Entrada: ${ee(r.created_at)}`]},{title:"3. Dossiê IA & Dores",items:[l.pain?`Dor: ${n(l.pain)}`:"Dor principal não registrada",l.objections?`Objeção: ${n(l.objections)}`:"Sem objeções mapeadas",l.nextStep?`Próximo passo: ${n(l.nextStep)}`:"Definir próximo passo",i.recommendedProduct?`Produto sugerido: ${i.recommendedProduct.name}`:`Temperatura: ${Ae[l.temperature]||"Morno"}`]},{title:"4. Financeiro & Pedidos",items:[`Total gasto (LTV): ${q(i.revenue)}`,`Ticket médio: ${i.ticket>0?q(i.ticket):"—"}`,`Pedidos registrados: ${i.orders.length}`,`Negócio no funil: ${q(Number(r.deal_value||0))}`]},{title:"5. Documentos A4",items:[`Total de documentos: ${i.proposals.length}`,`Em aberto: ${q(z)}`,i.proposals[0]?`Último: ${n(i.proposals[0].title)}`:"Nenhuma proposta/contrato gerado",`Etapa atual: ${Pe[r.stage]||r.stage}`]},{title:"6. Relacionamento & Agenda",items:[`Mensagens trocadas: ${i.messages.length}`,`Reuniões: ${i.meetings.length}`,`Última interação: ${ee(r.last_message_at||r.created_at)}`,T.length?`Tags: ${T.map(c=>`#${c}`).join(" ")}`:"Sem tags cadastradas"]}],O=i.orders.length?i.orders.map(c=>`<tr>
            <td><strong>${h(n(c.item_name))}</strong></td>
            <td style="text-align:center;">${Number(c.quantity||1)}×</td>
            <td>${h(String(c.op_stage||"registrado"))}</td>
            <td>${ee(c.created_at)}</td>
            <td style="text-align:right;font-weight:700;">${q(Number(c.total_amount||0))}</td>
          </tr>`).join(""):'<tr><td colspan="5" style="text-align:center;opacity:0.65;padding:12px;">Nenhum pedido registrado para este cliente.</td></tr>',R=i.proposals.length?i.proposals.map(c=>`<tr>
            <td><strong>${h(fs[c.doc_type||"proposta"]||"Documento")}</strong></td>
            <td>${h(n(c.title))}</td>
            <td>${h(ks[c.status]||c.status)}</td>
            <td>${ee(c.created_at)}</td>
            <td style="text-align:right;font-weight:700;">${c.doc_type==="aviso"&&!c.amount?"Comunicado":q(Number(c.amount||0))}</td>
          </tr>`).join(""):'<tr><td colspan="5" style="text-align:center;opacity:0.65;padding:12px;">Nenhuma proposta, contrato ou aviso gerado ainda.</td></tr>',_=i.meetings.length?`<table class="a4-tbl">
        <thead><tr><th>Reunião</th><th>Data / Hora</th><th>Status</th><th>Link / Observação</th></tr></thead>
        <tbody>
          ${i.meetings.map(c=>`<tr>
                <td><strong>${h(n(c.title))}</strong></td>
                <td>${ze(c.scheduled_at)}</td>
                <td>${h(c.status||"agendada")}</td>
                <td>${h(n(c.meet_url||c.notes||"—"))}</td>
              </tr>`).join("")}
        </tbody>
      </table>`:'<p class="a4-empty">Nenhuma reunião agendada ou realizada.</p>',y=i.messages.slice(-10),L=y.length?`<div class="a4-msgs">
        ${y.map(c=>`<div class="a4-msg ${c.sender==="client"?"in":"out"}">
              <div class="a4-msg-meta">
                <strong>${h(c.sender==="client"?n(r.name):c.agent_name||b)}</strong>
                <span>${ze(c.created_at)}</span>
              </div>
              <div>${h(n(c.body).slice(0,320))}</div>
            </div>`).join("")}
      </div>`:'<p class="a4-empty">Nenhuma conversa registrada no histórico local.</p>',V=i.timeline.length?`<ol class="a4-tl">
        ${i.timeline.map(c=>`<li>
              <span class="a4-tl-date">${ee(c.at)}</span>
              <div><strong>${h(c.label)}</strong>${c.sub?` — <span>${h(n(c.sub))}</span>`:""}</div>
            </li>`).join("")}
      </ol>`:'<p class="a4-empty">Sem eventos na linha do tempo.</p>';return`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Dossiê 360° — ${h(n(r.name))}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
  <style>
    @page { size: A4; margin: 14mm 14mm 16mm 14mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: ${m.fontFamily};
      color: ${m.textColor};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 24px;
      background: #0f172a;
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      font-size: 13px;
    }
    .print-toolbar button {
      background: #ffffff;
      color: #0f172a;
      border: none;
      border-radius: 999px;
      padding: 7px 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .guia-themed-sheet {
      position: relative;
      width: 210mm;
      margin: 20px auto 40px;
      padding: 16mm 15mm 18mm;
      background: ${m.pageBg};
      box-shadow: 0 10px 36px rgba(15, 23, 42, 0.16);
      font-size: 9.5pt;
      line-height: 1.46;
    }
    ${Ue(m)}
    .a4-top-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid ${m.cardBorder};
      padding-bottom: 6px;
      margin-bottom: 14px;
      font-size: 8pt;
      opacity: 0.78;
    }
    .a4-banner-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .a4-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .a4-pill {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 7.5pt;
      font-weight: 700;
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
    }
    .a4-kpi-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin: 0 0 16px;
    }
    .a4-mindmap {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 9px;
      margin: 8px 0 16px;
      break-inside: avoid;
    }
    .a4-mm-card {
      background: ${m.cardBg};
      border: 1px solid ${m.cardBorder};
      border-top: 3px solid ${m.accentColor};
      border-radius: 8px;
      padding: 9px 11px;
      break-inside: avoid;
    }
    .a4-mm-card h4 {
      margin: 0 0 6px;
      font-size: 8.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${m.textColor};
    }
    .a4-mm-card ul {
      margin: 0;
      padding-left: 14px;
      font-size: 8.3pt;
    }
    .a4-mm-card li {
      margin-bottom: 3px;
    }
    .a4-profile-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px 14px;
      margin: 8px 0 14px;
      break-inside: avoid;
    }
    .a4-pf-row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px solid ${m.cardBorder};
      font-size: 8.6pt;
    }
    .a4-pf-row span { opacity: 0.7; }
    .a4-pf-row strong { text-align: right; max-width: 62%; word-break: break-word; }
    .a4-tbl {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 14px;
      font-size: 8.5pt;
    }
    .a4-tbl th {
      text-align: left;
      padding: 6px 8px;
      background: ${m.cardBg};
      border-bottom: 2px solid ${m.accentColor};
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .a4-tbl td {
      padding: 6px 8px;
      border-bottom: 1px solid ${m.cardBorder};
      vertical-align: top;
    }
    .a4-msgs {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 8px 0 14px;
    }
    .a4-msg {
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid ${m.cardBorder};
      background: ${m.cardBg};
      font-size: 8.5pt;
      break-inside: avoid;
    }
    .a4-msg.in { border-left: 3px solid ${m.accentColor}; }
    .a4-msg-meta {
      display: flex;
      justify-content: space-between;
      font-size: 7.5pt;
      opacity: 0.72;
      margin-bottom: 3px;
    }
    .a4-tl {
      margin: 8px 0 14px;
      padding-left: 0;
      list-style: none;
    }
    .a4-tl li {
      display: grid;
      grid-template-columns: 74px 1fr;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px dashed ${m.cardBorder};
      font-size: 8.5pt;
    }
    .a4-tl-date { font-weight: 700; opacity: 0.72; }
    .a4-empty { font-size: 8.5pt; opacity: 0.65; margin: 4px 0 12px; }
    .a4-footer {
      margin-top: 20px;
      padding-top: 8px;
      border-top: 1px solid ${m.cardBorder};
      display: flex;
      justify-content: space-between;
      font-size: 7.8pt;
      opacity: 0.72;
    }
    .a4-section { break-inside: avoid; margin-bottom: 12px; }
    @media print {
      html, body { background: ${m.pageBg}; }
      .print-toolbar { display: none !important; }
      .guia-themed-sheet { margin: 0; padding: 0; width: 100%; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span><strong>${h($)}</strong> · Dossiê 360° & Mapa Mental — ${h(n(r.name))} (Tema: ${h(m.name)})</span>
    <button type="button" onclick="window.print()">Imprimir / Salvar PDF A4</button>
  </div>

  <main class="guia-themed-sheet">
    ${m.sideBarColor?'<div class="a4-sidebar-accent"></div>':""}
    <div class="a4-top-meta">
      <strong>${h($)} · DOSSIÊ COMPLETO DO CLIENTE (360°)</strong>
      <span>Emitido em ${h(k)} · Responsável: ${h(b)}</span>
    </div>

    <div class="a4-banner">
      <div class="a4-banner-row">
        <div>
          <div class="a4-banner-sub">FICHA EXECUTIVA & MAPA MENTAL · ID ${h(r.id.toUpperCase())}</div>
          <div class="a4-banner-title">${h(n(r.name))}</div>
          <div class="a4-badges">
            <span class="a4-pill">${h(i.statusLabel)}</span>
            <span class="a4-pill">Etapa: ${h(Pe[r.stage]||r.stage)}</span>
            <span class="a4-pill">Temperatura: ${h(Ae[l.temperature]||"Morno")}</span>
            <span class="a4-pill">Origem: ${h(i.channelLabel)}</span>
          </div>
        </div>
        <div style="text-align:right;font-size:8.5pt;opacity:0.9;">
          <div><strong>${h(n(r.phone))}</strong></div>
          <div>${h(n(r.email)||"Sem e-mail")}</div>
          <div>${h(n(r.city)||"Cidade não informada")}</div>
        </div>
      </div>
    </div>

    <div class="a4-kpi-4">
      <div class="a4-meta-card"><span>Total gasto (LTV)</span><strong>${q(i.revenue)}</strong></div>
      <div class="a4-meta-card"><span>Em aberto / Pipeline</span><strong>${q(z||Number(r.deal_value||0))}</strong></div>
      <div class="a4-meta-card"><span>Pedidos / Ticket</span><strong>${i.orders.length} · ${i.ticket>0?q(i.ticket):"—"}</strong></div>
      <div class="a4-meta-card"><span>Docs / Interações</span><strong>${i.proposals.length} docs · ${i.messages.length} msgs</strong></div>
    </div>

    <h3>Mapa Mental do Cliente (6 Pilares)</h3>
    <div class="a4-mindmap">
      ${D.map(c=>`<div class="a4-mm-card">
            <h4>${h(c.title)}</h4>
            <ul>${c.items.map(v=>`<li>${h(v)}</li>`).join("")}</ul>
          </div>`).join("")}
    </div>

    <div class="a4-section">
      <h3>Dados Completos & Qualificação</h3>
      <div class="a4-profile-grid">
        ${M.map(([c,v])=>`<div class="a4-pf-row"><span>${h(c)}</span><strong>${h(v)}</strong></div>`).join("")}
      </div>
    </div>

    <div class="a4-section">
      <h3>Diagnóstico Comercial, Dossiê IA & Anotações</h3>
      <div class="a4-callout">
        <p style="margin:0 0 6px;"><strong>Resumo:</strong> ${h(n(l.summary)||"Sem resumo registrado.")}</p>
        <p style="margin:0 0 6px;"><strong>Dor / Necessidade:</strong> ${h(n(l.pain)||"Não mapeada.")}</p>
        <p style="margin:0 0 6px;"><strong>Objeções:</strong> ${h(n(l.objections)||"Nenhuma objeção registrada.")}</p>
        <p style="margin:0 0 6px;"><strong>Próximo Passo:</strong> ${h(n(l.nextStep)||"Definir próximo contato.")}</p>
        ${r.notes?`<p style="margin:6px 0 0;padding-top:6px;border-top:1px solid ${m.cardBorder};"><strong>Anotações Internas:</strong> ${h(n(r.notes))}</p>`:""}
      </div>
      ${x.length?`<ul style="margin:6px 0 0 18px;font-size:8.6pt;">${x.map(c=>`<li>${c.done?"☑":"☐"} ${h(n(c.text))}</li>`).join("")}</ul>`:""}
    </div>

    <div class="a4-section">
      <h3>Pedidos & Histórico Financeiro (${i.orders.length})</h3>
      <table class="a4-tbl">
        <thead><tr><th>Item / Serviço</th><th style="text-align:center;">Qtd</th><th>Etapa</th><th>Data</th><th style="text-align:right;">Total</th></tr></thead>
        <tbody>${O}</tbody>
      </table>
    </div>

    <div class="a4-section">
      <h3>Propostas, Contratos e Avisos (${i.proposals.length})</h3>
      <table class="a4-tbl">
        <thead><tr><th>Tipo</th><th>Título</th><th>Status</th><th>Data</th><th style="text-align:right;">Valor</th></tr></thead>
        <tbody>${R}</tbody>
      </table>
    </div>

    <div class="a4-section">
      <h3>Reuniões Agendadas & Realizadas (${i.meetings.length})</h3>
      ${_}
    </div>

    <div class="a4-section">
      <h3>Últimas Conversas no WhatsApp (${y.length} de ${i.messages.length})</h3>
      ${L}
    </div>

    <div class="a4-section">
      <h3>Linha do Tempo do Relacionamento</h3>
      ${V}
    </div>

    <div class="a4-footer">
      <span>${h($)} · Documento Confidencial de CRM</span>
      <span>Cliente: ${h(n(r.name))} · Emitido em ${h(k)}</span>
    </div>
  </main>
  <script>window.addEventListener('load', () => { setTimeout(() => window.print(), 260); });<\/script>
</body>
</html>`}function Cs(i,C="executivo"){const m=ys(i,C);return Ve(m)}const pe=[{id:"novo",label:"Novo"},{id:"qualificacao",label:"Em análise"},{id:"proposta",label:"Proposta"},{id:"reuniao",label:"Reunião"},{id:"fechado",label:"Fechado"},{id:"perdido",label:"Perdido"}],$s=[{id:"frio",label:"Frio"},{id:"morno",label:"Morno"},{id:"quente",label:"Quente"},{id:"vip",label:"VIP"}],_s=[{label:"Indicação",source:"indicacao",medium:"referral"},{label:"Instagram",source:"instagram",medium:"social"},{label:"Google",source:"google",medium:"organic"},{label:"Site",source:"site",medium:"site"},{label:"Loja física",source:"loja-fisica",medium:"offline"}],Ee={proposta:"Proposta",contrato:"Contrato",aviso:"Aviso"},Te={draft:"Rascunho",sent:"Enviado",accepted:"Aceito",rejected:"Recusado"};function ws({contact:i,orders:C,revenue:m,ticket:r,status:l,statusLabel:$,statusTone:b,channel:k,data:z,onBack:x,reload:T,toast:M,openChat:D,newOrderFor:O,openProposals:R}){var Ne,fe;const[_,y]=j.useState("mapa"),[L,V]=j.useState(!1),[I,F]=j.useState(!1),[c,v]=j.useState(!1),[S,te]=j.useState(""),[Y,X]=j.useState(i),[P,t]=j.useState(C),[p,w]=j.useState(()=>(z.proposals||[]).filter(s=>s.contact_id===i.id)),[u,B]=j.useState(()=>(z.meetings||[]).filter(s=>s.contact_id===i.id)),[A,Z]=j.useState([]),[ie,Re]=j.useState(null),[Le,Be]=j.useState({}),je=j.useCallback(async()=>{try{const g=await(await fetch(`/api/customers/${i.id}/360`)).json();g.ok&&g.contact&&(X(g.contact),t(g.orders||[]),w(g.proposals||[]),B(g.meetings||[]),Z(g.messages||[]),Re(g.recommendedProduct||null),Be(g.systemConfig||{}))}catch{}},[i.id]);j.useEffect(()=>{X(i),t(C),je()},[i.id,je]);const a=Y,d=a.dossier||{},K=Array.isArray(d.checklist)?d.checklist:[],G=Array.isArray(d.tags)?d.tags:[],[o,f]=j.useState({name:a.name||"",company:d.company||"",phone:a.phone||"",email:a.email||"",doc:a.doc||"",role:d.role||"",decisionMaker:d.decisionMaker||"",city:a.city||"",state:d.state||"",address:d.address||"",cep:d.cep||"",niche:a.niche||"",segment:d.segment||"",cnae:d.cnae||"",website:d.website||"",instagram:d.instagram||"",stage:a.stage||"novo",deal_value:String(a.deal_value||0),temperature:d.temperature||"morno",budget:d.budget||"",paymentPref:d.paymentPref||"",origin_source:a.origin_source||"",origin_medium:a.origin_medium||"",origin_campaign:a.origin_campaign||"",pain:d.pain||"",summary:d.summary||"",objections:d.objections||"",nextStep:d.nextStep||"",tags:G.join(", "),notes:n(a.notes)});j.useEffect(()=>{const s=a.dossier||{};f({name:a.name||"",company:s.company||"",phone:a.phone||"",email:a.email||"",doc:a.doc||"",role:s.role||"",decisionMaker:s.decisionMaker||"",city:a.city||"",state:s.state||"",address:s.address||"",cep:s.cep||"",niche:a.niche||"",segment:s.segment||"",cnae:s.cnae||"",website:s.website||"",instagram:s.instagram||"",stage:a.stage||"novo",deal_value:String(a.deal_value||0),temperature:s.temperature||"morno",budget:s.budget||"",paymentPref:s.paymentPref||"",origin_source:a.origin_source||"",origin_medium:a.origin_medium||"",origin_campaign:a.origin_campaign||"",pain:s.pain||"",summary:s.summary||"",objections:s.objections||"",nextStep:s.nextStep||"",tags:(Array.isArray(s.tags)?s.tags:[]).join(", "),notes:n(a.notes)})},[a]);const W=async(s,g)=>{F(!0);try{const N=await fetch(`/api/customers/${a.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(s)}),U=await N.json();return N.ok?(X(U),M(g),await T(),!0):(M(U.error||"Não foi possível salvar."),!1)}finally{F(!1)}},be=j.useMemo(()=>p.filter(s=>["draft","sent"].includes(s.status)).reduce((s,g)=>s+Number(g.amount||0),0),[p]),ve=j.useMemo(()=>{var g;const s=[];a.origin_at&&s.push({at:a.origin_at,label:`Origem: ${J[k].label}`,sub:a.origin_campaign||a.origin_ref||""}),s.push({at:a.created_at,label:"Entrou na base do CRM",sub:a.niche?`Nicho: ${a.niche}`:""});for(const N of P)s.push({at:N.created_at,label:`Pedido · ${N.item_name}`,sub:`${N.quantity}× · ${E(N.total_amount)}`});for(const N of p)s.push({at:N.created_at,label:`${Ee[N.doc_type||"proposta"]||"Documento"} · ${N.title}`,sub:`${Te[N.status]||N.status}${N.amount?` · ${E(N.amount)}`:""}`});for(const N of u)s.push({at:N.scheduled_at,label:`Reunião · ${N.title}`,sub:N.status||"agendada"});return a.last_message_at&&s.push({at:a.last_message_at,label:"Última conversa no WhatsApp",sub:`Etapa atual: ${((g=pe.find(N=>N.id===a.stage))==null?void 0:g.label)||a.stage}`}),s.sort((N,U)=>String(U.at).localeCompare(String(N.at)))},[a,k,P,p,u]),Ie=(s="executivo")=>{v(!1);const g={contact:a,orders:P,proposals:p,meetings:u,messages:A,recommendedProduct:ie,systemConfig:Le,revenue:m,ticket:r,statusLabel:$,channelLabel:J[k].label,timeline:ve};Cs(g,s)||M("Permita pop-ups para abrir a impressão do Dossiê A4.")},Fe=async s=>{s.preventDefault();const g=S.trim();if(!g)return;const N=[...K,{text:g,done:!1}];te(""),await W({checklist:N},"Ação adicionada ao cliente.")},Oe=async s=>{const g=K.map((N,U)=>U===s?{...N,done:!N.done}:N);await W({checklist:g},"Checklist atualizado.")},qe=async s=>{const g=K.filter((N,U)=>U!==s);await W({checklist:g},"Item removido.")};return e.jsxs("div",{className:"miolo cli360",children:[e.jsxs("header",{className:"cli360-header",children:[e.jsxs("div",{className:"cli360-header-top",children:[e.jsxs("button",{type:"button",className:"cli360-back-btn",onClick:x,children:[e.jsx(We,{size:15})," Voltar para Clientes"]}),e.jsxs("div",{className:"cli360-status-controls",children:[e.jsxs("span",{className:`cli-status tom-${b}`,children:[e.jsx("i",{}),$]}),e.jsx("select",{className:"cli360-pill-select","aria-label":"Etapa no funil",value:a.stage||"novo",disabled:I,onChange:s=>W({stage:s.target.value},"Etapa atualizada."),children:pe.map(s=>e.jsxs("option",{value:s.id,children:["Etapa: ",s.label]},s.id))}),e.jsx("select",{className:"cli360-pill-select","aria-label":"Temperatura do lead",value:d.temperature||"morno",disabled:I,onChange:s=>W({temperature:s.target.value},"Temperatura atualizada."),children:$s.map(s=>e.jsxs("option",{value:s.id,children:["Temp: ",s.label]},s.id))})]})]}),e.jsxs("div",{className:"cli360-header-main",children:[e.jsxs("div",{className:"cli360-identity",children:[e.jsx("span",{className:`trk-avatar xl st-${l}`,children:ae(a.name)}),e.jsxs("div",{className:"cli360-title",children:[e.jsx("h2",{children:H(a.name)}),e.jsxs("p",{children:[e.jsx("span",{className:"mono",children:oe(a.phone)}),a.email&&e.jsxs("span",{children:[" · ",a.email]}),a.city&&e.jsxs("span",{children:[" · ",a.city,d.state?`/${d.state}`:""]}),a.doc&&e.jsxs("span",{className:"mono",children:[" · ",a.doc]})]})]})]}),e.jsxs("div",{className:"cli360-actions",children:[e.jsxs("div",{className:"cli360-print-wrap",children:[e.jsxs("button",{type:"button",className:"btn","aria-expanded":c,onClick:()=>v(s=>!s),children:[e.jsx(Ge,{size:14})," Imprimir PDF"]}),c&&e.jsxs("div",{className:"cli360-print-menu",role:"menu",children:[e.jsx("div",{className:"cli360-print-menu-head",children:"Escolha o tema do Dossiê A4"}),Je.map(s=>e.jsxs("button",{type:"button",role:"menuitem",className:"cli360-print-opt",onClick:()=>Ie(s.id),children:[e.jsx("span",{className:"cli360-print-swatch",style:{background:s.swatchHeader,borderBottomColor:s.swatchAccent}}),e.jsxs("div",{children:[e.jsx("strong",{children:s.name}),e.jsx("span",{children:s.tagline})]})]},s.id))]})]}),e.jsxs("button",{type:"button",className:"btn",onClick:()=>O(a.name),children:[e.jsx(de,{size:14})," Novo pedido"]}),R&&e.jsxs("button",{type:"button",className:"btn",onClick:R,children:[e.jsx(ne,{size:14})," Proposta A4"]}),e.jsxs("button",{type:"button",className:"btn btn-acao",onClick:()=>D(a.id),children:[e.jsx(le,{size:14})," Conversa"]})]})]})]}),e.jsxs("div",{className:"cli360-nav",children:[e.jsxs("div",{className:"segmentado",role:"tablist","aria-label":"Visões do cliente",children:[e.jsxs("button",{type:"button",role:"tab","aria-selected":_==="mapa",className:_==="mapa"?"active":"",onClick:()=>y("mapa"),children:[e.jsx(ns,{size:14})," Mapa Mental 360°"]}),e.jsxs("button",{type:"button",role:"tab","aria-selected":_==="dados",className:_==="dados"?"active":"",onClick:()=>y("dados"),children:[e.jsx(ge,{size:14})," Ficha Completa"]}),e.jsxs("button",{type:"button",role:"tab","aria-selected":_==="negocios",className:_==="negocios"?"active":"",onClick:()=>y("negocios"),children:[e.jsx(ne,{size:14})," Pedidos & Documentos (",P.length+p.length,")"]}),e.jsxs("button",{type:"button",role:"tab","aria-selected":_==="interacoes",className:_==="interacoes"?"active":"",onClick:()=>y("interacoes"),children:[e.jsx(le,{size:14})," Conversas & Agenda (",A.length+u.length,")"]})]}),e.jsxs("div",{className:"cli360-tags-inline",children:[G.slice(0,6).map(s=>e.jsxs("span",{className:"cli-tag",children:["#",s]},s)),e.jsxs("a",{className:"btn btn-quieto",href:`https://wa.me/${a.phone}`,target:"_blank",rel:"noreferrer",children:[e.jsx(ls,{size:13})," WhatsApp Web ",e.jsx(_e,{size:12})]})]})]}),_==="mapa"&&e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"bento-grid-4",children:[e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Total gasto (LTV)"}),e.jsx("div",{className:"bento-sub",children:"Receita realizada"})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(ke,{size:16})})]}),e.jsx("div",{className:"bento-big",children:m>0?E(m):"R$ 0,00"}),e.jsxs("div",{className:"bento-meta-row",children:[e.jsx("span",{className:"bento-meta-k",children:"Ticket médio"}),e.jsx("span",{className:"bento-meta-v mono",children:r>0?E(r):"—"})]})]}),e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Pipeline / Negócio"}),e.jsx("div",{className:"bento-sub",children:"Propostas e valor potencial"})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(ts,{size:16})})]}),e.jsx("div",{className:"bento-big",children:E(be||Number(a.deal_value||0))}),e.jsxs("div",{className:"bento-meta-row",children:[e.jsx("span",{className:"bento-meta-k",children:"Propostas / Contratos"}),e.jsxs("span",{className:"bento-meta-v mono",children:[p.length," docs"]})]})]}),e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Pedidos & Reuniões"}),e.jsx("div",{className:"bento-sub",children:"Histórico operacional"})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(de,{size:16})})]}),e.jsxs("div",{className:"bento-big",children:[P.length," ",e.jsx("span",{className:"proposal-big-unit",children:"pedidos"})]}),e.jsxs("div",{className:"bento-meta-row",children:[e.jsx("span",{className:"bento-meta-k",children:"Reuniões agendadas"}),e.jsx("span",{className:"bento-meta-v mono",children:u.length})]})]}),e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Relacionamento"}),e.jsxs("div",{className:"bento-sub",children:["Na base há ",ce(a.created_at)]})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(le,{size:16})})]}),e.jsxs("div",{className:"bento-big",children:[A.length," ",e.jsx("span",{className:"proposal-big-unit",children:"msgs"})]}),e.jsxs("div",{className:"bento-meta-row",children:[e.jsx("span",{className:"bento-meta-k",children:"Última interação"}),e.jsx("span",{className:"bento-meta-v",children:ce(a.last_message_at||a.created_at)})]})]})]}),e.jsxs("section",{className:"cli360-mindmap-card",children:[e.jsxs("div",{className:"cli360-section-head",children:[e.jsxs("div",{children:[e.jsx("h3",{children:"Mapa Mental do Cliente"}),e.jsx("p",{children:"Visão completa de todos os pilares do lead em uma folha só. Clique em qualquer ramo para aprofundar ou editar."})]}),e.jsxs("button",{type:"button",className:"btn",onClick:()=>{y("dados"),V(!0)},children:[e.jsx(ye,{size:13})," Editar ficha"]})]}),e.jsxs("div",{className:"cli360-mindmap",children:[e.jsxs("div",{className:"mm-col",children:[e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>y("dados"),children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(Qe,{size:15})," ",e.jsx("strong",{children:"1. Perfil & Dados Fiscais"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Doc:"})," ",e.jsx("b",{className:"mono",children:a.doc||"Não informado"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Local:"})," ",e.jsx("b",{children:a.city?`${a.city}${d.state?`/${d.state}`:""}`:"Não informado"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"E-mail:"})," ",e.jsx("b",{children:a.email||"Não informado"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Nicho / CNAE:"})," ",e.jsx("b",{children:n(d.cnae||d.segment||a.niche)||"Geral"})]})]})]}),e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>y("dados"),children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(rs,{size:15})," ",e.jsx("strong",{children:"2. Origem & Rastreamento"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Canal:"})," ",e.jsx("b",{children:J[k].label})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Fonte:"})," ",e.jsx("b",{className:"mono",children:a.origin_source||"direto"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Mídia:"})," ",e.jsx("b",{className:"mono",children:a.origin_medium||"—"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Campanha:"})," ",e.jsx("b",{children:a.origin_campaign||a.origin_ref||"Sem campanha"})]})]})]}),e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>{y("dados"),V(!0)},children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(xe,{size:15})," ",e.jsx("strong",{children:"3. Dossiê IA & Dores"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Dor:"})," ",e.jsx("b",{children:n(d.pain)||"Mapear dor principal"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Objeção:"})," ",e.jsx("b",{children:n(d.objections)||"Nenhuma registrada"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Próximo passo:"})," ",e.jsx("b",{children:n(d.nextStep)||"Definir próximo contato"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Produto ideal:"})," ",e.jsx("b",{children:(ie==null?void 0:ie.name)||"Sob medida"})]})]})]})]}),e.jsx("div",{className:"mm-center",children:e.jsxs("div",{className:"mm-hub",children:[e.jsx("span",{className:`trk-avatar xl st-${l}`,children:ae(a.name)}),e.jsx("strong",{children:H(a.name)}),e.jsx("span",{className:"mono mm-hub-phone",children:oe(a.phone)}),e.jsxs("div",{className:"mm-hub-pills",children:[e.jsx("span",{children:$}),e.jsx("span",{children:((Ne=pe.find(s=>s.id===a.stage))==null?void 0:Ne.label)||a.stage})]}),e.jsxs("div",{className:"mm-hub-ltv",children:[e.jsx("small",{children:m>0?"Faturado (pedidos)":"Em negociação"}),e.jsx("b",{className:"mono",children:m>0?E(m):E(Number(a.deal_value||0))})]})]})}),e.jsxs("div",{className:"mm-col",children:[e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>y("negocios"),children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(ke,{size:15})," ",e.jsx("strong",{children:"4. Financeiro & Pedidos"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Total gasto:"})," ",e.jsx("b",{className:"mono",children:E(m)})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Pedidos:"})," ",e.jsx("b",{className:"mono",children:P.length})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Ticket médio:"})," ",e.jsx("b",{className:"mono",children:r>0?E(r):"—"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Pagamento:"})," ",e.jsx("b",{children:d.paymentPref||"Pix / padrão"})]})]})]}),e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>y("negocios"),children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(ne,{size:15})," ",e.jsx("strong",{children:"5. Propostas, Contratos & Avisos"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Documentos A4:"})," ",e.jsx("b",{className:"mono",children:p.length})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Em aberto:"})," ",e.jsx("b",{className:"mono",children:E(be)})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Último doc:"})," ",e.jsx("b",{children:((fe=p[0])==null?void 0:fe.title)||"Nenhum gerado"})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Orçamento:"})," ",e.jsx("b",{children:d.budget||(Number(a.deal_value)>0?E(Number(a.deal_value)):"—")})]})]})]}),e.jsxs("button",{type:"button",className:"mm-node",onClick:()=>y("interacoes"),children:[e.jsxs("div",{className:"mm-node-head",children:[e.jsx(Ce,{size:15})," ",e.jsx("strong",{children:"6. Conversas & Agenda"})]}),e.jsxs("ul",{children:[e.jsxs("li",{children:[e.jsx("span",{children:"Mensagens:"})," ",e.jsx("b",{className:"mono",children:A.length})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Reuniões:"})," ",e.jsx("b",{className:"mono",children:u.length})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Última msg:"})," ",e.jsx("b",{children:ce(a.last_message_at||a.created_at)})]}),e.jsxs("li",{children:[e.jsx("span",{children:"Tags:"})," ",e.jsx("b",{children:G.length?G.slice(0,3).map(s=>`#${s}`).join(" "):"Sem tags"})]})]})]})]})]})]}),e.jsxs("div",{className:"cli360-split-2",children:[e.jsxs("section",{className:"trk-panel",children:[e.jsx("div",{className:"cli360-section-head",children:e.jsxs("div",{children:[e.jsx("h3",{children:"Linha do Tempo Unificada"}),e.jsx("p",{children:"Origem, pedidos, propostas, reuniões e interações em ordem cronológica."})]})}),e.jsx("ol",{className:"cli-d-timeline",children:ve.map((s,g)=>e.jsxs("li",{children:[e.jsx("i",{}),e.jsxs("div",{children:[e.jsx("strong",{children:s.label}),s.sub&&e.jsx("span",{children:n(s.sub)})]}),e.jsxs("time",{className:"mono",children:[e.jsx(ps,{size:11})," ",new Date(s.at).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","")]})]},g))})]}),e.jsxs("section",{className:"trk-panel",children:[e.jsx("div",{className:"cli360-section-head",children:e.jsxs("div",{children:[e.jsx("h3",{children:"Checklist & Notas do Cliente"}),e.jsx("p",{children:"Ações pendentes e resumo comercial rápido."})]})}),a.notes&&e.jsxs("div",{className:"cli360-note-box",children:[e.jsx("strong",{children:"Resumo / Anotações"}),e.jsx("p",{children:n(a.notes)})]}),e.jsxs("form",{className:"cli360-task-form",onSubmit:Fe,children:[e.jsx("input",{className:"input",value:S,onChange:s=>te(s.target.value),placeholder:"Adicionar próxima ação (ex.: enviar contrato, ligar quinta)…"}),e.jsxs("button",{type:"submit",className:"btn",disabled:I||!S.trim(),children:[e.jsx(he,{size:14})," Adicionar"]})]}),K.length===0?e.jsx("p",{className:"cli-d-muted",children:"Nenhuma ação pendente registrada para este cliente."}):e.jsx("ul",{className:"cli360-checklist",children:K.map((s,g)=>e.jsxs("li",{className:s.done?"done":"",children:[e.jsxs("button",{type:"button",className:"cli360-check-btn",onClick:()=>Oe(g),children:[s.done?e.jsx(cs,{size:16}):e.jsx(us,{size:16}),e.jsx("span",{children:s.text})]}),e.jsx("button",{type:"button",className:"trk-icon-btn danger",onClick:()=>qe(g),title:"Remover",children:e.jsx(Ye,{size:13})})]},g))})]})]})]}),_==="dados"&&e.jsxs("section",{className:"trk-panel",children:[e.jsxs("div",{className:"cli360-section-head",children:[e.jsxs("div",{children:[e.jsx("h3",{children:"Ficha Completa & Qualificação"}),e.jsx("p",{children:"Todos os dados cadastrais, fiscais, endereço, redes, UTMs e dossiê comercial."})]}),L?e.jsxs("div",{style:{display:"flex",gap:8},children:[e.jsx("button",{type:"button",className:"btn",onClick:()=>V(!1),children:"Cancelar"}),e.jsx("button",{type:"button",className:"btn btn-acao",disabled:I,onClick:async()=>{await W({...o,deal_value:Number(o.deal_value||0),tags:o.tags.split(",").map(g=>g.trim()).filter(Boolean)},"Ficha completa salva.")&&V(!1)},children:I?"Salvando…":"Salvar alterações"})]}):e.jsxs("button",{type:"button",className:"btn btn-acao",onClick:()=>V(!0),children:[e.jsx(ye,{size:14})," Editar ficha completa"]})]}),L?e.jsxs("div",{className:"cli360-edit-grid",children:[e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Nome / Razão Social"}),e.jsx("input",{className:"input",value:o.name,onChange:s=>f({...o,name:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Empresa / Nome Fantasia"}),e.jsx("input",{className:"input",value:o.company,onChange:s=>f({...o,company:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"CPF / CNPJ"}),e.jsx("input",{className:"input mono",value:o.doc,onChange:s=>f({...o,doc:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"WhatsApp / Telefone"}),e.jsx("input",{className:"input mono",value:o.phone,onChange:s=>f({...o,phone:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"E-mail"}),e.jsx("input",{className:"input",value:o.email,onChange:s=>f({...o,email:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Cargo / Decisor"}),e.jsx("input",{className:"input",value:o.decisionMaker,onChange:s=>f({...o,decisionMaker:s.target.value}),placeholder:"Ex.: Sócio-diretor"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Cidade"}),e.jsx("input",{className:"input",value:o.city,onChange:s=>f({...o,city:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"UF / Estado"}),e.jsx("input",{className:"input",maxLength:2,value:o.state,onChange:s=>f({...o,state:s.target.value.toUpperCase()}),placeholder:"SP"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"CEP"}),e.jsx("input",{className:"input mono",value:o.cep,onChange:s=>f({...o,cep:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-2",children:[e.jsx("span",{children:"Endereço completo"}),e.jsx("input",{className:"input",value:o.address,onChange:s=>f({...o,address:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Nicho / Segmento"}),e.jsx("input",{className:"input",value:o.segment||o.niche,onChange:s=>f({...o,segment:s.target.value,niche:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"CNAE / Atividade"}),e.jsx("input",{className:"input",value:o.cnae,onChange:s=>f({...o,cnae:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Website"}),e.jsx("input",{className:"input",value:o.website,onChange:s=>f({...o,website:s.target.value}),placeholder:"https://…"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Instagram / Social"}),e.jsx("input",{className:"input",value:o.instagram,onChange:s=>f({...o,instagram:s.target.value}),placeholder:"@empresa"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Valor do negócio (R$)"}),e.jsx("input",{className:"input mono",type:"number",min:"0",step:"0.01",value:o.deal_value,onChange:s=>f({...o,deal_value:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Orçamento estimado"}),e.jsx("input",{className:"input",value:o.budget,onChange:s=>f({...o,budget:s.target.value}),placeholder:"Ex.: R$ 3.000/mês"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Preferência de pagamento"}),e.jsx("input",{className:"input",value:o.paymentPref,onChange:s=>f({...o,paymentPref:s.target.value}),placeholder:"Pix, Cartão, Boleto…"})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"utm_source"}),e.jsx("input",{className:"input mono",value:o.origin_source,onChange:s=>f({...o,origin_source:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"utm_medium"}),e.jsx("input",{className:"input mono",value:o.origin_medium,onChange:s=>f({...o,origin_medium:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Campanha"}),e.jsx("input",{className:"input",value:o.origin_campaign,onChange:s=>f({...o,origin_campaign:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-3",children:[e.jsx("span",{children:"Tags (separadas por vírgula)"}),e.jsx("input",{className:"input",value:o.tags,onChange:s=>f({...o,tags:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-3",children:[e.jsx("span",{children:"Dor / Necessidade principal"}),e.jsx("textarea",{className:"textarea",rows:2,value:o.pain,onChange:s=>f({...o,pain:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-3",children:[e.jsx("span",{children:"Resumo do dossiê"}),e.jsx("textarea",{className:"textarea",rows:2,value:o.summary,onChange:s=>f({...o,summary:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-2",children:[e.jsx("span",{children:"Objeções mapeadas"}),e.jsx("input",{className:"input",value:o.objections,onChange:s=>f({...o,objections:s.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Próximo passo"}),e.jsx("input",{className:"input",value:o.nextStep,onChange:s=>f({...o,nextStep:s.target.value})})]}),e.jsxs("label",{className:"trk-field span-3",children:[e.jsx("span",{children:"Anotações internas"}),e.jsx("textarea",{className:"textarea",rows:3,value:o.notes,onChange:s=>f({...o,notes:s.target.value})})]})]}):e.jsxs("div",{className:"cli360-info-grid",children:[e.jsxs("div",{className:"cli360-info-card",children:[e.jsxs("h4",{children:[e.jsx(ge,{size:14})," Identificação & Fiscal"]}),e.jsxs("dl",{children:[e.jsx("dt",{children:"Nome / Razão Social"}),e.jsx("dd",{children:H(a.name)}),e.jsx("dt",{children:"Empresa / Fantasia"}),e.jsx("dd",{children:d.company||"—"}),e.jsx("dt",{children:"CPF / CNPJ"}),e.jsx("dd",{className:"mono",children:a.doc||"—"}),e.jsx("dt",{children:"WhatsApp / Telefone"}),e.jsx("dd",{className:"mono",children:oe(a.phone)}),e.jsx("dt",{children:"E-mail"}),e.jsx("dd",{children:a.email||"—"}),e.jsx("dt",{children:"Cargo / Decisor"}),e.jsx("dd",{children:d.decisionMaker||d.role||"—"}),e.jsx("dt",{children:"Nicho / Segmento"}),e.jsx("dd",{children:d.segment||a.niche||"—"}),e.jsx("dt",{children:"CNAE / Atividade"}),e.jsx("dd",{children:n(d.cnae)||"—"})]})]}),e.jsxs("div",{className:"cli360-info-card",children:[e.jsxs("h4",{children:[e.jsx(os,{size:14})," Endereço & Presença Digital"]}),e.jsxs("dl",{children:[e.jsx("dt",{children:"Cidade / UF"}),e.jsx("dd",{children:[a.city,d.state].filter(Boolean).join(" / ")||"—"}),e.jsx("dt",{children:"Endereço"}),e.jsx("dd",{children:d.address||"—"}),e.jsx("dt",{children:"CEP"}),e.jsx("dd",{className:"mono",children:d.cep||"—"}),e.jsx("dt",{children:"Website"}),e.jsx("dd",{children:d.website||"—"}),e.jsx("dt",{children:"Instagram / Social"}),e.jsx("dd",{children:d.instagram||"—"}),e.jsx("dt",{children:"Tags"}),e.jsx("dd",{children:G.length?G.map(s=>`#${s}`).join(" "):"—"})]})]}),e.jsxs("div",{className:"cli360-info-card",children:[e.jsxs("h4",{children:[e.jsx(xe,{size:14})," Qualificação & Dossiê IA"]}),e.jsxs("dl",{children:[e.jsx("dt",{children:"Dor / Necessidade"}),e.jsx("dd",{children:n(d.pain)||"—"}),e.jsx("dt",{children:"Resumo Comercial"}),e.jsx("dd",{children:n(d.summary)||"—"}),e.jsx("dt",{children:"Objeções"}),e.jsx("dd",{children:n(d.objections)||"—"}),e.jsx("dt",{children:"Próximo Passo"}),e.jsx("dd",{children:n(d.nextStep)||"—"}),e.jsx("dt",{children:"Orçamento / Deal"}),e.jsx("dd",{className:"mono",children:d.budget||E(Number(a.deal_value||0))}),e.jsx("dt",{children:"Preferência Pagamento"}),e.jsx("dd",{children:d.paymentPref||"—"})]})]}),e.jsxs("div",{className:"cli360-info-card",children:[e.jsxs("h4",{children:[e.jsx(Xe,{size:14})," Origem & Rastreamento"]}),k!=="direct"?e.jsxs("div",{className:"cli-d-origin",style:{marginBottom:10},children:[e.jsx(Me,{channel:k,size:36}),e.jsxs("div",{children:[e.jsx("strong",{children:J[k].label}),e.jsx("span",{children:a.origin_campaign||"sem campanha"})]})]}):e.jsx("div",{className:"cli-chips",style:{marginBottom:10},children:_s.map(s=>e.jsx("button",{type:"button",className:"cli-chip",onClick:()=>W({origin_source:s.source,origin_medium:s.medium},"Origem registrada."),children:s.label},s.source))}),e.jsxs("dl",{children:[e.jsx("dt",{children:"utm_source"}),e.jsx("dd",{className:"mono",children:a.origin_source||"—"}),e.jsx("dt",{children:"utm_medium"}),e.jsx("dd",{className:"mono",children:a.origin_medium||"—"}),e.jsx("dt",{children:"utm_campaign"}),e.jsx("dd",{className:"mono",children:a.origin_campaign||"—"}),e.jsx("dt",{children:"Anotações"}),e.jsx("dd",{children:n(a.notes)||"—"})]})]})]})]}),_==="negocios"&&e.jsxs("div",{className:"cli360-split-2",children:[e.jsxs("section",{className:"trk-panel",children:[e.jsxs("div",{className:"cli360-section-head",children:[e.jsxs("div",{children:[e.jsxs("h3",{children:["Pedidos (",P.length,")"]}),e.jsx("p",{children:"Compras e serviços registrados para este cliente."})]}),e.jsxs("button",{type:"button",className:"btn",onClick:()=>O(a.name),children:[e.jsx(he,{size:14})," Novo pedido"]})]}),P.length===0?e.jsx("p",{className:"cli-d-muted",children:"Nenhum pedido registrado ainda."}):e.jsx("ul",{className:"cli-d-orders",children:P.map(s=>e.jsxs("li",{children:[e.jsx("span",{className:"cli-d-oico",children:e.jsx(de,{size:14})}),e.jsxs("div",{children:[e.jsx("strong",{children:s.item_name}),e.jsxs("span",{children:[s.quantity,"× · ",new Date(s.created_at).toLocaleDateString("pt-BR")," · ",s.op_stage||"registrado"]})]}),e.jsx("b",{className:"mono",children:E(s.total_amount)})]},s.id))})]}),e.jsxs("section",{className:"trk-panel",children:[e.jsxs("div",{className:"cli360-section-head",children:[e.jsxs("div",{children:[e.jsxs("h3",{children:["Propostas, Contratos & Avisos (",p.length,")"]}),e.jsx("p",{children:"Documentos A4 vinculados a este cliente."})]}),R&&e.jsxs("button",{type:"button",className:"btn",onClick:R,children:[e.jsx(is,{size:14})," Abrir Propostas"]})]}),p.length===0?e.jsx("p",{className:"cli-d-muted",children:"Nenhuma proposta, contrato ou aviso gerado ainda."}):e.jsx("ul",{className:"cli-d-orders",children:p.map(s=>e.jsxs("li",{children:[e.jsx("span",{className:"cli-d-oico",children:e.jsx(ne,{size:14})}),e.jsxs("div",{children:[e.jsx("strong",{children:s.title}),e.jsxs("span",{children:[Ee[s.doc_type||"proposta"]||"Documento"," · ",Te[s.status]||s.status," · ",new Date(s.created_at).toLocaleDateString("pt-BR")]})]}),e.jsx("b",{className:"mono",children:s.doc_type==="aviso"&&!s.amount?"Comunicado":E(s.amount)})]},s.id))})]})]}),_==="interacoes"&&e.jsxs("div",{className:"cli360-split-2",children:[e.jsxs("section",{className:"trk-panel",children:[e.jsxs("div",{className:"cli360-section-head",children:[e.jsxs("div",{children:[e.jsxs("h3",{children:["Últimas Conversas (",A.length,")"]}),e.jsx("p",{children:"Histórico recente do WhatsApp sincronizado."})]}),e.jsxs("button",{type:"button",className:"btn btn-acao",onClick:()=>D(a.id),children:[e.jsx(le,{size:14})," Abrir chat completo"]})]}),A.length===0?e.jsx("p",{className:"cli-d-muted",children:"Nenhuma mensagem registrada para este contato."}):e.jsx("div",{className:"cli360-msgs",children:A.slice(-15).map(s=>e.jsxs("div",{className:`cli360-msg ${s.sender==="client"?"in":"out"}`,children:[e.jsxs("div",{className:"cli360-msg-meta",children:[e.jsx("strong",{children:s.sender==="client"?H(a.name):s.agent_name||"Equipe"}),e.jsx("span",{className:"mono",children:new Date(s.created_at).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})})]}),e.jsx("p",{children:n(s.body)})]},s.id))})]}),e.jsxs("section",{className:"trk-panel",children:[e.jsx("div",{className:"cli360-section-head",children:e.jsxs("div",{children:[e.jsxs("h3",{children:["Reuniões (",u.length,")"]}),e.jsx("p",{children:"Agenda comercial e encontros registrados."})]})}),u.length===0?e.jsx("p",{className:"cli-d-muted",children:"Nenhuma reunião agendada para este cliente."}):e.jsx("ul",{className:"cli-d-orders",children:u.map(s=>e.jsxs("li",{children:[e.jsx("span",{className:"cli-d-oico",children:e.jsx(Ce,{size:14})}),e.jsxs("div",{children:[e.jsx("strong",{children:s.title}),e.jsxs("span",{children:[new Date(s.scheduled_at).toLocaleString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})," · ",s.status||"agendada"]})]}),s.meet_url&&e.jsxs("a",{className:"btn btn-quieto",href:s.meet_url,target:"_blank",rel:"noreferrer",children:["Entrar ",e.jsx(_e,{size:12})]})]},s.id))})]})]})]})}const se={lead:{label:"Lead",tone:"neutro"},cliente:{label:"Cliente",tone:"menta"},recorrente:{label:"Recorrente",tone:"azul"},risco:{label:"Em risco",tone:"coral"}},De=[{label:"Indicação",source:"indicacao",medium:"referral"},{label:"Instagram",source:"instagram",medium:"social"},{label:"Google",source:"google",medium:"organic"},{label:"Site",source:"site",medium:"site"},{label:"Loja física",source:"loja-fisica",medium:"offline"}],me=864e5;function Ss(i){var $;const C=new Map,m=new Map,r=(($=i.unifiedMetrics)==null?void 0:$.byContactFinancial)||{};for(const b of i.orders)b.op_stage!=="cancelado"&&(b.contact_id?(C.get(b.contact_id)||C.set(b.contact_id,[]).get(b.contact_id)).push(b):(m.get(b.customer_name.toLowerCase())||m.set(b.customer_name.toLowerCase(),[]).get(b.customer_name.toLowerCase())).push(b));const l=Date.now();return i.contacts.map(b=>{var _;const k=[...C.get(b.id)||[],...m.get(b.name.toLowerCase())||[]].sort((y,L)=>L.created_at.localeCompare(y.created_at)),z=r[b.id],x=k.reduce((y,L)=>y+(Number(L.total_amount)||0),0),T=z?z.billedBrl:x,M=k.length>0||((z==null?void 0:z.receivedBrl)||0)>0,D=[b.last_message_at,(_=k[0])==null?void 0:_.created_at,b.created_at].filter(Boolean).sort().pop();let O="lead";M&&(O=k.length>=2?"recorrente":"cliente"),M&&l-new Date(D).getTime()>30*me&&(O="risco");const R=k.length;return{c:b,orders:k,revenue:T,status:O,channel:as({source:b.origin_source,medium:b.origin_medium,gclid:b.origin_gclid}),lastActivity:D,ticket:R?T/R:0}})}function Is({data:i,reload:C,toast:m,openChat:r,newOrderFor:l,openProposals:$}){const[b,k]=j.useState("carteira"),[z,x]=j.useState("todos"),[T,M]=j.useState("todos"),[D,O]=j.useState("recentes"),[R,_]=j.useState(""),[y,L]=j.useState(null),[V,I]=j.useState(!1),[F,c]=j.useState(null),v=j.useMemo(()=>Ss(i),[i]),S=j.useMemo(()=>{const t=v.filter(A=>A.status!=="lead"),p=t.reduce((A,Z)=>A+Z.revenue,0),w=v.filter(A=>A.orders.length>=2).length,u=v.filter(A=>Date.now()-new Date(A.c.created_at).getTime()<=30*me).length,B=A=>v.filter(Z=>Z.status===A).length;return{total:v.length,buyers:t.length,revenue:p,ltv:t.length?p/t.length:0,recurring:w,new30:u,counts:{todos:v.length,lead:B("lead"),cliente:B("cliente"),recorrente:B("recorrente"),risco:B("risco")}}},[v]),te=j.useMemo(()=>{const t=new Map;for(const p of v)t.set(p.channel,(t.get(p.channel)||0)+1);return[...t.entries()].sort((p,w)=>w[1]-p[1])},[v]),Y=j.useMemo(()=>{const t=R.trim().toLowerCase();let p=v.filter(w=>{var u;return F&&!F.ids.has(w.c.id)||z!=="todos"&&w.status!==z||T!=="todos"&&w.channel!==T?!1:t?[w.c.name,w.c.phone,w.c.email,w.c.city,w.c.origin_campaign,...((u=w.c.dossier)==null?void 0:u.tags)||[]].some(B=>String(B||"").toLowerCase().includes(t)):!0});return p=p.sort((w,u)=>D==="ltv"?u.revenue-w.revenue:D==="nome"?H(w.c.name).localeCompare(H(u.c.name)):u.lastActivity.localeCompare(w.lastActivity)),p},[v,z,T,R,D,F]),X=j.useMemo(()=>{const t=v.filter(u=>u.revenue>0).sort((u,B)=>B.revenue-u.revenue),p=Math.max(1,Math.ceil(t.length*.2));return[{id:"vip",label:"VIP",desc:"Os 20% que mais compraram",Icon:we,tone:"sol",list:t.slice(0,p)},{id:"rec",label:"Recorrentes",desc:"Dois pedidos ou mais",Icon:Se,tone:"azul",list:v.filter(u=>u.orders.length>=2)},{id:"novos",label:"Novos",desc:"Entraram nos últimos 30 dias",Icon:xe,tone:"menta",list:v.filter(u=>Date.now()-new Date(u.c.created_at).getTime()<=30*me)},{id:"risco",label:"Em risco",desc:"Compraram e somem há 30+ dias",Icon:bs,tone:"coral",list:v.filter(u=>u.status==="risco")},{id:"sem",label:"Ainda sem compra",desc:"Leads com mais de 7 dias",Icon:ds,tone:"lilas",list:v.filter(u=>u.status==="lead"&&Date.now()-new Date(u.c.created_at).getTime()>7*me)},{id:"pago",label:"Vieram de anúncio",desc:"Origem Google Ads ou Meta Ads",Icon:de,tone:"neutro",list:v.filter(u=>u.channel==="google_ads"||u.channel==="meta_ads")}].map(u=>({...u,revenue:u.list.reduce((B,A)=>B+A.revenue,0)}))},[v]),P=y&&v.find(t=>t.c.id===y)||null;return P?e.jsx(ws,{contact:P.c,orders:P.orders,revenue:P.revenue,ticket:P.ticket,status:P.status,statusLabel:se[P.status].label,statusTone:se[P.status].tone,channel:P.channel,data:i,onBack:()=>L(null),reload:C,toast:m,openChat:r,newOrderFor:l,openProposals:$}):e.jsxs("div",{className:"miolo cli",children:[e.jsxs("div",{className:"trk-toolbar",children:[e.jsxs("div",{className:"segmentado",role:"tablist","aria-label":"Seções de clientes",children:[e.jsxs("button",{type:"button",className:b==="carteira"?"active":"",onClick:()=>k("carteira"),children:["Carteira (",v.length,")"]}),e.jsx("button",{type:"button",className:b==="segmentos"?"active":"",onClick:()=>k("segmentos"),children:"Segmentos"})]}),e.jsxs("div",{className:"trk-toolbar-right",children:[e.jsxs("label",{className:"cli-search",children:[e.jsx(Ze,{size:15}),e.jsx("input",{placeholder:"Nome, telefone, cidade, tag…",value:R,onChange:t=>_(t.target.value)}),R&&e.jsx("button",{type:"button","aria-label":"Limpar busca",onClick:()=>_(""),children:e.jsx(ue,{size:13})})]}),e.jsxs("a",{className:"btn",href:"/api/customers/export.csv",title:"Exportar planilha",children:[e.jsx(es,{size:14})," Exportar"]}),e.jsxs("button",{className:"btn btn-acao",type:"button",onClick:()=>I(!0),children:[e.jsx(he,{size:15})," Novo cliente"]})]})]}),e.jsxs("div",{className:"bento-grid-4",children:[e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Base de contatos"}),e.jsxs("div",{className:"bento-sub",children:["+",S.new30," nos últimos 30 dias"]})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(Ke,{size:16})})]}),e.jsx("div",{className:"bento-big",children:S.total}),e.jsxs("div",{className:"cli-stack",children:[v.slice(0,6).map(t=>e.jsx("span",{className:"trk-avatar sm",title:H(t.c.name),children:ae(t.c.name)},t.c.id)),v.length>6&&e.jsxs("span",{className:"trk-avatar sm more",children:["+",v.length-6]})]})]}),e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Clientes"}),e.jsx("div",{className:"bento-sub",children:"já compraram"})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(ge,{size:16})})]}),e.jsx("div",{className:"bento-big",children:S.buyers}),e.jsxs("div",{className:"trk-ratio",children:[e.jsx("div",{className:"trk-ratio-bar",children:e.jsx("span",{style:{width:`${re(S.buyers,S.total)}%`}})}),e.jsxs("span",{className:"mono",children:[re(S.buyers,S.total),"% da base"]})]})]}),e.jsxs("div",{className:"bento-card trk-kpi",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Recorrência"}),e.jsx("div",{className:"bento-sub",children:"clientes com 2+ pedidos"})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(Se,{size:16})})]}),e.jsxs("div",{className:"bento-big",children:[re(S.recurring,S.buyers),"%"]}),e.jsx("div",{className:"cli-dots","aria-hidden":"true",children:Array.from({length:10}).map((t,p)=>e.jsx("i",{className:p<Math.round(re(S.recurring,S.buyers)/10)?"on":""},p))})]}),e.jsxs("div",{className:"bento-card trk-kpi trk-kpi-ink",children:[e.jsxs("div",{className:"bento-head",children:[e.jsxs("div",{children:[e.jsx("div",{className:"bento-title",children:"Valor por cliente"}),e.jsxs("div",{className:"bento-sub",children:["receita da carteira ",E(S.revenue,!0)]})]}),e.jsx("span",{className:"trk-kpi-ico",children:e.jsx(we,{size:16})})]}),e.jsx("div",{className:"bento-big",children:E(S.ltv,!0)}),e.jsxs("div",{className:"trk-roas",children:[e.jsx("span",{children:"LTV médio"}),e.jsxs("strong",{className:"mono",children:[S.buyers," compradores"]})]})]})]}),b==="carteira"&&e.jsxs("section",{className:"trk-panel cli-panel",children:[e.jsxs("div",{className:"cli-filters",children:[e.jsx("div",{className:"cli-chips",children:["todos","cliente","recorrente","lead","risco"].map(t=>e.jsxs("button",{type:"button",className:`cli-chip ${z===t?"on":""}`,onClick:()=>x(t),children:[t==="todos"?"Todos":se[t].label,e.jsx("span",{className:"mono",children:S.counts[t]})]},t))}),e.jsxs("div",{className:"cli-filters-right",children:[e.jsxs("div",{className:"cli-origins",role:"group","aria-label":"Filtrar por origem",children:[e.jsx("button",{type:"button",className:`cli-origin ${T==="todos"?"on":""}`,onClick:()=>M("todos"),title:"Todas as origens",children:"Todas"}),te.map(([t,p])=>e.jsx("button",{type:"button",className:`cli-origin icon ${T===t?"on":""}`,onClick:()=>M(T===t?"todos":t),title:`${J[t].label} · ${p}`,"aria-label":`${J[t].label} · ${p}`,children:e.jsx(Me,{channel:t,size:24})},t))]}),e.jsxs("button",{className:"btn btn-quieto cli-sort",type:"button",onClick:()=>O(D==="recentes"?"ltv":D==="ltv"?"nome":"recentes"),title:"Alternar ordenação",children:[e.jsx(ms,{size:14})," ",D==="recentes"?"Mais recentes":D==="ltv"?"Maior valor":"A–Z"]})]})]}),F&&e.jsxs("div",{className:"cli-segment-on",children:["Segmento ",e.jsx("strong",{children:F.label})," · ",Y.length," contatos",e.jsx("button",{type:"button",onClick:()=>c(null),"aria-label":"Remover segmento",children:e.jsx(ue,{size:13})})]}),e.jsxs("div",{className:"cli-table",role:"table",children:[e.jsxs("div",{className:"cli-tr cli-th",role:"row",children:[e.jsx("span",{children:"Cliente"}),e.jsx("span",{children:"Origem"}),e.jsx("span",{children:"Situação"}),e.jsx("span",{className:"r",children:"Pedidos"}),e.jsx("span",{className:"r",children:"Valor gasto"}),e.jsx("span",{className:"r",children:"Última interação"}),e.jsx("span",{})]}),Y.length===0&&e.jsx("div",{className:"trk-empty-line",children:"Nenhum contato com esses filtros."}),Y.map(t=>e.jsxs("button",{type:"button",className:`cli-tr ${y===t.c.id?"sel":""}`,role:"row",onClick:()=>L(t.c.id),children:[e.jsxs("span",{className:"cli-who",children:[e.jsx("span",{className:`trk-avatar st-${t.status}`,children:ae(t.c.name)}),e.jsxs("span",{children:[e.jsx("strong",{children:H(t.c.name)}),e.jsxs("em",{className:"mono",children:[oe(t.c.phone),t.c.city?` · ${t.c.city}`:""]})]})]}),e.jsxs("span",{className:"cli-origin-cell",children:[e.jsx(ss,{channel:t.channel}),t.c.origin_campaign&&e.jsx("em",{children:t.c.origin_campaign})]}),e.jsx("span",{children:e.jsxs("span",{className:`cli-status tom-${se[t.status].tone}`,children:[e.jsx("i",{}),se[t.status].label]})}),e.jsx("span",{className:"r mono",children:t.orders.length||(t.status==="lead"?"—":1)}),e.jsx("span",{className:"r mono strong",children:t.revenue>0?E(t.revenue):"—"}),e.jsx("span",{className:"r cli-when",children:ce(t.lastActivity)}),e.jsx("span",{className:"cli-chev",children:e.jsx($e,{size:15})})]},t.c.id))]})]}),b==="segmentos"&&e.jsx("div",{className:"cli-segments",children:X.map(t=>e.jsxs("article",{className:"cli-seg",children:[e.jsxs("header",{children:[e.jsx("span",{className:`orig-mark tom-${t.tone}`,style:{width:40,height:40},children:e.jsx(t.Icon,{size:18})}),e.jsxs("div",{children:[e.jsx("strong",{children:t.label}),e.jsx("span",{children:t.desc})]})]}),e.jsxs("div",{className:"cli-seg-nums",children:[e.jsxs("div",{children:[e.jsx("span",{children:"Contatos"}),e.jsx("strong",{className:"mono",children:t.list.length})]}),e.jsxs("div",{children:[e.jsx("span",{children:"Receita"}),e.jsx("strong",{className:"mono",children:t.revenue>0?E(t.revenue,!0):"—"})]})]}),e.jsxs("footer",{children:[e.jsxs("div",{className:"cli-stack",children:[t.list.slice(0,5).map(p=>e.jsx("span",{className:"trk-avatar sm",title:H(p.c.name),children:ae(p.c.name)},p.c.id)),t.list.length===0&&e.jsx("span",{className:"cli-seg-empty",children:"ninguém aqui"})]}),e.jsxs("button",{className:"btn btn-quieto",type:"button",disabled:t.list.length===0,onClick:()=>{c({label:t.label,ids:new Set(t.list.map(p=>p.c.id))}),x("todos"),M("todos"),k("carteira")},children:["Ver lista ",e.jsx($e,{size:14})]})]})]},t.id))}),V&&e.jsx(Ps,{onClose:()=>I(!1),reload:C,toast:m,onCreated:t=>L(t)})]})}function Ps({onClose:i,reload:C,toast:m,onCreated:r}){const[l,$]=j.useState({name:"",phone:"",email:"",city:"",doc:"",notes:"",origin:""}),[b,k]=j.useState(!1),z=async()=>{if(!l.name.trim()||!l.phone.trim())return m("Nome e telefone são obrigatórios.");k(!0);const x=De.find(D=>D.source===l.origin),T=await fetch("/api/customers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...l,origin_source:(x==null?void 0:x.source)||"",origin_medium:(x==null?void 0:x.medium)||""})}),M=await T.json();if(k(!1),!T.ok)return m(M.error||"Não foi possível cadastrar.");m("Cliente cadastrado."),await C(),i(),r(M.id)};return e.jsx("div",{className:"zf-drawer-veil",onMouseDown:x=>x.target===x.currentTarget&&i(),children:e.jsxs("aside",{className:"zf-drawer",role:"dialog","aria-label":"Novo cliente",children:[e.jsxs("header",{className:"zf-drawer-head",children:[e.jsxs("div",{children:[e.jsx("h3",{children:"Novo cliente"}),e.jsx("p",{children:"Entra na carteira e já aparece em Conversas"})]}),e.jsx("button",{className:"trk-icon-btn",type:"button","aria-label":"Fechar",onClick:i,children:e.jsx(ue,{size:16})})]}),e.jsxs("div",{className:"zf-drawer-body",children:[e.jsxs("div",{className:"trk-form-grid",children:[e.jsxs("label",{className:"trk-field trk-field-wide",children:[e.jsx("span",{children:"Nome"}),e.jsx("input",{className:"input",autoFocus:!0,value:l.name,onChange:x=>$({...l,name:x.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"WhatsApp"}),e.jsx("input",{className:"input mono",placeholder:"11 99999-9999",value:l.phone,onChange:x=>$({...l,phone:x.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"E-mail"}),e.jsx("input",{className:"input",value:l.email,onChange:x=>$({...l,email:x.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"CPF / CNPJ"}),e.jsx("input",{className:"input mono",value:l.doc,onChange:x=>$({...l,doc:x.target.value})})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Cidade"}),e.jsx("input",{className:"input",value:l.city,onChange:x=>$({...l,city:x.target.value})})]})]}),e.jsxs("div",{className:"trk-field",children:[e.jsx("span",{children:"Como chegou"}),e.jsx("div",{className:"cli-chips",children:De.map(x=>e.jsx("button",{type:"button",className:`cli-chip ${l.origin===x.source?"on":""}`,onClick:()=>$({...l,origin:l.origin===x.source?"":x.source}),children:x.label},x.source))})]}),e.jsxs("label",{className:"trk-field",children:[e.jsx("span",{children:"Anotações"}),e.jsx("textarea",{className:"textarea",rows:3,value:l.notes,onChange:x=>$({...l,notes:x.target.value})})]})]}),e.jsxs("footer",{className:"zf-drawer-foot",children:[e.jsx("button",{className:"btn btn-quieto",type:"button",onClick:i,children:"Cancelar"}),e.jsxs("button",{className:"btn btn-acao",type:"button",disabled:b,onClick:z,children:[e.jsx(he,{size:14})," Cadastrar"]})]})]})})}export{Is as CustomersModule};
