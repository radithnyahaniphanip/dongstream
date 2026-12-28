function C(){try{return localStorage.getItem("dongstream_token")}catch{return null}}function U(e){try{if(e)localStorage.setItem("dongstream_token",e);else localStorage.removeItem("dongstream_token")}catch{}}function G(){try{let e=localStorage.getItem("dongstream_guest_bookmarks");return e?JSON.parse(e):[]}catch{return[]}}function _(e){let t=G(),i=t.findIndex((r)=>r.id===e.id),o=!1;if(i>=0)t.splice(i,1);else t.unshift(e),o=!0;try{localStorage.setItem("dongstream_guest_bookmarks",JSON.stringify(t.slice(0,100)))}catch{}return o}function Y(e){return G().some((t)=>t.id===e)}function P(){try{let e=localStorage.getItem("dongstream_guest_history");return e?JSON.parse(e):[]}catch{return[]}}function Q(e){let t=P().filter((i)=>i.episodeId!==e.episodeId);t.unshift(e);try{localStorage.setItem("dongstream_guest_history",JSON.stringify(t.slice(0,60)))}catch{}}function X(e){let t=P().filter((i)=>i.episodeId!==e);try{localStorage.setItem("dongstream_guest_history",JSON.stringify(t))}catch{}}function V(){try{localStorage.removeItem("dongstream_guest_history")}catch{}}class ee extends Error{status;code;constructor(e,t,i="ERROR"){super(t);this.status=e,this.code=i}}async function v(e,t){let i={Accept:"application/json",...t?.headers??{}},o=C();if(o)i.Authorization=`Bearer ${o}`;let r;if(t?.body!==void 0)if(t.body instanceof FormData)r=t.body;else i["Content-Type"]="application/json",r=JSON.stringify(t.body);let s=await fetch(e,{method:t?.method??"GET",headers:i,body:r}),c=(s.headers.get("content-type")??"").includes("application/json")?await s.json():await s.text();if(!s.ok){let a=typeof c==="object"&&c!==null?c:{};throw new ee(s.status,a.error??`HTTP ${s.status}`,a.code??"HTTP_ERROR")}return c}function l(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function E(e){if(!Number.isFinite(e)||e<0)return"00:00";let t=Math.floor(e),i=Math.floor(t/3600),o=Math.floor(t%3600/60),r=t%60,s=(n)=>String(n).padStart(2,"0");return i>0?`${i}:${s(o)}:${s(r)}`:`${s(o)}:${s(r)}`}function te(e){if(e>=1e6)return`${(e/1e6).toFixed(1)} jt`;if(e>=1000)return`${(e/1000).toFixed(1)} rb`;return String(e)}function x(e){if(e==null)return"";return Number.isInteger(e)?String(e):String(Number(e.toFixed(1)))}function S(e){if(e==="donghua")return"Donghua";if(e==="movie")return"Movie";return"Anime"}function F(e){return e==="completed"?"Tamat":"Ongoing"}var N={1:"Senin",2:"Selasa",3:"Rabu",4:"Kamis",5:"Jumat",6:"Sabtu",7:"Minggu"};function w(e,t="info"){let i=document.getElementById("toast-root");if(!i)return;let o=document.createElement("div");o.className=`toast ${t}`,o.textContent=e,i.appendChild(o),window.setTimeout(()=>{o.style.opacity="0",o.style.transition="opacity 250ms ease",window.setTimeout(()=>o.remove(),260)},3200)}var d={home:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',grid:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',calendar:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>',bookmark:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',bookmarkFilled:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',search:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',play:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>',pause:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',star:'<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',chevLeft:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',chevRight:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',vol:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',mute:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>',fullscreen:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',rewind:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',forward:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',trash:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',user:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',shield:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',close:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',clock:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',pip:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><rect x="12" y="10" width="8" height="6" rx="1" fill="currentColor"/></svg>'};function q(e){let t=e.latestEpisodeNumber!=null?e.type==="movie"?"MOVIE":`EP ${x(e.latestEpisodeNumber)}`:e.status==="completed"?"TAMAT":"BARU",i=e.type==="donghua"?"badge-donghua":e.type==="movie"?"badge-movie":"badge-anime";return`
    <a class="series-card" href="/series/${encodeURIComponent(e.slug)}" data-link>
      <div class="poster-wrap">
        <img src="${l(e.posterUrl)}" alt="${l(e.title)}" loading="lazy" />
        <div class="poster-overlay-top">
          <span class="badge ${i}">${l(S(e.type))}</span>
          <span class="rating-inline">${d.star} ${e.rating.toFixed(1)}</span>
        </div>
        <div class="poster-overlay-bottom">
          <span class="ep-pill">${l(t)}</span>
          <span class="badge badge-hd">HD</span>
        </div>
      </div>
      <div>
        <h3 class="card-title">${l(e.title)}</h3>
        <p class="card-sub">${l(e.studio)} • ${e.releaseYear}</p>
      </div>
    </a>
  `}function ae(e){let t=e.seriesType==="donghua"?"badge-donghua":e.seriesType==="movie"?"badge-movie":"badge-anime";return`
    <a class="series-card" href="/watch/${e.episodeId}" data-link>
      <div class="poster-wrap">
        <img src="${l(e.posterUrl)}" alt="${l(e.seriesTitle)}" loading="lazy" />
        <div class="poster-overlay-top">
          <span class="badge ${t}">${l(S(e.seriesType))}</span>
          <span class="rating-inline">${d.star} ${e.rating.toFixed(1)}</span>
        </div>
        <div class="poster-overlay-bottom">
          <span class="ep-pill">EP ${x(e.episodeNumber)}</span>
          <span class="badge badge-hd">Sub Indo</span>
        </div>
      </div>
      <div>
        <h3 class="card-title">${l(e.seriesTitle)}</h3>
        <p class="card-sub">${l(e.episodeTitle)}</p>
      </div>
    </a>
  `}function se(e){return`
    <a class="continue-card" href="/watch/${e.episodeId}" data-link>
      <div class="continue-thumb">
        <img src="${l(e.posterUrl)}" alt="${l(e.seriesTitle)}" loading="lazy" />
        <div class="continue-play">
          <span class="play-fab">${d.play}</span>
        </div>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${Math.max(3,e.progressPercent)}%"></div>
      </div>
      <div class="continue-body">
        <div class="continue-info">
          <h3 class="card-title" style="-webkit-line-clamp:1">${l(e.seriesTitle)}</h3>
          <p class="card-sub">Ep ${x(e.episodeNumber)} • ${E(e.positionSeconds)} / ${E(e.durationSeconds)}</p>
        </div>
        <span class="badge badge-ongoing">${e.completed?"Selesai":`${e.progressPercent}%`}</span>
      </div>
    </a>
  `}async function ie(e,t,i){let o=t.get("q")??"",r=t.get("type")??"",s=t.get("status")??"",n=t.get("genre")??"",c=t.get("sort")??"latest",a=Number(t.get("page")??1)||1;e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let[p,g]=await Promise.all([v("/api/genres"),v(`/api/series?${t.toString()}`)]),h=(u)=>{let f=new URLSearchParams(t.toString());for(let[H,D]of Object.entries(u)){let m=String(D);if(m==="")f.delete(H);else f.set(H,m)}if(!("page"in u))f.delete("page");let j=f.toString();return j?`/catalog?${j}`:"/catalog"};e.innerHTML=`
    <div class="container">
      <header class="page-header">
        <h1 class="page-title">Katalog Anime &amp; Donghua</h1>
        <p class="page-desc">Jelajahi ${g.pagination.total} judul sub Indo HD berdasarkan genre, tipe, dan status rilis.</p>
      </header>

      <section class="filter-panel" aria-label="Filter katalog">
        <div class="filter-row">
          <input
            id="cat-search"
            class="input"
            type="search"
            placeholder="Cari judul, judul Mandarin/Jepang, atau studio..."
            value="${l(o)}"
          />
          <select id="cat-type" class="select" aria-label="Tipe serial">
            <option value="" ${r===""?"selected":""}>Semua Tipe</option>
            <option value="donghua" ${r==="donghua"?"selected":""}>Donghua</option>
            <option value="anime" ${r==="anime"?"selected":""}>Anime</option>
            <option value="movie" ${r==="movie"?"selected":""}>Movie</option>
          </select>
          <select id="cat-status" class="select" aria-label="Status tayang">
            <option value="" ${s===""?"selected":""}>Semua Status</option>
            <option value="ongoing" ${s==="ongoing"?"selected":""}>Ongoing</option>
            <option value="completed" ${s==="completed"?"selected":""}>Tamat</option>
          </select>
          <select id="cat-sort" class="select" aria-label="Urutkan berdasarkan">
            <option value="latest" ${c==="latest"?"selected":""}>Terbaru</option>
            <option value="popular" ${c==="popular"?"selected":""}>Terpopuler</option>
            <option value="rating" ${c==="rating"?"selected":""}>Rating Tertinggi</option>
            <option value="az" ${c==="az"?"selected":""}>Judul A–Z</option>
          </select>
        </div>

        <div class="chip-row wrap">
          <button class="chip ${!n?"active":""}" data-genre="">Semua</button>
          ${p.genres.map((u)=>`<button class="chip ${n===u.slug?"active":""}" data-genre="${l(u.slug)}">${l(u.name)} (${u.seriesCount??0})</button>`).join("")}
        </div>
      </section>

      ${g.items.length>0?`<div class="poster-grid">${g.items.map(q).join("")}</div>`:`
            <div class="empty-state">
              <h3>Tidak ada judul yang cocok</h3>
              <p>Coba ubah kata kunci pencarian atau reset filter genre.</p>
              <a class="btn btn-secondary btn-sm" href="/catalog" data-link>Reset Filter</a>
            </div>
          `}

      ${g.pagination.totalPages>1?`
          <div class="pagination">
            <button class="btn btn-ghost btn-sm" id="pg-prev" ${a<=1?"disabled":""}>Sebelumnya</button>
            <span style="color:var(--text-secondary);font-size:0.88rem">Halaman ${a} dari ${g.pagination.totalPages}</span>
            <button class="btn btn-ghost btn-sm" id="pg-next" ${a>=g.pagination.totalPages?"disabled":""}>Berikutnya</button>
          </div>
        `:""}
    </div>
  `;let b=e.querySelector("#cat-search"),y=null;b.addEventListener("input",()=>{if(y)window.clearTimeout(y);y=window.setTimeout(()=>{i(h({q:b.value.trim()}))},320)});let k=()=>({q:b.value.trim(),type:e.querySelector("#cat-type").value,status:e.querySelector("#cat-status").value,sort:e.querySelector("#cat-sort").value});e.querySelector("#cat-type")?.addEventListener("change",(u)=>{i(h({...k(),type:u.target.value}))}),e.querySelector("#cat-status")?.addEventListener("change",(u)=>{i(h({...k(),status:u.target.value}))}),e.querySelector("#cat-sort")?.addEventListener("change",(u)=>{i(h({...k(),sort:u.target.value}))}),e.querySelectorAll("[data-genre]").forEach((u)=>{u.addEventListener("click",()=>{i(h({...k(),genre:u.dataset.genre??""}))})}),e.querySelector("#pg-prev")?.addEventListener("click",()=>{if(a>1)i(h({page:a-1}))}),e.querySelector("#pg-next")?.addEventListener("click",()=>{if(a<g.pagination.totalPages)i(h({page:a+1}))})}async function ne(e,t,i){e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let o=await v(`/api/series/${encodeURIComponent(t)}`),r=o.series,s=i?Boolean(r.isBookmarked):Y(r.id),n=!1,c="",a=()=>{let y=o.episodes.filter((u)=>{if(!c)return!0;let f=c.toLowerCase();return String(u.episodeNumber).includes(f)||u.title.toLowerCase().includes(f)}).sort((u,f)=>n?f.episodeNumber-u.episodeNumber:u.episodeNumber-f.episodeNumber),k=e.querySelector("#ep-list-grid");if(!k)return;if(y.length===0){k.innerHTML='<div class="empty-state" style="grid-column:1/-1"><h3>Episode tidak ditemukan</h3></div>';return}k.innerHTML=y.map((u)=>{let f=u.progress?.progressPercent??0,j=u.progress?.completed?'<span class="badge badge-ongoing" style="font-size:0.65rem">Selesai</span>':f>0?`<span class="badge badge-rating" style="font-size:0.65rem">${f}%</span>`:`<span style="font-size:0.74rem;color:var(--text-muted)">${E(u.durationSeconds)}</span>`;return`
          <a class="ep-card" href="/watch/${u.id}" data-link>
            <div class="ep-card-top">
              <span class="ep-card-num">Episode ${x(u.episodeNumber)}</span>
              ${j}
            </div>
            <div class="ep-card-title">${l(u.title)}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">Rilis: ${l(u.releaseDate)}</div>
            ${f>0?`<div class="ep-card-progress"><div class="progress-fill" style="width:${f}%"></div></div>`:""}
          </a>
        `}).join("")},p=r.resumeEpisode??(o.episodes[0]?{episodeId:o.episodes[0].id,episodeNumber:o.episodes[0].episodeNumber,positionSeconds:0,progressPercent:0}:null),g=p&&p.positionSeconds>0?`Lanjutkan Ep ${x(p.episodeNumber)}`:p?`Tonton Ep ${x(p.episodeNumber)}`:"Belum Ada Episode";e.innerHTML=`
    <section class="detail-hero">
      <img class="detail-backdrop" src="${l(r.bannerUrl||r.posterUrl)}" alt="" aria-hidden="true" />
      <div class="detail-scrim"></div>
      <div class="container detail-layout">
        <img class="detail-poster" src="${l(r.posterUrl)}" alt="${l(r.title)}" />
        <div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <span class="badge badge-${r.type}">${l(S(r.type))}</span>
            <span class="badge badge-${r.status}">${l(F(r.status))}</span>
            <span class="badge badge-rating">${d.star} ${r.rating.toFixed(1)}</span>
            <span class="badge badge-hd">HD 1080p</span>
          </div>
          <h1 class="detail-title">${l(r.title)}</h1>
          ${r.altTitle?`<p class="detail-alt">${l(r.altTitle)}</p>`:""}

          <div class="detail-stats">
            <span>Studio: <strong>${l(r.studio)}</strong></span>
            <span>Tahun: <strong>${r.releaseYear}</strong></span>
            <span>Episode: <strong>${o.episodes.length}</strong></span>
            <span>Tayangan: <strong>${te(r.viewsCount)}</strong></span>
            ${r.scheduleDay?`<span>Jadwal: <strong>${N[r.scheduleDay]} ${l(r.scheduleTime??"")}</strong></span>`:""}
          </div>

          <div class="chip-row wrap" style="margin-bottom:14px">
            ${r.genres.map((y)=>`<a class="chip" href="/catalog?genre=${encodeURIComponent(y.slug)}" data-link>${l(y.name)}</a>`).join("")}
          </div>

          <p class="detail-synopsis">${l(r.synopsis)}</p>

          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${p?`<a class="btn btn-primary" href="/watch/${p.episodeId}" data-link>${d.play} <span>${l(g)}</span></a>`:""}
            <button class="btn ${s?"btn-bookmarked":"btn-secondary"}" id="btn-bookmark">
              ${s?d.bookmarkFilled:d.bookmark}
              <span>${s?"Tersimpan di Bookmark":"Tambah Bookmark"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="container">
      <section class="section">
        <div class="section-header" style="flex-wrap:wrap">
          <h2 class="section-title">Daftar Episode (${o.episodes.length})</h2>
          <div style="display:flex;gap:8px;align-items:center">
            <input id="ep-filter-input" class="input" style="height:36px;width:180px" type="search" placeholder="Cari episode..." />
            <button id="ep-sort-btn" class="btn btn-ghost btn-sm">Terlama ↑</button>
          </div>
        </div>
        <div class="ep-grid" id="ep-list-grid"></div>
      </section>

      ${o.related.length>0?`
          <section class="section">
            <div class="section-header">
              <h2 class="section-title">Rekomendasi Serupa</h2>
            </div>
            <div class="h-scroll">
              ${o.related.map((y)=>`<div class="card-slot">${q(y)}</div>`).join("")}
            </div>
          </section>
        `:""}
    </div>
  `,a(),e.querySelector("#ep-filter-input")?.addEventListener("input",(y)=>{c=y.target.value.trim(),a()});let h=e.querySelector("#ep-sort-btn");h?.addEventListener("click",()=>{n=!n,h.textContent=n?"Terbaru ↓":"Terlama ↑",a()});let b=e.querySelector("#btn-bookmark");b?.addEventListener("click",async()=>{if(i)s=(await v(`/api/bookmarks/${r.id}`,{method:"POST"})).bookmarked;else s=_(r);b.className=`btn ${s?"btn-bookmarked":"btn-secondary"}`,b.innerHTML=`${s?d.bookmarkFilled:d.bookmark} <span>${s?"Tersimpan di Bookmark":"Tambah Bookmark"}</span>`,w(s?`${r.title} ditambahkan ke Bookmark.`:`${r.title} dihapus dari Bookmark.`,"success")})}async function re(e,t,i){e.innerHTML='<div class="spinner-center"><div class="spinner" aria-label="Memuat beranda"></div></div>';let o=await v("/api/home"),r=t?o.continueWatching:P().slice(0,8),s=o.banners,n=N[o.todayDayNumber]??"Hari Ini",c=s.length>0?`
      <section class="hero" aria-label="Sorotan Utama">
        <div class="hero-slides">
          ${s.map((a,p)=>{let g=a.latestEpisodeId?`/watch/${a.latestEpisodeId}`:a.ctaUrl,h=a.seriesSlug?`/series/${encodeURIComponent(a.seriesSlug)}`:a.ctaUrl;return`
                <article class="hero-slide ${p===0?"active":""}" data-slide="${p}">
                  <img class="hero-bg" src="${l(a.imageUrl)}" alt="${l(a.title)}" ${p===0?'fetchpriority="high"':'decoding="async"'} />
                  <div class="hero-scrim"></div>
                  <div class="container hero-content">
                    <div class="hero-meta">
                      ${a.seriesType?`<span class="badge badge-${a.seriesType}">${l(S(a.seriesType))}</span>`:""}
                      ${a.seriesRating?`<span class="badge badge-rating">${d.star} ${a.seriesRating.toFixed(1)}</span>`:""}
                      ${a.latestEpisodeNumber!=null?`<span class="badge badge-hd">EP ${x(a.latestEpisodeNumber)} • Sub Indo HD</span>`:""}
                    </div>
                    <h1 class="hero-title">${l(a.title)}</h1>
                    <p class="hero-subtitle">${l(a.subtitle)}</p>
                    <div class="hero-actions">
                      <a class="btn btn-primary" href="${l(g)}" data-link>
                        ${d.play} <span>Tonton Sekarang</span>
                      </a>
                      <a class="btn btn-secondary" href="${l(h)}" data-link>
                        Detail Serial
                      </a>
                    </div>
                  </div>
                </article>
              `}).join("")}
        </div>
        ${s.length>1?`
            <div class="container hero-controls">
              <div class="hero-dots">
                ${s.map((a,p)=>`<button class="hero-dot ${p===0?"active":""}" data-dot="${p}" aria-label="Slide ${p+1}"></button>`).join("")}
              </div>
              <div class="hero-arrows">
                <button class="hero-arrow" id="hero-prev" aria-label="Slide sebelumnya">${d.chevLeft}</button>
                <button class="hero-arrow" id="hero-next" aria-label="Slide berikutnya">${d.chevRight}</button>
              </div>
            </div>
          `:""}
      </section>
    `:"";if(e.innerHTML=`
    ${c}
    <div class="container">
      ${o.genres.length>0?`
          <section class="section" style="margin-top:22px">
            <div class="chip-row" aria-label="Telusuri genre cepat">
              <a class="chip active" href="/catalog" data-link>Semua Genre</a>
              ${o.genres.map((a)=>`<a class="chip" href="/catalog?genre=${encodeURIComponent(a.slug)}" data-link>${l(a.name)}</a>`).join("")}
            </div>
          </section>
        `:""}

      ${r.length>0?`
          <section class="section">
            <div class="section-header">
              <h2 class="section-title">Lanjutkan Menonton</h2>
              <a class="section-link" href="/library?tab=history" data-link>Riwayat Lengkap ${d.chevRight}</a>
            </div>
            <div class="h-scroll">
              ${r.map((a)=>`<div class="continue-slot">${se(a)}</div>`).join("")}
            </div>
          </section>
        `:""}

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Episode Terbaru</h2>
          <a class="section-link" href="/schedule" data-link>Jadwal ${l(n)} ${d.chevRight}</a>
        </div>
        <div class="poster-grid">
          ${o.latestEpisodes.map(ae).join("")}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Donghua Populer</h2>
          <a class="section-link" href="/catalog?type=donghua&sort=popular" data-link>Lihat Semua ${d.chevRight}</a>
        </div>
        <div class="h-scroll">
          ${o.popularDonghua.map((a)=>`<div class="card-slot">${q(a)}</div>`).join("")}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Anime &amp; Movie Pilihan</h2>
          <a class="section-link" href="/catalog?type=anime&sort=popular" data-link>Lihat Semua ${d.chevRight}</a>
        </div>
        <div class="h-scroll">
          ${o.popularAnime.map((a)=>`<div class="card-slot">${q(a)}</div>`).join("")}
        </div>
      </section>
    </div>
  `,s.length>1){let a=0,p=Array.from(e.querySelectorAll(".hero-slide")),g=Array.from(e.querySelectorAll(".hero-dot")),h=(y)=>{a=(y+s.length)%s.length,p.forEach((k,u)=>k.classList.toggle("active",u===a)),g.forEach((k,u)=>k.classList.toggle("active",u===a))};g.forEach((y,k)=>y.addEventListener("click",()=>h(k))),e.querySelector("#hero-prev")?.addEventListener("click",()=>h(a-1)),e.querySelector("#hero-next")?.addEventListener("click",()=>h(a+1));let b=window.setInterval(()=>h(a+1),6500);i(()=>window.clearInterval(b))}}async function oe(e,t,i,o){let r=t.get("tab")==="history"?"history":"bookmarks",s=async()=>{e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let n=[],c=[];if(i){let[a,p]=await Promise.all([v("/api/bookmarks"),v("/api/history")]);n=a.items,c=p.items}else n=G(),c=P();e.innerHTML=`
      <div class="container">
        <header class="page-header">
          <h1 class="page-title">Koleksi Saya</h1>
          <p class="page-desc">Kelola daftar bookmark favorit dan riwayat tontonan terakhir Anda.</p>
        </header>

        ${!i?`
            <div class="info-banner">
              <span>Mode tamu aktif: Bookmark &amp; riwayat disimpan sementara di browser ini. Masuk akun untuk sinkronisasi lintas perangkat (Web &amp; Android).</span>
              <a class="btn btn-primary btn-sm" href="/profile" data-link>Masuk / Daftar</a>
            </div>
          `:""}

        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px">
          <div class="tabs" role="tablist" style="margin-bottom:0">
            <button class="tab-btn ${r==="bookmarks"?"active":""}" data-tab="bookmarks" role="tab">
              Bookmark (${n.length})
            </button>
            <button class="tab-btn ${r==="history"?"active":""}" data-tab="history" role="tab">
              Riwayat Nonton (${c.length})
            </button>
          </div>
          ${r==="history"&&c.length>0?`<button class="btn btn-danger btn-sm" id="clear-history-btn">${d.trash} Hapus Semua Riwayat</button>`:""}
        </div>

        ${r==="bookmarks"?n.length>0?`
                <div class="poster-grid">
                  ${n.map((a)=>`
                      <div style="position:relative">
                        ${q(a)}
                        <button
                          class="icon-btn"
                          data-unbm="${a.id}"
                          title="Hapus dari bookmark"
                          aria-label="Hapus ${l(a.title)} dari bookmark"
                          style="position:absolute;top:46px;right:8px;width:30px;height:30px;background:rgba(11,13,18,0.82);border:1px solid var(--border-strong);color:#ff8a80"
                        >${d.trash}</button>
                      </div>
                    `).join("")}
                </div>
              `:`
                <div class="empty-state">
                  <h3>Belum ada serial di Bookmark</h3>
                  <p>Simpan anime atau donghua favorit agar mudah diakses kapan saja.</p>
                  <a class="btn btn-primary btn-sm" href="/catalog" data-link>Jelajahi Katalog</a>
                </div>
              `:c.length>0?`
                <div class="history-list">
                  ${c.map((a)=>`
                      <article class="history-item">
                        <a href="/watch/${a.episodeId}" data-link>
                          <img class="history-poster" src="${l(a.posterUrl)}" alt="${l(a.seriesTitle)}" loading="lazy" />
                        </a>
                        <div class="history-body">
                          <div style="display:flex;gap:6px;margin-bottom:4px">
                            <span class="badge badge-${a.seriesType}" style="font-size:0.65rem">${l(S(a.seriesType))}</span>
                            <span class="badge ${a.completed?"badge-ongoing":"badge-rating"}" style="font-size:0.65rem">
                              ${a.completed?"Selesai":`${a.progressPercent}%`}
                            </span>
                          </div>
                          <a href="/series/${encodeURIComponent(a.seriesSlug)}" data-link>
                            <h3 class="card-title" style="-webkit-line-clamp:1">${l(a.seriesTitle)}</h3>
                          </a>
                          <p class="card-sub">Ep ${x(a.episodeNumber)} • ${l(a.episodeTitle)}</p>
                          <div class="progress-track" style="margin:8px 0 6px;border-radius:999px;overflow:hidden">
                            <div class="progress-fill" style="width:${Math.max(4,a.progressPercent)}%"></div>
                          </div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                            <span style="font-size:0.74rem;color:var(--text-muted)">${E(a.positionSeconds)} / ${E(a.durationSeconds)}</span>
                            <div style="display:flex;gap:6px">
                              <a class="btn btn-primary btn-sm" style="height:28px;padding:0 10px;font-size:0.76rem" href="/watch/${a.episodeId}" data-link>
                                ${d.play} Lanjut
                              </a>
                              <button class="icon-btn" style="width:28px;height:28px" data-delhist="${a.episodeId}" aria-label="Hapus riwayat">
                                ${d.trash}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    `).join("")}
                </div>
              `:`
                <div class="empty-state">
                  <h3>Riwayat nonton masih kosong</h3>
                  <p>Setiap episode yang Anda tonton otomatis tersimpan di sini agar bisa dilanjutkan kapan saja.</p>
                  <a class="btn btn-primary btn-sm" href="/" data-link>Mulai Menonton</a>
                </div>
              `}
      </div>
    `,e.querySelectorAll("[data-tab]").forEach((a)=>{a.addEventListener("click",()=>{r=a.dataset.tab==="history"?"history":"bookmarks",o(`/library?tab=${r}`)})}),e.querySelectorAll("[data-unbm]").forEach((a)=>{a.addEventListener("click",async()=>{let p=Number(a.dataset.unbm);if(i)await v(`/api/bookmarks/${p}`,{method:"DELETE"});else{let g=n.find((h)=>h.id===p);if(g)_(g)}w("Dihapus dari Bookmark.","success"),s()})}),e.querySelectorAll("[data-delhist]").forEach((a)=>{a.addEventListener("click",async()=>{let p=Number(a.dataset.delhist);if(i)await v(`/api/history/${p}`,{method:"DELETE"});else X(p);w("Item riwayat dihapus.","success"),s()})}),e.querySelector("#clear-history-btn")?.addEventListener("click",async()=>{if(!window.confirm("Yakin ingin menghapus seluruh riwayat nonton?"))return;if(i)await v("/api/history",{method:"DELETE"});else V();w("Semua riwayat berhasil dihapus.","success"),s()})};await s()}async function J(e,t,i,o){if(!t){let c="login",a=()=>{e.innerHTML=`
        <div class="container">
          <div class="auth-wrap">
            <h1 style="margin:0 0 6px;font-size:1.5rem;font-weight:800">
              ${c==="login"?"Masuk ke DongStream":"Buat Akun DongStream"}
            </h1>
            <p style="margin:0 0 20px;color:var(--text-secondary);font-size:0.9rem">
              Sinkronkan bookmark dan riwayat tontonan di semua perangkat.
            </p>

            <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
              <button class="tab-btn ${c==="login"?"active":""}" id="tab-login">Masuk</button>
              <button class="tab-btn ${c==="register"?"active":""}" id="tab-register">Daftar</button>
            </div>

            <form id="auth-form">
              ${c==="register"?`
                  <div class="field">
                    <label for="f-display">Nama Tampilan</label>
                    <input class="input" id="f-display" name="displayName" required placeholder="Contoh: Raka Pratama" />
                  </div>
                  <div class="field">
                    <label for="f-username">Username</label>
                    <input class="input" id="f-username" name="username" required pattern="[a-zA-Z0-9_.-]{3,30}" placeholder="raka_pratama" />
                  </div>
                `:""}
              <div class="field">
                <label for="f-email">${c==="login"?"Email atau Username":"Email"}</label>
                <input class="input" id="f-email" name="email" type="${c==="login"?"text":"email"}" required placeholder="penonton@dongstream.id" />
              </div>
              <div class="field">
                <label for="f-password">Kata Sandi</label>
                <input class="input" id="f-password" name="password" type="password" required minlength="6" placeholder="Minimal 6 karakter" />
              </div>
              <button class="btn btn-primary" type="submit" style="width:100%;margin-top:6px" id="auth-submit">
                ${c==="login"?"Masuk Sekarang":"Daftar Akun"}
              </button>
            </form>

            ${c==="login"?`
                <div class="demo-box">
                  <strong style="color:var(--text-primary)">Akun Demo Siap Pakai:</strong>
                  <div style="display:flex;flex-wrap:wrap;gap:8px">
                    <button type="button" class="btn btn-secondary btn-sm" id="fill-user">Demo Penonton</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="fill-admin">Demo Admin</button>
                  </div>
                  <span>Penonton: <code>penonton@dongstream.id</code> / <code>User123!</code></span>
                  <span>Admin: <code>admin@dongstream.id</code> / <code>Admin123!</code></span>
                </div>
              `:""}
          </div>
        </div>
      `,e.querySelector("#tab-login")?.addEventListener("click",()=>{c="login",a()}),e.querySelector("#tab-register")?.addEventListener("click",()=>{c="register",a()}),e.querySelector("#fill-user")?.addEventListener("click",()=>{e.querySelector("#f-email").value="penonton@dongstream.id",e.querySelector("#f-password").value="User123!"}),e.querySelector("#fill-admin")?.addEventListener("click",()=>{e.querySelector("#f-email").value="admin@dongstream.id",e.querySelector("#f-password").value="Admin123!"}),e.querySelector("#auth-form")?.addEventListener("submit",async(p)=>{p.preventDefault();let g=p.currentTarget,h=e.querySelector("#auth-submit");h.disabled=!0;try{let b=g.querySelector("#f-email").value.trim(),y=g.querySelector("#f-password").value;if(c==="login"){let k=await v("/api/auth/login",{method:"POST",body:{identifier:b,password:y}});U(k.token),i(k.user),w(`Selamat datang kembali, ${k.user.displayName}!`,"success"),o("/")}else{let k=g.querySelector("#f-display").value.trim(),u=g.querySelector("#f-username").value.trim(),f=await v("/api/auth/register",{method:"POST",body:{displayName:k,username:u,email:b,password:y}});U(f.token),i(f.user),w("Akun berhasil dibuat!","success"),o("/")}}catch(b){w(b instanceof Error?b.message:"Gagal memproses akun.","error"),h.disabled=!1}})};a();return}e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let r=await v("/api/auth/me"),s=r.user,n=s.displayName.split(/\s+/).slice(0,2).map((c)=>c[0]?.toUpperCase()??"").join("");e.innerHTML=`
    <div class="container">
      <div class="auth-wrap" style="max-width:620px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin-bottom:22px">
          <div class="avatar-circle" style="width:62px;height:62px;font-size:1.35rem;background:${l(s.avatarColor)}">
            ${l(n||"U")}
          </div>
          <div style="flex:1;min-width:160px">
            <h1 style="margin:0;font-size:1.35rem;font-weight:800">${l(s.displayName)}</h1>
            <p style="margin:2px 0 6px;color:var(--text-muted);font-size:0.88rem">@${l(s.username)} • ${l(s.email)}</p>
            <span class="badge ${s.role==="admin"?"badge-movie":"badge-ongoing"}">${s.role==="admin"?"Administrator":"Member"}</span>
          </div>
          <button class="btn btn-danger btn-sm" id="logout-btn">Keluar</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:22px">
          <a class="demo-box" style="margin-top:0;text-align:center" href="/library" data-link>
            <strong style="font-size:1.5rem;color:var(--text-primary)">${r.stats.bookmarkCount}</strong>
            <span>Bookmark Tersimpan</span>
          </a>
          <a class="demo-box" style="margin-top:0;text-align:center" href="/library?tab=history" data-link>
            <strong style="font-size:1.5rem;color:var(--text-primary)">${r.stats.historyCount}</strong>
            <span>Episode Ditonton</span>
          </a>
        </div>

        ${s.role==="admin"?`
            <a class="btn btn-primary" href="/admin" style="width:100%;margin-bottom:22px">
              ${d.shield} <span>Buka Admin Panel CMS</span>
            </a>
          `:""}

        <h2 style="margin:0 0 12px;font-size:1rem;font-weight:800">Ubah Profil</h2>
        <form id="profile-form" style="margin-bottom:24px">
          <div class="field">
            <label for="p-display">Nama Tampilan</label>
            <input class="input" id="p-display" value="${l(s.displayName)}" required />
          </div>
          <div class="field">
            <label for="p-color">Warna Avatar</label>
            <input class="input" id="p-color" type="color" value="${l(s.avatarColor)}" style="height:40px;padding:4px 8px;width:90px" />
          </div>
          <button class="btn btn-secondary btn-sm" type="submit">Simpan Profil</button>
        </form>

        <h2 style="margin:0 0 12px;font-size:1rem;font-weight:800">Ganti Kata Sandi</h2>
        <form id="password-form">
          <div class="field">
            <label for="pw-cur">Kata Sandi Saat Ini</label>
            <input class="input" id="pw-cur" type="password" required />
          </div>
          <div class="field">
            <label for="pw-new">Kata Sandi Baru</label>
            <input class="input" id="pw-new" type="password" minlength="6" required />
          </div>
          <button class="btn btn-secondary btn-sm" type="submit">Perbarui Kata Sandi</button>
        </form>
      </div>
    </div>
  `,e.querySelector("#logout-btn")?.addEventListener("click",()=>{U(null),i(null),w("Anda telah keluar.","info"),o("/")}),e.querySelector("#profile-form")?.addEventListener("submit",async(c)=>{c.preventDefault();try{let a=e.querySelector("#p-display").value.trim(),p=e.querySelector("#p-color").value,g=await v("/api/auth/profile",{method:"PATCH",body:{displayName:a,avatarColor:p}});i(g.user),w("Profil berhasil diperbarui.","success"),J(e,g.user,i,o)}catch(a){w(a instanceof Error?a.message:"Gagal memperbarui profil.","error")}}),e.querySelector("#password-form")?.addEventListener("submit",async(c)=>{c.preventDefault();try{let a=e.querySelector("#pw-cur").value,p=e.querySelector("#pw-new").value;await v("/api/auth/password",{method:"PATCH",body:{currentPassword:a,newPassword:p}}),c.currentTarget.reset(),w("Kata sandi berhasil diperbarui.","success")}catch(a){w(a instanceof Error?a.message:"Gagal mengganti kata sandi.","error")}})}async function le(e){e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let t=await v("/api/schedule"),i=t.todayDayNumber,o=()=>{let r=t.days.find((s)=>s.dayNumber===i)??t.days[0];e.innerHTML=`
      <div class="container">
        <header class="page-header">
          <h1 class="page-title">Jadwal Rilis Mingguan</h1>
          <p class="page-desc">Update episode terbaru Anime &amp; Donghua Sub Indo setiap hari (zona waktu WIB).</p>
        </header>

        <div class="day-tabs" role="tablist" aria-label="Pilih hari rilis">
          ${t.days.map((s)=>`
              <button
                class="day-tab ${s.dayNumber===i?"active":""}"
                role="tab"
                aria-selected="${s.dayNumber===i}"
                data-day="${s.dayNumber}"
              >
                <span>${l(s.dayName)}</span>
                ${s.isToday?'<span class="day-tab-today">Hari Ini</span>':`<span class="day-tab-today" style="opacity:.65">${s.items.length} judul</span>`}
              </button>
            `).join("")}
        </div>

        ${r.items.length>0?`
            <div class="schedule-list">
              ${r.items.map((s)=>{let n=s.latestEpisodeId?`/watch/${s.latestEpisodeId}`:`/series/${encodeURIComponent(s.slug)}`;return`
                    <article class="schedule-card">
                      <a href="/series/${encodeURIComponent(s.slug)}" data-link>
                        <img class="schedule-poster" src="${l(s.posterUrl)}" alt="${l(s.title)}" loading="lazy" />
                      </a>
                      <div class="schedule-body">
                        <div>
                          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">
                            <span class="badge badge-${s.type}">${l(S(s.type))}</span>
                            <span class="badge badge-${s.status}">${l(F(s.status))}</span>
                            <span class="rating-inline">${d.star} ${s.rating.toFixed(1)}</span>
                          </div>
                          <a href="/series/${encodeURIComponent(s.slug)}" data-link>
                            <h3 class="card-title" style="font-size:1.02rem">${l(s.title)}</h3>
                          </a>
                          <p class="card-sub" style="margin-top:4px;display:flex;align-items:center;gap:5px">
                            ${d.clock} ${l(s.scheduleTime||"19:00 WIB")} • ${l(s.studio)}
                          </p>
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px">
                          <span style="font-size:0.8rem;color:var(--text-secondary)">
                            ${s.latestEpisodeNumber!=null?`Terbaru: <strong>Ep ${x(s.latestEpisodeNumber)}</strong>`:"Segera tayang"}
                          </span>
                          <a class="btn btn-primary btn-sm" href="${l(n)}" data-link>
                            ${d.play} <span>Tonton</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  `}).join("")}
            </div>
          `:`
            <div class="empty-state">
              <h3>Belum ada jadwal untuk hari ${l(r.dayName)}</h3>
              <p>Admin dapat mengatur jadwal tayang serial melalui panel CMS.</p>
            </div>
          `}
      </div>
    `,e.querySelectorAll("[data-day]").forEach((s)=>{s.addEventListener("click",()=>{i=Number(s.dataset.day),o()})})};o()}function de(e){let i=e.trim().replace(",",".").split(":").map(Number);if(i.length===3)return(i[0]??0)*3600+(i[1]??0)*60+(i[2]??0);if(i.length===2)return(i[0]??0)*60+(i[1]??0);return 0}function me(e){let i=e.replace(/^\uFEFF/,"").replace(/\r\n/g,`
`).replace(/\r/g,`
`).split(/\n{2,}/),o=[];for(let r of i){let s=r.trim().split(`
`);if(s.length===0)continue;if(s[0]?.startsWith("WEBVTT")||s[0]?.startsWith("NOTE"))continue;let n=s.findIndex((y)=>y.includes("-->"));if(n===-1)continue;let c=s[n],[a,p]=c.split("-->");if(!a||!p)continue;let g=de(a.trim().split(/\s+/)[0]??"0"),h=de(p.trim().split(/\s+/)[0]??"0"),b=s.slice(n+1).join(`
`).replace(/<[^>]+>/g,"").trim();if(b&&h>g)o.push({start:g,end:h,text:b})}return o}class W{container;episode;callbacks;video;shell;subLayer;scrubInput;scrubPlayed;scrubBuffered;timeLabel;playBtn;centerBtn;muteBtn;volSlider;subBtn;noticeEl;resumePill;autoNextOverlay;sources;subtitles;currentSource=null;activeSubtitleId=null;subtitleSize="md";cueCache=new Map;activeCues=[];playbackRate=1;initialResumeSeconds=0;lastProgressSyncAt=0;hideControlsTimer=null;autoNextEnabled=!0;autoNextTimer=null;autoNextCountdown=0;failedSourceIds=new Set;keyHandler;destroyed=!1;constructor(e,t,i,o){this.container=e,this.episode=t,this.callbacks=o,this.sources=t.sources,this.subtitles=t.subtitles,this.initialResumeSeconds=i;let r=this.sources.find((n)=>n.isDefault)??this.sources.find((n)=>n.format==="mp4")??this.sources[0]??null;this.currentSource=r;let s=this.subtitles.find((n)=>n.isDefault)??this.subtitles.find((n)=>n.language==="id")??this.subtitles[0]??null;this.activeSubtitleId=s?s.id:null,this.keyHandler=(n)=>this.handleKeydown(n),this.mount()}mount(){let e=this.episode.thumbnailUrl||this.episode.series.bannerUrl||this.episode.series.posterUrl;if(this.container.innerHTML=`
      <div class="player-shell" id="ds-player-shell" tabindex="0">
        <video
          class="player-video"
          id="ds-video"
          playsinline
          preload="metadata"
          controlsList="nodownload noremoteplayback"
          disableRemotePlayback
          poster="${l(e)}"
          crossorigin="anonymous"
        ></video>

        <div class="subtitle-layer" id="ds-sub-layer" aria-live="off"></div>

        <div class="player-resume-pill" id="ds-resume-pill" hidden></div>
        <div class="player-notice" id="ds-player-notice" hidden></div>
        <div class="player-autonext-overlay" id="ds-autonext-overlay" hidden></div>

        <button class="player-center-btn" id="ds-center-play" aria-label="Putar video">
          ${d.play}
        </button>

        <div class="player-controls" id="ds-controls">
          <div class="scrub-wrap">
            <div class="scrub-bar">
              <div class="scrub-buffered" id="ds-buffered" style="width:0%"></div>
              <div class="scrub-played" id="ds-played" style="width:0%"></div>
            </div>
            <input
              type="range"
              id="ds-scrub"
              class="scrub-input"
              min="0"
              max="1000"
              value="0"
              aria-label="Posisi pemutaran video"
            />
          </div>
          <div class="controls-row">
            <div class="controls-left">
              <button class="ctrl-btn" id="ds-play-btn" title="Putar / Jeda (Spasi)" aria-label="Putar atau jeda">
                ${d.play}
              </button>
              <button class="ctrl-btn" id="ds-rw-btn" title="Mundur 10 detik (←)" aria-label="Mundur 10 detik">
                ${d.rewind}
              </button>
              <button class="ctrl-btn" id="ds-fw-btn" title="Maju 10 detik (→)" aria-label="Maju 10 detik">
                ${d.forward}
              </button>
              <button class="ctrl-btn" id="ds-mute-btn" title="Bisukan (M)" aria-label="Bisukan suara">
                ${d.vol}
              </button>
              <input
                type="range"
                id="ds-vol"
                class="vol-slider"
                min="0"
                max="1"
                step="0.05"
                value="1"
                aria-label="Volume suara"
              />
              <span class="ctrl-time" id="ds-time">00:00 / 00:00</span>
            </div>
            <div class="controls-right">
              <button class="ctrl-btn ctrl-btn-text" id="ds-skip-btn" title="Lewati intro">Skip Intro</button>
              ${this.subtitles.length>0?`<button class="ctrl-btn ${this.activeSubtitleId?"active":""}" id="ds-sub-btn" title="Subtitle (C)">CC</button>`:""}
              <button class="ctrl-btn" id="ds-rate-btn" title="Kecepatan putar">1x</button>
              ${document.pictureInPictureEnabled?`<button class="ctrl-btn" id="ds-pip-btn" title="Picture-in-Picture" aria-label="Picture in Picture">${d.pip}</button>`:""}
              <button class="ctrl-btn" id="ds-fs-btn" title="Layar penuh (F)" aria-label="Layar penuh">
                ${d.fullscreen}
              </button>
            </div>
          </div>
        </div>
      </div>
    `,this.shell=this.container.querySelector("#ds-player-shell"),this.video=this.container.querySelector("#ds-video"),this.subLayer=this.container.querySelector("#ds-sub-layer"),this.scrubInput=this.container.querySelector("#ds-scrub"),this.scrubPlayed=this.container.querySelector("#ds-played"),this.scrubBuffered=this.container.querySelector("#ds-buffered"),this.timeLabel=this.container.querySelector("#ds-time"),this.playBtn=this.container.querySelector("#ds-play-btn"),this.centerBtn=this.container.querySelector("#ds-center-play"),this.muteBtn=this.container.querySelector("#ds-mute-btn"),this.volSlider=this.container.querySelector("#ds-vol"),this.subBtn=this.container.querySelector("#ds-sub-btn"),this.noticeEl=this.container.querySelector("#ds-player-notice"),this.resumePill=this.container.querySelector("#ds-resume-pill"),this.autoNextOverlay=this.container.querySelector("#ds-autonext-overlay"),this.bindEvents(),window.addEventListener("keydown",this.keyHandler),this.currentSource){if(this.loadSource(this.currentSource,this.initialResumeSeconds,!1),this.initialResumeSeconds>=1&&this.initialResumeSeconds<this.episode.durationSeconds-1)this.showResumePill(this.initialResumeSeconds)}else this.showNotice("Belum ada sumber video yang tersedia untuk episode ini.");if(this.activeSubtitleId!=null){let t=this.subtitles.find((i)=>i.id===this.activeSubtitleId);if(t)this.loadSubtitleTrack(t)}}bindEvents(){let e=()=>{if(this.video.paused)this.video.play().catch(()=>{});else this.video.pause()};this.playBtn.addEventListener("click",e),this.centerBtn.addEventListener("click",e),this.video.addEventListener("click",e),this.container.querySelector("#ds-rw-btn")?.addEventListener("click",()=>{this.seekRelative(-10)}),this.container.querySelector("#ds-fw-btn")?.addEventListener("click",()=>{this.seekRelative(10)}),this.container.querySelector("#ds-skip-btn")?.addEventListener("click",()=>{let o=Number.isFinite(this.video.duration)&&this.video.duration>0?this.video.duration:this.episode.durationSeconds,r=Math.min(85,Math.max(5,Math.floor(o*0.25)));this.seekRelative(r),this.showNotice(`Lewati intro +${r} detik`)}),this.muteBtn.addEventListener("click",()=>{this.video.muted=!this.video.muted,this.syncVolumeUi()}),this.volSlider.addEventListener("input",()=>{let o=Number(this.volSlider.value);this.video.volume=o,this.video.muted=o===0,this.syncVolumeUi()}),this.scrubInput.addEventListener("input",()=>{if(!Number.isFinite(this.video.duration)||this.video.duration<=0)return;let o=Number(this.scrubInput.value)/1000;this.video.currentTime=o*this.video.duration,this.updateTimeUi()}),this.subBtn?.addEventListener("click",()=>{if(this.activeSubtitleId!=null)this.setSubtitle(null);else if(this.subtitles[0])this.setSubtitle(this.subtitles[0].id)});let t=this.container.querySelector("#ds-rate-btn"),i=[0.5,0.75,1,1.25,1.5,2];t?.addEventListener("click",()=>{let o=(i.indexOf(this.playbackRate)+1)%i.length;this.setPlaybackRate(i[o]??1),t.textContent=`${this.playbackRate}x`}),this.container.querySelector("#ds-pip-btn")?.addEventListener("click",()=>{if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{});else this.video.requestPictureInPicture().catch(()=>{})}),this.container.querySelector("#ds-fs-btn")?.addEventListener("click",()=>{this.toggleFullscreen()}),this.video.addEventListener("play",()=>{this.cancelAutoNext(),this.shell.classList.add("playing"),this.playBtn.innerHTML=d.pause,this.scheduleHideControls()}),this.video.addEventListener("pause",()=>{this.shell.classList.remove("playing"),this.shell.classList.remove("controls-hidden"),this.playBtn.innerHTML=d.play,this.emitProgress(!1,!0)}),this.video.addEventListener("ended",()=>{if(this.shell.classList.remove("playing"),this.shell.classList.remove("controls-hidden"),this.playBtn.innerHTML=d.play,this.emitProgress(!0,!0),this.autoNextEnabled&&this.callbacks.onNextEpisode)this.startAutoNextCountdown()}),this.video.addEventListener("timeupdate",()=>{this.updateTimeUi(),this.renderSubtitleCue(),this.emitProgress(!1,!1)}),this.video.addEventListener("progress",()=>{this.updateBufferedUi()}),this.video.addEventListener("loadedmetadata",()=>{this.updateTimeUi(),this.renderSubtitleCue()}),this.video.addEventListener("error",()=>{if(this.destroyed)return;if(this.currentSource)this.failedSourceIds.add(this.currentSource.id);let o=this.sources.find((r)=>r.format==="mp4"&&!this.failedSourceIds.has(r.id))??this.sources.find((r)=>!this.failedSourceIds.has(r.id));if(o){let r=this.video.currentTime||0;this.showNotice(`Server bermasalah, beralih otomatis ke ${o.serverName} (${o.quality.toUpperCase()})...`),this.loadSource(o,r,!0);return}this.showNotice("Format atau server ini gagal diputar di browser Anda. Silakan pilih Server ID-1 (MP4 HD).")}),this.shell.addEventListener("contextmenu",(o)=>o.preventDefault()),this.shell.addEventListener("mousemove",()=>this.scheduleHideControls()),this.shell.addEventListener("touchstart",()=>this.scheduleHideControls(),{passive:!0}),this.shell.addEventListener("mouseleave",()=>{if(!this.video.paused)this.shell.classList.add("controls-hidden")})}handleKeydown(e){if(this.destroyed)return;let t=e.target;if(t&&["INPUT","TEXTAREA","SELECT"].includes(t.tagName))return;if(e.code==="Space"||e.key.toLowerCase()==="k")if(e.preventDefault(),this.video.paused)this.video.play().catch(()=>{});else this.video.pause();else if(e.key==="ArrowLeft")e.preventDefault(),this.seekRelative(-10);else if(e.key==="ArrowRight")e.preventDefault(),this.seekRelative(10);else if(e.key.toLowerCase()==="m")this.video.muted=!this.video.muted,this.syncVolumeUi();else if(e.key.toLowerCase()==="f")this.toggleFullscreen();else if(e.key.toLowerCase()==="c"){if(this.activeSubtitleId!=null)this.setSubtitle(null);else if(this.subtitles[0])this.setSubtitle(this.subtitles[0].id)}}seekRelative(e){if(!Number.isFinite(this.video.duration))return;this.video.currentTime=Math.max(0,Math.min(this.video.duration,this.video.currentTime+e)),this.updateTimeUi(),this.renderSubtitleCue()}toggleFullscreen(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else this.shell.requestFullscreen().catch(()=>{})}scheduleHideControls(){if(this.shell.classList.remove("controls-hidden"),this.hideControlsTimer)window.clearTimeout(this.hideControlsTimer);if(!this.video.paused)this.hideControlsTimer=window.setTimeout(()=>{if(!this.video.paused&&!this.destroyed)this.shell.classList.add("controls-hidden")},2800)}syncVolumeUi(){this.muteBtn.innerHTML=this.video.muted||this.video.volume===0?d.mute:d.vol,this.volSlider.value=this.video.muted?"0":String(this.video.volume)}updateTimeUi(){let e=this.video.currentTime||0,t=Number.isFinite(this.video.duration)&&this.video.duration>0?this.video.duration:this.episode.durationSeconds,i=t>0?Math.min(1,e/t):0;this.scrubPlayed.style.width=`${(i*100).toFixed(2)}%`,this.scrubInput.value=String(Math.round(i*1000)),this.timeLabel.textContent=`${E(e)} / ${E(t)}`}updateBufferedUi(){if(!Number.isFinite(this.video.duration)||this.video.duration<=0)return;let e=this.video.buffered;if(e.length>0){let t=e.end(e.length-1),i=Math.min(100,t/this.video.duration*100);this.scrubBuffered.style.width=`${i.toFixed(1)}%`}}showNotice(e){if(!e){this.noticeEl.hidden=!0,this.noticeEl.textContent="";return}this.noticeEl.textContent=e,this.noticeEl.hidden=!1,window.setTimeout(()=>{if(!this.destroyed&&this.noticeEl.textContent===e)this.noticeEl.hidden=!0},5500)}showResumePill(e){this.resumePill.innerHTML=`${d.clock} <span>Melanjutkan dari ${E(e)}</span>`,this.resumePill.hidden=!1,window.setTimeout(()=>{if(!this.destroyed)this.resumePill.hidden=!0},4500)}loadSource(e,t=0,i=!0){let o=e;if(this.showNotice(null),e.format==="hls"){if(!(this.video.canPlayType("application/vnd.apple.mpegurl")!==""||this.video.canPlayType("application/x-mpegURL")!=="")){let a=this.sources.find((p)=>p.format==="mp4"&&p.quality==="1080p")??this.sources.find((p)=>p.format==="mp4"&&p.quality==="720p")??this.sources.find((p)=>p.format==="mp4");if(a)o=a,this.showNotice("Browser ini memutar otomatis via MP4 HD langsung di dalam player (bebas embed & tanpa keluar halaman).");else this.showNotice("Browser ini tidak mendukung HLS native. Silakan pilih sumber MP4 langsung di bawah.")}}this.currentSource=o;let r=this.video.muted,s=this.video.volume;this.video.src=o.url,this.video.load(),this.video.playbackRate=this.playbackRate,this.video.volume=s,this.video.muted=r;let n=()=>{if(this.destroyed)return;if(t>0&&Number.isFinite(this.video.duration))this.video.currentTime=Math.min(t,Math.max(0,this.video.duration-0.3));if(this.updateTimeUi(),this.renderSubtitleCue(),i)this.video.play().catch(()=>{})};if(this.video.readyState>=1)n();else this.video.addEventListener("loadedmetadata",n,{once:!0});this.callbacks.onSourceChange?.(o)}switchSource(e){this.cancelAutoNext(),this.failedSourceIds.delete(e.id);let t=this.video.currentTime||0,i=!this.video.paused;this.loadSource(e,t,i)}setAutoNext(e){if(this.autoNextEnabled=e,!e)this.cancelAutoNext()}startAutoNextCountdown(){if(!this.callbacks.onNextEpisode||this.destroyed)return;this.cancelAutoNext(),this.autoNextCountdown=5;let e=()=>{this.autoNextOverlay.hidden=!1,this.autoNextOverlay.innerHTML=`
        <div class="player-autonext-title">Episode berikutnya dalam ${this.autoNextCountdown} detik</div>
        <div class="player-autonext-actions">
          <button class="btn btn-ghost btn-sm" id="ds-autonext-cancel">Batal</button>
          <button class="btn btn-primary btn-sm" id="ds-autonext-now">Putar Sekarang</button>
        </div>
      `,this.autoNextOverlay.querySelector("#ds-autonext-cancel")?.addEventListener("click",()=>{this.cancelAutoNext()}),this.autoNextOverlay.querySelector("#ds-autonext-now")?.addEventListener("click",()=>{let t=this.callbacks.onNextEpisode;this.cancelAutoNext(),t?.()})};e(),this.autoNextTimer=window.setInterval(()=>{if(this.destroyed){this.cancelAutoNext();return}if(this.autoNextCountdown-=1,this.autoNextCountdown<=0){let t=this.callbacks.onNextEpisode;this.cancelAutoNext(),t?.()}else e()},1000)}cancelAutoNext(){if(this.autoNextTimer!=null)window.clearInterval(this.autoNextTimer),this.autoNextTimer=null;if(this.autoNextCountdown=0,this.autoNextOverlay)this.autoNextOverlay.hidden=!0,this.autoNextOverlay.innerHTML=""}setPlaybackRate(e){this.playbackRate=e,this.video.playbackRate=e;let t=this.container.querySelector("#ds-rate-btn");if(t)t.textContent=`${e}x`}setSubtitleSize(e){this.subtitleSize=e,this.renderSubtitleCue()}setSubtitle(e){if(this.activeSubtitleId=e,this.subBtn)this.subBtn.classList.toggle("active",e!=null);if(e==null){this.activeCues=[],this.subLayer.innerHTML="";return}let t=this.subtitles.find((i)=>i.id===e);if(t)this.loadSubtitleTrack(t)}async loadSubtitleTrack(e){if(this.cueCache.has(e.id)){this.activeCues=this.cueCache.get(e.id),this.renderSubtitleCue();return}try{let t=await fetch(e.url);if(!t.ok)return;let i=await t.text(),o=me(i);if(this.cueCache.set(e.id,o),this.activeSubtitleId===e.id&&!this.destroyed)this.activeCues=o,this.renderSubtitleCue()}catch{}}renderSubtitleCue(){if(this.activeSubtitleId==null||this.activeCues.length===0){this.subLayer.innerHTML="";return}let e=this.video.currentTime||0,t=this.activeCues.find((o)=>e>=o.start&&e<=o.end);if(!t){this.subLayer.innerHTML="";return}let i=l(t.text).replace(/\n/g,"<br />");this.subLayer.innerHTML=`<span class="subtitle-cue size-${this.subtitleSize}">${i}</span>`}emitProgress(e,t){let i=Date.now();if(!t&&i-this.lastProgressSyncAt<5000)return;let o=this.video.currentTime||0,r=Number.isFinite(this.video.duration)&&this.video.duration>0?this.video.duration:this.episode.durationSeconds;if(r<=0||o<0.5&&!e)return;this.lastProgressSyncAt=i,this.callbacks.onProgress(o,r,e||o/r>=0.9)}destroy(){if(this.destroyed=!0,this.cancelAutoNext(),this.emitProgress(!1,!0),this.hideControlsTimer)window.clearTimeout(this.hideControlsTimer);window.removeEventListener("keydown",this.keyHandler),this.video.pause(),this.video.removeAttribute("src"),this.video.load()}}async function ce(e,t,i,o,r){e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';let n=(await v(`/api/episodes/${t}`)).episode,c=n.watchProgress?.positionSeconds??0;if(!i){let m=P().find((L)=>L.episodeId===n.id);if(m)c=m.positionSeconds}if(n.watchProgress?.completed)c=0;let a=i?n.series.isBookmarked:Y(n.series.id),p=Array.from(new Set(n.sources.map((m)=>m.serverName))),g=n.sources.find((m)=>m.isDefault)??n.sources.find((m)=>m.format==="mp4")??n.sources[0]??null,h=g?.serverName??p[0]??"",b=g,y=n.subtitles.find((m)=>m.isDefault)?.id??n.subtitles[0]?.id??null;e.innerHTML=`
    <div class="container">
      <div class="watch-layout">
        <div>
          <div id="player-mount"></div>

          <section class="watch-meta-card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-start">
              <div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
                  <span class="badge badge-${n.series.type}">${l(S(n.series.type))}</span>
                  <span class="badge badge-hd">EP ${x(n.episodeNumber)}</span>
                  <span class="badge badge-rating">${d.star} ${n.series.rating.toFixed(1)}</span>
                  <span class="badge badge-ongoing">Native Player • Bebas Embed</span>
                </div>
                <h1 style="margin:0;font-size:clamp(1.25rem,2.4vw,1.65rem);font-weight:800;letter-spacing:-0.02em">
                  <a href="/series/${encodeURIComponent(n.series.slug)}" data-link style="color:var(--text-primary)">
                    ${l(n.series.title)}
                  </a>
                </h1>
                <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.95rem">
                  Episode ${x(n.episodeNumber)} — ${l(n.title)}
                </p>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:8px">
                ${n.prevEpisode?`<a class="btn btn-secondary btn-sm" href="/watch/${n.prevEpisode.id}" data-link>${d.chevLeft} Prev</a>`:`<button class="btn btn-ghost btn-sm" disabled>${d.chevLeft} Prev</button>`}
                ${n.nextEpisode?`<a class="btn btn-primary btn-sm" href="/watch/${n.nextEpisode.id}" data-link>Next ${d.chevRight}</a>`:`<button class="btn btn-ghost btn-sm" disabled>Next ${d.chevRight}</button>`}
                <button class="btn ${a?"btn-bookmarked":"btn-secondary"} btn-sm" id="watch-bm-btn">
                  ${a?d.bookmarkFilled:d.bookmark}
                  <span>${a?"Disimpan":"Bookmark"}</span>
                </button>
              </div>
            </div>

            <div class="watch-server-bar">
              <div class="picker-group">
                <span class="picker-label">Server Streaming</span>
                <div class="pill-list" id="server-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Resolusi Video</span>
                <div class="pill-list" id="quality-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Subtitle</span>
                <div class="pill-list" id="sub-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Kecepatan</span>
                <div class="pill-list" id="speed-pills">
                  ${[0.75,1,1.25,1.5,2].map((m)=>`<button class="pill-btn ${m===1?"active":""}" data-speed="${m}">${m}x</button>`).join("")}
                </div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Ukuran Sub</span>
                <div class="pill-list" id="subsize-pills">
                  <button class="pill-btn" data-subsize="sm">Kecil</button>
                  <button class="pill-btn active" data-subsize="md">Sedang</button>
                  <button class="pill-btn" data-subsize="lg">Besar</button>
                </div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Auto-Next</span>
                <div class="pill-list" id="autonext-pills">
                  <button class="pill-btn active" id="autonext-toggle" data-autonext="on">Aktif</button>
                </div>
              </div>
            </div>
            ${n.synopsis?`<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid var(--border-subtle);color:var(--text-secondary);font-size:0.88rem">${l(n.synopsis)}</p>`:""}
          </section>
        </div>

        <aside class="ep-sidebar" aria-label="Daftar Episode">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <h2 style="margin:0;font-size:1rem;font-weight:800">Daftar Episode (${n.allEpisodes.length})</h2>
            <a class="section-link" href="/series/${encodeURIComponent(n.series.slug)}" data-link>Detail</a>
          </div>
          <div class="ep-sidebar-list">
            ${n.allEpisodes.map((m)=>`
                <a class="ep-card ${m.id===n.id?"active":""}" href="/watch/${m.id}" data-link style="padding:10px 12px">
                  <div class="ep-card-top">
                    <span class="ep-card-num">Ep ${x(m.episodeNumber)}</span>
                    ${m.id===n.id?'<span class="badge badge-donghua" style="font-size:0.62rem">Diputar</span>':m.completed?'<span class="badge badge-ongoing" style="font-size:0.62rem">Selesai</span>':`<span style="font-size:0.72rem;color:var(--text-muted)">${E(m.durationSeconds)}</span>`}
                  </div>
                  <div class="ep-card-title">${l(m.title)}</div>
                  ${m.progressPercent>0?`<div class="ep-card-progress"><div class="progress-fill" style="width:${m.progressPercent}%"></div></div>`:""}
                </a>
              `).join("")}
          </div>
        </aside>
      </div>
    </div>
  `;let k=e.querySelector("#player-mount"),u=new W(k,n,c,{onProgress:(m,L,B)=>{let z=Math.max(0,Math.min(100,Math.round(m/Math.max(1,L)*100)));if(i)v(`/api/history/${n.id}`,{method:"PUT",body:{positionSeconds:m,durationSeconds:L,completed:B}}).catch(()=>{});else Q({episodeId:n.id,seriesId:n.series.id,seriesSlug:n.series.slug,seriesTitle:n.series.title,seriesType:n.series.type,posterUrl:n.series.posterUrl,episodeNumber:n.episodeNumber,episodeTitle:n.title,positionSeconds:m,durationSeconds:L,progressPercent:z,completed:B,watchedAt:new Date().toISOString()})},onPrevEpisode:n.prevEpisode?()=>o(`/watch/${n.prevEpisode.id}`):void 0,onNextEpisode:n.nextEpisode?()=>o(`/watch/${n.nextEpisode.id}`):void 0});r(()=>u.destroy());let f=()=>{let m=e.querySelector("#server-pills");m.innerHTML=p.map(($)=>`<button class="pill-btn ${$===h?"active":""}" data-srv="${l($)}">${l($)}</button>`).join("");let L=n.sources.filter(($)=>$.serverName===h),B=e.querySelector("#quality-pills");B.innerHTML=L.map(($)=>`<button class="pill-btn ${b?.id===$.id?"active":""}" data-srcid="${$.id}">${l($.quality.toUpperCase())}${$.format==="hls"?" HLS":""}</button>`).join("");let z=e.querySelector("#sub-pills");z.innerHTML=[...n.subtitles.map(($)=>`<button class="pill-btn ${y===$.id?"active":""}" data-subid="${$.id}">${l($.label)}</button>`),`<button class="pill-btn ${y==null?"active":""}" data-subid="off">Matikan</button>`].join(""),m.querySelectorAll("[data-srv]").forEach(($)=>{$.addEventListener("click",()=>{h=$.dataset.srv??"";let M=n.sources.filter((I)=>I.serverName===h),A=M.find((I)=>I.quality===b?.quality)??M.find((I)=>I.quality==="720p")??M[0];if(A)b=A,u.switchSource(A),w(`Beralih ke ${h} (${A.quality.toUpperCase()})`,"info");f()})}),B.querySelectorAll("[data-srcid]").forEach(($)=>{$.addEventListener("click",()=>{let M=n.sources.find((A)=>A.id===Number($.dataset.srcid));if(M)b=M,u.switchSource(M),w(`Resolusi diubah ke ${M.quality.toUpperCase()}`,"info"),f()})}),z.querySelectorAll("[data-subid]").forEach(($)=>{$.addEventListener("click",()=>{let M=$.dataset.subid;y=M==="off"?null:Number(M),u.setSubtitle(y),f()})})};f(),e.querySelectorAll("[data-speed]").forEach((m)=>{m.addEventListener("click",()=>{let L=Number(m.dataset.speed);u.setPlaybackRate(L),e.querySelectorAll("[data-speed]").forEach((B)=>B.classList.remove("active")),m.classList.add("active")})}),e.querySelectorAll("[data-subsize]").forEach((m)=>{m.addEventListener("click",()=>{let L=m.dataset.subsize;u.setSubtitleSize(L),e.querySelectorAll("[data-subsize]").forEach((B)=>B.classList.remove("active")),m.classList.add("active")})});let j=e.querySelector("#autonext-toggle"),H=!0;j?.addEventListener("click",()=>{H=!H,u.setAutoNext(H),j.classList.toggle("active",H),j.textContent=H?"Aktif":"Mati",j.dataset.autonext=H?"on":"off",w(`Auto-Next ${H?"diaktifkan":"dimatikan"}.`,"info")});let D=e.querySelector("#watch-bm-btn");D?.addEventListener("click",async()=>{if(i)a=(await v(`/api/bookmarks/${n.series.id}`,{method:"POST"})).bookmarked;else{let m={id:n.series.id,title:n.series.title,altTitle:null,slug:n.series.slug,synopsis:"",type:n.series.type,status:n.series.status,releaseYear:2026,rating:n.series.rating,studio:"DongStream",posterUrl:n.series.posterUrl,bannerUrl:n.series.bannerUrl,scheduleDay:null,scheduleTime:null,totalEpisodes:n.allEpisodes.length,viewsCount:0,genres:[],latestEpisodeId:n.id,latestEpisodeNumber:n.episodeNumber,latestEpisodeTitle:n.title};a=_(m)}D.className=`btn ${a?"btn-bookmarked":"btn-secondary"} btn-sm`,D.innerHTML=`${a?d.bookmarkFilled:d.bookmark} <span>${a?"Disimpan":"Bookmark"}</span>`,w(a?"Tersimpan di Bookmark.":"Dihapus dari Bookmark.","success")})}var T=null,O=[],K=document.getElementById("app");function ue(){while(O.length>0){let e=O.pop();try{e?.()}catch{}}}function pe(e){O.push(e)}function ge(e){let t=(s)=>s==="/"?e==="/":e.startsWith(s),i=T?T.displayName.split(/\s+/).slice(0,2).map((s)=>s[0]?.toUpperCase()??"").join(""):"";K.innerHTML=`
    <div class="app-shell">
      <header class="topbar">
        <div class="container topbar-inner">
          <a class="brand" href="/" data-link>
            <img class="brand-mark" src="/assets/icon.svg" alt="DongStream" />
            <span>Dong<span class="brand-accent">Stream</span></span>
          </a>

          <nav class="desktop-nav" aria-label="Navigasi utama">
            <a class="nav-link ${t("/")?"active":""}" href="/" data-link>Beranda</a>
            <a class="nav-link ${t("/catalog")?"active":""}" href="/catalog" data-link>Katalog</a>
            <a class="nav-link ${t("/schedule")?"active":""}" href="/schedule" data-link>Jadwal</a>
            <a class="nav-link ${t("/library")?"active":""}" href="/library" data-link>Koleksi</a>
          </nav>

          <div class="topbar-spacer"></div>

          <form class="topbar-search" id="global-search-form" role="search">
            <span class="search-ico">${d.search}</span>
            <input id="global-search-input" type="search" placeholder="Cari anime atau donghua..." aria-label="Cari serial" />
          </form>

          <div class="topbar-actions">
            <a class="icon-btn" href="/catalog" data-link aria-label="Cari katalog" id="mobile-search-trigger">${d.search}</a>
            ${T?.role==="admin"?`<a class="admin-pill" href="/admin">${d.shield}<span>Admin CMS</span></a>`:""}
            ${T?`
                <a class="avatar-btn" href="/profile" data-link aria-label="Profil akun">
                  <span class="avatar-circle" style="background:${l(T.avatarColor)}">${l(i||"U")}</span>
                  <span class="avatar-name">${l(T.displayName)}</span>
                </a>
              `:'<a class="btn btn-primary btn-sm" href="/profile" data-link>Masuk</a>'}
          </div>
        </div>
      </header>

      <main class="main-content" id="view-root"></main>

      <footer class="footer">
        <div class="container footer-inner">
          <div>
            <strong style="color:var(--text-primary)">DongStream</strong> — Ekosistem Streaming Anime &amp; Donghua Sub Indo (Web, Admin CMS, Backend API &amp; Flutter Android).
          </div>
          <div style="display:flex;gap:16px;flex-wrap:wrap">
            <a href="/catalog" data-link>Katalog</a>
            <a href="/schedule" data-link>Jadwal Rilis</a>
            <a href="/library" data-link>Bookmark &amp; Riwayat</a>
            <a href="/admin">Admin CMS</a>
          </div>
        </div>
      </footer>

      <nav class="bottom-nav" aria-label="Navigasi seluler">
        <a class="bottom-nav-item ${t("/")?"active":""}" href="/" data-link>
          ${d.home}<span>Beranda</span>
        </a>
        <a class="bottom-nav-item ${t("/catalog")?"active":""}" href="/catalog" data-link>
          ${d.grid}<span>Katalog</span>
        </a>
        <a class="bottom-nav-item ${t("/schedule")?"active":""}" href="/schedule" data-link>
          ${d.calendar}<span>Jadwal</span>
        </a>
        <a class="bottom-nav-item ${t("/library")?"active":""}" href="/library" data-link>
          ${d.bookmark}<span>Koleksi</span>
        </a>
      </nav>
    </div>
  `,K.querySelector("#global-search-form")?.addEventListener("submit",(s)=>{s.preventDefault();let n=K.querySelector("#global-search-input").value.trim();R(n?`/catalog?q=${encodeURIComponent(n)}`:"/catalog")});let r=K.querySelector("#mobile-search-trigger");if(r&&window.innerWidth>=960)r.style.display="none";return K.querySelector("#view-root")}async function Z(e){ue();let t=new URL(e??window.location.href,window.location.origin),i=t.pathname,o=t.searchParams,r=ge(i);try{if(i==="/")document.title="DongStream — Nonton Anime & Donghua Sub Indo HD",await re(r,T,pe);else if(i==="/catalog")document.title="Katalog Anime & Donghua — DongStream",await ie(r,o,R);else if(i==="/schedule")document.title="Jadwal Rilis Mingguan — DongStream",await le(r);else if(i==="/library")document.title="Koleksi & Riwayat Nonton — DongStream",await oe(r,o,T,R);else if(i==="/profile")document.title="Akun Pengguna — DongStream",await J(r,T,(s)=>{T=s},R);else if(i.startsWith("/series/")){let s=decodeURIComponent(i.slice(8).replace(/\/+$/,""));document.title="Detail Serial — DongStream",await ne(r,s,T)}else if(i.startsWith("/watch/")){let s=Number(i.slice(7).replace(/\/+$/,""));if(document.title="Pemutar Video HD — DongStream",!Number.isInteger(s)||s<=0){r.innerHTML='<div class="container" style="padding-top:40px"><div class="empty-state"><h3>Episode tidak valid</h3><a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a></div></div>';return}await ce(r,s,T,R,pe)}else r.innerHTML=`
        <div class="container" style="padding-top:48px">
          <div class="empty-state">
            <h3>Halaman tidak ditemukan (404)</h3>
            <p>Alamat <code>${l(i)}</code> tidak tersedia.</p>
            <a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a>
          </div>
        </div>
      `}catch(s){r.innerHTML=`
      <div class="container" style="padding-top:48px">
        <div class="empty-state">
          <h3>Gagal memuat halaman</h3>
          <p>${l(s instanceof Error?s.message:"Terjadi kesalahan jaringan.")}</p>
          <a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a>
        </div>
      </div>
    `}}function R(e){let t=new URL(e,window.location.origin);if(t.pathname.startsWith("/admin")){window.location.href=t.toString();return}if(t.href!==window.location.href)window.history.pushState({},"",t.pathname+t.search);window.scrollTo({top:0,behavior:"auto"}),Z(t.href)}async function he(){if(C())try{T=(await v("/api/auth/me")).user}catch{U(null),T=null}if(document.addEventListener("click",(e)=>{let t=e.target?.closest("a[data-link]");if(!t)return;if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||t.target==="_blank")return;e.preventDefault(),R(t.getAttribute("href")??"/")}),window.addEventListener("popstate",()=>{Z(window.location.href)}),"serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});await Z(window.location.href)}he();export{R as navigate};
