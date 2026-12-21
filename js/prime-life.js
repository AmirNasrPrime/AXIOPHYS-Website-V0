(() => {
'use strict';
// Rounded readouts for selected public frames. The plots are rendered images.
// Flight, event, simulated length, mean, median, lower, upper, median RUL, bounds, reference RUL.
const moments = {
  clevis: [
    [0, "prior", 0.025, 0.025, 0.025, 0.025, 0.025, 18474, 14873, 22946, 18173],
    [1200, "inspection", 0.0318, 0.03201, 0.032, 0.0312, 0.03291, 16746, 15204, 18432, 16973],
    [3000, "gauges", 0.0461, 0.04618, 0.04618, 0.04522, 0.04718, 15177, 14241, 16165, 15173],
    [3000, "inspection", 0.0461, 0.04631, 0.04631, 0.04546, 0.0472, 15103, 14205, 16048, 15173],
    [5500, "gauges", 0.0765, 0.07584, 0.07584, 0.07481, 0.0769, 12753, 12071, 13461, 12673],
    [8000, "gauges", 0.1207, 0.11996, 0.11996, 0.11874, 0.12122, 10226, 9819, 10642, 10173],
    [10500, "inspection", 0.1777, 0.17774, 0.17774, 0.17651, 0.179, 7604, 7406, 7804, 7673],
    [12500, "gauges", 0.2302, 0.23083, 0.23083, 0.22962, 0.23207, 5587, 5470, 5704, 5673],
    [15000, "inspection", 0.3018, 0.30226, 0.30226, 0.30111, 0.30343, 3139, 3074, 3204, 3173],
    [16500, "inspection", 0.3472, 0.34787, 0.34787, 0.34672, 0.34903, 1643, 1594, 1691, 1673],
    [17700, "inspection", 0.3848, 0.3857, 0.3857, 0.38455, 0.38686, 443, 405, 481, 473],
    [18173, "gauges", 0.4, 0.401, 0.401, 0.39985, 0.40216, 0, 0, 5, 0]
  ],
  plate: [
    [0, "prior", 0.0, 0.00043, 0.0, 0.0, 0.0, 198823, 155469, 265383, 184583],
    [26764, "alarm", 0.0252, 0.02516, 0.02516, 0.02511, 0.02521, 158503, 125013, 216473, 157819],
    [70000, "gauges", 0.1158, 0.11441, 0.11405, 0.09206, 0.13882, 116925, 90731, 155839, 114583],
    [105000, "gauges", 0.2462, 0.24463, 0.24453, 0.23105, 0.25876, 80273, 74733, 86229, 79583],
    [135000, "gauges", 0.4609, 0.46054, 0.46052, 0.45388, 0.46731, 49632, 48721, 50554, 49583],
    [155000, "gauges", 0.8274, 0.8273, 0.82729, 0.82148, 0.83323, 29587, 29389, 29785, 29583],
    [158669, "gauges", 1.0706, 1.06887, 1.06341, 1.05728, 1.27687, 25945, 25914, 25976, 25914],
    [158670, "gauges", 1.2769, 1.06927, 1.06359, 1.05756, 1.27688, 25944, 25914, 25975, 25913],
    [165000, "gauges", 1.7945, 1.79494, 1.79494, 1.79296, 1.79692, 19578, 19553, 19603, 19583],
    [170000, "gauges", 2.2987, 2.29927, 2.29927, 2.29683, 2.3017, 14578, 14554, 14603, 14583],
    [179000, "gauges", 3.5276, 3.52839, 3.52839, 3.5244, 3.53238, 5578, 5554, 5602, 5583],
    [184583, "crossing", 4.7244, 4.72366, 4.72441, 4.71927, 4.72441, 0, 0, 19, 0]
  ]
};

const el = id => document.getElementById(id);
const all = q => [...document.querySelectorAll(q)];
const write = (id, text) => { el(id).textContent = text; };
const click = (id, action) => el(id).addEventListener('click',action);
const choose = (type, key) => all('[data-'+type+']').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[type] === key)));
const number = n => n.toLocaleString('en-US');
const signed = n => n > 0 ? '+' + number(n) : number(n);
const range = (a,b) => number(a) + ' – ' + number(b);
const prefix = 'assets/gazette/prime-life/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const charts = ['crack','life','error','percent'];
const dialog = el('magnify');
const hero = el('intro-film');
const film = el('movie');
const scale = [0,30,65];
const describe = {
  prior: 'Starting forecast', inspection: 'Inspection added', gauges: 'Strain update',
  alarm: 'Detection signal', crossing: 'End of replay'
};
const source = {
  clevis: 'The clevis starts with a known flaw. Strain readings and visual inspections update the forecast.',
  plate: 'The panel begins intact. Strain readings update the forecast. Gray shows the area outside the available field.'
};
let study = 'clevis', position = 8, revision = 0, shown = null, currentZoom = 1;
let timer, playing = false, ready = false, lastFrame;
const compact = matchMedia('(max-width: 1200px)');
function count() { return moments[study].length; }
function playingState(value) {
  clearTimeout(timer);
  playing = value;
  write('play', value ? 'Pause' : position === count()-1 ? 'Replay' : 'Play');
  if (value && ready) timer = setTimeout(() => move(position+1), 2100 / Number(el('pace').value));
}
function stop() { playingState(false); }
function contents(key, index) {
  const [flight,kind,length,mean,median,lo,hi,rul,lower,upper,actual] = moments[key][index];
  const panel = key === 'plate';
  const err = rul-actual;
  const state = index === 11 ? 'Study limit reached' : !panel && index === 2 ? 'Before inspection' : describe[kind];
  const signedPct = n => (n>0?'+':'') + (100*n/actual).toFixed(2).replace('-', '−') + '%';
  return {
    flight:number(flight), event:state, length:length.toFixed(4)+' in', median:median.toFixed(5)+' in',
    reading:panel ? (index===0?'Intact':index<7?'Inner branch':'Outer branch'):'Clevis bore',
    mean:'Mean '+mean.toFixed(5)+' in',rul:number(rul)+' flights',actual:'Simulated '+number(actual),
    bounds:range(lower,upper),
    'length-band':'95% · '+lo.toFixed(5)+' – '+hi.toFixed(5)+' in',
    'error-now':'Median error '+signed(err)+' flights',
    'percent-now':(actual ? signedPct(err) : 'Undefined at zero life')+' · Signed log scale',
    'dot-name': panel ? 'Gauge estimates' : 'Inspections',
    'model-title':panel?'Full plate':'Full clevis', 'tip-title':panel?'Hole detail':'Bore detail',
    explain:panel && (index===6 || index===7) ?
      (index===6?'Before':'After')+' the branch change. The reported length changes as growth crosses the hole. The model uses the nearest field on each branch.' :
      panel && index===11 ? 'Comparison endpoint. The last strain reading has already been included.' :
      !panel && index===11 ? 'The inspection alert came first. The simulation continues here solely to check the forecast.' :
      !panel && index===0 ? 'Known starting flaw. The inferred line begins with the first gauge update.' :
      !panel && (index===2 || index===3) ? (index===2 ? 'Strain readings only at this step. Select Next to add the inspection.' : 'Inspection included. The forecast changed at the same flight.') : source[key]
  };
}
function imageFiles(key,index,field,view,mult) {
  const fieldStep = key==='clevis' && index===3 ? 2 : index;
  const base = prefix+'fields/'+key+'-'+fieldStep+'-'+field+'-';
  const files = {full:base+(key==='clevis'?view:'full')+'.webp',tip:base+['tip0','tip30','tip'][mult]+'.webp'};
  for (const plot of charts) files[plot] = prefix + (compact.matches?'compact/':'charts/') + key+'-'+index+'-'+plot+'.webp';
  return files;
}
function loadImage(file) {
  const image = new Image();
  image.src = file;
  return image.decode().then(()=>image);
}
// Swap a complete checkpoint after decoding to keep the six figures in step.
async function move(index) {
  clearTimeout(timer);
  const token = ++revision;
  const key = study;
  position = Math.max(0,Math.min(count()-1,index));
  const mult = Number(el('factor').value);
  const field = el('quantity').value;
  const files = imageFiles(key,position,field,el('camera').value,mult);
  el('position').value = position;
  el('studio').setAttribute('aria-busy','true');
  ready = false;
  try {
    const changed = Object.entries(files).filter(([k,v])=>el(k).src!==new URL(v,document.baseURI).href);
    const photos = await Promise.all(changed.map(([,file])=>loadImage(file)));
    if (token !== revision) return;
    const labels = contents(key,position);
    changed.forEach(([id],n) => { el(id).src = photos[n].src; });
    for (const [id,value] of Object.entries(labels)) write(id,value);
    shown = labels;
    lastFrame = {key,position,mult,field,view:el('camera').value};
    write('step',(position+1)+' / '+count());
    write('scale',scale[mult]+'×');
    el('factor').setAttribute('aria-valuetext',scale[mult]+' times displacement');
    el('position').setAttribute('aria-valuetext','Flight '+labels.flight+', '+labels.event);
    choose('study',key);
    el('camera-control').hidden = key==='plate';
    el('full').alt = (key==='plate'?'Full plate':el('camera').selectedOptions[0].text+' view of the clevis')+' at flight '+labels.flight;
    el('tip').alt = (key==='plate'?'Plate':'Bore')+' detail at flight '+labels.flight+' showing '+el('quantity').selectedOptions[0].text.toLowerCase();
    write('jump',key==='plate'?'Branch change':'Inspection at 3,000');
    for (const name of ['prev','back']) el(name).disabled = position===0;
    for (const name of ['next','forward']) el(name).disabled = position===count()-1;
    if (dialog.open) updateDialog();
    if (!playing) write('status','Flight '+labels.flight+'. '+labels.event+'. Median remaining life '+labels.rul+'.');
    ready = true;
    playingState(playing && position < count()-1);
  } catch {
    if (token !== revision) return;
    // A failed download must leave the controls on the last complete frame.
    if (lastFrame) {
      study=lastFrame.key;
      position=lastFrame.position;
      el('camera').value=lastFrame.view;
      el('factor').value=lastFrame.mult;
      el('quantity').value=lastFrame.field;
      el('position').value=position;
      ready=true;
    }
    stop();
    const problem='Unable to load this checkpoint. Choose another step or retry.';
    write('explain',problem);
    write('status',problem);
  } finally {
    if (token === revision) el('studio').setAttribute('aria-busy','false');
  }
}
function seek(n) {stop();move(n);}
function setStudy(key, index = key === 'clevis' ? 8 : 9) {
  stop();
  study=key;
  el('camera').value='full';
  el('factor').value='0';
  move(index);
}
all('[data-study]').forEach(b => b.onclick = () => setStudy(b.dataset.study));
click('restart',()=>seek(0));
click('prev',()=>seek(position-1));
click('next',()=>seek(position+1));
click('jump',()=>seek(study==='plate'?6:2));
click('play',()=>{
  if (playing) return stop();
  hero.pause();
  film.pause();
  if (position===count()-1) move(0);
  else if (!ready) move(position);
  playingState(true);
});
el('position').oninput = e=>seek(Number(e.target.value));
el('pace').onchange = ()=>playingState(playing);
for (const id of ['factor','quantity','camera']) el(id).oninput = ()=>move(position);
compact.addEventListener('change',()=>move(position));

let zoomTarget;
function zoom(mult) {
  currentZoom = Math.max(1,Math.min(4,mult));
  const box=el('large').parentElement;
  const img=el('large');
  img.style.width = (currentZoom*100)+'%';
  img.style.height = (currentZoom*100)+'%';
  box.style.gridTemplateColumns='100%';
  box.style.gridTemplateRows='100%';
  img.style.justifySelf='start';
  img.style.alignSelf='start';
  box.scrollLeft = box.clientWidth*(currentZoom-1)/2;
  box.scrollTop = box.clientHeight*(currentZoom-1)/2;
  el('minus').disabled=currentZoom<=1;
  el('plus').disabled=currentZoom>=4;
}
function updateDialog() {
  const src = el(zoomTarget);
  const title = src.closest('section').querySelector('h3').innerText.replace(/\s+/g,' ');
  write('figure-name',title+' · Flight '+shown.flight);
  el('large').alt=src.alt;
  el('large').src=src.src;
  const legend=src.closest('section').querySelector('.legend');
  const note = el('quantity').selectedOptions[0].text+' · '+shown.length+' · '+(zoomTarget==='tip'?'Detail at '+el('scale').textContent:'Undeformed overview');
  const caption=el('big-caption');
  caption.replaceChildren();
  if (legend) caption.append(legend.cloneNode(true));
  caption.querySelectorAll('[id]').forEach(t=>t.removeAttribute('id'));
  caption.append(document.createTextNode(legend?'Horizontal axis · Number of flights':note));
}
all('[data-open]').forEach(button=>{
  button.setAttribute('aria-label','Enlarge '+button.querySelector('img').alt.toLowerCase());
  button.onclick=()=>{
    if (!shown) return;
    stop();zoomTarget=button.dataset.open;
    updateDialog();dialog.showModal();zoom(1);
  };
});
click('plus',()=>zoom(currentZoom+.5));
click('minus',()=>zoom(currentZoom-.5));
click('reset-zoom',()=>zoom(1));
click('back',()=>seek(position-1));
click('forward',()=>seek(position+1));
dialog.querySelector('.exit').onclick=()=>dialog.close();
function expanded(){return Boolean(document.fullscreenElement || el('studio').classList.contains('is-wide'));}
function updateExpand(){
  const label=expanded()?'Exit fullscreen':'Enter fullscreen';
  const button=el('expand');
  button.title=label;
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-pressed',String(expanded()));
}
click('expand',async()=>{
  const player=el('studio');
  if (document.fullscreenElement) await document.exitFullscreen();
  else if(player.classList.contains('is-wide'))player.classList.remove('is-wide');
  else try {await player.requestFullscreen();} catch { player.classList.add('is-wide'); }
  updateExpand();
});
document.addEventListener('fullscreenchange',updateExpand);
document.addEventListener('keydown',e=>{
  if (dialog.open && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();seek(position+(e.key==='ArrowRight'?1:-1));
  } else if (!dialog.open && e.key==='Escape' && el('studio').classList.contains('is-wide')){
    el('studio').classList.remove('is-wide');updateExpand();
  }
});

// One new observation, same flight. Each interval uses the same horizontal scale.
let inspection=2;
function compare(input){
  inspection=input==='before'?2:3;
  choose('check',input);
  write('comparison-label',inspection===2?'Before inspection':'After inspection');
  write('comparison-life',number(moments.clevis[inspection][7]));
  for (const [id,i] of [['interval-a',2],['interval-b',3]]) {
    const [center,low,high]=moments.clevis[i].slice(7,10);
    const row=el(id);
    row.classList.toggle('active',i===inspection);
    row.querySelector('i').style.left=(low-14000)/24+'%';
    row.querySelector('i').style.width=(high-low)/24+'%';
    row.querySelector('b').style.left=(center-14000)/24+'%';
    row.setAttribute('aria-label','Median '+number(center)+', interval '+range(low,high));
  }
  write('inspection-caption',inspection===2?
    'Before the visual reading, the median crack estimate is 0.04618 in. The forecast exceeds the simulated remaining life by four flights.':
    'The median crack estimate rises to 0.04631 in. The interval narrows by 81 flights, but the forecast now falls 70 flights short of the simulated outcome.');
}
all('[data-check]').forEach(b=>b.onclick=()=>compare(b.dataset.check));
click('inspect-jump',()=>setStudy('clevis',inspection));
compare('before');

const paths = {
 engineering:['Structural response','See where loads concentrate stress in the part.','Choose a part and load case to put the measured strain in context.'],
 operation:['Estimated damage','Follow the estimated crack length and the uncertainty around it.','The simulated strain history provides new information between inspections.'],
 inspection:['Remaining life','Compare an updated forecast with the earlier range of remaining flights.','A direct crack reading can move the forecast in either direction. Maintenance history provides context for engineering review.']
};
let flowTimer;
function updatePath(key) {
  choose('flow',key);
  const [title,copy,description] = paths[key];
  write('output-title',title);write('output-copy',copy);write('flow-description',description);
  el('flow').classList.remove('transmit');
  if (!reduced.matches) {void el('flow').offsetWidth; el('flow').classList.add('transmit');}
}
function endFlow(){clearTimeout(flowTimer);flowTimer=undefined;write('run-flow','Play workflow ▷');}
function trace(n) {
  if (n===3) return endFlow();
  updatePath(Object.keys(paths)[n]);
  write('run-flow','Pause workflow');
  flowTimer=setTimeout(()=>trace(n+1),3800);
}
all('[data-flow]').forEach(b=>b.onclick=()=>{endFlow();updatePath(b.dataset.flow);});
click('run-flow',()=>flowTimer ? endFlow() : trace(0));
updatePath('engineering');

const captions={
 clevis:['3D clevis · Stress contours','The full clevis and the same bore at higher magnification. The crack starts at the bore and extends to the right. Colors show relative von Mises stress.'],
 plate:['2D plate · Stress contours','The plate and its crack region stay fixed. Growth starts toward the oval opening, then transfers to the other side of the hole. Gray areas lack field data.'],
 'clevis-forecast':['3D clevis · Forecast','At six seconds the visual inspection changes the forecast at flight 3,000. The history of issued predictions is preserved.'],
 'plate-forecast':['2D plate · Forecast','At 18 seconds, the forecast at flight 170,000 is five flights short of the simulated remaining life. Relative error is undefined at the end.']
};
// Video time is condensed between the displayed flight milestones.
const cuts = {"clevis":[[0,0],[23,0],[45,1200],[76,3000],[80,3000],[117,5500],[151,8000],[190,10500],[225,12500],[280,15000],[320,16500],[357,17700],[376,18173],[399,18173]],"plate":[[0,0],[23,0],[43,26764],[67,70000],[97,105000],[129,135000],[171,155000],[202,158669],[211,158669],[212,158670],[221,158670],[247,165000],[280,170000],[324,179000],[352,182600],[376,184583],[399,184583]]};
let movieKey;
function flightAt(seconds) {
  const [key, forecast] = movieKey.split('-');
  if (forecast) return moments[key][Math.min(11,Math.floor(seconds/2))][0];
  const frame = Math.min(399, Math.floor(seconds*20+1e-5));
  const points = cuts[key];
  const i = points.findIndex(([f])=>f>=frame);
  if (i<=0) return 0;
  const [x,a]=points[i-1], [y,b]=points[i];
  return Math.round(a+(b-a)*(frame-x)/(y-x));
}
function updateClock(time){
  write('movie-flight','Flight '+number(flightAt(time)));
}
film.onseeked=()=>{if (film.readyState>=2)updateClock(film.currentTime);};
if (film.requestVideoFrameCallback) {
  const tick = (_,frame)=>{
    updateClock(frame.mediaTime);
    film.requestVideoFrameCallback(tick);
  };
  film.requestVideoFrameCallback(tick);
} else film.ontimeupdate=film.onseeked;
function selectFilm(key) {
  movieKey=key;
  el('film-file').href=prefix+'media/'+key+'.mp4';
  updateClock(key==='clevis-forecast'?16:key==='plate-forecast'?18:14);
  const [name,caption]=captions[key];
  choose('movie',key);
  film.setAttribute('aria-label',name);
  write('movie-title',name);write('film-caption',caption);
  film.classList.toggle('forecast-film',key.endsWith('forecast'));
  film.parentElement.querySelector('.cinema-bar img').hidden=key.endsWith('forecast');
}
selectFilm('clevis');
all('[data-movie]').forEach(b=>b.onclick=()=>{
  const key=b.dataset.movie;
  if (b.getAttribute('aria-pressed')!=='true') {
    selectFilm(key);
    film.poster=prefix+'media/'+key+'.webp';
    film.src=prefix+'media/'+key+'.mp4';
  }
  film.play().catch(()=>{film.controls=true;});
});
film.onplay=()=>{stop();hero.pause();};
const introButton=el('intro-play');
function introLabels(){
 const label=hero.ended?'Replay':hero.paused?'Play':'Pause';
 introButton.innerHTML='<span aria-hidden="true">'+(hero.paused?'▶':'Ⅱ')+'</span>'+label;
 introButton.setAttribute('aria-label',label+' opening animation');
}
function startIntro(){
 if(!hero.hasAttribute('src'))hero.src=hero.dataset.src;
 hero.play().catch(introLabels);
}
click('intro-play',()=>hero.paused ? startIntro() : hero.pause());
hero.onplay=()=>{film.pause();stop();introLabels();};
hero.onpause=hero.onended=introLabels;
hero.ontimeupdate=()=>el('intro-progress').value=hero.currentTime;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stop();hero.pause();film.pause();endFlow();}
});
reduced.addEventListener('change',()=>{if(reduced.matches){hero.pause();stop();endFlow();}});
const visibility = new IntersectionObserver(entries=>{
  for (const entry of entries) {
    if(entry.target===hero && !entry.isIntersecting)hero.pause();
    if(entry.target===el('studio')){
      if(entry.isIntersecting && !shown && !ready)move(position);
      if(!entry.isIntersecting && !dialog.open)stop();
    }
  }
});
visibility.observe(hero);
visibility.observe(el('studio'));
if(!reduced.matches && !navigator.connection?.saveData && !location.hash && !document.hidden)startIntro();
})();
