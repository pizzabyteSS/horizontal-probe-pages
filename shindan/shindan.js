// 占トーク 10タイプ診断：画面
'use strict';
(function () {
  var C = ShindanCalc, S = SHINDAN_STEMS, T = SHINDAN_TYPES;
  var CHARA_DIR = (window.SHINDAN_CONFIG && SHINDAN_CONFIG.charaDir) || 'chara/';

  var $ = function (id) { return document.getElementById(id); };
  var mine = null;   // 自分の日干の番号
  var me = null;     // 自分の入力（b）と命式（r）

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function img(stem) {
    var M = window.SHINDAN_CONFIG && SHINDAN_CONFIG.charaData;   // 確認用の1枚のページ（画像を埋め込んだもの）だけで使う
    return M ? M[T[stem].chara] : CHARA_DIR + T[stem].chara + '.webp';
  }
  function typeName(stem) { return stem + '（' + T[stem].read + '）タイプ'; }
  function md(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return (t.getUTCMonth() + 1) + '月' + t.getUTCDate() + '日'; }
  function ymdText(s, back) { var t = new Date(Date.UTC(s[0], s[1] - 1, s[2] - (back || 0))); return t.getUTCFullYear() + '年' + (t.getUTCMonth() + 1) + '月' + t.getUTCDate() + '日'; }
  function starText(st) { return SHINDAN_STAR_NAME[st] + '（' + st + '）'; }
  var B = SHINDAN_BRANCHES;

  // ---- 入力 ----
  function fill(sel, from, to, val) {
    sel.innerHTML = '';
    for (var v = from; v <= to; v++) {
      var o = document.createElement('option'); o.value = v; o.textContent = v;
      if (v === val) o.selected = true;
      sel.appendChild(o);
    }
  }
  function fixDays() {
    var y = +$('by').value, m = +$('bm').value, cur = +$('bd').value || 1;
    var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    fill($('bd'), 1, last, Math.min(cur, last));
  }
  function initForm() {
    var thisYear = new Date(C.jstNowValue()).getUTCFullYear();
    fill($('by'), 1930, thisYear, 1995);
    fill($('bm'), 1, 12, 1);
    fill($('bd'), 1, 31, 1);
    var bh = $('bh'), bmi = $('bmi'), bp = $('bp'), hu = $('bh-unknown'), pu = $('bp-unknown');
    bh.innerHTML = '<option value="">--</option>';
    for (var h = 0; h < 24; h++) bh.insertAdjacentHTML('beforeend', '<option value="' + h + '">' + h + '</option>');
    bmi.innerHTML = '<option value="">--</option>';
    for (var mi = 0; mi < 60; mi++) bmi.insertAdjacentHTML('beforeend', '<option value="' + mi + '">' + (mi < 10 ? '0' : '') + mi + '</option>');
    bp.innerHTML = '<option value="">選んでください</option>';
    SHINDAN_PREFS.forEach(function (p, i) { bp.insertAdjacentHTML('beforeend', '<option value="' + i + '">' + p[0] + '</option>'); });
    // 「不明」にチェックしたら、その欄は入れられないようにする。時刻が不明なら都道府県も使わないので一緒に閉じる
    // 都道府県は時刻が分かるときだけ使うが、欄は閉じない（時刻不明なら計算で使わないだけ）
    function timeState() {
      bh.disabled = bmi.disabled = hu.checked;
      bp.disabled = pu.checked;
    }
    hu.addEventListener('change', timeState); pu.addEventListener('change', timeState); timeState();
    $('by').addEventListener('change', fixDays);
    $('bm').addEventListener('change', fixDays);
    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var y = +$('by').value, m = +$('bm').value, d = +$('bd').value;
      if (!C.validDate(y, m, d)) { $('err').textContent = 'ない日付です。もう一度選んでください。'; $('err').hidden = false; return; }
      var known = !$('bh-unknown').checked;
      var miss = known && ($('bh').value === '' || $('bmi').value === '') ? '生まれた時刻を選ぶか、「時刻不明」にチェックしてください。' :
        !$('bp-unknown').checked && $('bp').value === '' ? '生まれた都道府県を選ぶか、「不明・海外」にチェックしてください。' : '';
      if (miss) { $('err').textContent = miss; $('err').hidden = false; return; }
      var sexEl = document.querySelector('input[name="bs"]:checked'), sex = sexEl ? sexEl.value : '';
      var b = { y: y, m: m, d: d, h: known ? +$('bh').value : null, mi: known ? +$('bmi').value : 0,
                lng: known && !$('bp-unknown').checked ? SHINDAN_PREFS[+$('bp').value][1] : null,
                male: sex === '' ? null : sex === 'm' };
      var r = C.chart(b, SHINDAN_SETSU);
      if (!r) { $('err').textContent = '1930年から今年までの生年月日で診断できます。'; $('err').hidden = false; return; }
      $('err').hidden = true;
      me = { b: b, r: r };
      mine = r.dayIdx;
      show(mine, true);
    });
  }

  // ---- 運勢（今日・今月） ----
  function fortuneHtml(idx) {
    var now = C.jstNowValue();
    var td = C.today(now), mo = C.currentMonth(now, SHINDAN_SETSU);
    var stem = S[idx], h = '';
    var dayStar = C.tsuhen(idx, td.stemIdx);
    h += '<section class="card sec fortune"><h3>今日のひとこと（' + td.m + '月' + td.d + '日）</h3>' +
      '<p class="star">' + esc(SHINDAN_STAR_NAME[dayStar]) + '</p><p>' + esc(SHINDAN_DAY[dayStar]) + '</p>' +
      '<p class="why">今日の干 ' + S[td.stemIdx] + ' と、日干 ' + stem + ' の関係で決まる星（' + dayStar + '）</p></section>';
    if (!mo) return h;
    var star = C.tsuhen(idx, mo.now.stemIdx), nextStar = C.tsuhen(idx, mo.next.stemIdx);
    h += '<section class="card sec fortune"><h3>今月の運勢（' + md(mo.now.y, mo.now.m, mo.now.d) + '〜' + md(mo.next.y, mo.next.m, mo.next.d - 1) + '）</h3>' +
      '<p class="star">' + esc(SHINDAN_STAR_NAME[star]) + '</p><p>' + esc(SHINDAN_MONTH[star]) + '</p>' +
      '<p class="why">四柱推命の月は、季節の区切り（節入り）で変わります。今月の干 ' + S[mo.now.stemIdx] + ' と、日干 ' + stem + ' の関係で決まる星（' + star + '）</p>' +
      '<p class="next">次の月（' + md(mo.next.y, mo.next.m, mo.next.d) + '・' + mo.next.name + '〜）は「' + esc(SHINDAN_STAR_NAME[nextStar]) + '」。月が変わったら、また見に来てください。</p></section>';
    return h;
  }

  // ---- 命式から出す層（自分の結果だけ） ----
  function sec(title, star, body, why, more) {
    return '<section class="card sec' + (star ? ' fortune' : '') + '"><h3>' + title + '</h3>' + (star ? '<p class="star">' + esc(star) + '</p>' : '') +
      '<p>' + esc(body) + '</p>' + (why ? '<p class="why">' + why + '</p>' : '') + (more ? '<p class="more">' + more + '</p>' : '') + '</section>';
  }
  function teaser(text) {
    return '<section class="card teaser"><p>' + text + '</p><button type="button" class="btn sub to-form">時刻・性別を入れて、もう一度みる</button></section>';
  }
  function currentTaiun(b, r) { return C.currentTaiun(r, C.jstNowValue()); }
  function signsHtml(b, r) {
    var stem = S[r.dayIdx], rows = [
      ['タイプ', typeName(stem)],
      ['役割', SHINDAN_ROLE[stem].role],
      ['社会での顔', starText(r.monthStar)],
      ['隠れた才能', SHINDAN_TALENT[r.hiddenStar].name],
      ['エネルギー', r.juniun + '（' + SHINDAN_JUNIUN_TEXT[r.juniun].label + '）'],
      ['心の奥', r.hour ? starText(r.hour.star) : '時刻を入れると出ます'],
      ['天中殺', B[r.kuubou[0]] + B[r.kuubou[1]] + '天中殺'],
      ['いまの10年', r.taiun ? (function (t) { return t.before ? (t.next.from + '歳から「' + SHINDAN_STAR_NAME[t.next.star] + '」') : starText(t.now.star); })(currentTaiun(b, r)) : '性別を入れると出ます']
    ];
    return '<section class="card"><h3>あなたの命式から出した、' + rows.length + 'つのしるし</h3><dl class="signs">' +
      rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl></section>';
  }
  function selfHtml(b, r) {
    var stem = S[r.dayIdx], h = '';
    var setsuNote = r.setsuDay ? '生まれた日が節入り（' + r.setsuDay + '）の日なので、生まれた時刻によっては、前の月の星になることがあります。時刻を入れると確かめられます。' : '';
    h += sec('社会での顔：生まれた月の星', starText(r.monthStar), SHINDAN_MONTH_STAR[r.monthStar],
      '四柱推命では、生まれた月の柱は、社会や仕事など外で出やすい顔を表すとされます。生まれた月の干 ' + S[r.monthStem] + ' と、日干 ' + stem + ' の関係で決まる星です。', setsuNote);
    var ta = SHINDAN_TALENT[r.hiddenStar];
    h += sec('まだ気づいていない才能', ta.name, ta.text,
      '四柱推命では、十二支の中に隠れた干（蔵干）は、本人も気づきにくい内面の資質を表すとされます。生まれた日の十二支 ' + B[r.dayBranch] + ' に隠れた干 ' + S[r.hiddenStem] + ' と、日干 ' + stem + ' の関係で決まる星（' + r.hiddenStar + '）です。');
    var j = SHINDAN_JUNIUN_TEXT[r.juniun];
    h += sec('エネルギーの出かた：十二運', r.juniun + '（' + j.read + '）＝' + j.label, j.text,
      '十二運は、エネルギーの強さを人の一生にたとえた12段階。日干 ' + stem + ' と、生まれた日の十二支 ' + B[r.dayBranch] + ' の組み合わせで決まります。');
    if (r.hour) h += sec('心の奥：生まれた時刻の星', starText(r.hour.star), SHINDAN_HOUR_STAR[r.hour.star],
      '生まれた時刻の柱は、内面や本音、年を重ねてから出てくる面を表すとされます。生まれた時刻の干 ' + S[r.hour.stem] + '（' + B[r.hour.branch] + 'の刻）と、日干 ' + stem + ' の関係で決まる星です。' +
      (b.lng ? '時刻は、生まれた土地の太陽の時刻に直して見ています。' : ''), windowText(b));
    else h += teaser('生まれた時刻が分かると、<b>心の奥の星</b>（内面や本音、年を重ねてから出てくる面）も分かります。');
    return h;
  }
  // 時刻がずれても結果が同じ範囲（時刻がだいたいしか分からない人の目安）
  function windowText(b) {
    var w = C.sameWindow(b, SHINDAN_SETSU, 240), base = Date.UTC(b.y, b.m - 1, b.d, b.h, b.mi);
    function hm(off, open) {
      var t = new Date(base + off * 60000), dd = Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - Date.UTC(b.y, b.m - 1, b.d)) / 86400000);
      return (dd < 0 ? '前の日の' : dd > 0 ? '次の日の' : '') + t.getUTCHours() + ':' + ('0' + t.getUTCMinutes()).slice(-2) + '';
    }
    var from = hm(w.from), to = hm(w.to);
    return '生まれた時刻が <b>' + from + '〜' + to + '</b> の間なら、この結果（タイプ・社会での顔・心の奥の星' + (b.male === null ? '' : '・大運') + '）はすべて同じです。時刻がだいたいしか分からないときの目安にしてください。';
  }

  function yearHtml(idx) {
    var cy = C.currentYear(C.jstNowValue(), SHINDAN_SETSU);
    if (!cy) return '';
    var st = C.tsuhen(idx, cy.stemIdx);
    return sec('今年の運勢（' + ymdText(cy.from) + '〜' + ymdText(cy.to, 1) + '）', SHINDAN_STAR_NAME[st], SHINDAN_YEAR[st],
      '四柱推命の1年は、立春で切り替わります。今年の干 ' + S[cy.stemIdx] + '（' + S[cy.stemIdx] + B[cy.branch] + 'の年）と、日干 ' + S[idx] + ' の関係で決まる星（' + st + '）');
  }
  function taiunHtml(b, r) {
    if (!r.taiun) return teaser('性別が分かると、<b>いまの10年（大運）</b>の流れも分かります。四柱推命では、大運の進む向きが、性別と生まれ年で変わるためです。');
    var t = currentTaiun(b, r), stem = S[r.dayIdx];
    var why = '大運は、生まれた月の柱から10年ごとに進む運の流れです。';
    if (t.before) {
      return sec('最初の10年（' + t.next.from + '〜' + t.next.to + '歳）', SHINDAN_STAR_NAME[t.next.star], SHINDAN_TAIUN[t.next.star],
        why + 'あなたの最初の大運は ' + t.next.from + '歳から。大運の干 ' + S[t.next.stem] + ' と、日干 ' + stem + ' の関係で決まる星（' + t.next.star + '）');
    }
    var n = t.now, more = '次の10年（' + t.next.from + '歳〜）は「' + esc(SHINDAN_STAR_NAME[t.next.star]) + '」。';
    if (n.branch === r.kuubou[0] || n.branch === r.kuubou[1]) more = 'いまの大運の地支 ' + B[n.branch] + ' も天中殺の十二支にあたるため、この10年は新しく広げるより、土台の見直しを意識すると過ごしやすくなります。' + more;
    return sec('いまの10年（' + n.from + '〜' + n.to + '歳）', SHINDAN_STAR_NAME[n.star], SHINDAN_TAIUN[n.star],
      why + 'いまの大運の干 ' + S[n.stem] + '（' + S[n.stem] + B[n.branch] + '）と、日干 ' + stem + ' の関係で決まる星（' + n.star + '）。この10年の十二運は' + n.juniun + '。', more);
  }
  function tenchuHtml(r) {
    var p = r.kuubou, now = C.jstNowValue(), cy = C.currentYear(now, SHINDAN_SETSU), lines = [];
    if (cy) {
      var y = cy.y, br = cy.branch;
      if (br === p[0]) lines.push('今年（' + y + '年）から' + (y + 1) + '年までの2年間が、天中殺の年にあたります（年の区切りは立春）。');
      else if (br === p[1]) lines.push('今年（' + y + '年）は、天中殺の年の2年目にあたります（年の区切りは立春）。');
      else { var f = y + (p[0] - br + 12) % 12; lines.push('天中殺の年は ' + B[p[0]] + '年・' + B[p[1]] + '年。次は ' + f + '〜' + (f + 1) + '年で、今年（' + y + '年）は当たりません。'); }
    }
    var tm = C.tenchuMonths(p, now, SHINDAN_SETSU);
    if (tm) lines.push((tm.now ? 'いまは、天中殺の月の中です（' : '次の天中殺の月は ') + ymdText(tm.from) + '〜' + ymdText(tm.to, 1) + (tm.now ? '）。' : '。') +
      '毎年この2か月（' + SHINDAN_SETSU_NAMES[tm.from[5]] + '〜' + SHINDAN_SETSU_NAMES[tm.to[5]] + 'の前）が、天中殺の月です。');
    return sec('天中殺', B[p[0]] + B[p[1]] + '天中殺', SHINDAN_TENCHU,
      '空亡は、生まれた日の干支（' + S[r.dayKanshi % 10] + B[r.dayKanshi % 12] + '）で決まります。', lines.join(''));
  }

  // ---- 相性 ----
  function stemByStar(idx, star) { for (var j = 0; j < 10; j++) if (C.tsuhen(idx, j) === star) return j; return -1; }
  function rankRow(n, j, why, tip) {
    var st = S[j];
    return '<li class="rank"><span class="no">' + n + '</span><img src="' + img(st) + '" alt="' + st + '"><div><b>' + typeName(st) + '｜' + esc(SHINDAN_DEEP[st].noun) + '</b>' +
      '<p>' + esc(why) + '</p>' + (tip ? '<p class="tip">うまくいくコツ：' + esc(tip) + '</p>' : '') + '</div></li>';
  }
  function compatHtml(idx) {
    var c = C.compat(idx), K = SHINDAN_COMPAT;
    var good = K.good.map(function (g, i) { return rankRow(i + 1, g.key === 'kangou' ? c.kangou : stemByStar(idx, g.key), g.why); }).join('');
    var bad = K.bad.map(function (g, i) { return rankRow(i + 1, stemByStar(idx, g.key), g.why, g.tip); }).join('');
    return '<section class="card sec"><h3>相性のいいタイプ TOP3</h3><ol class="ranks">' + good + '</ol>' +
      '<h3 class="h3-2">すれ違いやすいタイプ TOP3</h3><ol class="ranks bad">' + bad + '</ol>' +
      '<p class="why">日干どうしの関係（干合・五行の相生と相剋・陰陽）で決めた順位です。すれ違いやすい相手も、関わり方しだいでいちばん成長させてくれる相手になります。</p></section>';
  }
  function subName(stem, star) { return SHINDAN_SUB[star].adj + SHINDAN_DEEP[stem].noun; }
  function subHtml(stem, r, b) {
    var D = SHINDAN_DEEP[stem], mineStar = r ? r.monthStar : null;
    var list = SHINDAN_SUB_ORDER.map(function (st) {
      return '<li' + (st === mineStar ? ' class="me"' : '') + '>' + esc(subName(stem, st)) + '</li>';
    }).join('');
    var h = '<section class="card sec"><h3>' + esc(D.noun) + 'の10の種類</h3>';
    if (mineStar) {
      var u = SHINDAN_SUB[mineStar];
      h += '<p class="sub-you">あなたは<b>' + esc(subName(stem, mineStar)) + '</b></p>' +
        '<p class="mf"><span' + (b.male === true ? ' class="me"' : '') + '>男性</span>' + esc(u.male) + '</p>' +
        '<p class="mf"><span' + (b.male === false ? ' class="me"' : '') + '>女性</span>' + esc(u.female) + '</p>';
    }
    h += '<ul class="subs">' + list + '</ul><p class="why">同じ' + typeName(stem) + 'でも、生まれた月の干との関係（生まれた月の星）で10の種類に分かれます。' +
      (mineStar ? 'あなたは生まれた月の星が「' + esc(SHINDAN_STAR_NAME[mineStar]) + '」なので、' + esc(subName(stem, mineStar)) + 'です。' : '生年月日を入れると、どれにあたるか分かります。') + '</p></section>';
    return h;
  }
  function summaryHtml(stem, r) {
    var D = SHINDAN_DEEP[stem], h = '<section class="card sec summary"><h3>まとめ</h3><p>' + esc(D.summary) + '</p>';
    if (r) {
      var ta = SHINDAN_TALENT[r.hiddenStar], j = SHINDAN_JUNIUN_TEXT[r.juniun];
      h += '<p>そしてあなたには、まだ気づいていない「' + esc(ta.name) + '」と、「' + esc(j.label) + '」のエネルギーが眠っています。' +
        '持って生まれたこの力を生かせば、仕事でも人間関係でも、思っている以上に活躍できるはずです。興味のなかったことにも一歩踏みこんでみると、新しい才能が開いていくでしょう。</p>';
    }
    return h + '</section>';
  }

  // ---- 結果 ----
  function show(idx, own) {
    var stem = S[idx], t = T[stem], mineChart = own && me ? me : null;
    var h = '<div style="--c:' + t.color + '">';
    var shiftNote = mineChart && mineChart.r.shift ? '<p class="notice">生まれた土地の太陽の時刻に直すと' + (mineChart.r.shift < 0 ? '前の日' : '次の日') + 'になるため、その日の干でタイプを出しています。</p>' : '';
    h += '<section class="card hero"><img src="' + img(stem) + '" alt="' + esc(t.motif) + 'のキャラ">' +
      '<p class="you">' + (own ? 'あなたは' : 'このタイプは') + '</p>' +
      '<p class="name">' + typeName(stem) + '</p>' +
      (mineChart ? '<p class="subname">' + esc(subName(stem, mineChart.r.monthStar)) + '</p>' : '') +
      '<p class="catch">' + esc(t.motif) + '｜' + esc(t.catch) + '</p>' +
      '<p class="power">' + esc(SHINDAN_DEEP[stem].power) + '</p>' +
      '<p class="role"><span>人間関係での役割</span>' + esc(SHINDAN_ROLE[stem].role) + '</p>' +
      '<span class="tag">日干 ' + stem + ' ＝ ' + t.nature + '</span>' + shiftNote + '</section>';
    var D = SHINDAN_DEEP[stem];
    h += '<section class="card sec"><h3>' + esc(D.noun) + 'タイプ（' + stem + '）のあるある</h3><ul class="aruaru">' + D.aruaru.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>';
    h += subHtml(stem, mineChart && mineChart.r, mineChart && mineChart.b);
    var pr = SHINDAN_PRAISE[stem];
    h += '<section class="card praise"><h3>' + (own ? 'あなた' : 'このタイプ') + 'のすごいところ</h3><p class="praise-line">' + esc(pr.praise) + '</p><ul class="strengths">' +
      pr.strengths.map(function (x) { return '<li><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</li>'; }).join('') + '</ul>';
    var gf = SHINDAN_GIFT[stem];
    h += '<p class="scenes-h">たとえば、こんな場面で</p><ul class="scenes">' + gf.scenes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p class="scenes-h">' + (own ? 'あなた' : 'このタイプ') + 'がまわりにくれるもの</p><p class="gift">' + esc(own ? gf.gift : gf.gift.replace(/あなた/g, 'このタイプの人')) + '</p></section>';
    h += '<section class="card sec"><h3>仕事と適職</h3><p>' + esc(D.work) + '</p>' +
      '<p class="scenes-h">適職</p><ul class="jobs">' + D.good.map(function (j) { return '<li>' + esc(j) + '</li>'; }).join('') + '</ul>' +
      '<p class="scenes-h">力を出しにくい仕事</p><ul class="jobs no">' + D.bad.map(function (j) { return '<li>' + esc(j) + '</li>'; }).join('') + '</ul>' +
      '<p class="why">' + esc(t.motif) + '（' + t.nature + '）の性質から見た例です。同じ仕事でも、この性質を生かせる役回りを選ぶと力が出ます。</p></section>';
    if (mineChart) h += signsHtml(mineChart.b, mineChart.r);
    if (mineChart) h += '<p class="part">あなたのこと</p>';
    h += '<section class="card sec"><h3>性格</h3><p>' + esc(t.seikaku) + '</p>' + D.more.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</section>';
    if (mineChart) h += selfHtml(mineChart.b, mineChart.r);
    var sx = mineChart ? mineChart.b.male : null;
    h += '<section class="card sec"><h3>恋愛と結婚</h3><p>' + esc(t.renai) + '</p>' +
      '<p class="scenes-h' + (sx === true ? ' me' : '') + '">男性の場合</p><p>' + esc(D.loveM) + '</p>' +
      '<p class="scenes-h' + (sx === false ? ' me' : '') + '">女性の場合</p><p>' + esc(D.loveF) + '</p></section>';
    if (mineChart) h += '<p class="part">これからの運勢</p>';
    h += fortuneHtml(idx);
    if (mineChart) h += yearHtml(idx) + taiunHtml(mineChart.b, mineChart.r) + tenchuHtml(mineChart.r);
    if (mineChart) h += '<p class="part">まわりの人と</p>';
    h += '<section class="card sec"><h3>まわりの人へ：このタイプとのつきあい方</h3><p>' + esc(t.tsukiai) + '</p></section>';
    h += compatHtml(idx);
    h += summaryHtml(stem, mineChart && mineChart.r);
    if (own) h += '<section class="card"><button type="button" class="btn" id="save">結果を画像で保存する</button>' +
      '<p class="small">保存した画像は、ストーリーや投稿でシェアできます。</p><div id="share-out"></div></section>';
    h += '<button type="button" class="btn sub" id="again">' + (own || mine === null ? 'ほかの生年月日で診断する' : '自分の結果に戻る') + '</button>';
    h += '</div>';
    var r = $('result');
    r.innerHTML = h; r.hidden = false;
    $('form-area').hidden = true;
    markList(idx);
    if (own) $('save').addEventListener('click', function () { saveImage(idx); });
    Array.prototype.forEach.call(r.querySelectorAll('.to-form'), function (bt) {
      bt.addEventListener('click', function () { r.hidden = true; $('form-area').hidden = false; $('bh').scrollIntoView({ block: 'center' }); });
    });
    $('again').addEventListener('click', function () {
      if (!own && mine !== null) { show(mine, true); return; }
      r.hidden = true; $('form-area').hidden = false; window.scrollTo(0, 0);
    });
    try { history.replaceState(null, '', '#' + (own ? 'r-' : 'v-') + t.chara); } catch (e) { /* ファイルで開いたとき */ }
    window.scrollTo(0, r.offsetTop - 8);
  }

  // ---- 10タイプの一覧 ----
  function initList() {
    var box = $('list');
    S.forEach(function (stem, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.i = i;
      b.innerHTML = '<img src="' + img(stem) + '" alt="">' + stem + '<br>' + esc(T[stem].motif);
      b.addEventListener('click', function () { show(i, mine === i); });
      box.appendChild(b);
    });
  }
  function markList(idx) {
    Array.prototype.forEach.call($('list').children, function (b) { b.classList.toggle('me', mine !== null && +b.dataset.i === mine); });
  }

  // ---- 結果の画像（1080×1350） ----
  function loadImg(src) {
    return new Promise(function (ok, ng) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = ng; im.src = src; });
  }
  function wrap(ctx, text, x, y, maxW, lh) {
    var line = '';
    for (var i = 0; i < text.length; i++) {
      var next = line + text[i];
      if (ctx.measureText(next).width > maxW && line && '、。」）'.indexOf(text[i]) < 0) {   // 句読点は行頭に置かない
        ctx.fillText(line, x, y); y += lh; line = text[i]; } else line = next;
    }
    if (line) ctx.fillText(line, x, y);
    return y + lh;
  }
  // 画像の文：1行に収まらなければ、読点（、）のうち真ん中に近いところで2行に分ける。収まらなければ wrap
  function lines2(ctx, text, x, y, maxW, lh) {
    if (ctx.measureText(text).width <= maxW) { ctx.fillText(text, x, y); return y + lh; }
    var best = -1;
    for (var i = 0; i < text.length; i++) if (text[i] === '、' && (best < 0 || Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2))) best = i;
    if (best > 0) {
      var a = text.slice(0, best + 1), b = text.slice(best + 1);
      if (ctx.measureText(a).width <= maxW && ctx.measureText(b).width <= maxW) { ctx.fillText(a, x, y); ctx.fillText(b, x, y + lh); return y + lh * 2; }
    }
    return wrap(ctx, text, x, y, maxW, lh);
  }

  function saveImage(idx) {
    var stem = S[idx], t = T[stem];
    var mo = C.currentMonth(C.jstNowValue(), SHINDAN_SETSU);
    loadImg(img(stem)).then(function (im) {
      var cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
      var x = cv.getContext('2d'), F = '"Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif';
      x.fillStyle = '#f4f1fb'; x.fillRect(0, 0, 1080, 1350);
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(60, 60, 960, 1230, 48) : x.rect(60, 60, 960, 1230); x.fill();
      x.fillStyle = t.color; x.fillRect(60, 60, 960, 24);
      x.textAlign = 'center'; x.fillStyle = '#6d6880'; x.font = '700 40px ' + F;
      x.fillText('四柱推命の10タイプ診断', 540, 170);
      var pr = SHINDAN_PRAISE[stem];
      // 10種の呼び名を入れるときは、キャラを小さくして上に詰め、下の運勢とロゴの間をあける（差し引き o＝24px 下がるだけ）
      var sub = me && me.r.dayIdx === idx ? subName(stem, me.r.monthStar) : '', k = sub ? 40 : 0, o = sub ? 24 : 0;
      x.drawImage(im, 400 + k / 2, 180, 280 - k, 280 - k);
      x.fillStyle = '#6d6880'; x.font = '500 36px ' + F; x.fillText('わたしは', 540, 510 - k);
      x.fillStyle = t.color; x.font = '800 80px ' + F; x.fillText(typeName(stem), 540, 605 - k);
      if (sub) { x.fillStyle = '#2d2a3e'; x.font = '800 44px ' + F; x.fillText('〈' + sub + '〉', 540, 636); }
      x.fillStyle = '#2d2a3e'; x.font = '700 40px ' + F; x.fillText(t.motif + '｜' + t.catch, 540, 680 + o);
      // 役割（帯）
      var role = '役割：' + SHINDAN_ROLE[stem].role;
      x.font = '800 38px ' + F; var rw = x.measureText(role).width + 64;
      x.fillStyle = t.color; x.beginPath(); if (x.roundRect) x.roundRect(540 - rw / 2, 708 + o, rw, 62, 31); else x.rect(540 - rw / 2, 708 + o, rw, 62); x.fill();
      x.fillStyle = '#fff'; x.fillText(role, 540, 752 + o);
      x.font = '800 38px ' + F; x.fillStyle = t.color;
      var y = lines2(x, pr.praise.replace(/。$/, ''), 540, 835 + o, 860, 52);
      x.font = '500 36px ' + F; x.fillStyle = '#2d2a3e';
      y = lines2(x, SHINDAN_GIFT[stem].share, 540, y + 2, 860, 46);
      // 長所の3つ（丸いタグ）
      x.font = '700 34px ' + F;
      var ws = pr.strengths.map(function (s) { return x.measureText(s[0]).width + 56; });
      var total = ws.reduce(function (a, b) { return a + b; }, 0) + 20 * (ws.length - 1), cx = 540 - total / 2;
      y += 40;
      pr.strengths.forEach(function (s, i) {
        x.fillStyle = '#f4f1fb'; x.beginPath();
        if (x.roundRect) x.roundRect(cx, y - 44, ws[i], 64, 32); else x.rect(cx, y - 44, ws[i], 64);
        x.fill(); x.fillStyle = '#2d2a3e'; x.textAlign = 'center'; x.fillText(s[0], cx + ws[i] / 2, y);
        cx += ws[i] + 20;
      });
      y += 74;
      x.font = '500 30px ' + F; x.fillStyle = '#6d6880';
      if (me && me.r.dayIdx === idx) {
        x.fillText('隠れた才能「' + SHINDAN_TALENT[me.r.hiddenStar].name + '」', 540, y); y += 46;
      }
      if (mo) x.fillText('今月は「' + SHINDAN_STAR_NAME[C.tsuhen(idx, mo.now.stemIdx)] + '」', 540, y);
      x.fillStyle = '#6b5bb5'; x.font = '700 40px ' + F; x.fillText('占トーク @uranai_talk', 540, 1235);
      cv.toBlob(function (blob) {
        var file = new File([blob], 'uranai_talk_' + t.chara + '.png', { type: 'image/png' });
        var url = URL.createObjectURL(blob);
        $('share-out').innerHTML = '<img class="share-img" src="' + url + '" alt="結果の画像">' +
          '<a class="btn sub" download="' + file.name + '" href="' + url + '">画像をダウンロード</a>' +
          '<p class="small">スマホでは、画像を長押しして保存することもできます。</p>';
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file] }).catch(function () { /* やめたとき・使えないとき（画像は上に出してある） */ });
        }
        try { history.replaceState(null, '', '#s-' + t.chara); } catch (e) { /* ファイルで開いたとき */ }
      }, 'image/png');
    });
  }

  // ---- アクセス数の計測（Cloudflare Web Analytics。config.js に token があるときだけ） ----
  function initBeacon() {
    var tk = window.SHINDAN_CONFIG && SHINDAN_CONFIG.cfToken;
    if (!tk) return;
    var s = document.createElement('script');
    s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: tk, spa: true }));
    document.head.appendChild(s);
  }

  initForm(); initList(); initBeacon();
})();
