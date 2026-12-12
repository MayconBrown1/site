const SITE='https://mayconbrown.com.br', ORIGIN_AUTH='mayconbrown-bda8c';
const OWNER='V2V9wAwTj9M29hO0wwblfZSLHCm2';
const PROJECTS={software:'ferramentas-e-utilitarios',matriz:'matriz-esportes',ferramentas:'ferramentas-e-utilitarios',curso:ORIGIN_AUTH};
const CAT={
 software:'coreldraw adobe autodesk microsoft wondershare lightburn wilcom rhinoceros sketchup',
 matriz:'animais culinaria datas-especiais diversos esportes frases infantil marcas moda natureza profissoes religiosos',
 ferramentas:'itens',curso:'cursos',
};
const EXISTING=new Set(['EtRQLYIesKbxfxbIsj7Z','KGZMpRlZERAJTuQGglWt','ICIV4C91KEMRTPgWJ15P','yr9SwpeGvkC7GS9TSeYk','sjY8FKyVZK6shMRWWki5','z5ncoana75eBUIndWasa']);
const BRANDS={coreldraw:'Corel',lightburn:'LightBurn',rhinoceros:'McNeel',microsoft:'Microsoft',wondershare:'Wondershare',sketchup:'Trimble',wilcom:'Wilcom'};
const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():'';
const fold=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,36}$/.test(x);
const validKey=x=>x&&Object.hasOwn(CAT,x.kind)&&CAT[x.kind].split(' ').includes(x.category)&&safeId(x.id);
const selectionKey=x=>x.kind+'|'+x.category+'|'+x.id;
const baseDoc=p=>'projects/'+p+'/databases/(default)/documents';
const docPath=x=>baseDoc(PROJECTS[x.kind])+'/'+(x.kind==='ferramentas'?'catalogo_publico_ferramentas/catalogo/itens':x.category)+'/'+x.id;
const headers={ 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex' };
const cors={ 'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,PUT,OPTIONS','Vary':'Origin' };
const respond=(body,code=200,more={})=>new Response(body,{status:code,headers:{...headers,...more}});
const json=(x,s=200)=>respond(JSON.stringify(x),s,{...cors,'Content-Type':'application/json; charset=utf-8'});
function decode(x){return Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
let keys=null,until=0;
async function auth(req,request){
 try{
  const auth=req.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>4500)return false;
  const [h,b,s,...rest]=auth.slice(7).split('.');
  if(rest.length||!h||!b||!s)return false;
  const text=new TextDecoder();
  const hd=JSON.parse(text.decode(decode(h))), p=JSON.parse(text.decode(decode(b)));
  const now=Math.floor(Date.now()/1000);
  if(hd.alg!=='RS256'||typeof hd.kid!=='string'||p.iss!=='https://securetoken.google.com/'+ORIGIN_AUTH||p.aud!==ORIGIN_AUTH||p.sub!==OWNER||!(p.exp>now&&p.iat<=now+60&&p.auth_time<=now+60))return false;
  if(!keys||Date.now()>until){
   const r=await request('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',{redirect:'error',signal:AbortSignal.timeout(6000)});
   if(!r.ok)return false;
   ({keys}=await r.json());
   until=Date.now()+Math.min(300,Number(r.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||60))*1000;
  }
  const jwk=keys?.find(k=>k.kid===hd.kid&&k.kty==='RSA');
  if(!jwk)return false;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+b));
 }catch{return false;}
}
const getPrice=s=>{
 let v=clean(s).replace(/^R\$\s*/,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');
 if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(v)||Number(v)<=0)return '';
 return Number(v).toFixed(2)+' BRL';
};
function url(value){try{const u=new URL(clean(value),SITE);return clean(value)&&u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function item(k,v){
 if(!validKey(k)||EXISTING.has(k.id))return null;
 const text=fold(v.nome), desc=fold(v.descricao);
 if(k.kind==='matriz'&&(['marcas','esportes'].includes(k.category)||k.id==='PHXlT5B2MbyBtdkBhjgz'||/\b(stitch|goku|rebelde|hollow knight|flamengo|corinthians|palmeiras|sao paulo fc|lacoste)\b/.test(text)))return null;
 if(k.kind==='software'&&(k.category==='adobe'||/\b(office|autocad)\b|\biso\s+modificada\b/.test(text)))return null;
 if(k.kind==='ferramentas'&&(v.oculta===true||/\b(formatacao|assinatura|mensalidade|suporte remoto|pdv pro)\b/.test(text)))return null;
 if(k.kind==='curso'&&(v.publicado!==true||!/download|baix[aá]vel/i.test(clean(v.modalidade))||/\b(streaming|aulas ao vivo|assinatura)\b/.test(text+' '+desc)))return null;
 const title=clean(v.nome).replace(/\s+vital[ií]ci[oa]\b/gi,'').trim(), description=clean(v.descricao);
 if(!title||!description||/\bvitalici[oa]\b|\bativacao permanente\b/.test(desc))return null;
 const image=url(v.imagem), purchase=url(v.link), price=getPrice(v.valor??v.preco);
 if(!image||!purchase||!price)return null;
 const link=new URL('/'+k.kind+'/produto/',SITE);
 if(k.kind==='software'||k.kind==='matriz')link.searchParams.set('categoria',k.category);
 link.searchParams.set('id',k.id);
 return {id:'mbfeed-'+({software:'s',matriz:'m',ferramentas:'f',curso:'c'}[k.kind])+'-'+k.id,
 title:title.slice(0,150),description:description.slice(0,5000),link:link.href,image_link:image,price,
 availability:'in_stock',condition:'new',brand:k.kind==='software'?BRANDS[k.category]:undefined};
}
const FIELDS=['nome','descricao','valor','preco','link','imagem','publicado','oculta','modalidade'];
async function readItems(rows,request){
 const map=new Map(), grouped=new Map();
 for(const k of rows){
  if(!validKey(k))throw Error('Seleção inválida.');
  const p=PROJECTS[k.kind];if(!grouped.has(p))grouped.set(p,[]);
  grouped.get(p).push(k);
 }
 await Promise.all([...grouped].map(async ([p,rs])=>{
  const expected=new Map(rs.map(k=>[docPath(k),k]));
  const response=await request('https://firestore.googleapis.com/v1/'+baseDoc(p)+':batchGet',{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({documents:[...expected.keys()],mask:{fieldPaths:FIELDS}}),
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Error('Catálogo indisponível.');
  const values=await response.json();
  if(!Array.isArray(values))throw Error('Catálogo incompleto.');
  for(const v of values){
   const name=v.found?.name??v.missing,k=expected.get(name);
   if(!k)throw Error('Catálogo incompleto.');
   expected.delete(name);
   if(!v.found)continue;
   const f=Object.fromEntries(Object.entries(v.found.fields??{}).map(([key,val])=>[key,val.stringValue??val.booleanValue??val.integerValue??null]));
   map.set(selectionKey(k),item(k,f));
  }
  if(expected.size)throw Error('Catálogo incompleto.');
 }));
 return map;
}
const schema='CREATE TABLE IF NOT EXISTS merchant_selection_v1 ( kind TEXT NOT NULL, category TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(kind,category,id) )';
const xml=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function renderFeed(items){
 return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Brown - Soluções Digitais</title><link>'+SITE+'</link><description>Produtos selecionados pelo proprietário</description>\n'+
 items.map(p=>'<item>'+Object.entries(p).filter(([,v])=>v!==undefined).map(([k,v])=>'<g:'+k+'>'+xml(v)+'</g:'+k+'>').join('')+'</item>').join('\n')+'\n</channel></rss>';
}
async function sameSecret(a,b){
 if(!a||!b||a.length>1024)return false;
 const h=x=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(x));
 const [aa,bb]=(await Promise.all([h(a),h(b)])).map(x=>new Uint8Array(x));
 return aa.reduce((n,v,i)=>n|(v^bb[i]),0)===0;
}
export function buildWorker(request=fetch,check=auth){
 return {async fetch(req,env){
  const u=new URL(req.url), path=u.pathname;
  try{
   if(path==='/selecionados'){
    if(req.headers.get('Origin')!==SITE)return json({error:'Origem não autorizada.'},403);
    if(req.method==='OPTIONS')return respond(null,204,cors);
    if(!['GET','PUT'].includes(req.method))return json({error:'Método inválido.'},405);
    if(!await check(req,request))return json({error:'Entre com a conta proprietária para marcar produtos.'},401);
    await env.DB.prepare(schema).run();
    if(req.method==='GET'){
     const kind=u.searchParams.get('kind'),category=u.searchParams.get('category');
     if(!validKey({kind,category,id:'checagem'}))return json({error:'Categoria inválida.'},400);
     const {results}=await env.DB.prepare('SELECT id FROM merchant_selection_v1 WHERE kind=? AND category=?').bind(kind,category).all();
     return json({ids:results.map(x=>x.id)});
    }
    const raw=await req.text();if(raw.length>512)return json({error:'Dados inválidos.'},400);
    const k=JSON.parse(raw);
    if(!validKey(k)||typeof k.selected!=='boolean')return json({error:'Dados inválidos.'},400);
    if(k.selected){
     if(EXISTING.has(k.id))return json({error:'Este item já tem anúncio direto no Merchant Center.'},409);
     const payload=(await readItems([k],request)).get(selectionKey(k));
     if(!payload)return json({error:'Este item ainda não atende às condições de envio ao Google.'},422);
     await env.DB.prepare('INSERT OR IGNORE INTO merchant_selection_v1(kind,category,id) VALUES (?,?,?)').bind(k.kind,k.category,k.id).run();
    }else await env.DB.prepare('DELETE FROM merchant_selection_v1 WHERE kind=? AND category=? AND id=?').bind(k.kind,k.category,k.id).run();
    return json({selected:k.selected});
   }
   if(path==='/catalogo.xml'&&['GET','HEAD'].includes(req.method)){
    if(!env.FEED_PASSWORD)return respond('Fonte ainda não conectada.',503);
    const expected='Basic '+btoa('merchant:'+env.FEED_PASSWORD);
    if(!await sameSecret(req.headers.get('Authorization'),expected))return respond('Autenticação necessária.',401,{'WWW-Authenticate':'Basic realm="Catalogo Brown"'});
    await env.DB.prepare(schema).run();
    const {results}=await env.DB.prepare('SELECT kind,category,id FROM merchant_selection_v1 ORDER BY kind,category,id LIMIT 501').all();
    if(results.length>500)return respond('Catálogo excede o limite da fonte.',503);
    const items=[...(await readItems(results,request)).values()].filter(Boolean);
    return respond(req.method==='HEAD'?null:renderFeed(items),200,{'Content-Type':'application/xml; charset=utf-8'});
   }
   if(path==='/estado'&&req.method==='GET')return json({ready:Boolean(env.DB&&env.FEED_PASSWORD),version:1});
   return respond('Não encontrado.',404);
  }catch(e){return path==='/selecionados'?json({error:'A seleção do Google está indisponível. Nenhum arquivo incompleto será publicado.'},503):respond('Fonte indisponível.',503);}
 }};
}
export default buildWorker();
