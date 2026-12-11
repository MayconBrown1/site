import {ownerUid,safeOpen,validateLink,watchShortcuts,changeShortcuts} from './atalhos-store.js?v=1';
const $=id=>document.getElementById(id);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function button(text,cls,click){const e=el('button',cls,text);e.type='button';e.addEventListener('click',click);return e;}
function moveShortcut(links,id,category,afterId){
 const from=links.findIndex(x=>x.id===id&&x.category===category);
 if(from<0)throw Error('Atalho não encontrado.');
 const anchor=links.findIndex(x=>x.category===category&&(afterId?x.id===afterId:true));
 if(anchor<0||afterId===id)throw Error('A ordem mudou em outra aba. Reabra o editor e tente novamente.');
 const destination=anchor+(afterId?1:0)-(from<anchor?1:0);
 const [item]=links.splice(from,1);
 links.splice(destination,0,item);
}
let started=false;
export function mountShortcuts(app,user){
 if(started)return;started=true;
 const root=$('short-root'),loading=$('short-loading'),toast=$('short-toast'),retry=$('short-retry'),addCategory=$('short-add-cat');
 if(user?.uid!==ownerUid){loading.textContent='Atalhos privados da conta proprietária.';return;}
 const dialog=$('short-dialog'),form=$('short-form'),save=$('short-save'),note=$('short-modal-status'),search=$('searchInput'),result=$('admin-search-status');
 const {record,title,url,mode,hidden,position}=form.elements;
 const remove=$('short-delete');
 let model=null,editing=null,stop=null,originalPosition='';
 const option=(value,text)=>{const o=el('option','',text);o.value=value;return o;};
 const tileClass='bg-blue-600 hover:bg-green-700 text-white font-semibold py-3 px-3 rounded-lg shadow short-tile';
 function loadSelected(){
   const x=model.links.find(v=>v.id===record.value);if(!x)return;
   title.value=x.title;url.value=x.url;mode.value=x.mode;hidden.checked=x.hidden;
   if(!position)return;
   const members=model.links.filter(v=>v.category===x.category);
   const index=members.findIndex(v=>v.id===x.id);
   originalPosition=members[index-1]?.id||'';
   position.replaceChildren(option('','1 · Primeiro da categoria'),...members.filter(v=>v.id!==x.id).map((v,i)=>
     option(v.id,(i+2)+' · Depois de '+v.title+(v.hidden?' (oculto)':''))));
   position.value=originalPosition;position.disabled=members.length<2;
 }
 function openEditor(kind,category=null){
   const isLink=kind.startsWith('link-'), isEdit=kind==='link-edit';
   if(isEdit&&!model.links.some(x=>x.category===category.id)){toast.textContent='Esta categoria ainda não tem atalhos.';return;}
   editing={kind,category};form.reset();note.textContent='';
   $('short-record-wrap').hidden=$('short-hidden-wrap').hidden=!isEdit;
   if(position)$('short-position-wrap').hidden=!isEdit;
   if(remove)remove.hidden=!isEdit;
   $('short-url-wrap').hidden=$('short-mode-wrap').hidden=!isLink;
   url.required=isLink;title.maxLength=isLink?220:150;
   $('short-modal-title').textContent=kind==='cat-add'?'Nova categoria':kind==='cat-edit'?'Editar categoria':isEdit?'Editar atalhos · '+category.title:'Novo atalho · '+category.title;
   if(kind==='cat-edit')title.value=category.title;
   if(isEdit){
     record.replaceChildren(...model.links.filter(x=>x.category===category.id).map(x=>{
       const o=el('option','',x.title+(x.hidden?' (oculto)':''));o.value=x.id;return o;
     }));
     loadSelected();
   }
   dialog.showModal();(isEdit?record:title).focus();
 }
 record.addEventListener('change',loadSelected);
 $('short-cancel').addEventListener('click',()=>{if(!save.disabled)dialog.close();});
 dialog.addEventListener('cancel',e=>{if(save.disabled)e.preventDefault();});
 remove?.addEventListener('click',async ()=>{
   if(editing?.kind!=='link-edit'||save.disabled)return;
   const category=editing.category.id;
   const selected=model.links.find(x=>x.id===record.value&&x.category===category);
   if(!selected){note.textContent='Atalho não encontrado.';return;}
   if(!window.confirm('Excluir permanentemente o atalho “'+selected.title+'”? Esta ação não pode ser desfeita.'))return;
   const chosen=selected.id, chosenTitle=selected.title;
   save.disabled=remove.disabled=true;
   note.textContent='Excluindo atalho…';
   try{
     model=await changeShortcuts(app,user,c=>{
       const index=c.links.findIndex(x=>x.id===chosen&&x.category===category&&x.title===chosenTitle);
       if(index<0)throw Error('O atalho foi alterado ou excluído. Reabra o editor e tente novamente.');
       c.links.splice(index,1);
       return c;
     });
     draw();dialog.close();toast.textContent='Atalho excluído.';
   }catch(err){note.textContent=err.message||'Não foi possível excluir o atalho.';}
   finally{save.disabled=remove.disabled=false;}
 });
 addCategory.addEventListener('click',()=>openEditor('cat-add'));
 function tile(x){
   const e=x.mode==='open'?el('a',tileClass,x.title):button(x.title,tileClass,async ()=>{
     try{await navigator.clipboard.writeText(x.url);toast.textContent='Link copiado.';}
     catch{toast.textContent='Não foi possível copiar neste navegador.';}
   });
   if(x.mode==='open'){e.href=safeOpen(x.url);if(x.target)e.target=x.target;e.rel='noopener noreferrer';}
   e.dataset.shortcut=x.id;e.dataset.label=norm(x.title);e.dataset.alias=norm(x.alias||'');
   return e;
 }
 function filter(){
   const q=norm(search.value),words=q?q.split(' '):[],all=[...root.querySelectorAll('[data-shortcut]')],exact=q&&all.find(x=>x.dataset.alias===q);
   let total=0;
   for(const s of root.querySelectorAll('[data-admin-search-group]')){
     let count=0;
     for(const e of s.querySelectorAll('[data-shortcut]')){const show=exact?e===exact:words.every(w=>e.dataset.label.includes(w));e.hidden=!show;if(show)count++;}
     s.hidden=s.previousElementSibling.hidden=!!q&&!count;total+=count;
   }
   result.textContent=total?total===1?'1 botão encontrado.':total+' botões encontrados.':'Nenhum botão encontrado.';
   result.hidden=!q;
 }
 function draw(){
   root.replaceChildren();
   for(const c of model.categories){
     const head=el('div','container mx-auto px-4 short-heading');head.dataset.adminSearchHeading='';
     const hc=button('Editar categoria','short-small',()=>openEditor('cat-edit',c));hc.setAttribute('aria-label','Editar categoria '+c.title);
     head.append(el('h3','text-4xl font-bold mb-4',c.title),hc);
     const sec=el('section','container mx-auto px-4 py-12 text-center');sec.dataset.adminSearchGroup='';
     const grid=el('div','grid grid-cols-4 gap-1 mt-1 short-grid');
     const members=model.links.filter(x=>x.category===c.id);
     grid.append(...members.filter(x=>!x.hidden).map(tile));
     const controls=el('div','short-controls short-group-controls');
     const add=button('+','short-plus',()=>openEditor('link-add',c));add.setAttribute('aria-label','Adicionar atalho em '+c.title);add.title='Adicionar atalho';
     const edit=button('Editar atalhos','short-small',()=>openEditor('link-edit',c));edit.setAttribute('aria-label','Editar atalhos em '+c.title);edit.disabled=!members.length;
     controls.append(add,edit);sec.append(grid,controls);root.append(head,sec);
   }
   filter();
 }
 search.addEventListener('input',filter);search.addEventListener('search',filter);
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(!editing||save.disabled)return;
   save.disabled=true;if(remove)remove.disabled=true;note.textContent='Salvando no Firebase…';
   const {kind,category}=editing,label=title.value.trim(),value=url.value.trim(),action=mode.value,chosen=record.value,hide=hidden.checked,afterId=position?.value,hasMoved=Boolean(position)&&afterId!==originalPosition,newId=crypto.randomUUID();
   try{
     let change;
     if(kind.startsWith('cat-')){if(!label||label.length>150)throw Error('Digite o nome da categoria.');}
     else{
       const old=kind==='link-edit'?model.links.find(x=>x.id===chosen):null;
       change=old&&old.url===value&&old.mode===action&&label?{title:label,url:value,mode:action}:validateLink({title:label,url:value,mode:action});
     }
     model=await changeShortcuts(app,user,c=>{
       if(kind==='cat-add'||kind==='cat-edit'){
         const target=c.categories.find(x=>x.id===category?.id);
         if(c.categories.some(x=>x.id!==target?.id&&norm(x.title)===norm(label)))throw Error('Já existe uma categoria com esse nome.');
         if(kind==='cat-add')c.categories.push({id:newId,title:label});else{if(!target)throw Error('Categoria não encontrada.');target.title=label;}
       }else if(kind==='link-add'){
         if(!c.categories.some(x=>x.id===category.id))throw Error('Categoria não encontrada.');
         c.links.push({id:newId,category:category.id,...change,target:action==='open'?'_blank':'',alias:'',hidden:false});
       }else{
         const x=c.links.find(x=>x.id===chosen&&x.category===category.id);
         if(!x)throw Error('Atalho não encontrado.');
         if(x.mode!==action)x.target=action==='open'?'_blank':'';
         Object.assign(x,change,{hidden:hide});
         if(hasMoved)moveShortcut(c.links,chosen,category.id,afterId);
       }
       return c;
     });
     draw();dialog.close();toast.textContent=hide?'Atalho oculto. Para restaurar, abra Editar atalhos.':'Alterações salvas no Firebase.';
   }catch(err){note.textContent=err.message||'Não foi possível salvar.';}
   finally{save.disabled=false;if(remove)remove.disabled=false;}
 });
 function connect(){
   stop?.();retry.hidden=true;loading.hidden=false;loading.textContent='Carregando atalhos do Firebase…';
   stop=watchShortcuts(app,user,c=>{
     if(!c){loading.textContent='O catálogo de atalhos não foi encontrado.';retry.hidden=false;return;}
     model=c;loading.hidden=true;newCategory(false);draw();
   },()=>{loading.hidden=false;loading.textContent='Não foi possível carregar os atalhos agora.';retry.hidden=false;});
 }
 function newCategory(h){addCategory.hidden=h;}
 retry.addEventListener('click',connect);connect();
}
