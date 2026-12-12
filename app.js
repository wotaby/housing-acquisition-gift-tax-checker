(function(){
'use strict';
var KEY='housing_acquisition_gift_tax_checker_v1',D=GiftCalc.defaults();
var $=function(i){return document.getElementById(i)};
var NUM=['overrideLimit','age','income','area','pastExempt','a_housing','a_other','a_pastSeisan','b_housing','b_other','b_pastSeisan','inlaw','calBasic','seisanBasic','seisanSpecial'];
var SEL=['houseType','a_method','b_method','order'];
function fmt(v){return Number(v).toLocaleString('ja-JP')+'円'}
function toForm(p){
  $('houseType').value=p.houseType;$('overrideLimit').value=p.overrideLimit<0?'':p.overrideLimit;
  ['age','income','area','pastExempt','inlaw','calBasic','seisanBasic','seisanSpecial','order'].forEach(function(k){$(k).value=p[k]});
  $('resident').checked=!!p.resident;
  ['a','b'].forEach(function(x){['housing','other','method','pastSeisan'].forEach(function(k){$(x+'_'+k).value=p[x][k]})});
}
function fromForm(){
  var g=function(i){var v=$(i).value;return v===''?0:Number(v)};
  var ov=$('overrideLimit').value;
  var p={houseType:$('houseType').value,overrideLimit:ov===''?-1:Number(ov),age:g('age'),income:g('income'),area:g('area'),resident:$('resident').checked,pastExempt:g('pastExempt'),
    inlaw:g('inlaw'),calBasic:g('calBasic'),seisanBasic:g('seisanBasic'),seisanSpecial:g('seisanSpecial'),order:$('order').value};
  ['a','b'].forEach(function(x){p[x]={housing:g(x+'_housing'),other:g(x+'_other'),method:$(x+'_method').value,pastSeisan:g(x+'_pastSeisan'),age:60}});
  return p;
}
function save(p){try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){}}
function load(){try{var s=localStorage.getItem(KEY);if(s){var p=JSON.parse(s);if(p&&p.a&&p.b)return p}}catch(e){}return null}
var STATUS={ELIGIBLE:'非課税特例の要件を満たします',OVERRIDE:'非課税上限を手動指定しています',INELIGIBLE_AGE:'受贈者が18歳未満のため非課税不可',INELIGIBLE_RESIDENCE:'国内住所なしのため非課税不可',INELIGIBLE_AREA:'床面積が40〜240㎡の範囲外のため非課税不可',INELIGIBLE_INCOME_OVER:'合計所得が上限超（50㎡未満は1,000万円・以上は2,000万円）のため非課税不可'};
function render(){
  var p=fromForm();save(p);var r=GiftCalc.calculate(p),c=GiftCalc.compare(p);
  var h='<div class="card"><b>'+STATUS[r.exempt_status]+'</b><br>非課税適用額：'+fmt(r.total_housing_exempt_used)+'（上限 '+fmt(r.exempt_limit)+'）</div>';
  h+='<div class="card"><b>現在の選択での贈与税合計：'+fmt(r.total_gift_tax)+'</b><br>暦年課税分 '+fmt(r.calendar_tax_total)+' ／ 精算課税分 '+fmt(r.seisan_tax_total)+'<br>将来の相続財産加算額：'+fmt(r.inheritance_addback_total)+'</div>';
  if(r.filing_required)h+='<div class="card warn">⚠ 贈与税が0円でも、翌年2/1〜3/15の期限内申告が必要です（無申告だと特例が使えません）。</div>';
  h+='<table><tr><th>両者を…</th><th>贈与税</th><th>相続加算</th></tr><tr><td>暦年課税</td><td>'+fmt(c.calendar.total_gift_tax)+'</td><td>'+fmt(c.calendar.inheritance_addback_total)+'</td></tr><tr><td>相続時精算課税</td><td>'+fmt(c.seisan.total_gift_tax)+'</td><td>'+fmt(c.seisan.inheritance_addback_total)+'</td></tr></table>';
  h+='<p class="note">贈与税のみの比較では「'+(c.better==='calendar'?'暦年課税':'相続時精算課税')+'」が有利（差 '+fmt(Math.abs(c.taxDiff))+'）。精算課税は選択後に暦年へ戻せず、加算額は将来の相続税計算に含まれます。</p>';
  r.seisan.forEach(function(s){h+='<p class="note">精算課税 贈与者'+s.donor+'：基礎控除按分 '+fmt(s.basicDeduction)+'／特別控除使用 '+fmt(s.specialUsed)+'／繰越 '+fmt(s.specialCarry)+'／税額 '+fmt(s.tax)+'</p>'});
  $('out').innerHTML=h;
}
function init(){toForm(load()||D);document.getElementById('f').addEventListener('input',render);document.getElementById('f').addEventListener('change',render);
  $('reset').addEventListener('click',function(){toForm(D);render()});render()}
init();
})();
