// Contacto para reportes: completá whatsappNumber (formato internacional sin +) o email.
const CONFIG={whatsappNumber:"",email:"",dataFile:"canciones.json",massesFile:"misas.json"};
const $=s=>document.querySelector(s);
let db={books:[],moments:[],songs:[]},current=null,wake=null,scrollTimer=null,favoritesOnly=false,transpose=0,massData=[],officialMassData={celebrations:[]},parishSlideIndex=0;
const norm=s=>String(s??"").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ñ/g,"n").replace(/[¿¡?!.,;:#()"'“”]/g," ").replace(/\s+/g," ").trim();
const tr=(es,fr)=>localStorage.getItem("language")==="fr"?(fr||es):es;
function saved(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
function put(k,v){localStorage.setItem(k,JSON.stringify(v))}
function initMasses(){
 let lists=saved("massLists",null);
 if(!Array.isArray(lists)||!lists.length){lists=[{id:"misa-"+Date.now(),name:"Mi primera misa",songIds:saved("mass",[])}];put("massLists",lists);put("activeMass",lists[0].id)}
 massData=lists;
 if(!massData.some(x=>x.id===saved("activeMass",null)))put("activeMass",massData[0].id);
}
function activeMass(){if(!massData.length)initMasses();return massData.find(x=>x.id===saved("activeMass",null))||massData[0]}
async function loadData(){
 try{let r=await fetch(CONFIG.dataFile,{cache:"no-store"});if(!r.ok)throw Error("HTTP");db=await r.json();put("cancionero-data",db)}
 catch(e){db=saved("cancionero-data",db);if(!db.songs.length)$("#songList").textContent=tr("No se pudo cargar el catálogo. Conectate una vez para la primera carga.","Catalogue indisponible. Connectez-vous une première fois.")}
 buildFilters();renderList();initMasses();renderMass();importMagicLink();loadOfficialMasses();
}
async function loadOfficialMasses(){
 const host=$("#officialMasses");if(!host)return;
 try{const r=await fetch(CONFIG.massesFile,{cache:"no-store"});if(!r.ok)throw Error("HTTP");officialMassData=await r.json();put("official-masses-cache",officialMassData);}
 catch(e){officialMassData=saved("official-masses-cache",{celebrations:[]});}
 renderOfficialMasses();
}
function renderOfficialMasses(){
 const host=$("#officialMasses");if(!host)return;host.innerHTML="";
 const list=Array.isArray(officialMassData)?officialMassData:(officialMassData.celebrations||[]);
 if(!list.length){host.innerHTML=`<p class="muted">${tr("No hay celebraciones publicadas por el momento.","Aucune célébration n’est publiée pour le moment.")}</p>`;return}
 list.forEach(m=>{const card=document.createElement("article");card.className="officialMass";const title=document.createElement("strong");title.textContent=m.title||m.name||"Misa";card.append(title);const detail=document.createElement("div");detail.textContent=[m.day,m.date,m.time,m.place,m.notes].filter(Boolean).join(" · ");card.append(detail);host.append(card)});
}
const parishSlides=["parroquia.jpg","parroquia-2.jpg","parroquia-3.jpg","parroquia-4.jpg"];
function showParishSlide(i){parishSlideIndex=(i+parishSlides.length)%parishSlides.length;const img=$("#parishSlide");if(img){img.src=parishSlides[parishSlideIndex];$("#slideCount").textContent=`${parishSlideIndex+1} / ${parishSlides.length}`}}
$("#parishPrev").onclick=()=>showParishSlide(parishSlideIndex-1);$("#parishNext").onclick=()=>showParishSlide(parishSlideIndex+1);
function chooseSanctuaryBackground(){const pics=["fondo-1.jpg","fondo-2.jpg","fondo-3.jpg"];const chosen=pics[Math.floor(Math.random()*pics.length)];document.body.style.setProperty("--sanctuary-bg",`url("${chosen}")`)}
chooseSanctuaryBackground();
function buildFilters(){
 let m=$("#momentFilter"),b=$("#bookFilter");m.innerHTML=`<option value="">${tr("Todos los momentos","Tous les moments")}</option>`;
 [...new Set([...(db.moments||[]),...db.songs.flatMap(s=>s.momentos||[])])].sort().forEach(x=>m.add(new Option(x,x)));
 b.innerHTML=`<option value="">${tr("Todos los cancioneros","Tous les recueils")}</option>`;
 (db.books||[]).forEach(x=>b.add(new Option(x.name,x.id)));
}
function rankSong(s,q){
 if(!q)return 9;
 const sources=s.sources||[];
 // Prioridad absoluta: número Junín, luego otros números, después título, finalmente letra.
 if(sources.some(x=>x.bookId==="junin"&&String(x.number)===q))return 0;
 if(sources.some(x=>String(x.number)===q))return 1;
 if(sources.some(x=>x.bookId==="junin"&&String(x.number).startsWith(q)))return 2;
 if(sources.some(x=>String(x.number).startsWith(q)))return 3;
 if(norm(s.title).includes(q))return 4;
 if((s.sections||[]).some(x=>norm(x.text).includes(q)))return 5;
 return 99;
}
function renderList(){
 const q=norm($("#search").value),moment=$("#momentFilter").value,book=$("#bookFilter").value,favs=saved("favorites",[]);
 let arr=db.songs.filter(s=>(!favoritesOnly||favs.includes(s.id))&&(!moment||(s.momentos||[]).includes(moment))&&(!book||(s.sources||[]).some(x=>x.bookId===book))&&(!q||rankSong(s,q)<99));
 arr.sort((a,b)=>rankSong(a,q)-rankSong(b,q)||sourcePriority(a)-sourcePriority(b)||titleNumber(a)-titleNumber(b));
 $("#songList").innerHTML="";$("#songView").hidden=true;$("#songList").hidden=false;
 arr.forEach(s=>{let el=document.createElement("article");el.className="songCard";
 el.innerHTML=`<h3>${esc(s.title)}</h3><div class="badges">${(s.sources||[]).map(x=>`<span class="badge">${esc(x.book)} #${esc(x.number)}</span>`).join("")}</div><button>${tr("Ver canto","Voir le chant")}</button>`;
 el.querySelector("button").onclick=()=>openSong(s.id);$("#songList").append(el)});
 if(!arr.length)$("#songList").innerHTML=`<p class="muted">${tr("No se encontraron cantos.","Aucun chant trouvé.")}</p>`;
}
function applyLanguage(){
 if(localStorage.getItem("language")!=="fr")return;
 document.documentElement.lang="fr";document.title="Chansonnier de Junín";
 $(".heroText p").textContent="Notre-Dame-des-Neiges et Laura Vicuña";
 $("#favoritesBtn").textContent="★ Favoris";$("#aboutBtn").textContent="La paroisse";
 $("#search").placeholder="Rechercher par numéro, titre ou phrase...";
 $("#settingsBtn").textContent="Réglages";$("#aboutView h2").textContent="Notre paroisse";
 $("#aboutView h3").textContent="Poème du P. Julián Zini";$("#backFromAbout").textContent="Retour au chansonnier";
 $("#settingsView h2").textContent="Réglages";$("#massView h2").textContent="Listes de messe";
 $("#massView p").textContent="Ajoutez des chants depuis chaque fiche et réorganisez-les avec les flèches.";
 const lab=[...$("#settingsView").querySelectorAll("label")];["Langue ","Mode sombre","Garder l’écran allumé","Afficher les accords par défaut","Notation des accords "].forEach((txt,i)=>{if(lab[i]?.firstChild?.nodeType===3)lab[i].firstChild.textContent=txt});
 $("#newMass").textContent="＋ Nouvelle liste";$("#renameMass").textContent="Renommer";$("#deleteMass").textContent="Supprimer";
 $("#shareMass").textContent="Partager sur WhatsApp";$("#importMassBtn").textContent="Importer une liste";
 $("#closeSettings").textContent="Fermer";$("footer").firstChild.textContent="Fonctionne hors connexion après le premier chargement. ";
}
function sourcePriority(s){return Math.min(9,...(s.sources||[]).map(x=>Number(x.priority)||9))}
function titleNumber(s){let x=(s.sources||[]).find(x=>x.bookId==="junin")||(s.sources||[])[0];return Number(x?.number)||99999}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openSong(id){
 stopScroll();current=db.songs.find(s=>s.id===id);if(!current)return;window.scrollTo({top:0,behavior:"instant"});
 $("#songList").hidden=true;let v=$("#songView");v.hidden=false;transpose=0;
 let show=localStorage.getItem("showChords")==="true",songHasChords=(current.sections||[]).some(s=>/\[[^\]]+\]/.test(s.text||""))||!!current.chords?.text,html=`<button id="back">← ${tr("Volver","Retour")}</button><h2>${esc(current.title)}</h2><div class="badges">${(current.sources||[]).map(x=>`<span class="badge">${esc(x.book)} #${esc(x.number)}</span>`).join("")}</div>`;
 html+=`<div class="songActions"><button id="quickChords" class="secondary" ${songHasChords?"":"disabled title=\"No hay acordes registrados para esta ficha\""}>🎸 ${tr("Acordes","Accords")} ${show?"✓":"○"}</button><button id="fav">${saved("favorites",[]).includes(id)?"★ Favorito":"☆ Favorito"}</button><button id="addMass">＋ ${tr("Lista de Misa","Liste de messe")}</button><button id="fontDown">A−</button><button id="fontUp">A＋</button></div>`;
 for(let s of current.sections||[])html+=`<div class="${s.type==="chorus"?"chorus":"verse"}">${s.label?`<strong>${esc(s.label)}</strong>\n`:""}${renderChordText(s.text,transpose,localStorage.getItem("notation")||"latin",show)}</div>`;
 if(current.audio)html+=`<audio controls preload="none" src="${esc(current.audio)}"></audio>`;
 if(songHasChords)html+=`<section class="panel"><div id="chordArea" ${show?"":"hidden"}><div class="songActions"><button id="transposeDown">−1</button><button id="transposeUp">＋1</button><label>${tr("Notación","Notation")} <select id="notationSong"><option value="latin">Do Re Mi</option><option value="american">C D E</option></select></label></div>${current.cejilla?`<span class="badge">Cejilla ${esc(current.cejilla)}</span>`:""}</div></section>`;
 html+=`<div class="songActions"><button id="auto">▶ ${tr("Auto-scroll","Défilement auto")}</button><label>${tr("Velocidad","Vitesse")} <input id="speed" type="range" min="1" max="5" value="${saved("scrollSpeed",2)}"></label><button id="report" class="small">${tr("¿Un error en la letra o acordes?","Une erreur dans les paroles ou accords ?")}</button></div>`;
 if((current.related||[]).length)html+=`<section class="related"><strong>${tr("Otras versiones relacionadas","Autres versions liées")}</strong><div>${current.related.map(r=>{let target=db.songs.find(x=>x.id===r.songId);return target?`<button class="secondary relatedBtn" data-id="${esc(r.songId)}">${esc(r.label||sourceLabel(target))}</button>`:""}).join("")}</div><small class="muted">${tr("Coincidencia de título; las fichas y sus letras se mantienen separadas.","Titre identique ou proche ; les fiches et paroles restent séparées.")}</small></section>`;
 v.innerHTML=html;v.style.fontSize=(Number(localStorage.getItem("fontSize"))||18)+"px";
 $("#back").onclick=()=>{v.hidden=true;$("#songList").hidden=false};
 $("#quickChords").onclick=()=>{let next=localStorage.getItem("showChords")!=="true";localStorage.setItem("showChords",next);$("#quickChords").textContent=`🎸 ${tr("Acordes","Accords")} ${next?"✓":"○"}`;document.querySelectorAll(".chordTag").forEach(x=>x.hidden=!next);if($("#chordArea"))$("#chordArea").hidden=!next};
 $("#fav").onclick=()=>{let a=saved("favorites",[]);a=a.includes(id)?a.filter(x=>x!==id):[...a,id];put("favorites",a);$("#fav").textContent=a.includes(id)?"★ Favorito":"☆ Favorito"};
 $("#addMass").onclick=()=>{let m=activeMass();if(!m.songIds.includes(id)){m.songIds.push(id);saveMasses()}renderMass();$("#addMass").textContent=tr("Agregado ✓","Ajouté ✓")};
 $("#fontDown").onclick=()=>font(-1);$("#fontUp").onclick=()=>font(1);
 function font(d){let size=Math.max(14,Math.min(32,(Number(localStorage.getItem("fontSize"))||18)+d));localStorage.setItem("fontSize",size);v.style.fontSize=size+"px"}
 if(songHasChords){$("#notationSong").value=localStorage.getItem("notation")||"latin";const redraw=()=>{v.querySelectorAll(".chordTag").forEach(el=>el.textContent=transposeChord(el.dataset.raw,transpose,$("#notationSong").value))};$("#transposeDown").onclick=()=>{transpose--;redraw()};$("#transposeUp").onclick=()=>{transpose++;redraw()};$("#notationSong").onchange=e=>{localStorage.setItem("notation",e.target.value);redraw()}}
 $("#auto").onclick=autoScroll;$("#speed").onchange=e=>put("scrollSpeed",Number(e.target.value));$("#report").onclick=reportError;
 v.querySelectorAll(".relatedBtn").forEach(b=>b.onclick=()=>openSong(b.dataset.id));
}
function sourceLabel(s){let x=(s.sources||[])[0];return x?`Ver versión de ${x.book} #${x.number}`:s.title}
function renderChordText(text,shift,notation,show){
 return esc(text).replace(/\[([^\]]+)\]/g,(all,ch)=>ch.trim()?`<span class="chordTag" data-raw="${esc(ch)}" ${show?"":"hidden"}>${esc(transposeChord(ch,shift,notation))}</span>`:"");
}
function transposeChord(raw,shift,notation){
 const latin=["Do","Do#","Re","Mib","Mi","Fa","Fa#","Sol","Lab","La","Sib","Si"],amer=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
 const map={"Do":0,"Do#":1,"Re":2,"Re#":3,"Mib":3,"Mi":4,"Fa":5,"Fa#":6,"Sol":7,"Sol#":8,"Lab":8,"La":9,"La#":10,"Sib":10,"Si":11,"C":0,"C#":1,"D":2,"D#":3,"Eb":3,"E":4,"F":5,"F#":6,"G":7,"G#":8,"Ab":8,"A":9,"A#":10,"Bb":10,"B":11};
 const parts=String(raw).split("/");let root=parts[0],rest="",found=null;
 const roots=["Do#","Mib","Fa#","Sol#","Lab","Sib","Re#","La#","C#","D#","Eb","F#","G#","Ab","A#","Bb","Do","Re","Mi","Fa","Sol","La","Si","C","D","E","F","G","A","B"];
 for(const r of roots){if(root.toLowerCase().startsWith(r.toLowerCase())){found=r;rest=root.slice(r.length);break}}
 if(!found||map[found]===undefined)return `[${raw}]`;
 const out=notation==="american"?amer:latin;
 let result=out[(map[found]+shift%12+12)%12]+rest;
 if(parts.length>1){let bass=parts.slice(1).join("/");let bassToken=transposeChord(bass,shift,notation);result+="/"+bassToken.replace(/^\[|\]$/g,"")}
 return `[${result}]`;
}
function transposeText(text,shift,notation){
 const latin=["Do","Do#","Re","Mib","Mi","Fa","Fa#","Sol","Lab","La","Sib","Si"],amer=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
 const map={"Do":0,"Do#":1,"Re":2,"Mib":3,"Mi":4,"Fa":5,"Fa#":6,"Sol":7,"Lab":8,"La":9,"Sib":10,"Si":11,"C":0,"C#":1,"D":2,"Eb":3,"E":4,"F":5,"F#":6,"G":7,"Ab":8,"A":9,"Bb":10,"B":11};
 return text.replace(/\[([A-Ga-g](?:#|b)?|Do#?|Re#?|Mib?|Mi|Fa#?|Sol#?|La#?|Sib?|Si)(m|7|maj7|sus4|dim|aug)?\]/g,(all,ch,suf="")=>{let idx=map[ch]??map[ch[0]?.toUpperCase()+ch.slice(1).toLowerCase()];if(idx==null)return all;let arr=notation==="american"?amer:latin;return `[${arr[(idx+shift%12+12)%12]}${suf}]`})
}
function stopScroll(){if(scrollTimer){clearInterval(scrollTimer);scrollTimer=null}}
function autoScroll(){if(scrollTimer){stopScroll();$("#auto").textContent="▶ "+tr("Auto-scroll","Défilement auto");return}let speed=Number($("#speed").value);scrollTimer=setInterval(()=>window.scrollBy(0,speed),100);$("#auto").textContent="Ⅱ "+tr("Pausa","Pause")}
function reportError(){let msg=encodeURIComponent(`Hola, encontré un posible error en "${current.title}". ¿Podrían revisarlo?`);if(CONFIG.whatsappNumber)location.href=`https://wa.me/${CONFIG.whatsappNumber}?text=${msg}`;else if(CONFIG.email)location.href=`mailto:${CONFIG.email}?subject=Error%20en%20el%20cancionero&body=${msg}`;else alert("Configurá CONFIG.whatsappNumber o CONFIG.email al comienzo de app.js para recibir reportes.")}
function saveMasses(){put("massLists",massData);}
function renderMass(){
 initMasses();let lists=saved("massLists",[]),sel=$("#massSelect");sel.innerHTML="";lists.forEach(m=>sel.add(new Option(m.name,m.id)));sel.value=saved("activeMass",lists[0].id);
 let m=activeMass();$("#massName").textContent=m.name;let ol=$("#massList");ol.innerHTML="";
 m.songIds.forEach((id,i)=>{let s=db.songs.find(x=>x.id===id);if(!s)return;let li=document.createElement("li"),name=document.createElement("span");name.className="songTitle";name.textContent=s.title;let up=mkBtn("↑",()=>reorder(i,-1)),dn=mkBtn("↓",()=>reorder(i,1)),rm=mkBtn("×",()=>{m.songIds.splice(i,1);saveMasses();renderMass()});li.append(name,up,dn,rm);ol.append(li)});
}
function mkBtn(txt,fn){let b=document.createElement("button");b.textContent=txt;b.className="secondary";b.onclick=fn;return b}
function reorder(i,d){let m=activeMass(),j=i+d;if(j<0||j>=m.songIds.length)return;[m.songIds[i],m.songIds[j]]=[m.songIds[j],m.songIds[i]];saveMasses();renderMass()}
function newMass(){let name=prompt(tr("Nombre de la nueva lista:","Nom de la nouvelle liste :"));if(!name?.trim())return;let m={id:"misa-"+Date.now(),name:name.trim(),songIds:[]};massData.push(m);saveMasses();put("activeMass",m.id);renderMass()}
function renameMass(){let m=activeMass(),name=prompt(tr("Nuevo nombre:","Nouveau nom :"),m.name);if(!name?.trim())return;m.name=name.trim();saveMasses();renderMass()}
function deleteMass(){let lists=massData,m=activeMass();if(lists.length===1){if(!confirm(tr("Es la única lista. ¿Vaciarla?","C'est la seule liste. La vider ?")))return;m.songIds=[];saveMasses()}else{if(!confirm(tr("¿Eliminar esta lista?","Supprimer cette liste ?")))return;lists=lists.filter(x=>x.id!==m.id);massData=lists;put("massLists",massData);put("activeMass",lists[0].id)}renderMass()}
function listMessage(m){
 let songs=m.songIds.map(id=>db.songs.find(s=>s.id===id)).filter(Boolean);
 let readable=songs.map((s,i)=>`${i+1}. ${s.title} (${(s.sources||[]).map(x=>x.book+" #"+x.number).join(" / ")})`).join("\n");
 let encoded=btoa(unescape(encodeURIComponent(JSON.stringify({name:m.name,ids:songs.map(s=>s.id)}))));
 let url=new URL(location.href);url.searchParams.set("misa",encoded);
 return `${m.name}\n${readable}\n\nAbrir/importar en Cancionero Junín:\n${url.href}`;
}
$("#shareMass").onclick=()=>{let m=activeMass();location.href="https://wa.me/?text="+encodeURIComponent(listMessage(m))};
function importMagicLink(){let x=new URLSearchParams(location.search).get("misa");if(!x)return;try{let obj=JSON.parse(decodeURIComponent(escape(atob(x)))),ids=Array.isArray(obj)?obj:obj.ids||[];let valid=ids.filter(id=>db.songs.some(s=>s.id===id));let m={id:"misa-"+Date.now(),name:obj.name||"Lista importada",songIds:valid};massData.push(m);saveMasses();put("activeMass",m.id);renderMass();alert(tr("Lista de Misa importada.","Liste de messe importée."));let u=new URL(location.href);u.searchParams.delete("misa");history.replaceState({}, "",u)}catch{alert(tr("No se pudo importar la lista compartida.","Impossible d'importer la liste partagée."))}}
function importTextList(){
 let raw=$("#importText").value,match=raw.match(/jun[ií]n\s*[:#-]\s*([^\n]+)/i),nums=match?[...match[1].matchAll(/\d{1,3}/g)].map(x=>x[0]):[...raw.matchAll(/#\s*(\d{1,3})/g)].map(x=>x[1]);
 if(!nums.length){alert(tr("No encontré números. Probá: Junín: 14, 41, 102","Aucun numéro trouvé. Exemple : Junín : 14, 41, 102"));return}
 let ids=[];for(let n of nums){let s=db.songs.find(s=>(s.sources||[]).some(x=>x.bookId==="junin"&&String(x.number)===n));if(s&&!ids.includes(s.id))ids.push(s.id)}
 if(!ids.length){alert(tr("No encontré esos números de Junín en el catálogo.","Aucun de ces numéros Junín n'a été trouvé."));return}
 let name=prompt(tr("Nombre de la lista importada:","Nom de la liste importée :"),"Lista importada")||"Lista importada";
 let m={id:"misa-"+Date.now(),name,songIds:ids};massData.push(m);saveMasses();put("activeMass",m.id);renderMass();$("#importArea").hidden=true;$("#importText").value="";
 alert(`${tr("Lista importada:","Liste importée :")} ${ids.length} ${tr("cantos","chants")}.`);
}
$("#massSelect").onchange=e=>{put("activeMass",e.target.value);renderMass()};
$("#newMass").onclick=newMass;$("#renameMass").onclick=renameMass;$("#deleteMass").onclick=deleteMass;
$("#importMassBtn").onclick=()=>$("#importArea").hidden=!$("#importArea").hidden;$("#doImport").onclick=importTextList;
$("#favoritesBtn").onclick=()=>{favoritesOnly=!favoritesOnly;$("#favoritesBtn").textContent=favoritesOnly?"★ Todos los cantos":"★ Favoritos";renderList();window.scrollTo(0,0)};
$("#search").oninput=renderList;$("#momentFilter").onchange=renderList;$("#bookFilter").onchange=renderList;
$("#aboutBtn").onclick=()=>{$("#songList").hidden=true;$("#songView").hidden=true;$("#aboutView").hidden=false};
$("#backFromAbout").onclick=()=>{$("#aboutView").hidden=true;$("#songList").hidden=false};
$("#settingsBtn").onclick=()=>$("#settingsView").hidden=false;$("#closeSettings").onclick=()=>$("#settingsView").hidden=true;
$("#darkMode").checked=localStorage.getItem("darkMode")==="true";document.body.classList.toggle("dark",$("#darkMode").checked);
$("#darkMode").onchange=e=>{put("darkMode",e.target.checked);document.body.classList.toggle("dark",e.target.checked)};
$("#showChords").checked=localStorage.getItem("showChords")==="true";$("#showChords").onchange=e=>put("showChords",e.target.checked);
$("#notation").value=localStorage.getItem("notation")||"latin";$("#notation").onchange=e=>put("notation",e.target.value);
$("#language").value=localStorage.getItem("language")||"es";applyLanguage();$("#language").onchange=e=>{put("language",e.target.value);location.reload()};
$("#wakeLock").onchange=async e=>{try{if(e.target.checked&&"wakeLock"in navigator){wake=await navigator.wakeLock.request("screen")}else if(wake){await wake.release();wake=null}}catch{alert(tr("El navegador no permitió mantener la pantalla encendida.","Le navigateur n'a pas autorisé le maintien de l'écran allumé."))}};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js"));
$("#offlineStatus").textContent=navigator.onLine?"":"· Sin conexión";
loadData();
