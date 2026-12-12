import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {loadTools} from './catalog-data.js?v=visibilidade-1';
const grid=document.querySelector('.tools-grid');
function make(tag,cls,text){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 return el;
}
function resumo(value){
 const text=String(value??'').replace(/\s+/g,' ').trim();
 const chars=Array.from(text), limit=105;
 if(chars.length<=limit)return text;
 const head=chars.slice(0,limit).join('');
 const boundary=head.lastIndexOf(' ');
 return (boundary>=70?head.slice(0,boundary):head).trimEnd()+'…';
}
function card(p){
 const target=detailPath('ferramentas',p.id);
 const a=make('article','tool-item'), media=make('a','tool-media');
 media.href=target;media.tabIndex=-1;media.setAttribute('aria-hidden','true');
 const image=make('img');image.src=p.image;image.alt='';image.loading='lazy';image.decoding='async';image.width=500;image.height=290;
 image.addEventListener('error',()=>image.remove(),{once:true});media.append(image);
 const info=make('div','tool-info'), actions=make('div','tool-actions');
 const href=make('a','button primary','Ver detalhes');href.href=target;href.setAttribute('aria-label','Ver detalhes: '+p.name);
 const heading=make('h2'), name=make('a','tool-name',p.name);
 name.href=target;heading.append(name);
 actions.append(make('strong','',p.price),href);
 info.append(make('span','tool-tag',p.grupo),heading,make('p','tool-summary',resumo(p.descricao)),actions);
 a.append(media,info);return a;
}
const status=document.getElementById('tools-public-status');
if(grid)loadTools().then(items=>{
 const visible=items.filter(p=>detailPath('ferramentas',p.id));
 grid.replaceChildren(...visible.map(card));
 if(status){status.hidden=visible.length>0;if(!visible.length)status.textContent='Nenhuma ferramenta disponível no momento.';}
}).catch(()=>{if(status)status.textContent='Não foi possível carregar as ferramentas. Atualize a página para tentar de novo.';});
