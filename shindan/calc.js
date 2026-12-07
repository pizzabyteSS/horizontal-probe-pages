// 占トーク 10タイプ診断：計算（ブラウザの中だけで計算し、生年月日はどこにも送らない）
// 式は鑑定書の計算（master_gss の calcMeishiki・calcMeishikiWithCorrection と、api_master.js の入力の扱い）と同じ。
// 一致は tools/node-harness/shindan_test.js で確かめる。
'use strict';

var SHINDAN_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
var SHINDAN_GOGYO_NAMES = ['木', '火', '土', '金', '水'];
var SHINDAN_TSUHEN = [['比肩', '劫財'], ['食神', '傷官'], ['偏財', '正財'], ['偏官', '正官'], ['偏印', '印綬']];
var SHINDAN_SETSU_NAMES = ['', '小寒', '立春', '啓蟄', '清明', '立夏', '芒種', '小暑', '立秋', '白露', '寒露', '立冬', '大雪'];
var SHINDAN_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
var SHINDAN_JUNIUN = ['長生', '沐浴', '冠帯', '建禄', '帝旺', '衰', '病', '死', '墓', '絶', '胎', '養'];
// 都道府県庁の経度（鑑定書の LONGITUDE_TABLE と同じ値。並びは getPrefectureList と同じ）
var SHINDAN_PREFS = [['北海道', 141.35], ['青森県', 140.74], ['岩手県', 141.15], ['宮城県', 140.87], ['秋田県', 140.1], ['山形県', 140.33],
  ['福島県', 140.47], ['茨城県', 140.45], ['栃木県', 139.88], ['群馬県', 139.06], ['埼玉県', 139.65], ['千葉県', 140.12], ['東京都', 139.69],
  ['神奈川県', 139.64], ['新潟県', 139.02], ['富山県', 137.21], ['石川県', 136.63], ['福井県', 136.22], ['山梨県', 138.57], ['長野県', 138.18],
  ['岐阜県', 136.72], ['静岡県', 138.38], ['愛知県', 136.91], ['三重県', 136.51], ['滋賀県', 135.87], ['京都府', 135.77], ['大阪府', 135.52],
  ['兵庫県', 135.18], ['奈良県', 135.83], ['和歌山県', 135.17], ['鳥取県', 134.24], ['島根県', 133.05], ['岡山県', 133.93], ['広島県', 132.46],
  ['山口県', 131.47], ['徳島県', 134.56], ['香川県', 134.04], ['愛媛県', 132.77], ['高知県', 133.53], ['福岡県', 130.42], ['佐賀県', 130.3],
  ['長崎県', 129.87], ['熊本県', 130.74], ['大分県', 131.61], ['宮崎県', 131.42], ['鹿児島県', 130.56], ['沖縄県', 127.68]];

var ShindanCalc = (function () {
  var DAY = 86400000;
  var REF = Date.UTC(2012, 9, 4);   // 2012/10/4 ＝ 戊戌（60干支の34番）。鑑定書の計算と同じ基準日
  var REF_IDX = 34;

  function mod(a, n) { return ((a % n) + n) % n; }

  // 日付として正しいか（2月30日などをはじく）
  function validDate(y, m, d) {
    var t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }

  // 生まれ日の干（日干）の番号 0〜9（0時で日が変わる。鑑定書の計算の既定と同じ）
  function dayStemIdx(y, m, d) {
    var days = Math.round((Date.UTC(y, m - 1, d) - REF) / DAY);
    return mod(REF_IDX + days, 60) % 10;
  }

  // 年の干の番号（四柱推命の年。立春で切り替わる年を渡す）
  function yearStemIdx(suimeiYear) { return mod(suimeiYear - 4, 60) % 10; }

  // 月の干の番号（五虎遁。suimeiMonth：1＝丑月（小寒〜）… 12＝子月（大雪〜））
  function monthStemIdx(yStemIdx, suimeiMonth) {
    var first = ((yStemIdx % 5) * 2 + 2) % 10;   // 寅月（立春〜）の干
    return (first + mod(suimeiMonth - 2, 12)) % 10;
  }

  // 日干から見た相手の干の星（通変星）
  function tsuhen(dayIdx, targetIdx) {
    var rel = mod(Math.floor(targetIdx / 2) - Math.floor(dayIdx / 2), 5);
    return SHINDAN_TSUHEN[rel][(dayIdx % 2) === (targetIdx % 2) ? 0 : 1];
  }

  // 日本時間の「いま」を、UTC の値として表した時刻（Date.UTC(年,月-1,日,時,分) と比べられる）
  function jstNowValue(now) { return (now || Date.now()) + 9 * 3600000; }

  // いまの四柱推命の月（節入りの表で決める）。表の外なら null
  function currentMonth(nowValue, setsu) {
    var cur = -1;
    for (var i = 0; i < setsu.length; i++) {
      var s = setsu[i];
      if (Date.UTC(s[0], s[1] - 1, s[2], s[3], s[4]) <= nowValue) cur = i; else break;
    }
    if (cur < 0 || cur + 1 >= setsu.length) return null;
    function info(s) {
      var sm = s[5];
      var sy = sm === 1 ? s[0] - 1 : s[0];   // 小寒〜立春の前は、前の年の続き
      return { sm: sm, name: SHINDAN_SETSU_NAMES[sm], y: s[0], m: s[1], d: s[2],
               stemIdx: monthStemIdx(yearStemIdx(sy), sm) };
    }
    return { now: info(setsu[cur]), next: info(setsu[cur + 1]) };
  }

  // 今日（日本時間）の干の番号と日付
  function today(nowValue) {
    var t = new Date(nowValue);
    var y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, d = t.getUTCDate();
    return { y: y, m: m, d: d, stemIdx: dayStemIdx(y, m, d) };
  }

  // 相性：干合の相手（日干どうしが結びつく組み合わせ）と、五行の相生（生じてくれる・生じる相手）
  function compat(dayIdx) {
    var g = Math.floor(dayIdx / 2);
    function pair(e) { return [e * 2, e * 2 + 1]; }
    return {
      kangou: (dayIdx + 5) % 10,
      supportedBy: pair(mod(g - 1, 5)),   // 自分の五行を生む五行（木←水、火←木 …）
      supports: pair((g + 1) % 5)         // 自分の五行が生む五行（木→火、火→土 …）
    };
  }


  // ---- 命式（生年月日＋任意で時刻・都道府県・性別）。鑑定書と同じ順で決める ----
  var CHOSEI = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
  var HONKI = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];   // 各地支の蔵干の本気（鳥海流・黒川式とも同じ）   // 各干の長生の地支（鑑定書の CHOSEI_POS）
  var SUMMER = { 1948: [[5, 1], [9, 11]], 1949: [[4, 2], [9, 10]], 1950: [[5, 6], [9, 9]], 1951: [[5, 5], [9, 8]] };   // 夏時刻（開始の土曜・終わりの土曜）

  function ymd(t) { var x = new Date(t); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; }
  function dayKanshi(y, m, d) { return mod(REF_IDX + Math.round((Date.UTC(y, m - 1, d) - REF) / DAY), 60); }
  function kanshiOf(stem, branch) { for (var n = 0; n < 60; n++) if (n % 10 === stem && n % 12 === branch) return n; return -1; }

  // 十二運（日干 × 地支）
  function juniun(dayIdx, branchIdx) {
    var c = CHOSEI[dayIdx];
    return SHINDAN_JUNIUN[dayIdx % 2 === 0 ? mod(branchIdx - c, 12) : mod(c - branchIdx, 12)];
  }

  // 夏時刻（1948〜1951年）の期間の時計の時刻を標準時に直す（鑑定書の applyJapanSummerTime_）
  function summerTime(y, m, d, h, mi) {
    var p = SUMMER[y], r = { y: y, m: m, d: d, h: h, mi: mi };
    if (!p) return r;
    var key = m * 100 + d, sun = ymd(Date.UTC(y, p[0][0] - 1, p[0][1] + 1)), startKey = sun.m * 100 + sun.d, endKey = p[1][0] * 100 + p[1][1];
    if (!((key > startKey && key <= endKey) || (key === startKey && h >= 1))) return r;
    if (h >= 1) { r.h = h - 1; return r; }
    var pv = ymd(Date.UTC(y, m - 1, d - 1));
    return { y: pv.y, m: pv.m, d: pv.d, h: 23, mi: mi };
  }

  // 均時差（分。鑑定書の calcKinjisaMin_：Spencer の式）
  function kinjisa(y, m, d) {
    var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    var cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var g = 2 * Math.PI / (leap ? 366 : 365) * (cum[m - 1] + d + (leap && m > 2 ? 1 : 0) - 1);
    var e = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    return Math.round(e * 10) / 10;
  }

  // 節入りの表で、その時刻が入る節（i）を探す。表の外なら -1
  function setsuIndex(t, setsu) {
    var cur = -1;
    for (var i = 0; i < setsu.length; i++) {
      var s = setsu[i];
      if (Date.UTC(s[0], s[1] - 1, s[2], s[3], s[4]) <= t) cur = i; else break;
    }
    return cur + 1 < setsu.length ? cur : -1;
  }

  // 生まれた日が節入りの日か（時刻が分からないと、月の星が前後することがある）
  function isSetsuDay(y, m, d, setsu) {
    for (var i = 0; i < setsu.length; i++) if (setsu[i][0] === y && setsu[i][1] === m && setsu[i][2] === d) return SHINDAN_SETSU_NAMES[setsu[i][5]];
    return '';
  }

  /**
   * 命式のうち、診断で使うところ
   * @param {Object} b { y, m, d, h（0〜23。分からなければ null）, mi, lng（経度。分からなければ null）, male（true/false。答えないなら null） }
   * @returns {Object|null} 節入りの表の外なら null
   */
  function chart(b, setsu) {
    var known = b.h !== null && b.h !== undefined;
    // 時刻不明は 10:00 として計算し、時差の補正をしない（鑑定書の _normalizeClientPayload_ と同じ）
    var c = known ? summerTime(b.y, b.m, b.d, b.h, b.mi || 0) : { y: b.y, m: b.m, d: b.d, h: 10, mi: 0 };
    var lng = known && b.lng ? b.lng : 135;
    // 日柱・時柱は真太陽時（地方時差＋均時差）。経度 135 のときは補正しない（鑑定書と同じ）
    var dy = c.y, dm = c.m, dd = c.d, hh = c.h, shift = 0;
    if (lng !== 135) {
      var total = c.h * 60 + c.mi + (lng - 135) * 4 + kinjisa(c.y, c.m, c.d);
      while (total < 0) { total += 1440; shift--; }
      while (total >= 1440) { total -= 1440; shift++; }
      hh = Math.floor(total / 60);
      if (shift) { var a = ymd(Date.UTC(c.y, c.m - 1, c.d + shift)); dy = a.y; dm = a.m; dd = a.d; }
    }
    // 節入り（年柱・月柱・立運）は中央標準時で比べる
    var tAt = Date.UTC(c.y, c.m - 1, c.d, c.h, c.mi);
    var si = setsuIndex(tAt, setsu);
    if (si < 0 || si === 0) return null;
    var cur = setsu[si], next = setsu[si + 1], sm = cur[5];
    var suimeiYear = c.y;
    for (var k = 0; k < setsu.length; k++) {
      var s = setsu[k];
      if (s[0] === c.y && s[5] === 2) { if (tAt < Date.UTC(s[0], s[1] - 1, s[2], s[3], s[4])) suimeiYear = c.y - 1; break; }
    }
    var dk = dayKanshi(dy, dm, dd), dayIdx = dk % 10, dayBranch = dk % 12;
    var yStem = yearStemIdx(suimeiYear), mStem = monthStemIdx(yStem, sm), mBranch = sm % 12;
    var r = {
      dayIdx: dayIdx, dayBranch: dayBranch, dayKanshi: dk, shift: shift,
      yearStem: yStem, monthStem: mStem, monthBranch: mBranch, monthKanshi: kanshiOf(mStem, mBranch),
      monthStar: tsuhen(dayIdx, mStem), juniun: juniun(dayIdx, dayBranch), hiddenStem: HONKI[dayBranch], hiddenStar: tsuhen(dayIdx, HONKI[dayBranch]),
      kuubou: [mod(10 - Math.floor(dk / 10) * 2, 12), mod(11 - Math.floor(dk / 10) * 2, 12)],
      setsuDay: known ? '' : isSetsuDay(b.y, b.m, b.d, setsu),
      hour: null, taiun: null, calcYear: dy
    };
    if (known) {
      var hb = hh >= 23 ? 0 : Math.floor((hh + 1) / 2);
      var hds = hh >= 23 ? (dayIdx + 1) % 10 : dayIdx;   // 23時台は翌日の日干から（夜子時。鑑定書と同じ）
      var hs = ((hds % 5) * 2 + hb) % 10;
      r.hour = { stem: hs, branch: hb, star: tsuhen(dayIdx, hs) };
    }
    if (b.male === true || b.male === false) {
      var forward = (yStem % 2 === 0) === b.male;   // 男性＋陽の年 または 女性＋陰の年は順行
      var tgt = forward ? next : cur;
      var diff = Math.round(Math.abs(Date.UTC(tgt[0], tgt[1] - 1, tgt[2]) - Date.UTC(c.y, c.m - 1, c.d)) / DAY);
      var age = Math.min(10, Math.max(1, Math.ceil(diff / 3)));   // 鳥海流（鑑定書の既定）
      r.taiun = { forward: forward, startAge: age };
    }
    return r;
  }

  // 生まれた時刻がずれても結果が同じになる時刻の幅（時刻があいまいな人の目安）。前後 limit 分まで1分ずつ調べる
  //   日柱・月柱・時柱・立運が変わらない範囲。戻り値の from・to は入力からの分（from ≦ 0 ≦ to）。limit に届いたら open
  function sameWindow(b, setsu, limit) {
    limit = limit || 240;
    function key(off) {
      var t = new Date(Date.UTC(b.y, b.m - 1, b.d, b.h, b.mi || 0) + off * 60000);
      var r = chart({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), lng: b.lng, male: b.male }, setsu);
      return r ? [r.dayKanshi, r.monthKanshi, r.hour.stem, r.hour.branch, r.taiun ? r.taiun.startAge : ''].join(',') : '';
    }
    var k0 = key(0), from = 0, to = 0;
    while (from > -limit && key(from - 1) === k0) from--;
    while (to < limit && key(to + 1) === k0) to++;
    return { from: from, to: to, openFrom: from <= -limit, openTo: to >= limit };
  }

  // 大運の i 番目（0＝最初の大運）の干支と星
  function taiunAt(r, i) {
    var k = r.taiun.forward ? (r.monthKanshi + i + 1) % 60 : mod(r.monthKanshi - i - 1, 60);
    var age = r.taiun.startAge + i * 10;
    return { from: age, to: age + 9, fromYear: r.calcYear + age, stem: k % 10, branch: k % 12, star: tsuhen(r.dayIdx, k % 10), juniun: juniun(r.dayIdx, k % 12) };
  }

  // いまの大運（鑑定書の findTaiunForYear と同じく、西暦の年で区切る：生まれ年＋立運年齢の年から10年）
  //   年齢は鑑定書の年運表と同じ「その年 − 生まれ年」。立運前なら before: true と最初の大運
  function currentTaiun(r, nowValue) {
    var age = today(nowValue).y - r.calcYear;
    if (age < r.taiun.startAge) return { before: true, next: taiunAt(r, 0), age: age };
    var i = Math.floor((age - r.taiun.startAge) / 10);
    return { now: taiunAt(r, i), next: taiunAt(r, i + 1), age: age };
  }

  // 今年（立春で区切る四柱推命の年）。表の外なら null
  function currentYear(nowValue, setsu) {
    var i = setsuIndex(nowValue, setsu);
    if (i < 0) return null;
    var sy = setsu[i][5] === 1 ? setsu[i][0] - 1 : setsu[i][0];
    var from = null, to = null;
    for (var k = 0; k < setsu.length; k++) {
      var s = setsu[k];
      if (s[5] !== 2) continue;
      if (s[0] === sy) from = s; else if (s[0] === sy + 1) to = s;
    }
    if (!from || !to) return null;
    return { y: sy, stemIdx: yearStemIdx(sy), branch: mod(sy - 4, 12), from: from, to: to };
  }

  // 天中殺の月（空亡の2支の月）の、今か次の期間。表の外なら null
  function tenchuMonths(kuubou, nowValue, setsu) {
    var smA = kuubou[0] === 0 ? 12 : kuubou[0];   // 地支 → 四柱推命の月（子＝12、丑＝1、寅＝2 …）
    var i = setsuIndex(nowValue, setsu);
    if (i < 0) return null;
    for (var k = Math.max(0, i - 1); k + 2 < setsu.length; k++) {
      if (setsu[k][5] !== smA) continue;
      var end = setsu[k + 2];
      if (Date.UTC(end[0], end[1] - 1, end[2], end[3], end[4]) <= nowValue) continue;
      return { from: setsu[k], to: end, now: Date.UTC(setsu[k][0], setsu[k][1] - 1, setsu[k][2], setsu[k][3], setsu[k][4]) <= nowValue };
    }
    return null;
  }

  return { chart: chart, sameWindow: sameWindow, taiunAt: taiunAt, currentTaiun: currentTaiun, currentYear: currentYear, tenchuMonths: tenchuMonths, juniun: juniun, kinjisa: kinjisa,
           summerTime: summerTime, validDate: validDate, dayStemIdx: dayStemIdx, yearStemIdx: yearStemIdx, monthStemIdx: monthStemIdx,
           tsuhen: tsuhen, jstNowValue: jstNowValue, currentMonth: currentMonth, today: today, compat: compat };
})();

if (typeof module !== 'undefined') module.exports = ShindanCalc;
