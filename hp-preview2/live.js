/* いんなみ森田歯科 HP 動的表示
   データ元：Googleスプレッドシート（サブカルテの予約管理アプリが書き込む）
   - 1枚目のシート：臨時の予定（日付, 内容, メモ）…手入力用（従来どおり）
   - シート「サブカルテ」：A1に {"items":[{"d":"2026-12-28","k":"休診","memo":""}]}
   - シート「お知らせ」：A1に {"items":[{"date":"2026-12-22","title":"年末年始の休診","body":"…","until":"2027-01-05"}]}
   - 空き状況：シートではなく aki.json（サブカルテが毎日7:30と21:30に送る。初診フォームと共用）の days[].am / pm を読む
   患者名など個人情報はシートに書かない。 */
(function () {
  var SHEET = window.SHEET;
  var AKI = 'https://innamimoritadc-netizen.github.io/liff-patient-register/aki.json';
  var HOL = 'https://holidays-jp.github.io/api/v1/date.json';
  var VICE_DAYS = [4, 5, 6];
  var THEMES = [['#4a6a96','#b44b49','#c99f30'],['#a87258','#bb366b','#d8a76a'],['#d88ca2','#6c8558','#cf9042'],['#80a767','#507243','#dda553'],['#6d8cb3','#c35b65','#dda553'],['#9077ae','#5b4e7c','#d0a24f'],['#569dcb','#295979','#dba238'],['#d8994a','#437998','#c15660'],['#8083a7','#404367','#d68350'],['#bf7a52','#644d3f','#cea438'],['#7e885a','#564a3d','#d0a24f'],['#d3786c','#447861','#c7992c']];
  var EN = ['JAN.','FEB.','MAR.','APR.','MAY','JUN.','JUL.','AUG.','SEP.','OCT.','NOV.','DEC.'];
  var WD = ['日','月','火','水','木','金','土'];
  function ymd(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function parseCSV(t){var rows=[];t.split(/\r?\n/).forEach(function(l,i){if(!i||!l.trim())return;var c=l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(function(s){return s.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"').trim();});var m=(c[0]||'').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);if(m)rows.push({d:m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2),k:c[1]||'',memo:c[2]||''});});return rows;}
  function sheetJSON(name){
    return fetch(SHEET+'&sheet='+encodeURIComponent(name)).then(function(r){return r.text();}).then(function(t){
      var m=t.match(/^"((?:[^"]|"")*)"/);if(!m)return null;
      try{return JSON.parse(m[1].replace(/""/g,'"'));}catch(e){return null;}
    }).catch(function(){return null;});
  }
  // 空き状況。am・pm の印がまだ無いデータの時は null（「準備中」と出す）
  function akiJSON(){
    return fetch(AKI+'?t='+Date.now()).then(function(r){return r.json();}).then(function(a){
      if(!a||!Array.isArray(a.days)||!a.days.some(function(x){return x.am||x.pm;}))return null;
      var t=new Date(a.made_at);
      return {updated:isNaN(t)?'':(t.getMonth()+1)+'月'+t.getDate()+'日 '+t.getHours()+':'+('0'+t.getMinutes()).slice(-2),
        days:a.days.map(function(x){var c=x.status==='closed';return {d:x.date,am:c?'休':x.am||'',pm:c?'休':x.pm||''};})};
    }).catch(function(){return null;});
  }
  var tooth='<svg class="c-vice" viewBox="0 0 26 30" aria-label="副院長勤務日"><path d="M5 3c3-2 5 0 8 0s5-2 8 0c3 2 3 7 2 11-1 3-1 6-2 10-1 4-3 4-4 1l-2-6c-1-2-3-2-4 0l-2 6c-1 3-3 3-4-1-1-4-1-7-2-10C2 10 2 5 5 3z" fill="#fff" stroke="#333" stroke-width="1.2"/><text x="13" y="15" text-anchor="middle" font-size="10" font-weight="bold" fill="#333">副</text></svg>';
  function status(d,hol,ex){
    var key=ymd(d),w=d.getDay(),s={off:false,half:'',until:'',vice:false};
    var open=!(w===0||w===3||hol[key]);
    if(w===3&&!hol[key]){for(var i=-2;i<=3;i++){if(i===0)continue;var x=new Date(d);x.setDate(d.getDate()+i);if(hol[ymd(x)]){open=true;s.until='17時';break;}}}
    if(w===6&&open)s.until=s.until||'';
    s.vice=open&&VICE_DAYS.indexOf(w)>=0;
    (ex[key]||[]).forEach(function(e){var k=e.k;
      var um=k.match(/(\d{1,2}時(?:\d{1,2}分)?)まで/);
      if(um){open=true;s.until=um[1];}
      else if(/通常/.test(k)){open=true;s.until='';}
      else if(/休/.test(k)){open=false;}
      else if(/午前/.test(k)){open=true;s.half='AM<br>のみ';}
      else if(/午後/.test(k)){open=true;s.half='PM<br>のみ';}
      else if(/副院長.*(なし|休|不在)/.test(k)){s.vice=false;}
      else if(/副院長/.test(k)){s.vice=true;}
      else if(/診療/.test(k)){open=true;}
    });
    if(!open){s.off=true;s.vice=false;s.half='';s.until='';}
    if(s.half){s.vice=false;s.until='';}
    return s;
  }
  function month(y,m,hol,ex){
    var first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
    var T=THEMES[m];var h='<div class="imc" style="--bg:'+T[0]+';--acc:'+T[1]+';--half:'+T[2]+'"><div class="imc-head"><div class="imc-year"><b>'+y+'</b><span>MONTHLY CALENDAR</span></div><div class="imc-month"><b>'+(m+1)+'</b><span>'+EN[m]+'</span></div></div>';
    h+='<table><thead><tr><th>SUN</th><th>MON</th><th>TUE</th><th>WED</th><th>THU</th><th>FRI</th><th>SAT</th></tr></thead><tbody>';
    var d=new Date(start);
    for(var r=0;r<6;r++){
      if(r===5&&d.getMonth()!==m)break;
      h+='<tr>';
      for(var c=0;c<7;c++){
        var inM=d.getMonth()===m,mk='';
        if(inM){var s=status(d,hol,ex);mk=s.off?'<div class="mk c-off">休</div>':s.half?'<div class="mk c-half">'+s.half+'</div>':s.until?'<div class="mk c-half">'+s.until+'<br>まで</div>':s.vice?'<div class="mk">'+tooth+'</div>':'';}
        h+='<td class="'+(inM?'':'out')+'">'+d.getDate()+mk+'</td>';
        d.setDate(d.getDate()+1);
      }
      h+='</tr>';
    }
    h+='</tbody></table><div class="imc-foot">診療時間：9:15-13:00　14:30-18:30（土曜日は17時まで）<br>［休診日］水曜日／日曜日／祝日（祝日のある週の水曜日は17時まで診療）</div>';
    h+='<div class="imc-legend">'+tooth+'：副院長勤務日です</div></div>';
    return h;
  }
  function today(hol,ex){
    var el=document.querySelector('[data-today]');if(!el)return;
    var now=new Date(),s=status(now,hol,ex),w=now.getDay(),txt,cls;
    var mins=now.getHours()*60+now.getMinutes();
    var end=s.until?parseInt(s.until,10)*60:(w===6?17*60:18*60+30);
    if(s.off){
      var n=new Date(now);for(var i=1;i<10;i++){n.setDate(now.getDate()+i);if(!status(n,hol,ex).off)break;}
      txt='本日は休診日です。次の診療日は'+(n.getMonth()+1)+'月'+n.getDate()+'日（'+WD[n.getDay()]+'）です';cls='off';
    }else if(s.half){
      txt='本日は'+(s.half.indexOf('AM')>=0?'午前（9:15〜13:00）':'午後（14:30〜）')+'のみ診療します';cls='half';
    }else if(mins>=end){
      txt='本日の診療は終了しました';cls='off';
    }else{
      txt='本日は診療日です　9:15〜13:00／14:30〜'+(Math.floor(end/60))+':'+('0'+end%60).slice(-2);cls='open';
    }
    el.className='today is-'+cls;
    el.querySelector('[data-today-text]').textContent=txt;
  }
  function calendar(hol,ex){
    var box=document.querySelector('[data-calendar]');if(!box)return;
    var now=new Date(),y=now.getFullYear(),m=now.getMonth(),n=new Date(y,m+1,1);
    box.innerHTML='<div class="imc-wrap">'+month(y,m,hol,ex)+month(n.getFullYear(),n.getMonth(),hol,ex)+'</div>';
  }
  function news(rows,data,hol){hol=hol||{};
    var box=document.querySelector('[data-news]');if(!box)return;
    var now=new Date(),t0=ymd(now),items=[];
    if(data&&data.items)data.items.forEach(function(x){if(!x.until||x.until>=t0)items.push({d:x.date||'',title:x.title||'',body:x.body||''});});
    // 臨時の休診・診療時間の変更は、カレンダーの予定から自動でお知らせにする
    var lim=new Date(now);lim.setDate(now.getDate()+45);
    rows.forEach(function(r){
      if(/副院長/.test(r.k)||(r.src==='sub'&&!r.memo&&!/休|午前|午後|まで/.test(r.k)))return;
      var t=new Date(r.d+'T00:00:00');if(t<new Date(now.getFullYear(),now.getMonth(),now.getDate())||t>lim)return;
      if(/休/.test(r.k)&&!r.memo&&(hol[r.d]||t.getDay()===0))return; // もともと休みの祝日・日曜はお知らせにしない
      var what=/休/.test(r.k)?'休診です':/午前/.test(r.k)?'午前のみ診療します':/午後/.test(r.k)?'午後のみ診療します':/まで/.test(r.k)?r.k.replace(/^.*?(\d{1,2}時(?:\d{1,2}分)?まで).*$/,'$1の診療です'):/診療/.test(r.k)?'診療します':r.k;
      items.push({d:r.d,title:(t.getMonth()+1)+'月'+t.getDate()+'日（'+WD[t.getDay()]+'）は'+what,body:r.memo||''});
    });
    // 同じ日・同じ内容の重複をまとめ（片方のメモが空なら、メモのある方を残す）、連続する同じ内容は期間にまとめる
    var auto=[];
    items.forEach(function(x){var same=auto.filter(function(y){return y.d===x.d&&y.title===x.title&&(y.body===x.body||!y.body||!x.body);})[0];if(same)same.body=same.body||x.body;else auto.push(x);});
    auto.sort(function(a,b){return a.d<b.d?-1:1;});
    var merged=[];
    auto.forEach(function(x){
      var what=x.title.replace(/^.*?）は/,''),p=merged[merged.length-1];
      if(p&&p.what===what&&(p.body===x.body||!x.body||!p.body)&&p.end){var e=new Date(p.end+'T00:00:00');e.setDate(e.getDate()+1);if(ymd(e)===x.d){p.end=x.d;p.body=p.body||x.body;return;}}
      merged.push({d:x.d,end:x.title.indexOf('）は')>0?x.d:'',what:what,title:x.title,body:x.body});
    });
    items=merged.map(function(m){
      if(!m.end||m.end===m.d)return m;
      var a=new Date(m.d+'T00:00:00'),b=new Date(m.end+'T00:00:00');
      return {d:m.d,title:(a.getMonth()+1)+'月'+a.getDate()+'日（'+WD[a.getDay()]+'）〜'+(b.getMonth()+1)+'月'+b.getDate()+'日（'+WD[b.getDay()]+'）は'+m.what,body:m.body};
    });
    if(!items.length){box.innerHTML='<p>現在、臨時の休診などのお知らせはありません。診療日はカレンダーでご確認ください。</p>';return;}
    box.innerHTML='<ul class="news">'+items.slice(0,6).map(function(x){return '<li><b>'+esc(x.title)+'</b>'+(x.body?'<span>'+esc(x.body)+'</span>':'')+'</li>';}).join('')+'</ul>';
  }
  function slots(data,hol,ex){
    var boxes=document.querySelectorAll('[data-slots]');if(!boxes.length)return;
    var html;
    if(!data||!data.days||!data.days.length){
      html='<p class="note">空き状況は準備中です。ご希望の日時は、LINEのお申し込み画面でお知らせください。</p>';
    }else{
      var t0=ymd(new Date());
      var days=data.days.filter(function(x){return x.d>=t0;}).slice(0,12);
      html='<div class="scroll"><table class="slots"><thead><tr><th></th>'+days.map(function(x){var t=new Date(x.d+'T00:00:00');return '<th scope="col">'+(t.getMonth()+1)+'/'+t.getDate()+'<small>'+WD[t.getDay()]+'</small></th>';}).join('')+'</tr></thead><tbody>';
      ['am','pm'].forEach(function(p){
        html+='<tr><th scope="row">'+(p==='am'?'午前':'午後')+'</th>'+days.map(function(x){var t=new Date(x.d+'T00:00:00'),s=status(t,hol,ex);var v=s.off?'休':(x[p]||'');if(!s.off&&s.half&&((p==='am')!==(s.half.indexOf('AM')>=0)))v='休';return '<td class="v-'+({'○':'ok','△':'few','×':'full','休':'off'}[v]||'na')+'">'+esc(v||'－')+'</td>';}).join('')+'</tr>';
      });
      html+='</tbody></table></div>'+(data.updated?'<p class="note">'+esc(data.updated.replace('T',' '))+' 時点</p>':'');
    }
    boxes.forEach(function(b){b.innerHTML=html;});
  }
  function go(){
    Promise.all([
      fetch(HOL).then(function(r){return r.json();}).catch(function(){return {};}),
      fetch(SHEET).then(function(r){return r.text();}).then(parseCSV).catch(function(){return [];}),
      sheetJSON('サブカルテ'),sheetJSON('お知らせ'),akiJSON()
    ]).then(function(a){
      var hol=a[0],sub=(a[2]&&a[2].items||[]).map(function(x){return {d:x.d,k:x.k,memo:x.memo||'',src:'sub'};});
      var rows=a[1].concat(sub),ex={};rows.forEach(function(r){(ex[r.d]=ex[r.d]||[]).push(r);});
      today(hol,ex);calendar(hol,ex);news(rows,a[3],hol);slots(a[4],hol,ex);
    });
  }
  // アクセス解析：予約・電話などのボタンが押された回数（本番用のHPだけ gtag がある）
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');if(!a||!window.gtag)return;
    var h=a.href,n=/^tel:/.test(h)?'tel_click':/^https:\/\/liff\.line\.me\//.test(h)?'line_yoyaku_click':/niihama-kodomo-haisha\.com/.test(h)?'kids_site_click':/google\.com\/maps/.test(h)?'map_click':'';
    if(n)window.gtag('event',n,{link_text:(a.textContent||'').trim().slice(0,40)});
  });
  var btn=document.querySelector('.menu');
  if(btn)btn.addEventListener('click',function(){var o=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!o));document.body.classList.toggle('nav-open',!o);});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
