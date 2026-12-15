export function renderCatalogCards(list, products, {empty, edit, remove}) {
  if (!products.length) {
    const state = element('div', 'state', empty);
    list.replaceChildren(state);
    return;
  }
  list.replaceChildren(...products.map(product => {
    const card = element('article', 'product-card');
    const media = element('div', 'product-media');
    const image = element('img');
    image.src = product.image || '/img/icone.png';
    image.alt = product.alt || product.name;
    image.loading = 'lazy';
    image.addEventListener('error', () => { image.src = '/img/icone.png'; }, {once:true});
    media.append(image);
    const body = element('div', 'product-body');
    const actions = element('div', 'admin-card-actions');
    const editButton = button('Editar', 'primary', () => edit(product.id));
    editButton.setAttribute('aria-haspopup', 'dialog');
    let view;
    if (product.href) {
      view = element('a', 'button button-secondary', 'Visualizar');
      Object.assign(view, {href:product.href, target:'_blank', rel:'noopener'});
    } else {
      view = button('Visualizar', 'secondary', () => preview(product));
      view.setAttribute('aria-haspopup', 'dialog');
    }
    const removeButton = button('Excluir', 'danger', () => remove(product.id));
    for (const control of [editButton,view,removeButton])
      control.setAttribute('aria-label', control.textContent + ' ' + product.name);
    actions.append(editButton, view, removeButton);
    body.append(element('h3','',product.name));
    if (product.caption) body.append(element('p','catalog-card-caption',product.caption));
    body.append(element('p','description',product.description || 'Sem descrição'),
      element('p','price',product.price || 'Preço não informado'), actions);
    card.append(media,body);
    return card;
  }));
}
function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label, style, click) {
  const node = element('button','button button-' + style,label);
  node.type = 'button';
  node.addEventListener('click',click);
  return node;
}
function preview(product) {
  const dialog = element('dialog','edit-box mb-editor-dialog catalog-card-preview');
  dialog.setAttribute('aria-labelledby','catalog-preview-title');
  const title = element('h2','',product.name);
  title.id = 'catalog-preview-title';
  const image = element('img');
  image.src = product.image || '/img/icone.png';
  image.alt = product.alt || product.name;
  image.addEventListener('error',() => { image.src = '/img/icone.png'; },{once:true});
  dialog.append(title, element('p','catalog-card-caption','Prévia do painel · ' + product.caption),
    image, element('p','',product.description || 'Sem descrição'),
    element('p','price',product.price || 'Preço não informado'),
    button('Fechar','secondary',() => dialog.close()));
  dialog.addEventListener('close',() => dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
