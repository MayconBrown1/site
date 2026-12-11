import { getFirestore, doc, getDocFromServer, onSnapshot, runTransaction } from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js';
export const ownerUid='V2V9wAwTj9M29hO0wwblfZSLHCm2';
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(s);
const str=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const optional=(s,max)=>typeof s==='string'&&s.length<=max;
export function safeOpen(value){
  try{const u=new URL(value,location.href);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}
}
export function readCatalog(raw){
  const x=typeof raw==='string'?JSON.parse(raw):raw;
  if(x?.version!==1||!Array.isArray(x.categories)||!Array.isArray(x.links)||x.categories.length>80||x.links.length>1000)throw Error('Formato do catálogo inválido.');
  const groups=new Set(), links=new Set();
  const categories=x.categories.map(v=>{
    if(!idOk(v.id)||groups.has(v.id)||!str(v.title,150))throw Error('Categoria inválida ou duplicada.');
    groups.add(v.id);return {id:v.id,title:v.title};
  });
  const list=x.links.map(v=>{
    if(!idOk(v.id)||links.has(v.id)||!groups.has(v.category)||!str(v.title,220)||!str(v.url,4000)||
       !['open','copy'].includes(v.mode)||typeof v.hidden!=='boolean'||
       !['','_blank','_self','_top','_parent'].includes(v.target)||!optional(v.alias,150)||
       (v.mode==='open'&&!safeOpen(v.url)))throw Error('Atalho inválido ou duplicado.');
    links.add(v.id);
    return {id:v.id,category:v.category,title:v.title,url:v.url,mode:v.mode,target:v.target,alias:v.alias,hidden:v.hidden};
  });
  return {version:1,categories,links:list};
}
export function validateLink({title,url,mode}){
  const t=String(title||'').trim(),u=String(url||'').trim();
  if(!str(t,220))throw Error('Digite o nome do atalho.');
  if(!str(u,4000)||!(/^(https?:\/\/|\/(?!\/))/i.test(u))||!safeOpen(u))throw Error('Digite um link HTTP/HTTPS ou um caminho que comece com /.');
  if(!['open','copy'].includes(mode))throw Error('Escolha se o botão vai abrir ou copiar.');
  return {title:t,url:u,mode};
}
export function countCatalog(c){return {categories:c.categories.length,links:c.links.length,copy:c.links.filter(x=>x.mode==='copy').length,open:c.links.filter(x=>x.mode==='open').length};}
function refFor(app,user){
  if(user?.uid!==ownerUid)throw Error('Somente a conta administradora pode acessar estes atalhos.');
  return doc(getFirestore(app),'atalhos_admin',user.uid);
}
export function catalogFrom(snap){
  if(!snap.exists())return null;
  const v=snap.data();if(v?.versao!==1||typeof v.catalogo!=='string')throw Error('Versão de atalhos inválida.');
  return readCatalog(v.catalogo);
}
function payload(c){
  const clean=readCatalog(c), text=JSON.stringify(clean);
  if(new TextEncoder().encode(text).length>380000)throw Error('O catálogo atingiu o limite de armazenamento.');
  return {versao:1,catalogo:text};
}
export function watchShortcuts(app,user,ok,fail){
  return onSnapshot(refFor(app,user),snap=>{try{ok(catalogFrom(snap));}catch(e){fail(e);}},fail);
}
export async function backendShortcuts(app,user){
  return catalogFrom(await getDocFromServer(refFor(app,user)));
}
export async function importOriginal(app,user,value){
  const ref=refFor(app,user), data=payload(value), c=readCatalog(value);
  const n=countCatalog(c);
  if(n.categories!==5||n.links!==166||n.copy!==138||n.open!==28)throw Error('O arquivo não corresponde aos 166 atalhos originais.');
  await runTransaction(getFirestore(app),async tx=>{
    if((await tx.get(ref)).exists())throw Error('Já há um catálogo salvo. A importação não substitui seus atalhos.');
    tx.set(ref,data);
  });
  const received=await backendShortcuts(app,user);
  if(JSON.stringify(received)!==data.catalogo)throw Error('O catálogo salvo não passou na conferência.');
  return countCatalog(received);
}
export async function changeShortcuts(app,user,action){
  const ref=refFor(app,user);
  return runTransaction(getFirestore(app),async tx=>{
    const existing=catalogFrom(await tx.get(ref));
    if(!existing)throw Error('A migração dos atalhos ainda não foi concluída.');
    const next=action(existing);
    tx.set(ref,payload(next));
    return next;
  });
}
