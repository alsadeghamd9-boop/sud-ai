import{c as i,M as d,G as h,j as r}from"./index-33DGVL3T.js";import{L as m}from"./link-2-hQ5PzjrA.js";import{M as g}from"./target-Cf1sp_gv.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]],N=i("download",f);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=[["path",{d:"M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",key:"1jg4f8"}]],l=i("facebook",p);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["path",{d:"m11 17 2 2a1 1 0 1 0 3-3",key:"efffak"}],["path",{d:"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4",key:"9pr0kb"}],["path",{d:"m21 3 1 11h-2",key:"1tisrp"}],["path",{d:"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3",key:"1uvwmv"}],["path",{d:"M3 4h8",key:"1ep09j"}]],b=i("handshake",k);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=[["rect",{width:"20",height:"20",x:"2",y:"2",rx:"5",ry:"5",key:"2e1cvw"}],["path",{d:"M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z",key:"9exkf1"}],["line",{x1:"17.5",x2:"17.51",y1:"6.5",y2:"6.5",key:"r4j83e"}]],M=i("instagram",y);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=[["circle",{cx:"8",cy:"18",r:"4",key:"1fc0mg"}],["path",{d:"M12 18V2l7 4",key:"g04rme"}]],I=i("music-2",x);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=[["path",{d:"M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17",key:"1q2vi4"}],["path",{d:"m10 15 5-3-5-3z",key:"1jp15x"}]],_=i("youtube",$);function u({size:e=16,strokeWidth:t=2}){return r.jsxs("svg",{width:e,height:e,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:t,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true",children:[r.jsx("path",{d:"M20.5 12.2c0 4.7-3.5 8.3-8.5 8.3a8.5 8.5 0 1 1 5.7-14.8"}),r.jsx("path",{d:"M20.5 12h-8.2"})]})}const c={google_ads:{label:"Google Ads",short:"Google Ads",tone:"azul",Icon:u},google_organic:{label:"Google orgânico",short:"Google",tone:"menta",Icon:u},meta_ads:{label:"Meta Ads",short:"Meta Ads",tone:"lilas",Icon:l},instagram:{label:"Instagram",short:"Instagram",tone:"coral",Icon:M},facebook:{label:"Facebook",short:"Facebook",tone:"azul",Icon:l},tiktok:{label:"TikTok",short:"TikTok",tone:"neutro",Icon:I},youtube:{label:"YouTube",short:"YouTube",tone:"coral",Icon:_},referral:{label:"Indicação",short:"Indicação",tone:"sol",Icon:b},email:{label:"E-mail",short:"E-mail",tone:"azul",Icon:g},site:{label:"Site",short:"Site",tone:"menta",Icon:h},other:{label:"Outras fontes",short:"Outros",tone:"neutro",Icon:m},direct:{label:"Sem origem",short:"Direto",tone:"neutro",Icon:d}};function S({source:e="",medium:t="",gclid:o=""}){const n=String(e||"").toLowerCase(),a=String(t||"").toLowerCase(),s=/cpc|ppc|paid|ads|pago|cpm|display/.test(a);return o||n.includes("google")&&s?"google_ads":n.includes("google")?"google_organic":(n.includes("facebook")||n.includes("meta")||n.includes("instagram")||n==="fb"||n==="ig")&&s?"meta_ads":n.includes("instagram")||n==="ig"?"instagram":n.includes("facebook")||n==="fb"?"facebook":n.includes("tiktok")?"tiktok":n.includes("youtube")?"youtube":/indica|referral|parceir/.test(n)||a==="referral"?"referral":n.includes("email")||a==="email"?"email":n.includes("site")||a==="site"?"site":n?"other":"direct"}function v({channel:e,size:t=30}){const o=c[e]||c.other,{Icon:n}=o;return r.jsx("span",{className:`orig-mark tom-${o.tone}`,style:{width:t,height:t},"aria-hidden":"true",children:r.jsx(n,{size:Math.round(t*.5),strokeWidth:2})})}function T({channel:e}){const t=c[e]||c.other,{Icon:o}=t;return r.jsxs("span",{className:`orig-tag tom-${t.tone}`,children:[r.jsx(o,{size:12,strokeWidth:2.2}),t.short]})}const A=(e,t=!1)=>t&&Math.abs(e)>=1e4?`R$ ${(e/1e3).toLocaleString("pt-BR",{maximumFractionDigits:1})} mil`:e.toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:e%1===0?0:2}),C=(e,t)=>t>0?Math.round(e/t*1e3)/10:0;function D(e){if(!e)return"—";const t=Date.now()-new Date(e).getTime(),o=Math.round(t/6e4);if(o<1)return"agora";if(o<60)return`${o} min`;const n=Math.round(o/60);if(n<24)return`${n} h`;const a=Math.round(n/24);if(a<30)return`${a} d`;const s=Math.round(a/30);return s<12?`${s} m`:`${Math.round(s/12)} a`}const G=e=>e.replace(/\(.*?\)/g,"").trim().split(/\s+/).slice(0,2).map(t=>{var o;return((o=t[0])==null?void 0:o.toUpperCase())||""}).join(""),z=e=>e.replace(/\s*\(Exemplo\)\s*/gi,"").trim();function E(e){const t=String(e||"").replace(/\D/g,""),o=t.startsWith("55")&&t.length>=12?t.slice(2):t;return o.length===11?`(${o.slice(0,2)}) ${o.slice(2,7)}-${o.slice(7)}`:o.length===10?`(${o.slice(0,2)}) ${o.slice(2,6)}-${o.slice(6)}`:e}export{c as C,N as D,v as a,A as b,z as c,T as d,S as e,E as f,G as i,C as p,D as r};
