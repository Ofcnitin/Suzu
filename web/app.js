(() => {
 const API=window.SUZU_API_BASE??'', $=id=>document.getElementById(id);
 const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return Array.isArray(v)?v:d}catch{return d}};
 let view=0,tab='songs',lastQuery='',seeking=false,toastTimer;
 const S={html:'',playing:false,history:read('suzu.history',[]).filter(t=>t&&t.videoId),recs:null,found:null,q:'',results:[],kind:'songs',queue:read('suzu.queue',[]).filter(t=>t&&t.videoId),playlists:read('suzu.playlists',[]).filter(p=>p&&Array.isArray(p.tracks)),current:-1,player:null,ready:false,lyrics:[],lyricsKey:'',shuffle:false,repeat:false,activePlaylist:null,busy:false};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const persist=()=>{try{localStorage.setItem('suzu.history',JSON.stringify(S.history));localStorage.setItem('suzu.queue',JSON.stringify(S.queue));localStorage.setItem('suzu.playlists',JSON.stringify(S.playlists))}catch{toast('Could not save in this browser')}};
 const toast=m=>{$('toast').textContent=m;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2000)};
 const img=(u,c='cover')=>u?`<img class="${c}" src="${esc(u)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`:'<div class="cover-fallback">♫</div>';
 const api=async path=>{const r=await fetch(API+path).catch(()=>{throw Error('Cannot reach the server. Check your connection and try again.')}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.detail||`Request failed (${r.status})`);return d};
 const plural=n=>`${n} ${n===1?'song':'songs'}`;
 
 S.queue=S.queue.filter((t,i,a)=>a.findIndex(x=>x.videoId===t.videoId)===i);
 let list=[];
 const big=u=>String(u||'').replace(/=w\d+-h\d+/,'=w544-h544');
 const pic=t=>t.thumbnail?`<img src="${esc(t.thumbnail)}" alt="" loading="lazy">`:'<span class="ph">♫</span>';
 const ref=t=>list.push(t)-1;
 const row=(t,extra='',on=false)=>{const i=ref(t);return `<div class="row ${on?'on':''}">${extra}<button class="main" data-open="${i}">${pic(t)}<span class="txt"><div>${esc(t.title)}</div><small>${esc(t.artist||t.subtitle||t.kind||'')}</small></span></button>${t.videoId?`<button class="dots" data-more="${i}" aria-label="More options">⋯</button>`:''}</div>`};
 const rows=a=>a.map(t=>row(t)).join('');
 const recent=()=>S.history.filter(t=>!t.hidden).sort((a,b)=>b.at-a.at);
 const top=()=>[...S.history].sort((a,b)=>b.plays-a.plays||b.at-a.at);
 const liked=()=>{let p=S.playlists.find(p=>p.id==='liked');if(!p){p={id:'liked',name:'Liked songs',tracks:[],thumbnail:null};S.playlists.unshift(p)}return p};
 const isLiked=t=>liked().tracks.some(x=>x.videoId===t.videoId);
 const route=()=>location.hash.slice(1)||'home';
 const go=r=>{if(route()===r)draw();else location.hash=r};
 const current=()=>S.queue[S.current];

 // Artwork sits over the player; a tap shows the video, and each new song starts covered again.
 const cover=document.createElement('button'),recover=document.createElement('button');
 cover.id='cover';cover.setAttribute('aria-label','Show video');cover.innerHTML='<img alt=""><span>Tap for video</span>';
 recover.id='recover';recover.setAttribute('aria-label','Show artwork');recover.textContent='✕';
 cover.onclick=()=>$('video').classList.add('reveal');recover.onclick=()=>$('video').classList.remove('reveal');
 $('video').append(cover,recover);
 function paintCover(t){if(!t||cover.dataset.id===t.videoId)return;cover.dataset.id=t.videoId;const i=cover.querySelector('img');i.style.visibility='';i.onerror=()=>i.style.visibility='hidden';i.src=big(t.thumbnail);$('video').classList.remove('reveal')}

 function loadPlayer(){if(S.player)return;if(window.YT?.Player){createPlayer();return}window.onYouTubeIframeAPIReady=createPlayer;if(!document.querySelector('[data-yt-api]')){const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.dataset.ytApi='1';s.onerror=()=>{s.remove();toast('Player could not load. Press play to retry.')};document.head.append(s)}}
 function createPlayer(){const t=current();if(S.player||!t)return;const id=t.videoId;S.player=new YT.Player('youtube-player',{height:'200',width:'200',videoId:id,playerVars:{playsinline:1,rel:0,controls:0,disablekb:1,fs:0,iv_load_policy:3},events:{onReady:e=>{S.ready=true;const c=current();if(!c)return;if(c.videoId!==id)e.target.loadVideoById(c.videoId);else e.target.playVideo()},onStateChange:e=>{if(e.data===3)return;S.playing=e.data===1;if(e.data===0){if(S.repeat){S.player.seekTo(0,true);S.player.playVideo()}else next()}sync()},onError:()=>{S.playing=false;sync();toast('This song cannot be played here')}}})}
 let filling='',ended=false;
 async function fill(){const seed=current();if(!seed||S.queue.length-1-S.current>=2||filling===seed.videoId)return;filling=seed.videoId;try{const d=await api('/api/radio?video_id='+encodeURIComponent(seed.videoId));if(!S.queue.includes(seed))return;const have=new Set(S.queue.map(t=>t.videoId));S.queue.push(...(d.results||[]).filter(t=>!have.has(t.videoId)).slice(0,10));persist();if(ended){ended=false;next()}else if(['player','queue'].includes(route()))draw()}catch{toast('Could not load similar songs')}finally{filling=''}}
 function playAt(i){ended=false;const t=S.queue[i];if(!t)return;S.current=i;S.playing=true;const h=S.history.find(x=>x.videoId===t.videoId);S.history=[{...t,plays:(h?.plays||0)+1,hidden:false,at:Date.now()},...S.history.filter(x=>x!==h)].slice(0,100);persist();getLyrics(t);fill();if(S.ready)S.player.loadVideoById(t.videoId);else loadPlayer();if(['player','lyrics','queue'].includes(route()))draw();else sync()}
 function enqueue(t){let i=S.queue.findIndex(x=>x.videoId===t.videoId);if(i<0){i=S.queue.push({...t})-1;persist()}return i}
 function play(t){playAt(enqueue(t));go('player')}
 function playAll(a){if(!a.length)return;S.queue=a.filter((t,i)=>a.findIndex(x=>x.videoId===t.videoId)===i).map(t=>({...t}));playAt(0);go('player')}
 function next(){const n=S.queue.length;if(!n)return;if(S.shuffle&&n>1){let i;do{i=Math.floor(Math.random()*n)}while(i===S.current);playAt(i)}else if(S.current<n-1)playAt(S.current+1);else{S.playing=false;ended=true;sync();fill()}}
 function toggle(){if(!S.ready){playAt(Math.max(0,S.current));return}if(S.playing)S.player.pauseVideo();else{S.playing=true;S.player.playVideo()}sync()}
 function remove(i){const was=i===S.current;S.queue.splice(i,1);if(i<S.current)S.current--;if(was){if(S.queue.length)playAt(Math.min(i,S.queue.length-1));else{S.current=-1;S.playing=false;S.player?.stopVideo?.()}}persist();draw()}
 function sync(){const t=current(),full=['player','lyrics'].includes(route())&&!!t;$('video').classList.toggle('show',!!t&&(full||S.playing));$('mini').hidden=!t;paintCover(t);if(t)$('mini').innerHTML=`<div class="row"><a class="main" href="#player">${pic(t)}<span class="txt"><div>${esc(t.title)}</div><small>${esc(t.artist)}</small></span></a><button class="dots" data-act="toggle" aria-label="Play or pause">${S.playing?'Ⅱ':'▶'}</button></div>`;const b=$('big');if(b)b.textContent=S.playing?'Ⅱ':'▶'}
 function paintLyrics(){if($('lyrics-content'))$('lyrics-content').innerHTML=S.html}

 function sheet(items){const d=$('sheet');d.innerHTML='';[...items,['Cancel',()=>{}]].forEach(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{d.close();fn()};d.append(b)});d.showModal()}
 function addTo(p,t){if(p.tracks.some(x=>x.videoId===t.videoId))return toast('Already saved');p.tracks.push({...t});p.thumbnail||=t.thumbnail;persist();toast(`Saved to ${p.name}`);draw()}
 function newList(t){const n=prompt('Name your playlist')?.trim();if(!n)return;const p={id:'local-'+Date.now(),name:n,tracks:[],thumbnail:null};S.playlists.push(p);persist();if(t)addTo(p,t);else draw()}
 function like(t){const p=liked(),i=p.tracks.findIndex(x=>x.videoId===t.videoId);if(i<0)addTo(p,t);else{p.tracks.splice(i,1);persist();toast('Removed from Liked songs');draw()}}
 function more(t){const r=route(),qi=S.queue.findIndex(x=>x.videoId===t.videoId),p=r.startsWith('list/')&&S.playlists.find(p=>p.id===r.slice(5));liked();const items=[];
  if(r==='queue'){const move=d=>{const j=qi+d;if(j<0||j>=S.queue.length)return;const c=current();[S.queue[qi],S.queue[j]]=[S.queue[j],S.queue[qi]];S.current=S.queue.indexOf(c);persist();draw()};items.push(['Move up',()=>move(-1)],['Move down',()=>move(1)],['Remove from queue',()=>remove(qi)])}
  else items.push(['Add to queue',()=>{if(qi>=0)return toast('Already in queue');enqueue(t);toast('Added to queue');sync()}]);
  S.playlists.forEach(l=>items.push([`Save to ${l.name}`,()=>addTo(l,t)]));items.push(['New playlist…',()=>newList(t)]);
  if(p)items.push(['Remove from this playlist',()=>{p.tracks=p.tracks.filter(x=>x.videoId!==t.videoId);p.thumbnail=p.tracks[0]?.thumbnail||null;persist();draw()}]);sheet(items)}

 async function search(q){q=q.trim();if(!q)return;const v=++view,k=tab;S.q=q;S.found={msg:'Searching…'};draw();try{const d=await api(`/api/search?q=${encodeURIComponent(q)}&kind=${k}&limit=24`);if(v!==view)return;S.found={items:d.results||[],msg:'Nothing found'}}catch(e){if(v!==view)return;S.found={msg:e.message}}draw()}
 async function recommend(){if(S.recs||!S.history.length)return;S.recs=[];try{const d=await api(`/api/search?q=${encodeURIComponent(top()[0].artist.split(',')[0])}&kind=songs&limit=20`);S.recs=(d.results||[]).filter(t=>!S.history.some(h=>h.videoId===t.videoId)).slice(0,5);if(route()==='home')draw()}catch{S.recs=null}}
 const details={};
 async function loadDetail(r){const [kind,...rest]=r.split('/'),id=rest.join('/');details[r]={msg:'Opening…'};try{details[r]=await api(`/api/${kind==='remote'?'playlist':kind}?id=${id}`)}catch(e){details[r]={msg:e.message,failed:true}}if(route()===r)draw()}

 // Home categories: each one is filled from a public playlist, only when scrolled near.
 const CATS=[['Popular','popular hits'],['Romantic','romantic songs'],['Rap','rap hits'],['Grammy winners','grammy winning songs'],['Chill','chill songs'],['Party','party hits']];
 const cats={};let catWatch;
 function catBody(i){const c=cats[i];if(c==='failed')return `<button class="pill" data-act="retry" data-cat="${i}">Could not load. Retry</button>`;if(!Array.isArray(c))return '<p class="empty">Loading…</p>';return `<div class="cards">${c.map(x=>`<button class="card cat" data-open="${ref(x)}">${pic({thumbnail:big(x.thumbnail)})}<div>${esc(x.title)}</div><div><small>${esc(x.artist)}</small></div></button>`).join('')}</div>`}
 function paintCat(i){const el=document.querySelector(`[data-sec="${i}"]`);if(el)el.innerHTML=catBody(i)}
 async function loadCat(i){if(cats[i])return;cats[i]='loading';paintCat(i);try{const found=await api(`/api/search?q=${encodeURIComponent(CATS[i][1])}&kind=playlists&limit=5`);let songs=[];for(const p of (found.results||[]).slice(0,3)){const d=await api('/api/playlist?id='+encodeURIComponent(p.id)).catch(()=>null);songs=d?.tracks||[];if(songs.length>=5)break}if(!songs.length)throw Error('empty');cats[i]=songs.slice(0,12)}catch{cats[i]='failed'}paintCat(i)}
 function showCats(){$('screen').insertAdjacentHTML('beforeend',CATS.map(([name],i)=>`<h2>${name}</h2><div data-sec="${i}">${catBody(i)}</div>`).join('')+'<figure class="quote"><span aria-hidden="true">♪</span><blockquote>Music expresses that which cannot be said and on which it is impossible to be silent.</blockquote><figcaption>Victor Hugo</figcaption></figure>');catWatch=new IntersectionObserver(seen=>seen.forEach(e=>{if(e.isIntersecting){catWatch.unobserve(e.target);loadCat(+e.target.dataset.sec)}}),{rootMargin:'200px'});document.querySelectorAll('[data-sec]').forEach(el=>catWatch.observe(el))}

 function draw(){const r=route(),m=$('screen'),t=current();list=[];catWatch?.disconnect();const full=(r==='player'||r==='lyrics')&&!!t;document.body.classList.toggle('full',full);
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('sel',a.hash.slice(1)===r));
  if((r==='player'||r==='lyrics')&&!t){location.replace('#home');return}
  const bg=full?`<div class="bg" style="background-image:url('${esc(encodeURI(big(t.thumbnail)))}')"></div>`:'';
  const time=`<input id="seek" type="range" value="0" max="1" aria-label="Seek"><div class="times"><span id="elapsed">0:00</span><span id="total">0:00</span></div>`;
  const ctl=`<div class="ctl"><button data-act="prev" aria-label="Previous">⏮</button><button id="big" data-act="toggle" aria-label="Play or pause">▶</button><button data-act="next" aria-label="Next">⏭</button></div>`;
  if(r==='player'){const n=S.queue[S.current+1];m.innerHTML=bg+`<div class="bar"><button data-act="back" aria-label="Back">⌄</button><button data-act="menu" aria-label="More options">⋯</button></div><div class="stagepad"></div><div class="title"><div class="txt"><h2>${esc(t.title)}</h2><small>${esc(t.artist)}</small></div><button data-act="like" aria-label="Add to library">${isLiked(t)?'♥':'♡'}</button></div>${time}${ctl}<div class="ctl sm"><button data-act="shuffle" class="${S.shuffle?'sel':''}">Shuffle</button><a href="#lyrics">Lyrics</a><a href="#queue">Queue</a><button data-act="repeat" class="${S.repeat?'sel':''}">Repeat</button></div>${n&&!S.shuffle?`<button class="next" data-act="next"><small>Next song</small><div>${esc(n.title)} - ${esc(n.artist)}</div></button>`:''}`}
  else if(r==='lyrics'){m.innerHTML=bg+`<div class="bar"><button data-act="back" aria-label="Back">⌄</button><span class="txt">${esc(t.title)}</span><button data-act="like" aria-label="Add to library">${isLiked(t)?'♥':'♡'}</button></div><div class="stagepad"></div><div class="lyrics" id="lyrics-content">${S.html}</div>${time}${ctl}`;getLyrics(t)}
  else if(r==='search'){const f=S.found;m.innerHTML=`<h2>Search</h2><form class="search"><input id="q" type="search" placeholder="Songs, artists, albums…" value="${esc(S.q)}"><button class="pill">Go</button></form><div class="tabs">${['songs','artists','albums','playlists'].map(k=>`<button data-tab="${k}" class="${k===tab?'sel':''}">${k}</button>`).join('')}</div>${f?f.items?.length?rows(f.items):`<p class="empty">${esc(f.msg)}</p>`:''}`}
  else if(r==='queue'){m.innerHTML=`<h2>Queue</h2>${S.queue.length?S.queue.map((x,i)=>row(x,'',i===S.current)).join('')+'<button class="pill" data-act="clear">Clear queue</button>':'<p class="empty">Your queue is empty.</p>'}`}
  else if(r==='library'){liked();m.innerHTML=`<h2>Library</h2><button class="pill" data-act="new">＋ New playlist</button>`+S.playlists.map(p=>`<a class="row" href="#list/${esc(p.id)}">${pic(p)}<span class="txt"><div>${esc(p.name)}</div><small>${plural(p.tracks.length)}</small></span></a>`).join('')}
  else if(r.startsWith('list/')){const p=S.playlists.find(p=>p.id===r.slice(5));if(!p){location.replace('#library');return}m.innerHTML=`<div class="bar"><button data-act="back" aria-label="Back">‹</button></div><h2>${esc(p.name)}</h2>${p.tracks.length?`<button class="pill" data-act="all">▶ Play all</button>`:'<p class="empty">No songs yet.</p>'}${rows(p.tracks)}${p.id==='liked'?'':'<button class="pill" data-act="delete">Delete playlist</button>'}`}
  else if(/^(artist|album|remote)\//.test(r)){if(!details[r]||details[r].failed&&r!==draw.last)loadDetail(r);const d=details[r];m.innerHTML=`<div class="bar"><button data-act="back" aria-label="Back">‹</button></div>`+(d.msg?`<p class="empty">${esc(d.msg)}</p>`:`<h2>${esc(d.title||d.name)}</h2><button class="pill" data-act="all">▶ Play all</button>${rows(d.tracks||d.songs||[])}${d.albums?.length?'<h2>Albums</h2>'+rows(d.albums.map(a=>({...a,kind:'album'}))):''}`)}
  else{const h=recent().slice(0,8),mp=top().slice(0,5);m.innerHTML=`<h1 class="logo">Su<b>zu</b> <span>✦</span></h1><section class="banner"><h3>Summon speed dial</h3><button class="pill" data-act="summon">Summon →</button></section>`+(S.history.length?`${h.length?'<h2>Recently Played</h2>':''}<div class="cards">${h.map(x=>`<button class="card" data-open="${ref(x)}">${pic({thumbnail:big(x.thumbnail)})}<div>${esc(x.title)}</div><div><small>${esc(x.artist)}</small></div></button>`).join('')}</div>${S.recs?.length?'<h2>Recommended for you</h2>'+rows(S.recs):''}<h2>Most Played</h2>${mp.map((x,i)=>row(x,`<b>${i+1}</b>`)).join('')}`:'<p class="empty">Play a song and your history shows up here.</p>');recommend();showCats()}
  if(draw.last!==r){scrollTo(0,0);draw.last=r}sync()}
 async function getLyrics(t){let key=`${t.videoId}|${t.title}|${t.artist}`;if(S.lyricsKey===key)return;S.lyricsKey=key;S.lyrics=[];S.html='<p>Finding lyrics…</p>';paintLyrics();let p=new URLSearchParams({track_name:t.title,artist_name:t.artist,video_id:t.videoId});if(t.album)p.set('album_name',t.album);if(t.durationSeconds)p.set('duration',t.durationSeconds);try{let d=await api('/api/lyrics?'+p);if(S.lyricsKey!==key)return;S.lyrics=d.lines||[];S.synced=d.synced;S.html=S.lyrics.map((l,i)=>`<p class="lyric-line${d.synced?'':' plain'}" data-line="${i}">${l.words?.length?l.words.map(w=>`<span class="lyric-word" data-start="${w.startMs}" data-end="${w.endMs}">${esc(w.text)}</span>`).join(''):esc(l.text)||'<span class="gap">♪ ♪ ♪</span>'}</p>`).join('')||'<p>No lyrics found.</p>';paintLyrics()}catch(e){if(S.lyricsKey===key){S.lyricsKey='';S.html=`<p>${esc(e.message)}</p>`;paintLyrics()}}}
 // Everything here is read from the player's clock, so pausing, seeking and buffering cannot drift it.
 function tickLyrics(sec){const box=$('lyrics-content');if(!box||!S.lyrics.length||!S.synced)return;const ms=sec*1000+120;let idx=-1;for(let i=0;i<S.lyrics.length;i++){if(ms>=S.lyrics[i].startMs)idx=i;else break}
  const lines=box.querySelectorAll('.lyric-line'),node=lines[idx];
  if(box.dataset.idx!==String(idx)){box.dataset.idx=idx;lines.forEach((l,i)=>{const d=i-idx;l.classList.toggle('active',d===0);l.classList.toggle('past',d<0);l.style.setProperty('--d',Math.min(Math.abs(d),4))});if(node)box.scrollBy({top:node.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientHeight*.3,behavior:'smooth'})}
  if(!node)return;const l=S.lyrics[idx],end=l.endMs>l.startMs?l.endMs:S.lyrics[idx+1]?.startMs||l.startMs+5000,part=(from,to)=>Math.max(0,Math.min(1,(ms-from)/Math.max(1,to-from)));
  node.style.setProperty('--line',part(l.startMs,end));
  node.querySelectorAll('.lyric-word').forEach(w=>{const p=part(+w.dataset.start,+w.dataset.end);w.style.setProperty('--p',p);w.classList.toggle('singing',p>0&&p<1)})}
 function frame(){if($('lyrics-content')&&S.player?.getCurrentTime)tickLyrics(S.player.getCurrentTime()||0);requestAnimationFrame(frame)}
 requestAnimationFrame(frame);
 document.addEventListener('click',e=>{const l=e.target.closest('.lyric-line');if(l&&S.synced&&S.player?.seekTo)S.player.seekTo(S.lyrics[+l.dataset.line].startMs/1000,true)});
 const shown=()=>{const r=route();return r.startsWith('list/')?S.playlists.find(p=>p.id===r.slice(5))?.tracks:details[r]?.tracks||details[r]?.songs};
 const acts={retry:b=>{const i=+b.dataset.cat;delete cats[i];loadCat(i)},toggle,next,back:()=>history.length>1?history.back():go('home'),prev:()=>{if((S.player?.getCurrentTime?.()||0)>3||S.current<1)S.player?.seekTo?.(0,true);else playAt(S.current-1)},
  shuffle:()=>{S.shuffle=!S.shuffle;draw()},repeat:()=>{S.repeat=!S.repeat;draw()},like:()=>like(current()),menu:()=>more(current()),new:()=>newList(),
  clear:()=>{S.queue=[];S.current=-1;S.playing=false;S.player?.stopVideo?.();persist();draw()},all:()=>playAll(shown()||[]),
  delete:()=>{if(!confirm('Delete this playlist?'))return;S.playlists=S.playlists.filter(p=>p.id!==route().slice(5));persist();go('library')},
  summon:()=>{const a=top().slice(0,20);if(a.length)playAll(a.sort(()=>Math.random()-.5));else go('search')}};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-act],[data-open],[data-more],[data-tab]');if(!b)return;const d=b.dataset;
  if(d.act)acts[d.act](b);else if(d.tab){tab=d.tab;S.found=null;const q=$('q').value;if(q.trim())search(q);else draw()}else if(d.more)more(list[+d.more]);
  else{const t=list[+d.open];if(t.videoId){if(route()==='queue'){playAt(S.queue.findIndex(x=>x.videoId===t.videoId));go('player')}else play(t)}else go(`${t.kind==='artist'?'artist':t.kind==='album'?'album':'remote'}/${encodeURIComponent(t.id)}`)}});
 document.addEventListener('submit',e=>{e.preventDefault();search($('q').value);document.activeElement.blur()});
 document.addEventListener('input',e=>{if(e.target.id==='seek')seeking=true});
 document.addEventListener('change',e=>{if(e.target.id==='seek'){seeking=false;S.player?.seekTo?.(+e.target.value,true)}});
 const clock=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
 setInterval(()=>{if(!$('seek')||!S.player?.getDuration)return;const d=S.player.getDuration()||0,c=S.player.getCurrentTime()||0;$('seek').max=Math.max(1,d);if(!seeking)$('seek').value=c;$('elapsed').textContent=clock(c);$('total').textContent=clock(d)},250);
 let press,held=false,start;
 const cancel=()=>clearTimeout(press);
 function hold(card){if(held)return;held=true;cancel();const t=list[+card.dataset.open];sheet([['Remove from Recently Played',()=>{const h=S.history.find(x=>x.videoId===t.videoId);if(h)h.hidden=true;persist();draw()}]])}
 document.addEventListener('pointerdown',e=>{held=false;cancel();const c=e.target.closest('.card:not(.cat)');if(!c)return;start=[e.clientX,e.clientY];press=setTimeout(()=>hold(c),500)});
 document.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10)cancel()});
 ['pointerup','pointercancel','scroll'].forEach(n=>document.addEventListener(n,cancel,true));
 document.addEventListener('contextmenu',e=>{const c=e.target.closest('.card:not(.cat)');if(c){e.preventDefault();hold(c)}});
 document.addEventListener('click',e=>{if(held&&e.target.closest('.card')){e.stopPropagation();e.preventDefault();held=false}},true);
 addEventListener('hashchange',draw);draw();
})();
