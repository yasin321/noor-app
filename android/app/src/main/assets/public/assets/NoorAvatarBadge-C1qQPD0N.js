import{c as i,bO as l,j as a,bP as c,L as d}from"./index-D5EujG6a.js";/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=i("Shield",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}]]);/**
 * @license lucide-react v0.446.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=i("Smartphone",[["rect",{width:"14",height:"20",x:"5",y:"2",rx:"2",ry:"2",key:"1yt0o3"}],["path",{d:"M12 18h.01",key:"mhygvu"}]]);function h({avatarId:o,displayName:n,size:s="md"}){const t=l(o),e=(n||"ن").trim().slice(0,1)||"ن",r=s==="sm"?"w-8 h-8 text-xs":s==="lg"?"w-12 h-12 text-lg":"w-9 h-9 text-sm";return a.jsx("span",{className:`${r} rounded-full flex items-center justify-center font-black shrink-0 shadow-sm select-none`,style:{background:t.gradient,border:`1.5px solid ${t.border}`,color:t.textColor},"aria-hidden":"true",children:t.kind==="icon"?t.glyph:e})}function u({selectedId:o,displayName:n,onSelect:s}){const t=e=>{const r=o===e.id;return a.jsxs("button",{type:"button",onClick:()=>s(e.id),title:e.labelFa,className:"relative flex flex-col items-center gap-1.5 py-2 px-1.5 rounded-2xl border transition-transform active:scale-95",style:{borderColor:r?"#FBBF24":"rgba(255,255,255,0.09)",background:r?"rgba(251, 191, 36, 0.14)":"rgba(255,255,255,0.03)"},children:[a.jsx(h,{avatarId:e.id,displayName:n,size:"md"}),a.jsx("span",{className:"text-[10px] font-bold text-app whitespace-nowrap leading-tight",children:e.labelFa}),r&&a.jsx("span",{className:"absolute -top-1 -left-1 w-4 h-4 rounded-full flex items-center justify-center shadow",style:{background:"#FBBF24",color:"#041311"},children:a.jsx(d,{size:10})})]},e.id)};return a.jsx("div",{className:"grid grid-cols-4 gap-2",children:c.map(t)})}export{h as N,p as S,u as a,m as b};
