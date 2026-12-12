/** Server-only reconciliation for a dedicated Google Merchant API data source.
 * Supply a short-lived OAuth access token in the server runtime; never in the website.
 * This module does not schedule itself or make requests just by being imported.
 */
const API='https://merchantapi.googleapis.com';
const SITE='https://mayconbrown.com.br';
export const SOURCE_NAME='Maycon Brown - Site: seleção manual';
const BUCKETS={
 software:['ferramentas-e-utilitarios','coreldraw adobe autodesk microsoft wondershare lightburn wilcom rhinoceros sketchup'],
 matriz:['matriz-esportes','animais culinaria datas-especiais diversos esportes frases infantil marcas moda natureza profissoes religiosos'],
};
const LEGACY=new Set(['EtRQLYIesKbxfxbIsj7Z','KGZMpRlZERAJTuQGglWt','ICIV4C91KEMRTPgWJ15P','yr9SwpeGvkC7GS9TSeYk','sjY8FKyVZK6shMRWWki5','z5ncoana75eBUIndWasa']);
const BRANDS={coreldraw:'Corel',lightburn:'LightBurn',rhinoceros:'McNeel',microsoft:'Microsoft',wondershare:'Wondershare',sketchup:'Trimble',wilcom:'Wilcom'};
const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():'';
const fold=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isOwned=p=>p?.contentLanguage==='pt'&&p?.feedLabel==='BR'&&/^mbsite-[sm]-[A-Za-z0-9_-]{6,36}$/.test(p.offerId);
const optId=(k,id)=>`mbsite-${k==='software'?'s':'m'}-${id}`;
function publicUrl(s){
 try{const u=new URL(s,SITE);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}
 catch{return '';}
}
function brPrice(s){
 let v=clean(s).replace(/^R\$\s*/,'');
 if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');
 if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(v))return '';
 const [a,b='']=v.split('.');const micros=BigInt(a)*1000000n+BigInt((b+'00').slice(0,2))*10000n;
 return micros>0n?String(micros):'';
}
export function buildInput(kind,category,id,fields){
 const v=fields??{};
 if(v.merchantCenterOptIn!==true || LEGACY.has(id) || !/^[A-Za-z0-9_-]{6,36}$/.test(id))return null;
 if(!BUCKETS[kind]?.[1].split(' ').includes(category))return null;
 const label=fold(v.nome);
 if(kind==='matriz'&&(['marcas','esportes'].includes(category)||id==='PHXlT5B2MbyBtdkBhjgz'||/\b(stitch|goku|rebelde|hollow knight|flamengo|corinthians|palmeiras|sao paulo fc|lacoste)\b/.test(label)))return null;
 if(kind==='software'&&(category==='adobe'||/\b(office|autocad)\b|\biso\s+modificada\b/.test(label)))return null;
 const title=clean(v.nome).replace(/\s+vital[ií]ci[oa]\b/gi,'').trim();
 const description=clean(v.descricao);
 // Hold unsupported duration claims and request an editorial correction; never infer the actual license.
 if(/\bvitalici[oa]\b|\bativacao permanente\b/.test(fold(description)))return null;
 const imageLink=publicUrl(v.imagem), checkout=publicUrl(v.link), amountMicros=brPrice(v.valor??v.preco);
 if(!title||!description||!clean(v.imagem)||!clean(v.link)||!imageLink||!checkout||!amountMicros)return null;
 const link=new URL(`/${kind}/produto/`,SITE);link.search=new URLSearchParams({categoria:category,id}).toString();
 return {offerId:optId(kind,id),contentLanguage:'pt',feedLabel:'BR',productAttributes:{
  title:title.slice(0,150),description:description.slice(0,5000),link:link.href,imageLink,
  price:{amountMicros,currencyCode:'BRL'},availability:'IN_STOCK',condition:'NEW',
  ...(kind==='software'&&BRANDS[category]?{brand:BRANDS[category]}:{})
 }};
}
export function reconcile(selected,remote,dataSource,held=new Set()){
 const desired=new Map(selected.map(p=>[p.offerId,p]));
 const owned=remote.filter(p=>p.dataSource===dataSource&&isOwned(p));
 const current=new Map(owned.map(p=>[p.offerId,p]));
 const same=(a,b)=>Object.entries(a.productAttributes).every(([k,v])=>JSON.stringify(v)===JSON.stringify(b.productAttributes?.[k]));
 return {upserts:selected.filter(p=>!current.has(p.offerId)||!same(p,current.get(p.offerId))),withdrawals:owned.filter(p=>!desired.has(p.offerId)&&!held.has(p.offerId)).map(p=>p.offerId)};
}
async function jsonRequest(request,url,options={}){
 const r=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok){const e=new Error('Falha na requisição: HTTP '+r.status);e.status=r.status;throw e;}
 if(r.status===204)return {};
 return await r.json();
}
async function collectSelected(request){
 const found=[], held=new Set();
 for(const [kind,[project,cats]] of Object.entries(BUCKETS)){
  for(const cat of cats.split(' ')){
   const url=`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`;
   const fields=['nome','descricao','valor','preco','link','imagem','merchantCenterOptIn'];
   const documents=await jsonRequest(request,url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({structuredQuery:{
    from:[{collectionId:cat}],select:{fields:fields.map(fieldPath=>({fieldPath}))},
    where:{fieldFilter:{field:{fieldPath:'merchantCenterOptIn'},op:'EQUAL',value:{booleanValue:true}}}
   }})});
   if(!Array.isArray(documents)||documents.some(x=>x.error))throw new Error('A leitura do catálogo não foi completa; nenhum item será retirado.');
   for(const row of documents){
    if(!row.document)continue;
    const compact=Object.fromEntries(Object.entries(row.document.fields??{}).map(([key,v])=>[key,v.stringValue??v.booleanValue??null]));
    const id=row.document.name.split('/').at(-1);
    const p=buildInput(kind,cat,id,compact);if(p)found.push(p);else if(compact.merchantCenterOptIn===true)held.add(optId(kind,id));
   }
  }
 }
 return {selected:found,held};
}
export async function syncMerchant({account,source,token,request=fetch}){
 if(!/^\d+$/.test(account??'')||!/^\d+$/.test(source??'')||!token)throw new Error('API ainda não conectada: faltam conta, fonte dedicada e autorização.');
 const f=(url,options={})=>jsonRequest(request,`${API}${url}`,{...options,headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}});
 const ds=`accounts/${account}/dataSources/${source}`;
 const d=await f(`/datasources/v1/${ds}`);
 if(d.name!==ds||d.displayName!==SOURCE_NAME||d.input!=='API'||!d.primaryProductDataSource)throw new Error('Fonte de dados não autorizada para a integração.');
 const {selected,held}=await collectSelected(request);
 const remote=[];let page='';
 do{
  const q=new URLSearchParams({pageSize:'250'});if(page)q.set('pageToken',page);
  const part=await f(`/products/v1/accounts/${account}/products?${q}`);
  if(part.products!==undefined&&!Array.isArray(part.products))throw new Error('Resposta incompleta do Merchant Center.');
  if(part.products)remote.push(...part.products);
  const next=part.nextPageToken||'';if(next&&next===page)throw new Error('Paginação inválida do Merchant Center.');
  page=next;
 }while(page);
 const commands=reconcile(selected,remote,ds,held), qs=new URLSearchParams({dataSource:ds});
 for(const p of commands.upserts){
  const out=await f(`/products/v1/accounts/${account}/productInputs:insert?${qs}`,{method:'POST',body:JSON.stringify(p)});
  if(out.offerId!==p.offerId)throw new Error('O Merchant Center não confirmou o produto enviado.');
 }
 for(const id of commands.withdrawals){
  try{await f(`/products/v1/accounts/${account}/productInputs/pt~BR~${id}?${qs}`,{method:'DELETE'});}
  catch(e){if(e.status!==404)throw e;}
 }
 return {selected:selected.length,received:commands.upserts.length,withdrawn:commands.withdrawals.length};
}
