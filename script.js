let ytPlayer=null, ytReady=false, currentQueue=[], currentIndex=-1;
let recentSongs = JSON.parse(localStorage.getItem("recentSongs") || "[]");

function onYouTubeIframeAPIReady(){ytReady=true}

function saveRecent(song){
  recentSongs = [song, ...recentSongs.filter(s => s.id !== song.id)].slice(0, 10);
  localStorage.setItem("recentSongs", JSON.stringify(recentSongs));
  renderRecent();
}

function renderRecent(){
  const root=document.getElementById("recent-list");
  if(!root) return;
  root.innerHTML="";
  if(!recentSongs.length){
    root.innerHTML='<div class="recent-empty">Your recently played songs will appear here.</div>';
    return;
  }
  recentSongs.forEach(song=>{
    const el=document.createElement("div");
    el.className="recent-item";
    el.innerHTML=`<img src="${esc(coverUrl(song))}" alt=""><div><div class="recent-title">${esc(song.title)}</div><div class="recent-artist">${esc(artistLabel(song))}</div></div>`;
    el.onclick=()=>openPlayer(song, recentSongs);
    root.appendChild(el);
  });
}

function esc(v){return String(v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function unique(songs){return [...new Map(songs.map(s=>[s.id,s])).values()]}
function artistLabel(song){return song.artist.join(", ")}
function coverUrl(song){return song.cover || `https://img.youtube.com/vi/${song.id}/hqdefault.jpg`}
function playsFor(song){return (song.plays||0)+parseInt(localStorage.getItem("plays_"+song.id)||"0",10)}
function groupByAlbum(){
  const m=new Map();
  SONGS.forEach(s=>{if(!m.has(s.album))m.set(s.album,[]);m.get(s.album).push(s)});
  return m;
}

function card(song,queue,artist=false){
  const el=document.createElement("article");
  el.className="card"+(artist?" artist":"");
  el.innerHTML=`<img class="cover" src="${esc(coverUrl(song))}" alt="${esc(song.title)}" loading="lazy"><div class="card-title">${esc(song.title)}</div><div class="card-artist">${esc(artist? "Artist":artistLabel(song))}</div>`;
  el.onclick=()=>openPlayer(song,unique(queue));
  return el;
}

function section(title,songs){
  const wrap=document.createElement("section");wrap.className="section";
  const head=document.createElement("div");head.className="section-head";
  head.innerHTML=`<h2>${esc(title)}</h2><span class="show-all">show all</span>`;
  const row=document.createElement("div");row.className="row";
  songs.forEach(s=>row.appendChild(card(s,songs)));
  head.querySelector(".show-all").onclick=()=>{
    row.classList.toggle("expanded");
    head.querySelector(".show-all").textContent=row.classList.contains("expanded")?"show less":"show all";
  };
  wrap.append(head,row);return wrap;
}

function artistSections(){
  const map=new Map();
  SONGS.forEach(s=>s.artist.forEach(a=>{
    if(!map.has(a))map.set(a,[]);
    map.get(a).push(s);
  }));
  const row=document.createElement("div");row.className="row";
  [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).forEach(([name,songs])=>{
    const el=document.createElement("article");el.className="card artist";
    el.innerHTML=`<img class="cover" src="${esc(coverUrl(songs[0]))}" alt="${esc(name)}" loading="lazy"><div class="card-title">${esc(name)}</div><div class="card-artist">Artist</div>`;
    el.onclick=()=>showSearchResults(name,songs);
    row.appendChild(el);
  });
  const wrap=document.createElement("section");wrap.className="section";
  const head=document.createElement("div");head.className="section-head";head.innerHTML="<h2>Artists</h2>";
  wrap.append(head,row);return wrap;
}

function render(){
  const root=document.getElementById("sections");root.innerHTML="";
  
  if(recentSongs && recentSongs.length > 0) {
    const mobileRecentSec = section("Recently Played", recentSongs);
    mobileRecentSec.classList.add("mobile-recent-section");
    root.appendChild(mobileRecentSec);
  }

  const trending=[...SONGS].sort((a,b)=>playsFor(b)-playsFor(a)).slice(0,15);
  root.appendChild(section("Trending songs",trending));
  groupByAlbum().forEach((songs,album)=>{if(songs.length>1)root.appendChild(section(album,unique(songs)))});
  root.appendChild(artistSections());
}

function showSearchResults(label,songs){
  const root=document.getElementById("sections");root.innerHTML="";
  root.appendChild(section(label,[...songs].sort((a,b)=>playsFor(b)-playsFor(a))));
  const back=document.createElement("div");back.style.marginTop="18px";back.innerHTML='<span class="show-all">← Back to home</span>';
  back.firstChild.onclick=render;root.appendChild(back);
  document.getElementById("content").scrollTo({top:0,behavior:"smooth"});
}

function search(q){
  const query=q.trim().toLowerCase();
  if(!query){
    render();
    document.getElementById("content").scrollTo({top:0,behavior:"smooth"});
    return;
  }
  const matches=SONGS.filter(song=>{
    const title=String(song.title||"").toLowerCase();
    const album=String(song.album||"").toLowerCase();
    const artists=(Array.isArray(song.artist)?song.artist:[song.artist]).join(" ").toLowerCase();
    return title.includes(query) || album.includes(query) || artists.includes(query);
  });

  const root=document.getElementById("sections");
  root.innerHTML="";

  if(matches.length){
    const heading=document.createElement("div");
    heading.className="search-summary";
    heading.innerHTML=`<span>${matches.length} result${matches.length===1?"":"s"} for <strong>${esc(q)}</strong></span>
                       <button id="clear-search">Clear</button>`;
    root.appendChild(heading);
    root.appendChild(section("Matching music",matches));
    document.getElementById("clear-search").onclick=()=>{
      document.getElementById("search-input").value="";
      render();
      document.getElementById("content").scrollTo({top:0,behavior:"smooth"});
    };
  }else{
    root.innerHTML=`<div class="empty"><h2>No results</h2><p>Try a song name, artist, or album.</p></div>`;
  }
  document.getElementById("content").scrollTo({top:0,behavior:"smooth"});
}

function openPlayer(song,queue){
  currentQueue=unique(queue);currentIndex=Math.max(0,currentQueue.findIndex(s=>s.id===song.id));
  document.getElementById("player-overlay").classList.add("open");
  loadCurrentSong();
}

function trackPlay(song){
  const key="plays_"+song.id;
  localStorage.setItem(key,parseInt(localStorage.getItem(key)||"0",10)+1);
}

function loadCurrentSong(){
  const song=currentQueue[currentIndex];if(!song)return;
  
  document.getElementById("modal-title").textContent=song.title;
  document.getElementById("modal-artist").textContent=artistLabel(song);
  
  document.getElementById("mp-info").style.visibility="visible";
  document.getElementById("mp-cover").src = coverUrl(song);
  document.getElementById("mp-title").textContent = song.title;
  document.getElementById("mp-artist").textContent = artistLabel(song);

  saveRecent(song);
  
  const isPrevDis = currentIndex<=0;
  const isNextDis = currentIndex>=currentQueue.length-1;
  document.getElementById("modal-prev").disabled = isPrevDis;
  document.getElementById("mp-prev").disabled = isPrevDis;
  document.getElementById("modal-next").disabled = isNextDis;
  document.getElementById("mp-next").disabled = isNextDis;

  document.getElementById("mp-play").disabled = false;
  document.getElementById("mp-expand").disabled = false;

  document.getElementById("youtube-link").classList.add("hidden");
  if(!ytReady){setTimeout(loadCurrentSong,200);return}
  if(!ytPlayer){
    ytPlayer=new YT.Player("yt-player",{
      videoId:song.id,
      playerVars:{autoplay:1,controls:1,rel:0},
      events:{onReady:e=>{e.target.playVideo();trackPlay(song)},onStateChange:onState,onError:onError}
    });
  }else{ytPlayer.loadVideoById(song.id);trackPlay(song)}
}

function onState(e){
  const playing=e.data===YT.PlayerState.PLAYING;
  const modalPlay = document.getElementById("modal-play");
  const mpPlay = document.getElementById("mp-play");
  
  modalPlay.textContent = playing ? "⏸" : "▶";
  mpPlay.textContent = playing ? "⏸" : "▶";
  
  modalPlay.classList.toggle("is-playing", playing);
  mpPlay.classList.toggle("is-playing", playing);

  if(e.data===YT.PlayerState.ENDED)nextSong();
}

function onError(e){
  const song=currentQueue[currentIndex];
  document.getElementById("modal-title").textContent="This video can't be embedded";
  const link=document.getElementById("youtube-link");
  link.href=`https://www.youtube.com/watch?v=${song.id}`;
  link.classList.remove("hidden");
  document.getElementById("player-overlay").classList.add("open");
}

function togglePlay(){
  if(!ytPlayer)return;
  const s=ytPlayer.getPlayerState();
  if(s===YT.PlayerState.PLAYING)ytPlayer.pauseVideo();else ytPlayer.playVideo();
}

function nextSong(){if(currentIndex<currentQueue.length-1){currentIndex++;loadCurrentSong()}}
function prevSong(){if(currentIndex>0){currentIndex--;loadCurrentSong()}}
function setVolume(v){if(ytPlayer)ytPlayer.setVolume(Number(v))}

function closePlayer(){
  document.getElementById("player-overlay").classList.remove("open");
}

document.addEventListener("DOMContentLoaded",()=>{
  render();
  const searchInput=document.getElementById("search-input");
  searchInput.addEventListener("input",e=>search(e.target.value));
  searchInput.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      searchInput.value="";
      render();
      document.getElementById("content").scrollTo({top:0,behavior:"smooth"});
    }
  });

  document.getElementById("modal-play").onclick=togglePlay;
  document.getElementById("modal-prev").onclick=prevSong;
  document.getElementById("modal-next").onclick=nextSong;
  document.getElementById("modal-volume").oninput=e=>setVolume(e.target.value);
  
  document.getElementById("mp-play").onclick=togglePlay;
  document.getElementById("mp-prev").onclick=prevSong;
  document.getElementById("mp-next").onclick=nextSong;
  
  document.getElementById("mp-expand").onclick=()=>{
      if (currentIndex >= 0 && currentQueue[currentIndex]) {
        document.getElementById("player-overlay").classList.add("open");
      }
  };
  document.getElementById("mp-info").onclick=()=>{
      if (currentIndex >= 0 && currentQueue[currentIndex]) {
        document.getElementById("player-overlay").classList.add("open");
      }
  };

  document.getElementById("clear-recent").onclick=()=>{
    recentSongs=[];
    localStorage.removeItem("recentSongs");
    renderRecent();
    if(document.getElementById("search-input").value === "") render();
  };
  renderRecent();
  document.getElementById("close-btn").onclick=closePlayer;
  document.getElementById("player-overlay").onclick=e=>{if(e.target.id==="player-overlay")closePlayer()};
  
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape")closePlayer();
    if(e.code==="Space"&&document.activeElement.tagName!=="INPUT"){e.preventDefault();togglePlay()}
  });
});