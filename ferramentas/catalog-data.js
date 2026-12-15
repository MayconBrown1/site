import {seoFields} from "/img/product-seo.js?v=3";
import {getFirestore, collection, getDocsFromServer, doc, setDoc, deleteDoc} from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js';
import {getCatalogFirebaseApps} from '/software/assets/firebase.js?v=ferramentas-editor-1';

export function toolsApp(){return getCatalogFirebaseApps()[0];}
function toolsCollection(){return collection(getFirestore(toolsApp()),'catalogo_publico_ferramentas','catalogo','itens');}
// A base item needs a durable marker; a plain delete would expose the seed again.
const deletedSeedName = '[cadastro-base-excluido-v1]';
const tidy=(val)=>typeof val==='string'?val.trim():'';
function parseURL(value){
  const valueString=tidy(value);
  if(!valueString || valueString.startsWith('//')) return null;
  try{
    const u=new URL(valueString,location.origin);
    if(u.username||u.password) return null;
    if(u.protocol==='http:'&&location.protocol==='https:'&&u.hostname===location.hostname&&!u.port)u.protocol='https:';
    return u.protocol==='https:'||u.origin===location.origin?u:null;
  }catch{return null;}
}
export function safeToolLink(value){
  const u=parseURL(value);
  if(!u)return '';
  if(u.origin===location.origin)return u.pathname+u.search+u.hash;
  if(u.protocol==='https:'&&u.host==='pay.cakto.com.br')return u.href;
  return '';
}
export function safeToolImage(value){
  const u=parseURL(value);
  return u ? (u.origin===location.origin ? u.pathname+u.search : u.href) : '';
}
function money(value){
  const raw=tidy(value).replace(/^R\$\s*/i,'').replace(/\s+/g,'');
  const n=Number(raw.includes(',')?raw.replaceAll('.','').replace(',','.'):raw);
  return raw&&Number.isFinite(n)&&n>=0&&n<=9999999 ? n.toFixed(2).replace('.',',') : '';
}
export function validateTool(input){
  const nome=tidy(input.nome), descricao=tidy(input.descricao), grupo=tidy(input.grupo);
  const valor=money(input.valor), link=safeToolLink(input.link), imagem=safeToolImage(input.imagem);
  const ordem=Number(input.ordem);
  if(!nome||nome.length>120)throw Error('Digite um nome de até 120 caracteres.');
  if(descricao.length>2500)throw Error('A descrição deve ter até 2.500 caracteres.');
  if(!grupo||grupo.length>50)throw Error('Digite uma categoria de até 50 caracteres.');
  if(!valor)throw Error('Digite um preço válido, por exemplo 19,99.');
  if(!link||link.length>2000)throw Error('Use um caminho do site ou um link HTTPS da Cakto.');
  if(!imagem||imagem.length>2000)throw Error('Use o caminho ou o link HTTPS da imagem.');
  if(!Number.isInteger(ordem)||ordem<0||ordem>10000)throw Error('A ordem deve ser um número inteiro de 0 a 10000.');
  return {nome,descricao,valor,link,imagem,promocao:input.promocao===true,grupo,ordem,oculta:input.oculta===true,...seoFields(input)};
}
export function normalizeTool(id,data){
  try {
    const p=validateTool(data);
    return {id,...p,name:p.nome,price:'R$ '+p.valor,href:p.link,image:p.imagem};
  }catch{return null;}
}
export async function loadTools({requireOnline=false,includeHidden=false}={}){
  const getSeed=fetch('/ferramentas/produtos.json?v=editor-1',{signal:AbortSignal.timeout(4500)})
    .then(async r=>{if(!r.ok)throw Error('Catálogo base indisponível.');return r.json();});
  let timer;
  const getLive=Promise.race([getDocsFromServer(toolsCollection()),new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('Não foi possível acessar o catálogo.')),5500);})])
    .finally(()=>clearTimeout(timer));
  const [seed,live]=await Promise.allSettled([getSeed,getLive]);
  if(requireOnline&&seed.status==='rejected')throw seed.reason;
  if(live.status==='rejected')throw live.reason;
  if(seed.status==='rejected'&&live.status==='rejected')throw Error('Catálogo indisponível.');
  const items=new Map(), seedIds=new Set();
  if(seed.status==='fulfilled'&&Array.isArray(seed.value))for(const p of seed.value){
    const item=normalizeTool(p.id,{nome:p.name,descricao:p.descricao,valor:p.price,link:p.href,imagem:p.image,grupo:p.grupo,ordem:p.ordem,...seoFields(p)});
    if(item&&item.id){ seedIds.add(item.id); items.set(item.id,{...item,fromSeed:true}); }
  }
  if(live.status==='fulfilled')for(const d of live.value.docs){
    const data=d.data();
    if(data.oculta===true && data.nome===deletedSeedName && data.grupo===deletedSeedName){
      items.delete(d.id); continue;
    }
    const item=normalizeTool(d.id,data);
    if(item)items.set(d.id,{...item,fromSeed:seedIds.has(d.id)});
  }
  return [...items.values()].filter(p=>includeHidden || !p.oculta).sort((a,b)=>a.ordem-b.ordem||a.nome.localeCompare(b.nome,'pt-BR'));
}
export async function saveTool(id, data){
  const p=validateTool(data);
  const ref=id ? doc(toolsCollection(),id) : doc(toolsCollection());
  await setDoc(ref,p);
  return ref.id;
}


export async function deleteTool(id, fromSeed=false) {
  if (typeof id !== 'string' || !id || id.includes('/')) throw Error('Cadastro inválido.');
  const ref=doc(toolsCollection(),id);
  if(!fromSeed){await deleteDoc(ref);return;}
  await setDoc(ref,validateTool({
    nome:deletedSeedName,grupo:deletedSeedName,descricao:'',valor:'0,00',
    link:'/ferramentas/',imagem:'/img/icone.png',ordem:10000,oculta:true
  }));
}
