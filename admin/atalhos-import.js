import { getAuth,onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js';
import { getPrimaryAdminApp } from '/software/assets/firebase.js';
import { ownerUid,backendShortcuts,countCatalog,readCatalog,importOriginal } from './atalhos-store.js?v=1';
const app=getPrimaryAdminApp(), auth=getAuth(app);
const form=document.getElementById('migration-form'), status=document.getElementById('migration-status'), file=document.getElementById('migration-file'), login=document.getElementById('migration-login');
const counts=n=>n.categories+' categorias · '+n.links+' atalhos · '+n.copy+' copiar · '+n.open+' abrir';
onAuthStateChanged(auth,async user=>{
  form.hidden=true; login.hidden=!!user;
  if(user?.uid!==ownerUid){status.textContent='Acesso restrito à conta proprietária.';return;}
  try{
    const old=await backendShortcuts(app,user);
    if(old){status.textContent='Catálogo privado já salvo e conferido: '+counts(countCatalog(old));return;}
    status.textContent='Nenhum catálogo privado gravado. Selecione o backup original.';
    form.hidden=false;
  }catch(e){status.textContent=e.message||'Não foi possível conferir o Firebase.';}
});
form.addEventListener('submit',async e=>{
  e.preventDefault();const btn=form.querySelector('button');
  if(btn.disabled)return;btn.disabled=true;status.textContent='Importando e conferindo uma segunda leitura…';
  try{
    if(file.files.length!==1||file.files[0].size>380000)throw Error('Selecione o backup válido.');
    const bytes=await file.files[0].arrayBuffer();
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(digest!=='5c3dad60b6cac96a8206461f959daa39918dbef5a460d2fa48998ebd2ee5680c')throw Error('O arquivo não é o backup original conferido.');
    const model=readCatalog(new TextDecoder().decode(bytes));
    const n=await importOriginal(app,auth.currentUser,model);
    form.hidden=true;status.textContent='Migração conferida no servidor: '+counts(n);
  }catch(err){status.textContent=err.message||'Não foi possível importar.';}
  finally{btn.disabled=false;}
});
