(function (root) {
  'use strict';
  var GENERAL = [[2000000,10,0],[3000000,15,100000],[4000000,20,250000],[6000000,30,650000],[10000000,40,1250000],[15000000,45,1750000],[30000000,50,2500000],[Infinity,55,4000000]];
  var SPECIAL = [[2000000,10,0],[4000000,15,100000],[6000000,20,300000],[10000000,30,900000],[15000000,40,1900000],[30000000,45,2650000],[45000000,50,4150000],[Infinity,55,6400000]];
  function rate(tbl, t) {
    for (var i = 0; i < tbl.length; i++) if (t <= tbl[i][0]) return Math.floor(t * tbl[i][1] / 100) - tbl[i][2];
    return 0;
  }
  function n(v) { v = Number(v); return (isFinite(v) && v > 0) ? Math.floor(v) : 0; }
  function defaults() {
    return { houseType: 'energy_saving', overrideLimit: -1, age: 30, income: 5000000, area: 75, resident: true, pastExempt: 0,
      a: { housing: 10000000, other: 0, method: 'calendar', pastSeisan: 0, age: 60 },
      b: { housing: 0, other: 0, method: 'calendar', pastSeisan: 0, age: 60 },
      inlaw: 0, calBasic: 1100000, seisanBasic: 1100000, seisanSpecial: 25000000, order: 'A_FIRST' };
  }
  function exemptLimit(p) {
    var ov = Number(p.overrideLimit);
    if (isFinite(ov) && ov >= 0 && p.overrideLimit !== '' && p.overrideLimit !== null) return { limit: Math.floor(ov), status: 'OVERRIDE' };
    var age = Number(p.age) || 0, area = Number(p.area) || 0, inc = n(p.income);
    if (age < 18) return { limit: 0, status: 'INELIGIBLE_AGE' };
    if (!p.resident) return { limit: 0, status: 'INELIGIBLE_RESIDENCE' };
    if (area < 40 || area > 240) return { limit: 0, status: 'INELIGIBLE_AREA' };
    if (inc > (area < 50 ? 10000000 : 20000000)) return { limit: 0, status: 'INELIGIBLE_INCOME_OVER' };
    var base = p.houseType === 'energy_saving' ? 10000000 : 5000000;
    return { limit: Math.max(0, base - n(p.pastExempt)), status: 'ELIGIBLE' };
  }
  function calculate(p) {
    var d = defaults(); p = p || d;
    var A = p.a || d.a, B = p.b || d.b;
    var el = exemptLimit(p), lim = el.limit;
    var ha = n(A.housing), hb = n(B.housing), ea, eb;
    if (p.order === 'B_FIRST') { eb = Math.min(hb, lim); ea = Math.min(ha, Math.max(0, lim - eb)); }
    else { ea = Math.min(ha, lim); eb = Math.min(hb, Math.max(0, lim - ea)); }
    var donors = [{ k: 'A', d: A, h: ha, e: ea }, { k: 'B', d: B, h: hb, e: eb }];
    var calBasic = n(p.calBasic), sBasic = n(p.seisanBasic), sCap = n(p.seisanSpecial);
    var adult = (Number(p.age) || 0) >= 18;
    var seis = [], calSpecial = 0, calGeneral = n(p.inlaw), totalSeisAmt = 0;
    donors.forEach(function (x) {
      var amt = (x.h - x.e) + n(x.d.other);
      if (x.d.method === 'seisan') { seis.push({ k: x.k, amt: amt, exempt: x.e, pastUsed: n(x.d.pastSeisan) }); totalSeisAmt += amt; }
      else if (adult) calSpecial += amt; else calGeneral += amt;
    });
    var seisTax = 0, addback = 0, seisOut = [];
    seis.forEach(function (s) {
      var bd = totalSeisAmt > 0 ? Math.min(s.amt, Math.floor(sBasic * s.amt / totalSeisAmt)) : 0;
      var after = Math.max(0, s.amt - bd);
      var avail = Math.max(0, sCap - s.pastUsed);
      var used = Math.min(after, avail);
      var taxable = Math.floor(Math.max(0, after - used) / 1000) * 1000;
      var tax = Math.floor(Math.floor(taxable * 20 / 100) / 100) * 100;
      seisTax += tax; addback += after;
      seisOut.push({ donor: s.k, amount: s.amt, basicDeduction: bd, afterBasic: after, specialUsed: used, specialCarry: avail - used, taxable: taxable, tax: tax, addback: after });
    });
    var calTotal = calSpecial + calGeneral, calTax = 0, taxableCal = 0;
    if (calTotal > calBasic) {
      taxableCal = Math.floor((calTotal - calBasic) / 1000) * 1000;
      if (calGeneral === 0) calTax = Math.floor(rate(SPECIAL, taxableCal) / 100) * 100;
      else if (calSpecial === 0) calTax = Math.floor(rate(GENERAL, taxableCal) / 100) * 100;
      else calTax = Math.floor(Math.floor((rate(SPECIAL, taxableCal) * calSpecial + rate(GENERAL, taxableCal) * calGeneral) / calTotal) / 100) * 100;
    }
    var usedTotal = ea + eb;
    return {
      exempt_status: el.status, exempt_limit: lim, total_housing_exempt_used: usedTotal,
      exempt_a: ea, exempt_b: eb, calendar_total: calTotal, calendar_special_sum: calSpecial, calendar_general_sum: calGeneral,
      calendar_taxable: taxableCal, calendar_tax_total: calTax, seisan: seisOut, seisan_total_amount: totalSeisAmt,
      seisan_tax_total: seisTax, inheritance_addback_total: addback, total_gift_tax: calTax + seisTax,
      filing_required: usedTotal > 0 || totalSeisAmt > sBasic || calTotal > calBasic
    };
  }
  function compare(p) {
    var mk = function (m) { var q = JSON.parse(JSON.stringify(p)); q.a.method = m; q.b.method = m; return calculate(q); };
    var c = mk('calendar'), s = mk('seisan');
    return { calendar: c, seisan: s, taxDiff: c.total_gift_tax - s.total_gift_tax, better: c.total_gift_tax <= s.total_gift_tax ? 'calendar' : 'seisan' };
  }
  var api = { calculate: calculate, compare: compare, defaults: defaults, exemptLimit: exemptLimit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GiftCalc = api;
})(typeof window !== 'undefined' ? window : this);
