import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {loadTools} from './catalog-data.js?v=editor-1';
const grid=document.querySelector('.tools-grid');
function make(tag,cls,text){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 return el;
}
function card(p){
 const target=detailPath('ferramentas',p.id);
 const a=make('article','tool-item'), media=make('a','tool-media');
 media.href=target;media.tabIndex=-1;media.setAttribute('aria-hidden','true');
 const image=make('img');image.src=p.image;image.alt='';image.loading='lazy';image.decoding='async';image.width=500;image.height=290;
 image.addEventListener('error',()=>image.remove(),{once:true});media.append(image);
 const info=make('div','tool-info'), actions=make('div','tool-actions');
 const href=make('a','button primary','Ver detalhes');href.href=target;href.setAttribute('aria-label','Ver detalhes: '+p.name);
 actions.append(make('strong','',p.price),href);info.append(make('span','tool-tag',p.grupo),make('h2','',p.name),make('p','',p.descricao),actions);a.append(media,info);return a;
}
if(grid)loadTools().then(items=>{if(items.length)grid.replaceChildren(...items.filter(p=>detailPath('ferramentas',p.id)).map(card));}).catch(()=>{});
