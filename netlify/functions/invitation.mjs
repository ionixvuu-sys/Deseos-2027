import { getStore } from '@netlify/blobs';
import { Resvg } from '@resvg/resvg-js';
import { createRequire } from 'node:module';
import * as fontkit from 'fontkit';
const require = createRequire(import.meta.url);
const font = fontkit.openSync(require.resolve('@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff'));
function lettering(text,y,size,color,maxWidth=1050) {
 const run=font.layout(text); const width=run.positions.reduce((a,p)=>a+p.xAdvance,0); const scale=Math.min(size/font.unitsPerEm,maxWidth/Math.max(width,1)); let x=0;
 const paths=run.glyphs.map((g,i)=>{const p=run.positions[i];const d=g.path.toSVG();const out=`<path d="${d}" transform="translate(${x+p.xOffset} ${p.yOffset})"/>`;x+=p.xAdvance;return out;}).join('');
 return `<g fill="${color}" transform="translate(${600-width*scale/2} ${y}) scale(${scale} ${-scale})">${paths}</g>`;
}
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export default async req => {
 const u=new URL(req.url), id=u.searchParams.get('id')||'';
 if(!/^[a-f0-9-]{36}$/.test(id)) return new Response('Cielo no encontrado',{status:404});
 const room=await getStore({name:'deseos2027',consistency:'strong'}).get('room/'+id,{type:'json'});
 if(!room) return new Response('Cielo no encontrado',{status:404});
 const name=esc(room.name), title=name+' | Deseos para 2027';
 const link=u.origin+'/?cielo='+id, share=u.origin+'/.netlify/functions/invitation?id='+id;
 if(u.searchParams.has('image')) {
 const chars=Array.from(room.name), lines=[]; while(chars.length) lines.push(chars.splice(0,32).join(''));
 const fireworks=[[170,165,115,'#ffd078'],[600,110,75,'#ff79b9'],[1030,165,115,'#80baff']].map(([x,y,r,c])=>Array.from({length:36},(_,i)=>{const a=i*Math.PI/18;return `<path d="M${x+Math.cos(a)*r*.25} ${y+Math.sin(a)*r*.25} L${x+Math.cos(a)*r} ${y+Math.sin(a)*r}" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle cx="${x+Math.cos(a)*r*1.15}" cy="${y+Math.sin(a)*r*1.15}" r="2" fill="${c}"/>`}).join('')).join('');
 const stars=Array.from({length:100},(_,i)=>`<circle cx="${(i*137.13)%1200}" cy="${(i*79.3)%630}" r="1.5" fill="white" opacity=".45"/>`).join('');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><radialGradient id="bg"><stop stop-color="#252e59"/><stop offset="1" stop-color="#080b21"/></radialGradient></defs><rect width="1200" height="630" fill="url(#bg)"/>${stars}${fireworks}${lettering('ESTÁS INVITADO',245,25,'#ffd078')}${lettering('Deseos para 2027',335,83,'#ffdb92')}${lines.map((l,i)=>lettering(l,397+i*42,40,'#ffffff')).join('')}${lettering('Regálame un deseo para el 2027.',545,33,'#ffdb92')}${lettering('31 de diciembre · A medianoche',590,24,'#ffffff')}</svg>`;
 const png=new Resvg(svg,{font:{loadSystemFonts:true,defaultFontFamily:'DejaVu Sans'}}).render().asPng();
 return new Response(png,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=300'}});
 }
 return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><meta property="og:title" content="${title}"><meta property="og:description" content="Deja tu deseo y juntos iluminaremos el 2027."><meta property="og:type" content="website"><meta property="og:url" content="${esc(share)}"><meta property="og:image" content="${esc(share+'&image=2')}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"></head><body><a href="${esc(link)}">Abrir mi cielo de deseos</a><script>location.replace(${JSON.stringify(link)})</script></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
};
