const $=id=>document.getElementById(id),fmt=v=>(v/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}),money=v=>'¥'+fmt(v),methods=['等额本金','等额本息'],views=['月供对比','公积金余额','剩余本金','现金还贷'],periods=['按月','按年'],defaults={h:450000,p:300000,y:20,r:2.6,b:100000,d:3700,w:0,k:6}
let preset=1,j=0,v=0,a=0,x,plans,t,rows,valid=false
for(let [id,label,unit='元'] of [['h','房屋总价'],['p','贷款金额'],['y','贷款年限','年'],['r','贷款年利率','%'],['b','账户余额'],['d','每月缴存'],['w','首付提取'],['k','开通门槛','倍']]){
 $(('hpyr'.includes(id)?'loan':'fund')).insertAdjacentHTML('beforeend','<label>'+label+'<span class="field"><input id="'+id+'" type="number" min="0" step="'+(id==='y'?1:id==='r'?'any':'.01')+'">'+unit+'</span></label>')
}
function tabButton(id,label,i,index,change){
 const button=document.createElement('button')
 button.type='button'
 button.textContent=label
 button.setAttribute('aria-pressed',i===index)
 button.onclick=()=>{
   change(i)
   render()
   $(id).querySelectorAll('button')[i].focus({preventScroll:true})
 }
 return button
}
function tabs(id,labels,index,change){
 $(id).replaceChildren(...labels.map((label,i)=>tabButton(id,label,i,index,change)))
}
function selectMethod(i){j=i}
const stat=(s,n)=>'<div class="stat">'+s+'<b>'+n+'</b></div>',line=(s,n)=>'<div class="row">'+s+'<strong>'+n+'</strong></div>',bar=f=>'<div class="bar"><div style="width:'+100*f+'%"></div></div>',grid=items=>'<div class="grid">'+items.map(([s,n])=>stat(s,n)).join('')+'</div>',table=(h,body)=>'<table><thead><tr>'+h.map(z=>'<th>'+z+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>',when=z=>z.start?'第 '+z.start+' 月':'期限内未达标'
function reset(){for(let id in defaults)$(id).value=defaults[id];$('auto').checked=true;$('keep').checked=true;preset=1;resetPrepayments();j=v=a=0;render()}
$('reset').onclick=reset
document.querySelector('aside').oninput=e=>{let id=e.target.id;if(id==='w'||id==='draw')preset=null;if(id==='years')$('y').value=e.target.value;if(id==='draw')$('w').value=e.target.value;if(id==='r')$('auto').checked=false;if($('auto').checked)$('r').value=+$('y').value<=5?2.1:2.6;render()}
const shortcuts=document.querySelectorAll('[data-q]')
shortcuts.forEach(b=>b.onclick=()=>{preset=Number(b.dataset.q);render()})
function render(){
 x=Object.fromEntries(Object.keys(defaults).map(k=>[k,$(k).valueAsNumber]));x.keep=$('keep').checked
 shortcuts.forEach(b=>b.setAttribute('aria-pressed',preset===Number(b.dataset.q)))
 if(preset!==null)$('w').value=x.w=0
 $('years').value=x.y
 let err=Object.keys(defaults).some(k=>!Number.isFinite(x[k])||!$(k).validity.valid||x[k]>1e9)?'请填写有效非负数，金额和倍数最多两位小数，年限为整数。':x.y<1||x.y>30?'贷款年限请填 1 至 30 年。':x.r>100||x.k>1000?'利率不能超过 100%，门槛不能超过 1000 倍。':x.p<=0||x.p>x.h?'贷款须大于零且不超过房价。':Math.round(x.w*100)>Math.min(Math.round(x.b*100),Math.round((x.h-x.p)*100))?'提取额超过余额或首付，请调低或选择最大提取。':''
 $('error').textContent=err;valid=!err;for(let id of ['results','detail','allocation'])$(id).hidden=!valid;if(err)return
 const maxDraw=Math.min(roundCent(x.b*100),roundCent((x.h-x.p)*100))
 if(preset!==null){
   const cents=preset===1?simulate(x,j===0).limit:preset===2?maxDraw:0
   x.w=cents/100
   $('w').value=x.w.toFixed(2)
 }
 $('draw').max=maxDraw/100
 $('draw').value=x.w
 const prepayments=readPrepayments(),policy={basis:'first',reopen:false}
 const baseline=[true,false].map(equalPrincipal=>simulate(x,equalPrincipal))
 plans=prepayments.length?[true,false].map(equalPrincipal=>simulate(x,equalPrincipal,prepayments,policy)):baseline
 t=plans[j];let down=Math.round((x.h-x.p)*100),cash=down-Math.round(x.w*100),left=Math.round((x.b-x.w)*100),total=Math.round(x.p*100)+t.interest,f=t.rows[0],diff=plans[1].interest-plans[0].interest
 tabs('methods',methods,j,selectMethod);tabs('views',views,v,i=>v=i);tabs('periods',periods,a,i=>a=i)
 $('allocation').innerHTML=line('首付合计 · '+(down/x.h).toFixed(2)+'%',money(down))+line('现金首付',money(cash))+bar(x.b?x.w/x.b:1)+line('提取用于首付',money(x.w*100))+line('提取后留存',money(left))+line('开通门槛',money(t.gate))+line('预留门槛后最多可提',x.b*100+.001<t.gate?'余额不足':money(t.limit))+'<div class="note">'+(left>=t.gate?'提取后已达门槛':'尚差 '+money(t.gate-left))+' · '+(t.start?'预计第 '+t.start+' 月开通':'期限内未达标')+'</div>'
 $('summary').innerHTML='<div class="lead"><div class="stat">首月月供（元）</div><div class="big">'+fmt(t.first)+'</div><span>原计划 '+x.y+' 年 · '+t.rows.length+' 期结清 · 年利率 '+x.r+'%</span></div>'+grid([['末月常规月供',money(t.last)],['贷款总利息',money(t.interest)],['累计还款（含提前还本）',money(total)]])
 $('insight').textContent='等额本金首月比等额本息'+(plans[0].first>=plans[1].first?'多':'少')+'还 '+money(Math.abs(plans[1].first-plans[0].first))+'，按各自执行的还款计划，全程'+(diff>=0?'少':'多')+'付利息 '+money(Math.abs(diff))+'。'
 const compareRows=[['首月月供',z=>z.first],['末月常规月供',z=>z.last],['首月本金',z=>z.rows[0].p],['首月利息',z=>z.rows[0].i],['总利息',z=>z.interest],['累计还款',z=>z.interest+x.p*100],['开通门槛',z=>z.gate],['预计开通',when],['全程现金还贷',z=>z.cash]]
 if(prepayments.length)compareRows.push(['公积金提前还本',z=>z.extraFund],['现金提前还本',z=>z.extraCash],['提前还本节省利息',(z,i)=>baseline[i].interest-z.interest])
 $('compare').innerHTML=table(['项目',...methods],compareRows.map(([s,fn])=>'<tr><th scope="row">'+s+'</th>'+plans.map((z,i)=>'<td class="'+(i===j?'sel':'')+'">'+(fn===when?fn(z):money(fn(z,i)))+'</td>').join('')+'</tr>').join(''))+bar(1-t.interest/total)+line(methods[j]+' · 本金 '+(100-100*t.interest/total).toFixed(2)+'%','利息 '+(100*t.interest/total).toFixed(2)+'%')
 const headers=$('compare').querySelectorAll('thead th')
 methods.forEach((label,i)=>headers[i+1].replaceChildren(tabButton('compare',label,i,j,selectMethod)))
 const firstYear=annual(t.rows)[0]
 $('flow').innerHTML=grid([['首月缴存减月供',money(f.d-f.pay)],['月供超过缴存',t.count+' 个月'],['累计缴存缺口',money(t.gap)],['预计开通',when(t)],['待开通期间现金月供',money(t.wait)],['第一年现金还贷',money(firstYear.c+firstYear.ec)],['全程现金月供',money(t.scheduledCash)],['现金提前还本',money(t.extraCash)],['全程公积金还贷',money(t.used)],['公积金提前还本',money(t.extraFund)],['结清时公积金余额',money(t.balance)],['现金首付',money(cash)]])+'<div class="note">现金总支出（首付及还贷）　<strong>'+money(cash+t.cash)+'</strong></div>'
 renderPrepayments(t,baseline[j])
 rows=a?annual(t.rows):t.rows;$('caption').textContent=methods[j]+' · 共 '+rows.length+(a?' 年':' 期')+' · 单位为元';$('schedule').innerHTML=table([a?'年度':'月份',...heads],rows.map(r=>'<tr><td>'+r.m+'</td>'+keys.map(k=>'<td>'+fmt(r[k])+'</td>').join('')+'</tr>').join(''));$('notice').textContent='';draw()
}
function data(){return csv(rows,a?'年度':'月份',methods[j])}
$('export').onclick=()=>{let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',data()],{type:'text/csv;charset=utf-8'}));link.download=methods[j]+'-'+periods[a]+'还款明细.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(data());$('notice').textContent='已复制全部 '+rows.length+' 行明细'}catch{let el=document.createElement('textarea');el.value=data();$('notice').replaceChildren('请全选并复制下方明细',el);el.select()}}
let cursor=0
function draw(){
 if(!valid)return
 let colors=['#078877','#e18039','#78899e'],key=['pay','balance','debt','cashTotal'][v],series=plans.map(z=>z.rows.map(r=>r[key])),labels=[...methods]
 if(v<2){series.push(t.rows.map(row=>v?row.threshold:Math.round(x.d*100)));labels.push(v?methods[j]+'开通门槛':'月缴存额')}
 $('legend').innerHTML=labels.map((s,i)=>'<span><i style="border-color:'+colors[i]+';border-top-style:'+(i===2?'dashed':'solid')+'"></i>'+s+'</span>').join('')
 let w=Math.max(260,$('plot').clientWidth),h=244,L=65,R=w-14,N=Math.max(...plans.map(z=>z.rows.length)),all=series.flat(),lo=v?0:Math.min(...all)/100,hi=Math.max(...all)/100,span=Math.max(1,hi-lo,hi*.04),step=10**Math.floor(Math.log10(span/4));step*=[1,2,2.5,5,10].find(n=>n*step>=span/4);let min=Math.max(0,Math.floor((lo-span*.06)/step)*step),max=Math.ceil((hi+span*.06)/step)*step,X=i=>L+(R-L)*i/Math.max(1,N-1),Y=b=>205-177*(b-min)/(max-min),svg='<text x="3" y="15">元</text>'
 for(let b=min;b<=max+step*.01;b+=step){let y=Y(b);svg+='<path d="M'+L+' '+y+'H'+R+'" stroke="#dbe5e7" stroke-dasharray="4 4"/><text text-anchor="end" x="'+(L-8)+'" y="'+(y+4)+'">'+(b>=10000?+(b/10000).toFixed(3)+'万':+b.toFixed(2))+'</text>'}
 const tickCount=w<450?4:6
 const ticks=Array.from({length:tickCount},(_,i)=>1+Math.round((N-1)*i/(tickCount-1)))
 for(let m of new Set(ticks))svg+='<text x="'+X(m-1)+'" y="232" text-anchor="'+(m===1?'start':m===N?'end':'middle')+'">'+m+'月</text>'
 series.forEach((s,i)=>{svg+=s.length===1?'<circle cx="'+X(0)+'" cy="'+Y(s[0]/100)+'" r="4" fill="'+colors[i]+'"/>':'<polyline fill="none" stroke="'+colors[i]+'" stroke-width="'+(i===2?2:3)+'" stroke-linejoin="round" '+(i===2?'stroke-dasharray="6 5"':'')+' points="'+s.map((b,k)=>X(k)+','+Y(b/100)).join(' ')+'"/>'})
 $('graph').innerHTML='<svg viewBox="0 0 '+w+' '+h+'" font-size="13" fill="#607580">'+svg+'<path id="guide" stroke="#75898e" stroke-dasharray="3 3"/></svg>'
 let plot=$('plot'),tip=$('tip');tip.hidden=true;cursor=0
 function show(i){cursor=Math.max(0,Math.min(N-1,i));tip.hidden=false;tip.innerHTML='第 '+(cursor+1)+' 月<br>'+series.map((s,k)=>labels[k]+'　'+(cursor>=s.length?'已结清':money(s[cursor]))).join('<br>');tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,X(cursor)>w/2?X(cursor)-tip.offsetWidth-8:X(cursor)+8))+'px';$('guide').setAttribute('d','M'+X(cursor)+' 22V205')}
 plot.onpointermove=plot.onpointerdown=e=>show(Math.round((e.clientX-plot.getBoundingClientRect().left-L)/(R-L)*(N-1)));plot.onpointerleave=plot.onblur=()=>{tip.hidden=true;$('guide').removeAttribute('d')};plot.onfocus=()=>show(cursor);plot.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(cursor+(e.key==='ArrowLeft'?-1:1))}else if(e.key==='Escape')plot.onblur()}
}
window.addEventListener('resize',draw)

let prepaymentId = 0

function resetPrepayments() {
  $('prepayment-inputs').replaceChildren()
}

function addPrepayment() {
  const entry = document.createElement('fieldset')
  entry.className = 'prepayment-entry'
  const id = ++prepaymentId
  entry.innerHTML = '<legend>提前还款计划 · 资金来源　公积金＋现金</legend>'
    + '<label>第几个月<input class="prepay-month" aria-label="第 '+id+' 笔提前还款月份" type="number" min="1" step="1" value="12"></label>'
    + '<div class="prepayment-amounts">'
    + '<div class="fund-amount"><label><input class="use-fund" type="checkbox" checked> 使用公积金（自动）</label><output aria-label="第 '+id+' 笔可用公积金">—</output></div>'
    + '<label class="cash-amount">现金还本（元）<input class="prepay-amount" aria-label="第 '+id+' 笔现金还本金额" type="number" min="0" step=".01" placeholder="不使用则填 0"></label></div>'
    + '<button type="button" aria-label="删除第 '+id+' 笔提前还款">删除</button>'
  entry.querySelector('button').onclick = () => { entry.remove(); render(); $('add-prepayment').focus() }
  $('prepayment-inputs').append(entry)
  render()
  entry.querySelector('.prepay-month').focus()
}

function readPrepayments() {
  return [...document.querySelectorAll('.prepayment-entry')].map(entry => {
    const month = entry.querySelector('.prepay-month')
    const amount = entry.querySelector('.prepay-amount')
    const useFund = entry.querySelector('.use-fund').checked
    const cashRequired = amount.value !== '' || amount.validity.badInput
    const source = !useFund ? 'cash' : amount.valueAsNumber > 0 ? 'mixed' : 'fund'
    amount.min = useFund ? '0' : '.01'
    month.max = x.y * 12 - 1
    return {
      source,
      month: month.validity.valid ? month.valueAsNumber : NaN,
      cashCents: cashRequired ? (amount.validity.valid ? roundCent(amount.valueAsNumber * 100) : NaN) : 0,
    }
  })
}

function renderPrepayments(plan, baseline) {
  if (!plan.events.length) {
    $('prepayment-results').textContent = ''
    return
  }
  const outputs = document.querySelectorAll('.fund-amount output')
  const eventCards = plan.events.map((event, index) => {
    const { month, applied, reason, thresholds, reserve, before, after, balanceBefore, balanceAfter, fundCents, cashCents } = event
    outputs[index].textContent = Number.isFinite(fundCents) ? money(fundCents) : '—'

    const label = '第 '+(index+1)+' 笔 · 公积金＋现金'
      +(Number.isFinite(month) ? ' · 第 '+month+' 月' : '')
    const status = applied ? (event.remainingPrincipal === 0 ? '已计入测算，本笔结清贷款' : '已计入测算') : reason
    let values = ''
    if (thresholds) {
      values = grid([
        ['公积金提前还本',money(fundCents)],
        ['现金提前还本',money(cashCents)],
        ['本笔合计',money(fundCents+cashCents)],
        ['还前 → 还后月供',money(before)+' → '+money(after)],
        ['办理前公积金余额',money(balanceBefore)],
        [applied?'办理后公积金余额':'试算还后公积金余额',money(balanceAfter)],
      ])+'<p class="muted">本笔还后公积金余额须高于 '+money(reserve)+'。</p>'
    }
    if (applied) {
      values += '<div class="remaining">'+grid([
        ['剩余本金',money(event.remainingPrincipal)],
        ['预计剩余利息',money(event.remainingInterest)],
        ['还后剩余本息合计',money(event.remainingPrincipal + event.remainingInterest)],
      ])+'</div>'
    }
    return '<div class="prepayment-result"><h3>'+label+'</h3>'+values
      +'<p class="'+(applied?'applied':'blocked')+'">'+status+'</p></div>'
  }).join('')
  const applied = plan.events.filter(event => event.applied).length
  $('prepayment-results').innerHTML = '<div class="note">'+methods[j]+' · 已计入 '+applied+' / '+plan.events.length+' 笔 · 较无提前还款节省利息 <strong>'
    +money(baseline.interest-plan.interest)+'</strong></div><p class="muted">剩余本息按当前计划计算，已考虑后续生效的提前还款。</p>'+eventCards
}

$('add-prepayment').onclick = addPrepayment
$('prepayment').addEventListener('input', render)
reset()
