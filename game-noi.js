/* game-noi.js – 4 game luyện nói cho Speaking Intensive (dùng cho index.html).
   Từ vựng lấy từ unit Speaking đang học; câu hỏi lấy từ ngân hàng Luyện nói (Firestore S0), file này không chứa câu hỏi nào.
   Chấm bằng nhận dạng giọng nói của trình duyệt. Điểm lưu như một bài Practice nên cô giao và xem được. */
(function(){
  if(typeof launchActivity!=='function' || typeof practiceList!=='function') return;
  const G = window.GAME_NOI = [
    {id:'gn-keo',  icon:'🪢', title:'Kéo co phát âm',     desc:'Đọc to từ hoặc câu. Đọc rõ thì kéo dây về phía em.', time:'3 phút'},
    {id:'gn-doan', icon:'💡', title:'Nhìn nghĩa đoán từ', desc:'Thấy nghĩa, nói to từ tiếng Anh trước khi hết giờ.', time:'3 phút'},
    {id:'gn-quay', icon:'🎡', title:'Vòng quay câu hỏi',  desc:'Quay trúng câu nào, trả lời câu đó bằng miệng.', time:'4 phút'},
    {id:'gn-60s',  icon:'⏱️', title:'Nói liên tục 60 giây', desc:'Nói không dừng, dùng càng nhiều từ của unit càng nhiều điểm.', time:'2 phút'}];
  const ids = G.map(g=>g.id), E = s=> escHtml(String(s==null?'':s)), $ = s=> document.querySelector('#gnArea '+s);
  const REC = ()=> window.SpeechRecognition || window.webkitSpeechRecognition;
  const isSpk = tid=> /^PRE-S\d+$/.test(tid||'');
  const shuf = a=>{ a = a.slice(); for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };

  /* ---------- gắn vào Practice (để giao bài được), không tính vào % Practice của unit ---------- */
  let noGame = false;
  const _pl = practiceList; practiceList = function(tid){ const l = _pl.apply(this, arguments); return isSpk(tid) && !noGame ? l.concat(G) : l; };
  const _ss = sectionScores; sectionScores = function(){ noGame = true; try{ return _ss.apply(this, arguments); } finally{ noGame = false; } };
  const _la = launchActivity; launchActivity = function(id){
    if(!ids.includes(id)){ stopAll(); return _la.apply(this, arguments); }
    const go = ()=>{ stopAll(); exerciseShell('<div id="gnArea"></div>'); document.getElementById('backToGrid').addEventListener('click', stopAll, true); intro(id); };
    if(typeof requireLogin==='function') requireLogin(go, 'Đăng nhập để chơi game nói và lưu điểm'); else go();
  };
  if(typeof clearAllTimers==='function'){ const _c = clearAllTimers; clearAllTimers = function(){ stopAll(); return _c.apply(this, arguments); }; }
  if(typeof PR_COLORS==='object') ids.forEach(i=> PR_COLORS[i] = ['#FFE9D6','#B4530A']);

  /* ---------- micro ---------- */
  let rec = null, timer = null, RUN = 0;
  function stopAll(){ RUN++; clearInterval(timer); timer = null; if(rec){ const r = rec; rec = null; r._off = 1; try{ r.abort(); }catch(e){} } try{ speechSynthesis.cancel(); }catch(e){} }
  const MIC = {'not-allowed':1, 'service-not-allowed':1, 'audio-capture':1};
  /* nghe một câu ngắn: done(danh sách lời máy nghe được) */
  function hear(done){
    if(rec) return;
    try{ speechSynthesis.cancel(); }catch(e){}
    const R = REC(), r = new R(), run = RUN; let alts = null, err = ''; rec = r; r.lang = 'en-GB'; r.interimResults = false; r.maxAlternatives = 5; r.continuous = false;
    r.onresult = e=>{ alts = Array.from(e.results[e.results.length-1]).map(x=>x.transcript); };
    r.onerror = e=>{ err = e.error; };
    r.onend = ()=>{ if(rec===r) rec = null; if(r._off || run!==RUN) return; done(alts, err); };
    try{ r.start(); }catch(e){ rec = null; done(null, 'start'); }
  }
  /* nghe liên tục tới khi gọi stop(): onText(toàn bộ lời đã nói) */
  function hearLong(onText, onErr){
    const R = REC(), run = RUN; let base = '', cur = '', live = true;
    const start = ()=>{ const r = new R(); rec = r; r.lang = 'en-GB'; r.interimResults = true; r.continuous = true;
      r.onresult = e=>{ const p = []; for(const x of Array.from(e.results)){ const t = x[0].transcript.trim(), l = p[p.length-1]; if(l && t.toLowerCase().startsWith(l.toLowerCase())) p[p.length-1] = t; else if(t) p.push(t); } cur = p.join(' '); if(live && run===RUN) onText((base+' '+cur).trim()); };
      r.onerror = e=>{ if(MIC[e.error]){ live = false; onErr(e.error); } };
      r.onend = ()=>{ if(rec===r) rec = null; base = (base+' '+cur).trim(); cur = ''; if(live && !r._off && run===RUN) setTimeout(()=>{ if(live && run===RUN) start(); }, 150); };
      try{ r.start(); }catch(e){} };
    start();
    return ()=>{ live = false; if(rec){ const r = rec; rec = null; try{ r.stop(); }catch(e){} } return (base+' '+cur).trim(); };
  }

  /* ---------- so từ ---------- */
  const norm = s=> shWords(s).join(' ').replace(/isation/g,'ization').replace(/([a-z]{3,})is(e|es|ed|ing)\b/g,'$1iz$2').replace(/our\b/g,'or').replace(/oury\b/g,'ory').replace(/\bcos(y|ier)\b/g,'coz$1').replace(/speciality/g,'specialty');
  const tight = s=> norm(s).replace(/ /g,'');
  function near(a, b){ if(a===b) return 1; const m = a.length, n = b.length; if(!m||!n) return 0; let p = Array.from({length:n+1},(_,i)=>i); for(let i=1;i<=m;i++){ const c = [i]; for(let j=1;j<=n;j++) c[j] = Math.min(p[j]+1, c[j-1]+1, p[j-1]+(a[i-1]===b[j-1]?0:1)); p = c; } return 1 - p[n]/Math.max(m,n); }
  const said = (word, alts)=>{ const w = norm(word), t = tight(word); return (alts||[]).some(x=> (' '+norm(x)+' ').includes(' '+w+' ') || (t.length>5 && tight(x).includes(t)) || (t.length>=6 && near(t, tight(x))>=0.87)); };
  /* dùng từ của unit khi nói: chấp nhận đuôi -s, -ed, -ing */
  function used(word, text){ const T = ' '+norm(text)+' ', w = norm(word), f = w.split(' '), h = f[0], tail = f.length>1 ? ' '+f.slice(1).join(' ') : '';
    const forms = [h, h+'s', h+'es', h+'ed', h+'d', h+'ing', h.replace(/e$/,'')+'ing', h.replace(/y$/,'ied'), h.replace(/y$/,'ies'), h+h.slice(-1)+'ed', h+h.slice(-1)+'ing'];
    return forms.some(x=> T.includes(' '+x+tail+' ')) || (!tail && T.includes(' '+w+'s ')) || (!!tail && T.includes(' '+w+'s ')); }
  /* số từ có tính điểm: nói lặp đi lặp lại không được tính thêm */
  const eff = text=>{ const w = norm(text).split(' ').filter(Boolean); return Math.min(w.length, Math.round(new Set(w).size*2.2)); };

  /* ---------- khung chung ---------- */
  const unit = ()=> topicById(state.currentTopic);
  const best = (tid, id)=>{ const s = ((state.gameNoi||{})[tid]||{})[id]; return s ? s.best : null; };
  if(typeof PERSIST_KEYS!=='undefined' && !PERSIST_KEYS.includes('gameNoi')) PERSIST_KEYS.push('gameNoi');
  window.gnBest = best;
  function save(id, c, t){
    const tid = state.currentTopic, p = t ? Math.round(c/t*100) : 0, S = state.gameNoi || (state.gameNoi = {}), u = S[tid] || (S[tid] = {}), o = u[id] || {best:0, n:0}, was = o.n ? o.best : null;
    u[id] = {best:Math.max(o.best, p), n:o.n+1, at:Date.now()};
    try{ recordActivityResult(id, c, t); }catch(e){} try{ addXp(Math.max(5, Math.round(p/4))); }catch(e){} try{ saveProgress(); }catch(e){}
    return {p, was, best:u[id].best};
  }
  function intro(id){
    const g = G.find(x=>x.id===id), t = unit(), b = best(t.id, id), A = document.getElementById('gnArea');
    const how = {
      'gn-keo':['Bấm 🎙️ rồi đọc to từ hoặc câu trên màn hình.','Đọc rõ: dây về phía em. Đọc chưa rõ hoặc hết 15 giây: đối thủ kéo.','Kéo được 5 nấc là thắng. Chơi nhiều nhất 12 lượt.'],
      'gn-doan':['Đọc nghĩa rồi bấm 🎙️, nói to từ tiếng Anh.','Mỗi từ có 25 giây, em được thử lại nhiều lần.','Bí thì bấm Gợi ý: đúng sau khi gợi ý được nửa điểm.'],
      'gn-quay':['Bấm Quay để chọn câu hỏi.','Em trả lời tối đa 45 giây, nên nói từ 45 từ trở lên.','Dùng từ của unit để được cộng điểm. Mỗi ván 3 câu.'],
      'gn-60s':['Đọc câu hỏi, chuẩn bị 15 giây.','Nói liên tục 60 giây. Nói từ nào của unit, từ đó sáng lên.','Nói từ 80 từ và dùng 5 từ của unit là được 100 điểm.']}[id];
    A.innerHTML = `<div class="gn-in"><div class="gn-ic">${g.icon}</div><h2>${E(g.title)}</h2><p class="muted">Unit ${t.unit} · ${E(t.name)}${b!=null ? ` · điểm cao nhất <b>${b}</b>` : ''}</p>
      <ol>${how.map(x=>`<li>${x}</li>`).join('')}</ol>
      ${REC() ? '<button class="ar-btn big" data-go>▶ Chơi</button><p class="gn-s">Lần đầu chơi, trình duyệt hỏi dùng micro, em bấm Cho phép.</p>' : '<div class="gn-w">Trình duyệt này không nghe được giọng nói. Em mở web bằng Chrome hoặc Edge để chơi nhé.</div>'}</div>`;
    const go = $('[data-go]'); if(go) go.onclick = ()=>{ setTimeout(()=>{ try{ A.closest('.exercise-box').scrollIntoView({block:'start', behavior:'smooth'}); }catch(e){} }, 60); ({'gn-keo':keo, 'gn-doan':doan, 'gn-quay':quay, 'gn-60s':noi60})[id](); };
  }
  function finish(id, c, t, title, lines){
    clearInterval(timer); const r = save(id, c, t), A = document.getElementById('gnArea'); if(!A) return;
    A.innerHTML = `<div class="gn-in gn-end"><div class="gn-ic">${r.p>=80?'🏆':r.p>=50?'👏':'💪'}</div><h2>${title}</h2><div class="gn-big">${r.p}<small>/100</small></div>
      <p class="muted">${r.was!=null && r.p>r.was ? 'Kỷ lục mới của em!' : `Điểm cao nhất: ${r.best}`}</p>${lines||''}<div class="gn-row"><button class="ar-btn" data-again>↻ Chơi lại</button><button class="ar-btn ghost" data-other>Game khác</button></div></div>`;
    $('[data-again]').onclick = ()=> intro(id); $('[data-other]').onclick = ()=> document.getElementById('backToGrid').click();
    A.querySelectorAll('[data-say]').forEach(b=> b.onclick = ()=> shSpeak(b.dataset.say));
  }
  const micMsg = err=> MIC[err] ? 'Trình duyệt chưa cho dùng micro. Em bấm biểu tượng 🔒 trên thanh địa chỉ, cho phép Micro rồi thử lại.' : err==='network' ? 'Mạng yếu nên máy chưa nghe được. Em thử lại nhé.' : 'Máy chưa nghe rõ. Em nói to và gần micro hơn nhé.';
  /* đếm giờ: dừng khi micro đang nghe */
  function clock(sec, tick, end, hold){ clearInterval(timer); let left = sec, last = Date.now(); tick(left, sec); timer = setInterval(()=>{ const n = Date.now(); if(!(hold && rec)) left -= (n-last)/1000; last = n; tick(Math.max(0,left), sec); if(left<=0){ clearInterval(timer); end(); } }, 200); }
  const bar = (l, s)=>{ const b = $('.gn-t i'); if(b) b.style.width = (l/s*100)+'%'; const n = $('.gn-t em'); if(n) n.textContent = Math.ceil(l)+'s'; };
  const TBAR = '<div class="gn-t"><span><i></i></span><em></em></div>';
  const micBtn = '<button class="gn-mic" data-mic>🎙️ <span>Bấm rồi nói</span></button>';
  const micOn = on=>{ const b = $('[data-mic]'); if(!b) return; b.classList.toggle('on', on); b.disabled = on; b.querySelector('span').textContent = on ? 'Đang nghe…' : 'Bấm rồi nói'; };
  const review = L=> L.length ? `<div class="gn-rev"><b>Từ cần luyện thêm</b>${L.map(w=>`<div><button class="say-mini" data-say="${E(w.word)}" title="Nghe">🔊</button> <b>${E(w.word)}</b> ${E(w.ipa||'')} – ${E(w.viet)}</div>`).join('')}</div>` : '';

  /* ---------- 1. Kéo co ---------- */
  function keo(){
    const W = shuf(unit().words).slice(0,12), miss = []; let i = 0, pos = 0, ok = 0, busy = false;
    const items = W.map((w,k)=> ({w, s: k%3===2 && w.example.split(' ').length<=12 ? w.example : w.word}));
    document.getElementById('gnArea').innerHTML = `<div class="gn-g"><div class="gn-top"><b>🪢 Kéo co phát âm</b><span data-n></span></div>
      <div class="gn-rope"><span class="me">🧑‍🎓 Em</span><div class="rp"><u></u><i data-knot>🚩</i></div><span>🤖 Máy</span></div>${TBAR}<div class="gn-word" data-w></div><div class="gn-fb" aria-live="polite" data-fb></div>${micBtn}</div>`;
    const draw = ()=>{ $('[data-knot]').style.left = (50 - pos*9)+'%'; };
    const next = ()=>{
      if(!$('[data-w]')) return;
      if(pos>=5 || pos<=-5 || i>=items.length) return finish('gn-keo', ok, Math.max(i,1), pos>0 ? 'Em thắng rồi!' : pos===0 ? 'Hòa!' : 'Máy thắng ván này', `<p>Em đọc rõ <b>${ok}/${i}</b> lượt.</p>`+review(miss));
      busy = false; const it = items[i]; $('[data-n]').textContent = `Lượt ${i+1}/${items.length}`; $('[data-fb]').innerHTML = '';
      $('[data-w]').innerHTML = `<div class="${it.s===it.w.word?'':'sent'}">${E(it.s)}</div>${it.s===it.w.word ? `<small>${E(it.w.ipa||'')} · ${E(it.w.viet)}</small>` : ''}`;
      micOn(false); clock(15, bar, ()=> res(false, 'Hết giờ'), true);
    };
    const res = (good, msg, pull)=>{ if(busy) return; busy = true; clearInterval(timer); const it = items[i]; if(good) ok++; else if(!miss.includes(it.w)) miss.push(it.w); pos += good ? (pull||1) : -1; i++; draw();
      const b = $('[data-mic]'); if(b) b.disabled = true; $('[data-fb]').innerHTML = `<b class="${good?'ok':'no'}">${good?'✓':'✗'} ${msg}</b>`; const run = RUN; if(!good) shSpeak(it.s); setTimeout(()=>{ if(run===RUN) next(); }, good?1100:2600); };
    $('[data-mic]').onclick = ()=>{ if(busy || rec) return; micOn(true); hear((alts, err)=>{ if(busy || !$('[data-w]')) return; micOn(false);
      if(!alts){ $('[data-fb]').innerHTML = `<span>${micMsg(err)}</span>`; return; }
      const it = items[i]; if(it.s===it.w.word) return said(it.s, alts) ? res(true, 'Chuẩn!') : res(false, `Máy nghe thành “${E(alts[0])}”`);
      const sc = Math.max(...alts.map(a=> shScore(it.s, a).score)); res(sc>=75, sc>=75 ? (sc>=95 ? 'Xuất sắc, kéo 2 nấc!' : `Tốt, đúng ${sc}% câu`) : `Mới đúng ${sc}% câu`, sc>=95?2:1); }); };
    draw(); next();
  }

  /* ---------- 2. Nhìn nghĩa đoán từ ---------- */
  function doan(){
    const W = shuf(unit().words).slice(0,10), miss = []; let i = 0, pts = 0, ok = 0, hint = 0, busy = false;
    document.getElementById('gnArea').innerHTML = `<div class="gn-g"><div class="gn-top"><b>💡 Nhìn nghĩa đoán từ</b><span data-n></span></div>${TBAR}<div class="gn-word" data-w></div><div class="gn-fb" aria-live="polite" data-fb></div><div class="gn-row">${micBtn}<button class="ar-btn ghost" data-h>Gợi ý</button><button class="ar-btn ghost" data-sk>Bỏ qua</button></div></div>`;
    const mask = w=> w.word.split(' ').map(x=> x.split('').map((c,k)=> /[a-z]/i.test(c) && (hint===0 || k>=hint) ? '_' : c).join(' ')).join('   ');
    const draw = ()=>{ const w = W[i]; $('[data-w]').innerHTML = `<div class="sent">${E(w.viet)}</div><small>${E(w.meaning)}</small><code>${E(mask(w))}</code>`; $('[data-n]').textContent = `Từ ${i+1}/${W.length} · ${pts} điểm`; };
    const next = ()=>{ if(!$('[data-w]')) return; if(i>=W.length) return finish('gn-doan', pts, W.length*10, ok>=8?'Trí nhớ siêu đỉnh!':'Xong rồi!', `<p>Em nói đúng <b>${ok}/${W.length}</b> từ.</p>`+review(miss)); busy = false; hint = 0; $('[data-fb]').innerHTML = ''; draw(); micOn(false); clock(25, bar, ()=> res(false), true); };
    const res = good=>{ if(busy) return; busy = true; clearInterval(timer); if(rec){ const r = rec; rec = null; r._off = 1; try{ r.abort(); }catch(e){} } const w = W[i]; if(good){ ok++; pts += hint ? 5 : 10; } else miss.push(w);
      $('[data-mic]').disabled = true; $('[data-fb]').innerHTML = `<b class="${good?'ok':'no'}">${good?`✓ Đúng: ${E(w.word)}`:`Đáp án: ${E(w.word)}`}</b>`; shSpeak(w.word); i++; const run = RUN; setTimeout(()=>{ if(run===RUN) next(); }, good?1500:2600); };
    $('[data-mic]').onclick = ()=>{ if(busy || rec) return; micOn(true); hear((alts, err)=>{ if(busy || !$('[data-w]')) return; micOn(false); if(!alts){ $('[data-fb]').innerHTML = `<span>${micMsg(err)}</span>`; return; } if(said(W[i].word, alts)) res(true); else $('[data-fb]').innerHTML = `<span>Máy nghe thành “${E(alts[0])}”. Em thử lại nhé.</span>`; }); };
    $('[data-h]').onclick = ()=>{ if(busy) return; hint = Math.min(3, hint+1); draw(); }; $('[data-sk]').onclick = ()=> res(false);
    next();
  }

  /* ---------- câu hỏi của unit (tải S0 nếu chưa có) ---------- */
  async function questions(parts){
    const get = ()=>{ try{ const B = aispBank(), u = state.currentTopic; return parts.flatMap(p=> (B[p]||[]).filter(q=>q.u===u)); }catch(e){ return []; } };
    let L = []; if(!Object.keys(SHADOW).length && typeof baiLoad==='function') await baiLoad('S0'); L = get(); if(!L.length) throw {code:'chua-nap'}; return L;
  }
  function withQ(parts, go){ const A = document.getElementById('gnArea'), run = RUN; A.innerHTML = '<div class="gn-in">Đang tải câu hỏi…</div>';
    questions(parts).then(L=>{ if(run===RUN && A.isConnected) go(L); }, e=>{ if(A.isConnected) A.innerHTML = `<div class="gn-in"><div class="gn-w">${e && e.code==='chua-nap' ? 'Câu hỏi Speaking chưa được nạp lên web. Em báo cô giúp nhé.' : 'Chưa tải được câu hỏi. Em kiểm tra mạng rồi thử lại nhé.'}</div></div>`; }); }
  const chips = L=> `<div class="gn-ch">${L.map(w=>`<span data-c="${E(w.word)}" title="${E(w.viet)}">${E(w.word)}</span>`).join('')}</div>`;
  const light = text=>{ let n = 0; document.querySelectorAll('#gnArea [data-c]').forEach(c=>{ const y = used(c.dataset.c, text); c.classList.toggle('on', y); if(y) n++; }); return n; };

  /* ---------- 3. Vòng quay ---------- */
  function quay(){ withQ([1,3], Q=>{
    const N = Math.min(8, Q.length), S = shuf(Q).slice(0,N), C = ['#BB0000','#E9A23B','#2C8443','#2A6FB0','#8A4FBF','#D9602B','#1F8A8A','#A83A6E'], doneQ = new Set(), R = [], TURN = Math.min(3, N); let ang = 0;
    const wheel = ()=>{
      if(R.length>=TURN){ const p = Math.round(R.reduce((a,x)=>a+x.p,0)/R.length); return finish('gn-quay', p, 100, 'Xong 3 câu!', `<div class="gn-rev"><b>Kết quả từng câu</b>${R.map(x=>`<div>${E(x.q)} <b>${x.p}</b> điểm · ${x.n} từ${x.v?` · ${x.v} từ của unit`:''}</div>`).join('')}</div>`); }
      document.getElementById('gnArea').innerHTML = `<div class="gn-g"><div class="gn-top"><b>🎡 Vòng quay câu hỏi</b><span>Câu ${R.length+1}/${TURN}</span></div><div class="gn-wh"><b class="pin">▼</b><div class="disc" style="background:conic-gradient(${S.map((_,k)=>`${doneQ.has(k)?'#cfc8bd':C[k]} ${k*360/N}deg ${(k+1)*360/N}deg`).join(',')});transform:rotate(${ang}deg)">${S.map((_,k)=>`<span style="transform:rotate(${(k+.5)*360/N}deg)"><em>${doneQ.has(k)?'✓':k+1}</em></span>`).join('')}</div></div><button class="ar-btn big" data-spin>Quay</button></div>`;
      $('[data-spin]').onclick = e=>{ e.currentTarget.disabled = true; const left = S.map((_,k)=>k).filter(k=>!doneQ.has(k)), k = left[Math.floor(Math.random()*left.length)], to = 360 - (k+.5)*360/N; ang = Math.ceil(ang/360)*360 + 1440 + to; const d = $('.disc'); d.style.transition = 'transform 3s cubic-bezier(.15,.8,.2,1)'; d.style.transform = `rotate(${ang}deg)`; const run = RUN; setTimeout(()=>{ if(run===RUN && $('.disc')){ doneQ.add(k); ask(S[k]); } }, 3200); };
    };
    const ask = q=>{ const V = shuf(unit().words).slice(0,6);
      speakTurn({icon:'🎡', name:`Câu ${R.length+1}/${TURN}`, q, V, sec:45, need:45, wPts:70, vPts:15, vMax:2, prep:0}, r=>{ R.push({q:q.q, p:r.p, n:r.n, v:r.v}); wheel(); }); };
    wheel(); }); }

  /* ---------- 4. Nói 60 giây ---------- */
  function noi60(){ withQ([1,2,3], Q=>{ const L = Q.filter(q=>q.part===2).concat(Q.filter(q=>q.part!==2)), q = L.length ? shuf(Math.random()<.6 && L[0].part===2 ? L.filter(x=>x.part===2) : L)[0] : Q[0];
    speakTurn({icon:'⏱️', name:'Nói liên tục 60 giây', q, V:shuf(unit().words).slice(0,8), sec:60, need:80, wPts:60, vPts:8, vMax:5, prep:15}, r=>{
      finish('gn-60s', r.p, 100, r.n>=80 ? 'Nói rất trôi chảy!' : 'Xong rồi!', `<p>Em nói <b>${r.n} từ</b>, dùng <b>${r.v} từ của unit</b>, ngừng lâu nhất <b>${r.gap} giây</b>.</p>${r.text?`<div class="gn-rev"><b>Máy nghe được</b><div>${E(r.text)}</div></div>`:''}`); }); }); }

  function speakTurn(o, done){
    document.getElementById('gnArea').innerHTML = `<div class="gn-g"><div class="gn-top"><b>${o.icon} ${E(o.name)}</b><span data-n></span></div>${TBAR}<div class="gn-word"><div class="sent">${E(o.q.q)} <button class="say-mini" data-q title="Nghe câu hỏi">🔊</button></div>${(o.q.points||[]).length?`<ul>${o.q.points.map(x=>`<li>${E(x)}</li>`).join('')}</ul>`:''}</div>
      <p class="gn-s">Từ của unit, em thử dùng khi nói:</p>${chips(o.V)}<div class="gn-fb" aria-live="polite" data-fb></div><div class="gn-live" data-live></div><div class="gn-row"><button class="gn-mic" data-mic>🎙️ <span>Bắt đầu nói</span></button><button class="ar-btn ghost" data-end style="display:none">Xong</button></div></div>`;
    $('[data-q]').onclick = ()=>{ if(!rec) shSpeak(o.q.q); };
    let on = false;
    const start = ()=>{ if(on) return; on = true; clearInterval(timer); try{ speechSynthesis.cancel(); }catch(e){}
      const b = $('[data-mic]'); b.classList.add('on'); b.disabled = true; b.querySelector('span').textContent = 'Đang nghe…'; $('[data-end]').style.display = ''; $('[data-q]').disabled = true; $('[data-fb]').innerHTML = '';
      let text = '', last = Date.now(), gap = 0, over = false;
      const stop = hearLong(t=>{ if(t!==text){ gap = Math.max(gap, (Date.now()-last)/1000); last = Date.now(); text = t; } const l = $('[data-live]'); if(l){ l.textContent = t; l.scrollTop = l.scrollHeight; $('[data-n]').textContent = `${eff(t)} từ`; light(t); } },
        err=>{ clearInterval(timer); on = false; if(!$('[data-fb]')) return; $('[data-fb]').innerHTML = `<span>${micMsg(err)}</span>`; b.classList.remove('on'); b.disabled = false; b.querySelector('span').textContent = 'Bắt đầu nói'; $('[data-end]').style.display = 'none'; });
      const end = ()=>{ if(over) return; over = true; clearInterval(timer); $('[data-fb]').textContent = 'Đang chấm…'; $('[data-end]').disabled = true; stop(); const run = RUN;
        setTimeout(()=>{ if(run!==RUN) return; gap = Math.max(gap, (Date.now()-900-last)/1000); const n = eff(text), v = Math.min(light(text), 99); if(!n){ on = false; $('[data-fb]').innerHTML = `<span>${micMsg('')}</span>`; b.classList.remove('on'); b.disabled = false; b.querySelector('span').textContent = 'Nói lại'; $('[data-end]').style.display = 'none'; $('[data-end]').disabled = false; return; }
          done({n, v, text, gap:Math.max(0,Math.round(gap)), p:Math.min(100, Math.round(Math.min(1, n/o.need)*o.wPts + Math.min(o.vMax, v)*o.vPts))}); }, 900); };
      $('[data-end]').onclick = end;
      clock(o.sec, (l,s)=>{ bar(l,s); const f = $('[data-fb]'); if(f && !over && s-l>4) f.innerHTML = Date.now()-last>5000 ? '<b class="no">Nói tiếp đi em, đừng dừng!</b>' : ''; }, end); };
    $('[data-mic]').onclick = start;
    if(o.prep){ $('[data-fb]').textContent = 'Em chuẩn bị ý, hết giờ thì bấm nút để nói.'; clock(o.prep, bar, ()=>{ const f = $('[data-fb]'); if(f) f.innerHTML = '<b>Hết giờ chuẩn bị. Em bấm Bắt đầu nói nhé!</b>'; }); }
  }

  /* ---------- mục "Game nói" ở trang Speaking ---------- */
  let pick = null;
  window.gnRenderInto = function(el, open){
    const U = TOPICS.filter(t=> isSpk(t.id)); if(!pick || !U.some(t=>t.id===pick)) pick = U[0].id;
    const draw = ()=>{ el.innerHTML = `<div class="gn-hub"><label class="gn-u">Chọn unit <select>${U.map(t=>`<option value="${t.id}" ${t.id===pick?'selected':''}>Unit ${t.unit} · ${E(t.name)}</option>`).join('')}</select></label>
      <div class="gn-cards">${G.map(g=>{ const b = best(pick, g.id); return `<div class="gn-card"><div class="gn-ic">${g.icon}</div><h3>${E(g.title)}</h3><p>${E(g.desc)}</p><div class="gn-s">${g.time}${b!=null?` · cao nhất <b>${b}</b> điểm`:' · chưa chơi'}</div><button class="ar-btn${b!=null?' ghost':''}" data-g="${g.id}">${b!=null?'↻ Chơi lại':'▶ Chơi'}</button></div>`; }).join('')}</div></div>`;
      el.querySelector('select').onchange = e=>{ pick = e.target.value; draw(); };
      el.querySelectorAll('[data-g]').forEach(b=> b.onclick = ()=> open(pick, b.dataset.g)); };
    draw();
  };
  const c = document.createElement('style'); c.textContent = `
  .gn-hub{width:100%;grid-column:1/-1}.gn-u{display:flex;gap:10px;align-items:center;font-weight:700;margin:0 0 14px;flex-wrap:wrap}.gn-u select{font-size:16px;padding:9px 12px;border-radius:10px;border:1.5px solid var(--rule,#ddd);background:#fff;max-width:100%}
  .gn-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}.gn-card{background:#fff;border:1px solid var(--rule,#e5ddd0);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:6px;align-items:flex-start}.gn-card h3{margin:0;font-size:18px}.gn-card p{margin:0;flex:1;line-height:1.45}
  .gn-ic{font-size:40px;line-height:1.1}.gn-s{font-size:14px;color:#6b6257;margin:4px 0}.gn-in,.gn-g{max-width:680px;margin:0 auto;text-align:center}.gn-in ol{text-align:left;display:inline-block;margin:6px auto 16px;line-height:1.7}.gn-in h2{margin:6px 0}
  .gn-w{background:#fff3d6;border:1px solid #e9b949;border-radius:12px;padding:12px 16px}.gn-top{display:flex;justify-content:space-between;gap:10px;margin-bottom:10px}
  .gn-t{display:flex;align-items:center;gap:10px;margin:8px 0}.gn-t span{flex:1;height:10px;background:#eee6da;border-radius:9px;overflow:hidden}.gn-t i{display:block;height:100%;width:100%;background:#BB0000;transition:width .2s linear}.gn-t em{font-style:normal;font-weight:700;width:36px;text-align:right}
  .gn-word{background:#faf6ef;border-radius:16px;padding:22px 16px;margin:10px 0;font-size:34px;font-weight:800;line-height:1.25;overflow-wrap:anywhere}.gn-word .sent{font-size:23px;font-weight:700}.gn-word small{display:block;font-size:16px;font-weight:500;color:#5f574c;margin-top:6px}.gn-word code{display:block;margin-top:12px;font-size:22px;letter-spacing:1px;white-space:pre-wrap}.gn-word ul{font-size:16px;font-weight:500;text-align:left;margin:10px auto 0;display:inline-block}
  .gn-fb{min-height:30px;margin:8px 0;font-size:17px}.gn-fb .ok{color:#1d7a43}.gn-fb .no{color:#a3261e}.gn-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;align-items:center;margin-top:8px}
  .gn-mic{font-size:19px;font-weight:800;background:#BB0000;color:#fff;border:0;border-radius:999px;padding:14px 28px;cursor:pointer}.gn-mic:disabled{opacity:.65;cursor:default}.gn-mic.on{opacity:1;background:#2C8443;animation:gnp 1s infinite alternate}@keyframes gnp{to{box-shadow:0 0 0 12px #2c844333}}
  .gn-rope{display:flex;align-items:center;gap:10px;font-weight:700}.gn-rope .rp{position:relative;flex:1;height:46px}.gn-rope u{position:absolute;left:0;right:0;top:27px;height:8px;border-radius:9px;background:repeating-linear-gradient(60deg,#b98b4e 0 8px,#93683a 8px 14px)}.gn-rope .rp:after{content:'';position:absolute;left:50%;top:16px;height:30px;border-left:2px dashed #888}.gn-rope i{position:absolute;top:0;transform:translateX(-50%);font-style:normal;font-size:28px;transition:left .5s;z-index:1}
  .gn-big{font-size:54px;font-weight:800;color:#BB0000;line-height:1.1}.gn-big small{font-size:20px;color:#777}.gn-rev{text-align:left;background:#faf6ef;border-radius:14px;padding:12px 16px;margin:12px 0;line-height:1.7}
  .gn-ch{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.gn-ch span{border:1.5px solid #d8cdbb;border-radius:999px;padding:5px 12px;background:#fff}.gn-ch span.on{background:#2C8443;border-color:#2C8443;color:#fff;font-weight:700}
  .gn-live{max-height:96px;overflow:auto;text-align:left;color:#4b443a;line-height:1.5}
  .gn-wh{position:relative;width:min(320px,80vw);margin:18px auto}.gn-wh .pin{position:absolute;top:-16px;left:50%;transform:translateX(-50%);font-size:28px;z-index:2;color:#1d2733}.gn-wh .disc{position:relative;overflow:hidden;pointer-events:none;aspect-ratio:1;border-radius:50%;border:6px solid #fff;box-shadow:0 0 0 3px #1d2733}.gn-wh .disc span{position:absolute;inset:0;text-align:center}.gn-wh .disc em{display:inline-block;margin-top:9%;font-style:normal;font-weight:800;font-size:26px;color:#fff;text-shadow:0 1px 3px #0008}
  @media(prefers-reduced-motion:reduce){.gn-mic.on{animation:none}}@media(max-width:520px){.gn-word{font-size:27px}.gn-word .sent{font-size:19px}}`;
  document.head.appendChild(c);
  try{ if(typeof renderLevelNav==='function' && navSel && navSel.skill==='speaking') renderTopicGrid(); }catch(e){}
})();
