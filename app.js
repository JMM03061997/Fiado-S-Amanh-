const CHAVE='caderneta-fiados';
function ler(){const t=localStorage.getItem(CHAVE);const d=t?JSON.parse(t):{};if(!d||typeof d!=='object')throw 0;return d}
let aoMudar;
function gravar(m){const d=ler();m(d);localStorage.setItem(CHAVE,JSON.stringify(d));emitir()}
function emitir(){aoMudar({docs:Object.entries(ler()).map(([id,v])=>({id,data:()=>v}))})}
const banco={onSnapshot(f){aoMudar=f;emitir()},doc:id=>({set:async v=>gravar(d=>d[id]=v),update:async v=>gravar(d=>Object.assign(d[id],v)),delete:async()=>gravar(d=>delete d[id])})};
const $=id=>document.getElementById(id);
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
function centavos(s){s=s.replace(/[R$\s]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');if(!/^\d+(\.\d{1,2})?$/.test(s))return 0;return Math.round(Number(s)*100)}
const abertos=new Set();
const iso=d=>new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const quandoTxt=t=>new Date(t).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'});
const dias=t=>Math.max(0,Math.round((Date.parse(iso(new Date()))-Date.parse(iso(new Date(t))))/864e5));
const soma=l=>l.reduce((a,p)=>a+p.centavos,0);
$('data').value=$('data').max=iso(new Date());$('mes').value=iso(new Date()).slice(0,7);
function aba(m){$('telaA').hidden=m;$('telaM').hidden=!m;$('tabA').setAttribute('aria-pressed',!m);$('tabM').setAttribute('aria-pressed',m)}
$('tabA').onclick=()=>aba(false);$('tabM').onclick=()=>aba(true);$('mes').onchange=()=>resumo();
function quadro(t,...f){const q=el('div','','quadro');q.append(el('h2',t),...f);return q}
function legenda(cor,txt){const l=el('div','','leg'),i=el('i');i.style.background='var('+cor+')';l.append(i,el('span',txt));return l}
function resumo(){
 const m=$('mes').value||iso(new Date()).slice(0,7),no=t=>t&&iso(new Date(t)).startsWith(m);
 const vend=pedidos.filter(p=>no(p.quando)),rec=pedidos.filter(p=>p.pago&&no(p.pagoEm));
 const total=soma(vend),pago=soma(vend.filter(p=>p.pago)),pct=total?Math.round(pago/total*100):0;
 let pizza;
 if(total){const c=el('div','','pizza'),x=pago/total*100;c.style.background='conic-gradient(var(--s2) 0 '+x+'%,var(--s1) '+x+'% 100%)';c.setAttribute('role','img');c.setAttribute('aria-label',pct+'% pago');
  pizza=quadro('Fiados feitos neste mês: '+brl(total),c,legenda('--s2','Já pago: '+brl(pago)+' ('+pct+'%)'),legenda('--s1','Falta pagar: '+brl(total-pago)+' ('+(100-pct)+'%)'))}
 else pizza=quadro('Fiados feitos neste mês',el('p','Nenhum fiado neste mês.'));
 const fim=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),sem=[];
 for(let a=1;a<=fim;a+=7){const b=Math.min(a+6,fim),em=t=>{const d=new Date(t).getDate();return d>=a&&d<=b};sem.push({n:a+'–'+b,v:soma(vend.filter(p=>em(p.quando))),r:soma(rec.filter(p=>em(p.pagoEm)))})}
 const max=Math.max(1,...sem.flatMap(x=>[x.v,x.r])),cols=el('div','','cols'),tab=el('table');
 const linha=(c,t)=>{const tr=el('tr');tr.append(...c.map(v=>el(t,v)));tab.append(tr)};linha(['Dias','Saiu fiado','Entrou'],'th');
 for(const x of sem){const c=el('div','','col'),p=el('div','','par');for(const [v,cor] of [[x.v,'--s1'],[x.r,'--s2']]){const i=el('i');i.style.height=(v?Math.max(2,v/max*100):0)+'%';i.style.background='var('+cor+')';i.title=brl(v);p.append(i)}c.append(p,el('span',x.n));cols.append(c);linha([x.n,brl(x.v),brl(x.r)],'td')}
 const out=[pizza,quadro('Semana por semana',cols,legenda('--s1','Saiu fiado: '+brl(total)),legenda('--s2','Entrou de pagamento: '+brl(soma(rec))),tab)];
 out.push(el('h2','Pagamentos recebidos no mês'));
 if(!rec.length)out.push(el('p','Nenhum pagamento neste mês.'));
 for(const p of rec.sort((a,b)=>b.pagoEm-a.pagoEm)){const d=el('div','','ped');d.append(el('div',p.nome+' · '+brl(p.centavos)),el('small',p.item),el('small','Pediu: '+quandoTxt(p.quando)),el('small','Pagou: '+quandoTxt(p.pagoEm)),botao('Desfazer pagamento',()=>col.doc(p.id).update({pago:false,pagoEm:null})));out.push(d)}
 $('resumo').replaceChildren(...out);
}let col,pedidos=[];
function render(){
 const g=new Map();let total=0;
 for(const p of pedidos){if(p.pago)continue;const k=String(p.nome).trim().toLocaleLowerCase('pt-BR');if(!g.has(k))g.set(k,{nome:p.nome,soma:0,itens:[]});const c=g.get(k);c.soma+=p.centavos;c.itens.push(p);total+=p.centavos}
 $('total').textContent=brl(total);
 $('nomes').replaceChildren(...[...g.values()].map(c=>{const o=el('option');o.value=c.nome;return o}));
 $('lista').replaceChildren(...[...g].sort((a,b)=>a[1].nome.localeCompare(b[1].nome,'pt-BR')).map(([k,c])=>{
  const d=el('details','','cli');d.open=abertos.has(k);d.ontoggle=()=>d.open?abertos.add(k):abertos.delete(k);
  const s=el('summary'),n=el('span',c.nome),dd=dias(Math.min(...c.itens.map(p=>p.quando)));
  n.append(el('small',dd===0?'Pedido de hoje':(dd>=7?'⚠ ':'')+dd+(dd===1?' dia':' dias')+' sem pagar',dd>=7?'alerta':'alerta ok'));s.append(n,el('b',brl(c.soma)));d.append(s);
  for(const p of c.itens.sort((a,b)=>a.quando-b.quando)){
   const r=el('div','','ped');r.append(el('div',p.item+' · '+brl(p.centavos)),el('small',quandoTxt(p.quando)));
   const a=el('div','','acoes');a.append(botao('Pagou',()=>col.doc(p.id).update({pago:true,pagoEm:Date.now()})),botao('Apagar',()=>col.doc(p.id).delete()));r.append(a);d.append(r)}
  const t=botao('Pagou tudo ('+brl(c.soma)+')',async()=>{const em=Date.now();for(const p of c.itens)await col.doc(p.id).update({pago:true,pagoEm:em})});t.className='tudo main';d.append(t);
  return d}));
 $('alertas').replaceChildren(...[...g.values()].map(c=>({n:c.nome,v:c.soma,d:dias(Math.min(...c.itens.map(p=>p.quando)))})).filter(x=>x.d>=7).sort((a,b)=>b.d-a.d).map(x=>el('div','⚠ '+x.n+' não paga há '+x.d+' dias · '+brl(x.v))));
 resumo();
 $('msg').textContent=g.size?'Toque no nome para ver os pedidos.':'Ninguém devendo. Anote o primeiro fiado acima.';
}
function botao(rotulo,acao){const b=el('button',rotulo);let certo=false;b.onclick=async()=>{
 if(!certo){certo=true;b.textContent='Confirmar: '+rotulo.toLowerCase();setTimeout(()=>{certo=false;b.textContent=rotulo},4000);return}
 b.disabled=true;try{await acao()}catch(e){b.disabled=false;$('msg').textContent='Não salvou. Veja se há espaço no celular e tente de novo.'}};return b}
$('form').onsubmit=async e=>{e.preventDefault();const v=centavos($('valor').value),nome=$('nome').value.trim(),item=$('item').value.trim();
 const dt=$('data').value;if(!v||!nome||!item||!dt||dt>iso(new Date())){$('msg').textContent='Preencha o nome, o pedido e um valor como 12,50.';return}
 $('anotar').disabled=true;
 try{await col.doc(Date.now().toString(36)+Math.random().toString(36).slice(2,7)).set({nome,item,centavos:v,quando:dt===iso(new Date())?Date.now():new Date(dt+'T12:00').getTime(),pago:false});$('form').reset();$('data').value=iso(new Date());$('msg').textContent='Anotado: '+nome+', '+brl(v)}
 catch(err){$('msg').textContent='Não salvou. Veja se há espaço no celular e tente de novo.'}
 $('anotar').disabled=false};
try{col=banco;col.onSnapshot(s=>{pedidos=s.docs.map(d=>({...d.data(),id:d.id}));render()});$('anotar').disabled=false;}
catch(e){$('msg').textContent='Não deu para abrir os dados salvos. Não apague nada e peça ajuda.'}
window.addEventListener('storage',()=>col&&emitir());
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
$('salvar').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(ler())],{type:'application/json'}));a.download='copia-fiados-'+iso(new Date())+'.json';a.click()};
$('restaurar').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{const n=JSON.parse(await f.text()),v=Object.values(n);if(!v.length||!v.every(p=>p&&typeof p.nome==='string'&&Number.isInteger(p.centavos)&&p.quando))throw 0;
 gravar(d=>Object.assign(d,n));$('copiaMsg').textContent='Cópia restaurada.'}catch(x){$('copiaMsg').textContent='Esse arquivo não é uma cópia válida.'}
 e.target.value=''};

