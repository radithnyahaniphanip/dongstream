function L(){try{return localStorage.getItem("dongstream_token")}catch{return null}}function w(e){try{if(e)localStorage.setItem("dongstream_token",e);else localStorage.removeItem("dongstream_token")}catch{}}class P extends Error{status;code;constructor(e,l,t="ERROR"){super(l);this.status=e,this.code=t}}async function u(e,l){let t={Accept:"application/json",...l?.headers??{}},o=L();if(o)t.Authorization=`Bearer ${o}`;let a;if(l?.body!==void 0)if(l.body instanceof FormData)a=l.body;else t["Content-Type"]="application/json",a=JSON.stringify(l.body);let d=await fetch(e,{method:l?.method??"GET",headers:t,body:a}),p=(d.headers.get("content-type")??"").includes("application/json")?await d.json():await d.text();if(!d.ok){let i=typeof p==="object"&&p!==null?p:{};throw new P(d.status,i.error??`HTTP ${d.status}`,i.code??"HTTP_ERROR")}return p}function n(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function S(e){if(e>=1e6)return`${(e/1e6).toFixed(1)} jt`;if(e>=1000)return`${(e/1000).toFixed(1)} rb`;return String(e)}function q(e){if(e==null)return"";return Number.isInteger(e)?String(e):String(Number(e.toFixed(1)))}function x(e){if(e==="donghua")return"Donghua";if(e==="movie")return"Movie";return"Anime"}function I(e){return e==="completed"?"Tamat":"Ongoing"}var M={1:"Senin",2:"Selasa",3:"Rabu",4:"Kamis",5:"Jumat",6:"Sabtu",7:"Minggu"};function c(e,l="info"){let t=document.getElementById("toast-root");if(!t)return;let o=document.createElement("div");o.className=`toast ${l}`,o.textContent=e,t.appendChild(o),window.setTimeout(()=>{o.style.opacity="0",o.style.transition="opacity 250ms ease",window.setTimeout(()=>o.remove(),260)},3200)}var v=document.getElementById("admin-root"),s=document.getElementById("admin-modal"),E=null,h="dashboard",g=null;function k(e,l,t){s.innerHTML=`
    <div class="modal-header">
      <h2 class="modal-title">${n(e)}</h2>
      <button type="button" class="icon-btn" id="modal-close-x" aria-label="Tutup">✕</button>
    </div>
    <div class="modal-body">${l}</div>
    <div class="modal-footer">${t}</div>
  `,s.querySelector("#modal-close-x")?.addEventListener("click",()=>s.close()),s.showModal()}async function T(e,l){let t=new FormData;return t.append("folder",l),t.append("file",e,e.name),(await u("/api/admin/upload",{method:"POST",body:t})).url}function U(){v.innerHTML=`
    <div class="container" style="padding-top:64px">
      <div class="auth-wrap">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <img src="/assets/icon.svg" alt="DongStream" style="width:36px;height:36px;border-radius:10px" />
          <div>
            <h1 style="margin:0;font-size:1.35rem;font-weight:800">DongStream Admin CMS</h1>
            <p style="margin:0;color:var(--text-muted);font-size:0.84rem">Panel Manajemen Konten, Episode, Subtitle &amp; Jadwal</p>
          </div>
        </div>
        <form id="admin-login-form">
          <div class="field">
            <label for="al-email">Email / Username Admin</label>
            <input class="input" id="al-email" required placeholder="admin@dongstream.id" />
          </div>
          <div class="field">
            <label for="al-pass">Kata Sandi</label>
            <input class="input" id="al-pass" type="password" required placeholder="••••••••" />
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%" id="al-btn">Masuk ke Panel Admin</button>
        </form>
        <div class="demo-box">
          <strong style="color:var(--text-primary)">Kredensial Demo Admin:</strong>
          <span><code>admin@dongstream.id</code> / <code>Admin123!</code></span>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="al-fill">Isi Otomatis Demo Admin</button>
            <a href="/" class="btn btn-ghost btn-sm">Kembali ke Web App</a>
          </div>
        </div>
      </div>
    </div>
  `,v.querySelector("#al-fill")?.addEventListener("click",()=>{v.querySelector("#al-email").value="admin@dongstream.id",v.querySelector("#al-pass").value="Admin123!"}),v.querySelector("#admin-login-form")?.addEventListener("submit",async(e)=>{e.preventDefault();let l=v.querySelector("#al-btn");l.disabled=!0;try{let t=v.querySelector("#al-email").value.trim(),o=v.querySelector("#al-pass").value,a=await u("/api/auth/login",{method:"POST",body:{identifier:t,password:o}});if(a.user.role!=="admin")throw new Error("Akun ini bukan administrator. Gunakan akun admin.");w(a.token),E=a.user,c("Berhasil masuk ke Admin CMS.","success"),$()}catch(t){c(t instanceof Error?t.message:"Login gagal.","error"),l.disabled=!1}})}function $(){let e=[{key:"dashboard",label:"Dashboard"},{key:"series",label:"Kelola Serial"},{key:"episodes",label:"Episode, Video & Sub"},{key:"schedule",label:"Jadwal Rilis"},{key:"genres",label:"Genre"},{key:"banners",label:"Banner Hero"},{key:"users",label:"Pengguna"}];v.innerHTML=`
    <div class="admin-shell">
      <div class="admin-backdrop" id="admin-backdrop"></div>
      <aside class="admin-sidebar" id="admin-sidebar">
        <a href="/" class="brand" style="padding:4px 8px 14px;border-bottom:1px solid var(--border-subtle);margin-bottom:8px">
          <img class="brand-mark" src="/assets/icon.svg" alt="DongStream" />
          <span>Dong<span class="brand-accent">CMS</span></span>
        </a>
        ${e.map((a)=>`<button class="admin-nav-btn ${h===a.key?"active":""}" data-sec="${a.key}">${n(a.label)}</button>`).join("")}
        <div style="flex:1"></div>
        <a href="/" class="admin-nav-btn" style="color:var(--gold)">← Lihat Web Streaming</a>
        <button class="admin-nav-btn" id="admin-logout-btn" style="color:#ff8a80">Keluar Admin</button>
      </aside>

      <div class="admin-main">
        <header class="admin-topbar">
          <div style="display:flex;align-items:center;gap:10px">
            <button class="icon-btn admin-menu-btn" id="admin-menu-btn" aria-label="Buka menu">☰</button>
            <strong style="font-size:1rem">${n(e.find((a)=>a.key===h)?.label??"Dashboard")}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="badge badge-movie">ADMIN</span>
            <span style="font-size:0.86rem;color:var(--text-secondary)">${n(E?.displayName??"")}</span>
          </div>
        </header>
        <main class="admin-content" id="admin-view"></main>
      </div>
    </div>
  `;let l=v.querySelector("#admin-sidebar"),t=v.querySelector("#admin-backdrop");v.querySelector("#admin-menu-btn")?.addEventListener("click",()=>{l.classList.toggle("open"),t.classList.toggle("open")}),t.addEventListener("click",()=>{l.classList.remove("open"),t.classList.remove("open")}),v.querySelectorAll("[data-sec]").forEach((a)=>{a.addEventListener("click",()=>{h=a.dataset.sec,l.classList.remove("open"),t.classList.remove("open"),$()})}),v.querySelector("#admin-logout-btn")?.addEventListener("click",()=>{w(null),E=null,U()});let o=v.querySelector("#admin-view");N(o)}async function N(e){e.innerHTML='<div class="spinner-center"><div class="spinner"></div></div>';try{if(h==="dashboard")await R(e);else if(h==="series")await A(e);else if(h==="episodes")await y(e);else if(h==="schedule")await j(e);else if(h==="genres")await H(e);else if(h==="banners")await B(e);else if(h==="users")await C(e)}catch(l){e.innerHTML=`<div class="empty-state"><h3>Gagal memuat data</h3><p>${n(l instanceof Error?l.message:"Error")}</p></div>`}}async function R(e){let l=await u("/api/admin/stats");e.innerHTML=`
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Total Serial</div><div class="kpi-value">${l.kpis.seriesCount}</div><div class="card-sub">${l.kpis.ongoingCount} ongoing</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Episode</div><div class="kpi-value">${l.kpis.episodeCount}</div><div class="card-sub">${l.kpis.subtitleCount} trek subtitle</div></div>
      <div class="kpi-card"><div class="kpi-label">Sumber Video</div><div class="kpi-value">${l.kpis.sourceCount}</div><div class="card-sub">Multi-server HD &amp; HLS</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Pengguna</div><div class="kpi-value">${l.kpis.userCount}</div><div class="card-sub">Akun terdaftar</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Penayangan</div><div class="kpi-value kpi-accent">${S(l.kpis.totalViews)}</div><div class="card-sub">Seluruh katalog</div></div>
    </div>

    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Serial Terpopuler</h2>
        <button class="btn btn-primary btn-sm" id="dash-add-series">+ Tambah Serial</button>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Poster</th><th>Judul</th><th>Tipe</th><th>Status</th><th>Ep</th><th>Rating</th><th>Tayangan</th></tr></thead>
          <tbody>
            ${l.topSeries.map((t)=>`
                <tr>
                  <td><img class="thumb-sm" src="${n(t.posterUrl)}" alt="" /></td>
                  <td><strong>${n(t.title)}</strong><div class="card-sub">${n(t.studio)}</div></td>
                  <td><span class="badge badge-${t.type}">${n(x(t.type))}</span></td>
                  <td><span class="badge badge-${t.status}">${n(I(t.status))}</span></td>
                  <td>${t.totalEpisodes}</td>
                  <td>★ ${t.rating.toFixed(1)}</td>
                  <td>${S(t.viewsCount)}</td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Episode Terbaru Ditambahkan</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Serial</th><th>Episode</th><th>Judul Episode</th><th>Tanggal Rilis</th><th>Views</th><th></th></tr></thead>
          <tbody>
            ${l.recentEpisodes.map((t)=>`
                <tr>
                  <td><strong>${n(t.seriesTitle)}</strong></td>
                  <td>Ep ${q(t.episodeNumber)}</td>
                  <td>${n(t.title)}</td>
                  <td>${n(t.releaseDate)}</td>
                  <td>${S(t.viewsCount)}</td>
                  <td><a class="btn btn-ghost btn-sm" href="/watch/${t.id}" target="_blank">Putar ↗</a></td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `,e.querySelector("#dash-add-series")?.addEventListener("click",()=>{h="series",$()})}async function A(e){let[l,t]=await Promise.all([u("/api/admin/series"),u("/api/admin/genres")]),o="",a=(r)=>{let p=new Set(r?.genres.map((i)=>i.id)??[]);k(r?`Edit Serial: ${r.title}`:"Tambah Serial Baru",`
      <form id="sf">
        <div class="form-grid-2">
          <div class="field"><label>Judul Serial *</label><input class="input" id="sf-title" required value="${n(r?.title??"")}" /></div>
          <div class="field"><label>Judul Alternatif</label><input class="input" id="sf-alt" value="${n(r?.altTitle??"")}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Slug URL</label><input class="input" id="sf-slug" placeholder="otomatis-dari-judul" value="${n(r?.slug??"")}" /></div>
          <div class="field"><label>Studio</label><input class="input" id="sf-studio" value="${n(r?.studio??"DongStream Studio")}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label>Tipe</label>
            <select class="select" id="sf-type">
              <option value="donghua" ${r?.type==="donghua"?"selected":""}>Donghua</option>
              <option value="anime" ${r?.type==="anime"?"selected":""}>Anime</option>
              <option value="movie" ${r?.type==="movie"?"selected":""}>Movie</option>
            </select>
          </div>
          <div class="field">
            <label>Status</label>
            <select class="select" id="sf-status">
              <option value="ongoing" ${r?.status==="ongoing"?"selected":""}>Ongoing</option>
              <option value="completed" ${r?.status==="completed"?"selected":""}>Tamat</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Tahun Rilis</label><input class="input" id="sf-year" type="number" value="${r?.releaseYear??2026}" /></div>
          <div class="field"><label>Rating (0–10)</label><input class="input" id="sf-rating" type="number" step="0.1" min="0" max="10" value="${r?.rating??8.5}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label>Hari Jadwal Rilis</label>
            <select class="select" id="sf-day">
              <option value="">Tidak dijadwalkan</option>
              ${Object.entries(M).map(([i,b])=>`<option value="${i}" ${r?.scheduleDay===Number(i)?"selected":""}>${b}</option>`).join("")}
            </select>
          </div>
          <div class="field"><label>Jam Tayang (WIB)</label><input class="input" id="sf-time" placeholder="19:00 WIB" value="${n(r?.scheduleTime??"")}" /></div>
        </div>
        <div class="field">
          <label>Poster URL (atau Upload File)</label>
          <div class="upload-row">
            <input class="input" id="sf-poster" value="${n(r?.posterUrl??"/assets/posters/poster_nine_heavens.jpg")}" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="sf-poster-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Banner 16:9 URL (atau Upload File)</label>
          <div class="upload-row">
            <input class="input" id="sf-banner" value="${n(r?.bannerUrl??"")}" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="sf-banner-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Sinopsis</label>
          <textarea class="textarea" id="sf-synopsis">${n(r?.synopsis??"")}</textarea>
        </div>
        <div class="field">
          <label>Genre</label>
          <div class="genre-check-grid">
            ${t.items.map((i)=>`
                <label class="genre-check">
                  <input type="checkbox" class="sf-genre" value="${i.id}" ${p.has(i.id)?"checked":""} />
                  <span>${n(i.name)}</span>
                </label>
              `).join("")}
          </div>
        </div>
      </form>
      `,`
      <button type="button" class="btn btn-ghost btn-sm" id="sf-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="sf-save">${r?"Simpan Perubahan":"Buat Serial"}</button>
      `),s.querySelector("#sf-cancel")?.addEventListener("click",()=>s.close()),s.querySelector("#sf-poster-file")?.addEventListener("change",async(i)=>{let b=i.target.files?.[0];if(!b)return;try{let m=await T(b,"posters");s.querySelector("#sf-poster").value=m,c("Poster berhasil diupload.","success")}catch(m){c(m instanceof Error?m.message:"Upload gagal.","error")}}),s.querySelector("#sf-banner-file")?.addEventListener("change",async(i)=>{let b=i.target.files?.[0];if(!b)return;try{let m=await T(b,"banners");s.querySelector("#sf-banner").value=m,c("Banner berhasil diupload.","success")}catch(m){c(m instanceof Error?m.message:"Upload gagal.","error")}}),s.querySelector("#sf-save")?.addEventListener("click",async()=>{let i=s.querySelector("#sf-day").value,b=Array.from(s.querySelectorAll(".sf-genre:checked")).map((f)=>Number(f.value)),m={title:s.querySelector("#sf-title").value.trim(),altTitle:s.querySelector("#sf-alt").value.trim()||null,slug:s.querySelector("#sf-slug").value.trim()||void 0,studio:s.querySelector("#sf-studio").value.trim(),type:s.querySelector("#sf-type").value,status:s.querySelector("#sf-status").value,releaseYear:Number(s.querySelector("#sf-year").value),rating:Number(s.querySelector("#sf-rating").value),scheduleDay:i?Number(i):null,scheduleTime:s.querySelector("#sf-time").value.trim()||null,posterUrl:s.querySelector("#sf-poster").value.trim(),bannerUrl:s.querySelector("#sf-banner").value.trim()||null,synopsis:s.querySelector("#sf-synopsis").value.trim(),genreIds:b};try{if(r)await u(`/api/admin/series/${r.id}`,{method:"PUT",body:m}),c("Serial diperbarui.","success");else await u("/api/admin/series",{method:"POST",body:m}),c("Serial baru ditambahkan.","success");s.close(),await A(e)}catch(f){c(f instanceof Error?f.message:"Gagal menyimpan serial.","error")}})},d=()=>{let r=l.items.filter((i)=>!o||i.title.toLowerCase().includes(o.toLowerCase())||i.studio.toLowerCase().includes(o.toLowerCase()));e.innerHTML=`
      <div class="panel-card">
        <div class="panel-head">
          <h2 class="panel-title">Daftar Serial (${r.length})</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input class="input" id="sm-search" style="height:36px;width:220px" placeholder="Cari serial..." value="${n(o)}" />
            <button class="btn btn-primary btn-sm" id="sm-add">+ Tambah Serial</button>
          </div>
        </div>
        <div class="table-scroll">
          <table class="ds-table">
            <thead><tr><th>Poster</th><th>Judul</th><th>Tipe / Status</th><th>Jadwal</th><th>Ep</th><th>Rating</th><th>Aksi</th></tr></thead>
            <tbody>
              ${r.map((i)=>`
                  <tr>
                    <td><img class="thumb-sm" src="${n(i.posterUrl)}" alt="" /></td>
                    <td><strong>${n(i.title)}</strong><div class="card-sub">${n(i.studio)} • ${i.releaseYear}</div></td>
                    <td><div class="badge-row"><span class="badge badge-${i.type}">${n(x(i.type))}</span><span class="badge badge-${i.status}">${n(I(i.status))}</span></div></td>
                    <td>${i.scheduleDay?`${M[i.scheduleDay]}<div class="card-sub">${n(i.scheduleTime??"")}</div>`:"—"}</td>
                    <td>${i.totalEpisodes}</td>
                    <td>★ ${i.rating.toFixed(1)}</td>
                    <td>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-secondary btn-sm" data-ep="${i.id}">Episode</button>
                        <button class="btn btn-ghost btn-sm" data-edit="${i.id}">Edit</button>
                        <button class="btn btn-danger btn-sm" data-del="${i.id}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;let p=e.querySelector("#sm-search");p.addEventListener("input",()=>{o=p.value,d()}),e.querySelector("#sm-add")?.addEventListener("click",()=>a()),e.querySelectorAll("[data-edit]").forEach((i)=>{i.addEventListener("click",()=>{let b=l.items.find((m)=>m.id===Number(i.dataset.edit));if(b)a(b)})}),e.querySelectorAll("[data-ep]").forEach((i)=>{i.addEventListener("click",()=>{g=Number(i.dataset.ep),h="episodes",$()})}),e.querySelectorAll("[data-del]").forEach((i)=>{i.addEventListener("click",async()=>{let b=Number(i.dataset.del),m=l.items.find((f)=>f.id===b);if(!window.confirm(`Hapus serial "${m?.title}" beserta seluruh episodenya?`))return;await u(`/api/admin/series/${b}`,{method:"DELETE"}),c("Serial berhasil dihapus.","success"),await A(e)})})};d()}async function y(e){let l=await u("/api/admin/series");if(l.items.length===0){e.innerHTML='<div class="empty-state"><h3>Belum ada serial</h3><p>Tambahkan serial terlebih dahulu sebelum membuat episode.</p></div>';return}if(!g||!l.items.some((a)=>a.id===g))g=l.items[0].id;let t=await u(`/api/admin/series/${g}/episodes`),o=l.items.find((a)=>a.id===g);e.innerHTML=`
    <div class="panel-card">
      <div class="panel-head">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <h2 class="panel-title">Kelola Episode:</h2>
          <select class="select" id="ep-series-select" style="width:280px;height:38px">
            ${l.items.map((a)=>`<option value="${a.id}" ${a.id===g?"selected":""}>${n(a.title)} (${a.totalEpisodes} ep)</option>`).join("")}
          </select>
        </div>
        <button class="btn btn-primary btn-sm" id="add-ep-btn">+ Tambah Episode</button>
      </div>

      ${t.items.length===0?`<div class="empty-state"><h3>Belum ada episode untuk ${n(o.title)}</h3></div>`:t.items.map((a)=>`
                <div class="sub-card">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px">
                    <div>
                      <strong>Episode ${q(a.episodeNumber)} — ${n(a.title)}</strong>
                      <div class="card-sub">Rilis: ${n(a.releaseDate)} • Durasi: ${a.durationSeconds} dtk • Views: ${S(a.viewsCount)}</div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <a class="btn btn-ghost btn-sm" href="/watch/${a.id}" target="_blank">Preview ↗</a>
                      <button class="btn btn-secondary btn-sm" data-addsrc="${a.id}">+ Video Source</button>
                      <button class="btn btn-secondary btn-sm" data-addsub="${a.id}">+ Subtitle</button>
                      <button class="btn btn-danger btn-sm" data-delep="${a.id}">Hapus</button>
                    </div>
                  </div>

                  <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">Sumber Video (${a.sources.length}):</div>
                  <div class="badge-row" style="margin-bottom:10px">
                    ${a.sources.length>0?a.sources.map((d)=>`
                              <span class="badge badge-hd" style="text-transform:none">
                                ${n(d.serverName)} • ${n(d.quality.toUpperCase())} (${n(d.format)})
                                <button data-delsrc="${d.id}" style="background:none;border:0;color:#ff8a80;padding:0 0 0 6px;font-weight:800" title="Hapus sumber">×</button>
                              </span>
                            `).join(""):'<span class="card-sub">Belum ada sumber video.</span>'}
                  </div>

                  <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">Subtitle (${a.subtitles.length}):</div>
                  <div class="badge-row">
                    ${a.subtitles.length>0?a.subtitles.map((d)=>`
                              <span class="badge badge-ongoing" style="text-transform:none">
                                ${n(d.label)} (${n(d.language)})
                                <button data-delsub="${d.id}" style="background:none;border:0;color:#ff8a80;padding:0 0 0 6px;font-weight:800" title="Hapus subtitle">×</button>
                              </span>
                            `).join(""):'<span class="card-sub">Belum ada subtitle.</span>'}
                  </div>
                </div>
              `).join("")}
    </div>
  `,e.querySelector("#ep-series-select")?.addEventListener("change",(a)=>{g=Number(a.target.value),y(e)}),e.querySelector("#add-ep-btn")?.addEventListener("click",()=>{let a=(t.items.at(-1)?.episodeNumber??0)+1;k(`Tambah Episode Baru — ${o.title}`,`
      <div class="form-grid-2">
        <div class="field"><label>Nomor Episode *</label><input class="input" id="ep-num" type="number" step="0.5" value="${a}" /></div>
        <div class="field"><label>Durasi (detik)</label><input class="input" id="ep-dur" type="number" value="12" /></div>
      </div>
      <div class="field"><label>Judul Episode *</label><input class="input" id="ep-title" value="Episode ${a}" /></div>
      <div class="field"><label>Tanggal Rilis</label><input class="input" id="ep-date" type="date" value="${new Date().toISOString().slice(0,10)}" /></div>
      <div class="field"><label>Sinopsis Singkat</label><textarea class="textarea" id="ep-syn"></textarea></div>
      `,`
      <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Episode</button>
      `),s.querySelector("#m-cancel")?.addEventListener("click",()=>s.close()),s.querySelector("#m-save")?.addEventListener("click",async()=>{try{await u(`/api/admin/series/${g}/episodes`,{method:"POST",body:{episodeNumber:Number(s.querySelector("#ep-num").value),durationSeconds:Number(s.querySelector("#ep-dur").value),title:s.querySelector("#ep-title").value.trim(),releaseDate:s.querySelector("#ep-date").value,synopsis:s.querySelector("#ep-syn").value.trim()}}),s.close(),c("Episode ditambahkan.","success"),await y(e)}catch(d){c(d instanceof Error?d.message:"Gagal membuat episode.","error")}})}),e.querySelectorAll("[data-delep]").forEach((a)=>{a.addEventListener("click",async()=>{if(!window.confirm("Hapus episode ini beserta video & subtitle-nya?"))return;await u(`/api/admin/episodes/${a.dataset.delep}`,{method:"DELETE"}),c("Episode dihapus.","success"),await y(e)})}),e.querySelectorAll("[data-addsrc]").forEach((a)=>{a.addEventListener("click",()=>{let d=Number(a.dataset.addsrc);k("Tambah Sumber Video (MP4 / HLS)",`
        <div class="field"><label>Nama Server</label><input class="input" id="vs-srv" value="Server ID-1 (Fast CDN)" /></div>
        <div class="form-grid-2">
          <div class="field">
            <label>Resolusi</label>
            <select class="select" id="vs-qual">
              <option value="360p">360p</option>
              <option value="480p">480p</option>
              <option value="720p" selected>720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p 2K</option>
              <option value="4k">4K UHD</option>
              <option value="auto">Auto (HLS)</option>
            </select>
          </div>
          <div class="field">
            <label>Format</label>
            <select class="select" id="vs-fmt">
              <option value="mp4">MP4</option>
              <option value="hls">HLS (.m3u8)</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>URL Video atau Upload File MP4</label>
          <div class="upload-row">
            <input class="input" id="vs-url" value="/api/media/demo_donghua_720p.mp4" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload MP4<input type="file" accept="video/mp4,.m3u8" id="vs-file" hidden /></label>
          </div>
          <p class="card-sub" style="margin:6px 0 0">Hanya mendukung stream langsung (<code>.mp4</code> / <code>.m3u8</code>) atau Upload MP4. Link iframe/embed pihak ketiga otomatis ditolak agar video selalu diputar langsung di dalam Web &amp; APK.</p>
        </div>
        <label class="genre-check"><input type="checkbox" id="vs-def" /><span>Jadikan sumber default</span></label>
        `,`
        <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
        <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Sumber</button>
        `),s.querySelector("#m-cancel")?.addEventListener("click",()=>s.close()),s.querySelector("#vs-file")?.addEventListener("change",async(r)=>{let p=r.target.files?.[0];if(!p)return;try{let i=await T(p,"videos");s.querySelector("#vs-url").value=i,c("Video berhasil diupload.","success")}catch(i){c(i instanceof Error?i.message:"Upload gagal.","error")}}),s.querySelector("#m-save")?.addEventListener("click",async()=>{try{await u(`/api/admin/episodes/${d}/sources`,{method:"POST",body:{serverName:s.querySelector("#vs-srv").value.trim(),quality:s.querySelector("#vs-qual").value,format:s.querySelector("#vs-fmt").value,url:s.querySelector("#vs-url").value.trim(),isDefault:s.querySelector("#vs-def").checked}}),s.close(),c("Sumber video ditambahkan.","success"),await y(e)}catch(r){c(r instanceof Error?r.message:"Gagal menambah sumber video.","error")}})})}),e.querySelectorAll("[data-delsrc]").forEach((a)=>{a.addEventListener("click",async()=>{await u(`/api/admin/sources/${a.dataset.delsrc}`,{method:"DELETE"}),c("Sumber video dihapus.","success"),await y(e)})}),e.querySelectorAll("[data-addsub]").forEach((a)=>{a.addEventListener("click",()=>{let d=Number(a.dataset.addsub);k("Tambah Subtitle (.VTT atau .SRT otomatis dikonversi)",`
        <div class="form-grid-2">
          <div class="field"><label>Kode Bahasa</label><input class="input" id="sb-lang" value="id" /></div>
          <div class="field"><label>Label Tampilan</label><input class="input" id="sb-label" value="Indonesia (Sub Indo)" /></div>
        </div>
        <div class="field">
          <label>URL File Subtitle (opsional jika upload/paste)</label>
          <div class="upload-row">
            <input class="input" id="sb-url" placeholder="/api/media/subs/demo_donghua_id.vtt" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload .VTT/.SRT<input type="file" accept=".vtt,.srt,text/vtt" id="sb-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Atau Tempel Teks VTT / SRT Langsung (SRT otomatis jadi WebVTT)</label>
          <textarea class="textarea" id="sb-content" placeholder="1&#10;00:00:01,000 --> 00:00:04,000&#10;Halo dari subtitle SRT!"></textarea>
        </div>
        <label class="genre-check"><input type="checkbox" id="sb-def" checked /><span>Jadikan subtitle default</span></label>
        `,`
        <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
        <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Subtitle</button>
        `),s.querySelector("#m-cancel")?.addEventListener("click",()=>s.close()),s.querySelector("#sb-file")?.addEventListener("change",async(r)=>{let p=r.target.files?.[0];if(!p)return;try{let i=await T(p,"subs");s.querySelector("#sb-url").value=i,c("Subtitle diupload (SRT otomatis dikonversi ke VTT).","success")}catch(i){c(i instanceof Error?i.message:"Upload gagal.","error")}}),s.querySelector("#m-save")?.addEventListener("click",async()=>{try{let r=s.querySelector("#sb-content").value.trim();await u(`/api/admin/episodes/${d}/subtitles`,{method:"POST",body:{language:s.querySelector("#sb-lang").value.trim(),label:s.querySelector("#sb-label").value.trim(),url:s.querySelector("#sb-url").value.trim()||void 0,content:r||void 0,filename:r.includes("-->")&&r.includes(",")?`sub-${d}.srt`:`sub-${d}.vtt`,isDefault:s.querySelector("#sb-def").checked}}),s.close(),c("Subtitle berhasil ditambahkan.","success"),await y(e)}catch(r){c(r instanceof Error?r.message:"Gagal menambah subtitle.","error")}})})}),e.querySelectorAll("[data-delsub]").forEach((a)=>{a.addEventListener("click",async()=>{await u(`/api/admin/subtitles/${a.dataset.delsub}`,{method:"DELETE"}),c("Subtitle dihapus.","success"),await y(e)})})}async function j(e){let l=await u("/api/admin/schedule");e.innerHTML=`
    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Atur Jadwal Rilis Mingguan (WIB)</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Serial</th><th>Status</th><th>Hari Rilis</th><th>Jam (WIB)</th><th>Aksi</th></tr></thead>
          <tbody>
            ${l.items.map((t)=>`
                <tr data-sched-row="${t.id}">
                  <td><strong>${n(t.title)}</strong><div class="card-sub">${n(x(t.type))}</div></td>
                  <td>
                    <select class="select" data-st style="height:34px;min-width:120px">
                      <option value="ongoing" ${t.status==="ongoing"?"selected":""}>Ongoing</option>
                      <option value="completed" ${t.status==="completed"?"selected":""}>Tamat</option>
                    </select>
                  </td>
                  <td>
                    <select class="select" data-day style="height:34px;min-width:130px">
                      <option value="">—</option>
                      ${Object.entries(M).map(([o,a])=>`<option value="${o}" ${t.scheduleDay===Number(o)?"selected":""}>${a}</option>`).join("")}
                    </select>
                  </td>
                  <td><input class="input" data-time style="height:34px;width:130px" value="${n(t.scheduleTime??"")}" placeholder="19:00 WIB" /></td>
                  <td><button class="btn btn-primary btn-sm" data-save-sched="${t.id}">Simpan</button></td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `,e.querySelectorAll("[data-save-sched]").forEach((t)=>{t.addEventListener("click",async()=>{let o=Number(t.dataset.saveSched),a=e.querySelector(`[data-sched-row="${o}"]`),d=a.querySelector("[data-day]").value,r=a.querySelector("[data-time]").value.trim(),p=a.querySelector("[data-st]").value;await u(`/api/admin/schedule/${o}`,{method:"PATCH",body:{scheduleDay:d?Number(d):null,scheduleTime:r||null,status:p}}),c("Jadwal berhasil disimpan.","success")})})}async function H(e){let l=await u("/api/admin/genres");e.innerHTML=`
    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Kelola Genre (${l.items.length})</h2>
        <form id="genre-add-form" style="display:flex;gap:8px">
          <input class="input" id="gn-name" style="height:36px;width:200px" placeholder="Genre baru (misal: Mecha)" required />
          <button class="btn btn-primary btn-sm" type="submit">+ Tambah</button>
        </form>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Nama Genre</th><th>Slug</th><th>Jumlah Serial</th><th>Aksi</th></tr></thead>
          <tbody>
            ${l.items.map((t)=>`
                <tr>
                  <td><strong>${n(t.name)}</strong></td>
                  <td><code>${n(t.slug)}</code></td>
                  <td>${t.seriesCount??0}</td>
                  <td>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-ghost btn-sm" data-ren-g="${t.id}" data-name="${n(t.name)}">Ubah</button>
                      <button class="btn btn-danger btn-sm" data-del-g="${t.id}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `,e.querySelector("#genre-add-form")?.addEventListener("submit",async(t)=>{t.preventDefault();let o=e.querySelector("#gn-name").value.trim();if(!o)return;try{await u("/api/admin/genres",{method:"POST",body:{name:o}}),c("Genre ditambahkan.","success"),await H(e)}catch(a){c(a instanceof Error?a.message:"Gagal menambah genre.","error")}}),e.querySelectorAll("[data-ren-g]").forEach((t)=>{t.addEventListener("click",async()=>{let o=window.prompt("Nama genre baru:",t.dataset.name);if(!o?.trim())return;await u(`/api/admin/genres/${t.dataset.renG}`,{method:"PUT",body:{name:o.trim()}}),c("Genre diperbarui.","success"),await H(e)})}),e.querySelectorAll("[data-del-g]").forEach((t)=>{t.addEventListener("click",async()=>{if(!window.confirm("Hapus genre ini?"))return;await u(`/api/admin/genres/${t.dataset.delG}`,{method:"DELETE"}),c("Genre dihapus.","success"),await H(e)})})}async function B(e){let[l,t]=await Promise.all([u("/api/admin/banners"),u("/api/admin/series")]),o=(a)=>{k(a?"Edit Banner Hero":"Tambah Banner Hero",`
      <div class="field"><label>Judul *</label><input class="input" id="bn-title" value="${n(a?.title??"")}" /></div>
      <div class="field"><label>Subjudul / Ringkasan</label><textarea class="textarea" id="bn-sub">${n(a?.subtitle??"")}</textarea></div>
      <div class="field">
        <label>Tautkan Serial</label>
        <select class="select" id="bn-series">
          <option value="">Tidak ditautkan</option>
          ${t.items.map((d)=>`<option value="${d.id}" ${a?.seriesId===d.id?"selected":""}>${n(d.title)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>URL Gambar 16:9 *</label>
        <div class="upload-row">
          <input class="input" id="bn-img" value="${n(a?.imageUrl??"/assets/posters/banner_nine_heavens.jpg")}" />
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="bn-file" hidden /></label>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label>CTA URL</label><input class="input" id="bn-cta" value="${n(a?.ctaUrl??"/catalog")}" /></div>
        <div class="field"><label>Urutan Tampil</label><input class="input" id="bn-order" type="number" value="${a?.sortOrder??1}" /></div>
      </div>
      <label class="genre-check"><input type="checkbox" id="bn-active" ${a?.isActive!==!1?"checked":""} /><span>Aktif di Carousel Beranda</span></label>
      `,`
      <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Banner</button>
      `),s.querySelector("#m-cancel")?.addEventListener("click",()=>s.close()),s.querySelector("#bn-file")?.addEventListener("change",async(d)=>{let r=d.target.files?.[0];if(!r)return;let p=await T(r,"banners");s.querySelector("#bn-img").value=p,c("Gambar banner diupload.","success")}),s.querySelector("#m-save")?.addEventListener("click",async()=>{let d=s.querySelector("#bn-series").value,r={seriesId:d?Number(d):null,title:s.querySelector("#bn-title").value.trim(),subtitle:s.querySelector("#bn-sub").value.trim(),imageUrl:s.querySelector("#bn-img").value.trim(),ctaUrl:s.querySelector("#bn-cta").value.trim(),sortOrder:Number(s.querySelector("#bn-order").value),isActive:s.querySelector("#bn-active").checked};if(a)await u(`/api/admin/banners/${a.id}`,{method:"PUT",body:r});else await u("/api/admin/banners",{method:"POST",body:r});s.close(),c("Banner disimpan.","success"),await B(e)})};e.innerHTML=`
    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Banner Carousel Beranda (${l.items.length})</h2>
        <button class="btn btn-primary btn-sm" id="bn-add">+ Tambah Banner</button>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Preview</th><th>Judul</th><th>Urutan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${l.items.map((a)=>`
                <tr>
                  <td><img class="banner-thumb-sm" src="${n(a.imageUrl)}" alt="" /></td>
                  <td><strong>${n(a.title)}</strong><div class="card-sub">${n(a.subtitle)}</div></td>
                  <td>#${a.sortOrder}</td>
                  <td><span class="badge ${a.isActive?"badge-ongoing":"badge-completed"}">${a.isActive?"Aktif":"Nonaktif"}</span></td>
                  <td>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-ghost btn-sm" data-eb="${a.id}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-db="${a.id}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `,e.querySelector("#bn-add")?.addEventListener("click",()=>o()),e.querySelectorAll("[data-eb]").forEach((a)=>{a.addEventListener("click",()=>{let d=l.items.find((r)=>r.id===Number(a.dataset.eb));if(d)o(d)})}),e.querySelectorAll("[data-db]").forEach((a)=>{a.addEventListener("click",async()=>{if(!window.confirm("Hapus banner ini?"))return;await u(`/api/admin/banners/${a.dataset.db}`,{method:"DELETE"}),c("Banner dihapus.","success"),await B(e)})})}async function C(e){let l=await u("/api/admin/users");e.innerHTML=`
    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Manajemen Pengguna (${l.items.length})</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Pengguna</th><th>Email</th><th>Peran</th><th>Status</th><th>Aktivitas</th><th>Aksi</th></tr></thead>
          <tbody>
            ${l.items.map((t)=>`
                <tr>
                  <td><strong>${n(t.displayName)}</strong><div class="card-sub">@${n(t.username)}</div></td>
                  <td>${n(t.email)}</td>
                  <td><span class="badge ${t.role==="admin"?"badge-movie":"badge-anime"}">${n(t.role)}</span></td>
                  <td><span class="badge ${t.isActive?"badge-ongoing":"badge-completed"}">${t.isActive?"Aktif":"Nonaktif"}</span></td>
                  <td>${t.bookmarkCount} BM • ${t.historyCount} Riwayat</td>
                  <td>
                    ${t.id===E?.id?'<span class="card-sub">Akun Anda</span>':`
                        <div style="display:flex;gap:6px">
                          <button class="btn btn-secondary btn-sm" data-role="${t.id}" data-next="${t.role==="admin"?"user":"admin"}">
                            Set ${t.role==="admin"?"User":"Admin"}
                          </button>
                          <button class="btn ${t.isActive?"btn-danger":"btn-primary"} btn-sm" data-act="${t.id}" data-next="${t.isActive?"0":"1"}">
                            ${t.isActive?"Nonaktifkan":"Aktifkan"}
                          </button>
                        </div>
                      `}
                  </td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `,e.querySelectorAll("[data-role]").forEach((t)=>{t.addEventListener("click",async()=>{await u(`/api/admin/users/${t.dataset.role}`,{method:"PATCH",body:{role:t.dataset.next}}),c("Peran pengguna diperbarui.","success"),await C(e)})}),e.querySelectorAll("[data-act]").forEach((t)=>{t.addEventListener("click",async()=>{await u(`/api/admin/users/${t.dataset.act}`,{method:"PATCH",body:{isActive:t.dataset.next==="1"}}),c("Status pengguna diperbarui.","success"),await C(e)})})}async function D(){if(L())try{let e=await u("/api/auth/me");if(e.user.role==="admin"){E=e.user,$();return}}catch{w(null)}U()}D();
