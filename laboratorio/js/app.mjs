const loaders={utm:()=>import('./ui/utm.mjs'),titulacao:()=>import('./ui/titulacao.mjs'),bola:()=>import('./ui/bola.mjs')};
const titles={utm:'Mini-UTM',titulacao:'Titulação',bola:'Bola e placa'};
// O seletor procura o primeiro elemento compatível. Se ele faltar, root recebe null.
const root=document.querySelector('#bench');let dispose=null,revision=0;
async function show(){
  let key=location.hash.slice(1);
  if(!Object.hasOwn(loaders,key)){key='utm';history.replaceState(null,'','#utm')}
  const seq=++revision;
  if(typeof dispose==='function'){dispose();dispose=null}
  for(const link of document.querySelectorAll('[data-tab]')) if(link.dataset.tab===key)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  document.title=titles[key]+' · Laboratório Virtual · Vértice Labs';
  root.replaceChildren(); root.setAttribute('aria-busy','true');
  try{const {default:mount}=await loaders[key]();if(seq!==revision)return;dispose=mount(root);root.removeAttribute('aria-busy');}
  catch(error){if(seq!==revision)return;root.setAttribute('aria-busy','false');const box=document.createElement('div');box.className='error-box';box.textContent='Não foi possível carregar esta bancada. Atualize a página e confira o console.';root.replaceChildren(box);console.error(error)}
}
window.addEventListener('hashchange',show);
show();
