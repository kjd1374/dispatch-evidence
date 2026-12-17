const $ = id => document.getElementById(id)
const set = (id,value) => {$(id).textContent=value}
const node = (tag,value,style) => {
  const e=document.createElement(tag)
  if(value!==null)e.textContent=value
  if(style)e.className=style
  return e
}
const data=sample.input, a=makeAudit(data), disputed=[{id:'S08',accepted:true}]
const original=a.remaining(), fixedSet=a.fixed(original)
let ko=location.hash==='#ko', mode='frozen', selected='S08', answers=[], ask=null
const tr=(en,kr)=>ko?kr:en
const labels=()=>({
  pass:['✓',tr('Accepted','접수 확정')],retry:['↻',tr('Resend candidate','재발주 후보')],
  wait:['?',tr('Hold','보류')],warn:['!',tr('Conflict','증거 충돌')]
})
const modeLabels=()=>({
  frozen:tr('Frozen queue','접수 정지'),moving:tr('Still in flight','처리 중'),
  conflict:tr('Conflicting note','모순된 메모')
})
const sentence=()=>({
  frozen:tr('The supplier paused the queue. No pending writes, retries or cancellations. Which line can go on the resend list right now?',
            '공급처가 접수를 일시 정지했습니다. 처리 중인 요청이나 재시도, 취소 건이 없습니다. 지금 재발주할 수 있는 행은 무엇일까요?'),
  moving:tr('The counts are accurate at 14:05. A delayed write could still arrive at 14:06. Does a missing slip justify another submission?',
            '14시 5분 기준 집계는 정확합니다. 14시 6분에 지연된 요청이 접수될 수 있어요. 앞서 빠졌던 번호를 재전송해도 될까요?'),
  conflict:tr('A clerk says S08 had already been accepted by 14:05. Can that note and both sets of counts all be right?',
            '담당자는 14시 5분까지 S08도 접수됐다고 말합니다. 이 메모와 두 집계가 모두 맞을 수 있을까요?')
})
function header(){
  document.documentElement.lang=ko?'ko':'en'
  set('lang',tr('한국어','English'))
  $('lang').lang=ko?'en':'ko'
  set('reset',tr('Reset','초기화'))
  set('intro',tr('Order desk   /   Lost acknowledgement','발주 업무 실습    /    사라진 접수 응답'))
  set('heading',tr('Which slips can we resend?','다시 보내도 되는 발주서는?'))
  document.title=$('heading').textContent+' · Dispatch K7'
  set('question',tr('13 slips sent. 6 accepted. All we have are the counts by packing wave and loading dock.',
                    '발주서 13건을 보냈고 6건이 접수됐습니다. 접수 응답이 끊겨 포장조별, 출고대별 합계만 남았습니다.'))
  set('stamp',tr('Cutoff','집계 시각'))
  $('modes').setAttribute('aria-label',tr('Scenario','상황 선택'))
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
    b.textContent=modeLabels()[b.dataset.mode]
  }
  set('story',sentence()[mode])
  set('gridtitle',tr('Dispatch register','발주 내역'))
  set('instructions',tr('Select a slip to inspect the evidence. Striped spaces had no slip.','번호를 눌러 근거를 보세요. 빗금 칸에는 발주가 없습니다.'))
  set('undo',tr('Undo','한 단계 뒤로'))
  set('notice',tr('Synthetic case · Works offline · No orders are sent','가상 사례 · 오프라인 실행 · 실제 발주서는 전송하지 않습니다'))
  set('sourceLabel',tr('Read the sources and receipt records','근거 자료와 조회 기록 보기'))
  set('limits',tr('These are saved outputs. The CLI verifies the lookup and its image, not the truth of a supplier report. The small solver above checks the arithmetic independently. To recheck the evidence, run npm run proof in the repository after installing the pinned dependencies.',
                   '아래는 저장된 검증 결과입니다. 조회 기록으로 확인하는 범위는 사용한 자료와 검색 결과까지입니다. 공급처의 보고가 사실인지는 따로 판단해야 합니다. 위 표의 수량은 별도로 계산했습니다. 저장소에서 지정 버전을 설치한 뒤 npm run proof로 조회 기록을 재검증할 수 있습니다.'))
}
function evidence(){
  const row=sample.cards[Number($('sources').value)||0]
  set('record',row.content)
  set('receipt',row.query+'\n\n'+JSON.stringify(row.verification,null,2)+'\n\n'+JSON.stringify(row.citation,null,2))
}
function showGrid(ws,summary){
  const {grid,docks,waves}=data
  const status=id=>!summary.consistent?'warn':summary.candidate.includes(id)?'retry':summary.skip.includes(id)?'pass':'wait'
  set('worlds',tr(ws.length+(ws.length===1?' possible ledger':' possible ledgers'),'가능한 내역 '+ws.length+'개'))
  const table=$('matrix'), head=node('thead'), top=node('tr'),body=node('tbody'),foot=node('tfoot')
  const headCell=(v,scope='col')=>{const h=node('th',v);h.scope=scope;return h}
  top.append(headCell(tr('Wave','조')))
  docks.forEach((_,i)=>top.append(headCell(tr('Dock '+(i+1),(i+1)+'번대'))))
  top.append(headCell(tr('Total','합계')))
  head.append(top)
  const legend=labels()
  for(const [index,line] of grid.entries()){
    const r=node('tr')
    r.append(headCell('ABCD'[index],'row'))
    for(const id of line){
      const c=node('td')
      if (id===null) {
        c.className='none'
        c.setAttribute('aria-label',tr('No slip','발주 없음'))
      } else {
        const kind=status(id),btn=node('button',null,kind)
        const icon=node('span',legend[kind][0],'icon')
        icon.setAttribute('aria-hidden','true')
        btn.append(icon,node('span',id))
        btn.dataset.slip=id
        btn.setAttribute('aria-pressed',String(id===selected))
        btn.setAttribute('aria-label',id+' · '+legend[kind][1])
        btn.onclick=()=>{
          selected=id
          table.querySelectorAll('[data-slip]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
          inspect(ws,summary)
        }
        c.append(btn)
      }
      r.append(c)
    }
    r.append(node('td',waves[index],'sum'))
    body.append(r)
  }
  const r=node('tr')
  r.append(headCell(tr('Total','합계'),'row'))
  docks.forEach(n=>r.append(node('td',n)))
  r.append(node('td',docks.reduce((x,y)=>x+y,0)))
  foot.append(r)
  table.replaceChildren(head,body,foot)
  table.setAttribute('aria-label',tr('Accepted totals by wave and dock','포장조와 출고대별 접수 합계'))
  $('legend').replaceChildren()
  const types=summary.consistent?(mode==='moving'?['pass','wait']:['pass','retry','wait']):['warn']
  types.forEach(key=>{
    const l=node('li')
    l.append(node('i',legend[key][0],key),legend[key][1])
    $('legend').append(l)
  })
  inspect(ws,summary)
}
function inspect(ws,summary) {
  const look=$('look')
  if (!summary.consistent) {
    look.replaceChildren(node('strong',tr('No ledger satisfies all three facts','세 가지가 동시에 맞을 수 없습니다')))
    const facts=a.explainConflict(disputed)
    look.append(node('p',facts.map(x=>(ko?({'Wave C':'C조','Dock 4':'4번대'}[x.label]||x.label):x.label)+' = '+x.count).join('  ·  ')))
    look.append(node('p',tr('Drop any one of these facts and the other two can coexist. This does not identify the faulty report.',
      '세 근거 중 하나만 빼면 나머지 둘은 함께 성립합니다. 어느 근거가 잘못됐는지는 알 수 없습니다.')))
    return
  }
  const pair=a.witness(ws,selected)
  const count=ws.filter(m=>m&a.bit(selected)).length
  look.replaceChildren(node('strong',selected+' · '+tr('accepted in '+count+' of '+ws.length+' ledgers',ws.length+'가지 중 '+count+'가지에서 접수')))
  if (pair) {
    look.append(node('p',tr('Both of these ledgers fit the same evidence. Each lists accepted slips.','아래 두 내역은 현재 근거에 모두 부합합니다. 접수된 번호만 표시합니다.')))
    for (const [title,ids] of [[tr('With '+selected,selected+' 포함'),pair.yes],[tr('Without it',selected+' 제외'),pair.no]]){
      const p=node('div',null,'example')
      p.append(node('b',title),node('code',ids.join(' ')))
      look.append(p)
    }
  } else {
    const s=selected==='S08'?tr('S09 fills the only accepted place in wave C. S08 was absent at the cutoff.',
         'C조 접수 한 자리는 S09로 채워집니다. 집계 시각에 S08은 빠져 있었습니다.'):
      summary.skip.includes(selected)?tr('Every remaining reconstruction includes this slip. Skip it.',
         '남은 모든 경우의 접수 내역에 이 번호가 있습니다. 다시 보내지 마세요.'):
        tr('No remaining reconstruction includes this slip at 14:05.','남은 모든 경우에서 14시 5분 현재 이 번호가 빠져 있습니다.')
    look.append(node('p',s))
    if(mode==='moving'&&!count)look.append(node('p',tr('A delayed write could still accept it.','지연된 요청이 아직 접수될 수 있습니다.')))
  }
}
function result(ws,s){
  const panel=$('result'), n=s.candidate.length
  const title=mode==='conflict'?tr('Stop this batch','전체 보류'):mode==='moving'?tr('Hold all retries','재전송 보류'):
    n===1?tr('S08 only','S08 한 건'):tr(n+' candidates','후보 '+n+'건')
  const copy=mode==='conflict'?tr('Dock 4 requires S09. Wave C has room for just one, so the report that S08 was accepted cannot also be right. Ask for a corrected tally.',
    '4번대 집계에는 S09가 들어가야 합니다. C조는 단 한 건만 접수됐으니 S08도 접수됐다는 기록과 충돌합니다. 집계를 다시 확인하세요.'):
    mode==='moving'?tr('S08 was absent at 14:05. A late write could make a resend at 14:06 a duplicate. Confirm the queue is settled and check a fresh tally first.',
    '14시 5분에는 S08이 누락됐지만 늦게 접수될 수 있습니다. 처리가 끝났는지 확인한 뒤 최신 집계를 받으세요.'):
    n===1?tr('Dock 4 accepted all three of its slips. One is S09, which fills wave C. That leaves no place for S08 in the accepted set.',
    '4번 출고대는 세 건을 모두 접수했습니다. 그중 S09가 C조의 유일한 접수 건입니다. 따라서 S08은 접수되지 않았습니다.'):
    tr('Absent in every remaining ledger while the queue is paused.','접수가 멈춘 상태에서 남은 모든 경우에 빠져 있는 번호입니다.')+' '+s.candidate.join(' · ')
  panel.replaceChildren(node('h2',tr('Resend decision','재발주 판단')),node('h3',title),node('p',copy),
    node('p',tr(s.skip.length+' confirmed · '+n+(n===1?' candidate · ':' candidates · ')+s.hold.length+' on hold',
      '접수 확정 '+s.skip.length+'건 · 후보 '+n+'건 · 보류 '+s.hold.length+'건'),'sublabel'))
  ask=a.strategy(ws)
  const canAsk=!!ask?.id
  set('next',mode==='conflict'?tr('Check the cutoff','집계 시각 확인'):canAsk?tr('Next question','다음 질문'):tr('Ledger resolved','접수 내역 확정'))
  set('asktext',!ask?tr('Do not infer missing lines from a contradiction. Return to the frozen queue to remove the disputed note.',
    '서로 모순된 기록으로 누락을 추정하면 안 됩니다. 접수 정지 탭에서 메모를 뺀 경우를 확인하세요.'):
    canAsk?tr('Was '+ask.id+' accepted by 14:05?', '14시 5분까지 '+ask.id+' 번호가 접수됐나요?'):
    tr('Only one ledger remains at the cutoff. The live queue status still governs resends.','집계 시각의 내역이 하나로 좁혀졌습니다. 재발주 전에 현재 처리 상태를 확인하세요.'))
  $('undo').disabled=!answers.length
  document.querySelector('.reply').hidden=!canAsk
  document.querySelector('[data-choice=yes]').textContent=tr('Yes, accepted','접수됨')
  document.querySelector('[data-choice=no]').textContent=tr('No, absent','누락됨')
  const path=answers.map(x=>x.id+(x.accepted?' ✓':' ×')).join('  →  ')
  const rest=canAsk?tr('Try either answer. At most '+ask.depth+' more '+(ask.depth===1?'question':'questions')+' to identify the whole ledger.',
    '어느 답이든 눌러 보세요. 전체를 확인하려면 최대 '+ask.depth+'번 더 질문하면 됩니다.'):''
  set('path',[path,rest].filter(Boolean).join('  ·  '))
}
function render(){
  header()
  const ws=a.remaining(mode==='conflict'?disputed:answers)
  const s=a.summarize(ws,mode==='moving'?'moving':'frozen')
  showGrid(ws,s)
  result(ws,s)
  set('showall',tr('Compare the possible ledgers and question budgets','접수 내역별 비교와 필요한 질문 수'))
  const area=$('scenarios')
  area.replaceChildren(node('p',tr('Initially, three yes/no questions suffice if each answer can change the next question. Two questions have only four outcomes for six ledgers.',
    '처음 가능한 내역은 여섯 가지입니다. 답에 따라 다음 질문을 바꾸면 최대 세 번이면 됩니다. 두 번만 물어보면 답의 조합이 네 가지뿐입니다.')))
  area.append(node('p',tr('A single fixed checklist needs at least four slips. One shortest set is ', '한 번에 묻는다면 최소 네 번호가 필요합니다. 예를 들면 ')+fixedSet.join(' · ')+tr('. All 286 three-slip sets leave a tie.','입니다. 세 개씩 고르는 286가지 조합은 모두 구분하지 못합니다.')))
  area.append(node('p',tr('Remaining ledgers list accepted slips only. Counts are possibilities, not probabilities.','남은 각 내역에서 접수된 번호만 표시합니다. 경우의 수로 확률을 알 수는 없습니다.')))
  for(const m of ws){
    const line=node('div',null,'refline')
    line.append(node('b',tr('Case ','경우 ')+(original.indexOf(m)+1)),node('code',a.names(m).join('   ')))
    area.append(line)
  }
  if(!ws.length)area.append(node('strong',tr('No matching ledger.','일치하는 내역이 없습니다.')))
}
function reset(next){
  mode=next
  answers=[]
  selected='S08'
  render()
}
for (const btn of document.querySelectorAll('[data-mode]')) btn.onclick=()=>reset(btn.dataset.mode)
for (const btn of document.querySelectorAll('[data-choice]')) btn.onclick=()=>{
  if(!ask?.id)return
  selected=ask.id
  answers.push({id:ask.id,accepted:btn.dataset.choice==='yes'})
  render()
  if(!ask?.id)$('undo').focus({preventScroll:true})
}
$('undo').onclick=()=>{answers.pop();selected=answers.at(-1)?.id||'S08';render()}
$('reset').onclick=()=>reset('frozen')
$('lang').onclick=()=>{ko=!ko;render()}
set('hash',sample.pin.sha256)
set('root',sample.pin.stateRoot)
for(const [i,c] of sample.cards.entries()){
  const opt=node('option',String(i+1)+' · '+c.content.split('\n')[0].replace(/^# /,''))
  opt.value=String(i)
  $('sources').append(opt)
}
$('sources').value=ko?'7':'0'
$('sources').onchange=evidence
evidence()
render()
