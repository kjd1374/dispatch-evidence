import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeAudit,readRegister} from '../engine.mjs'

const read = p => readFileSync(new URL('../'+p,import.meta.url))
const json = p => JSON.parse(read(p))
const input = readRegister(String(read('cards/01-register.md')))
const audit = makeAudit(input)
const worlds = audit.remaining()
const scenarios = worlds.map(w=>audit.names(w))
const disputed = [{id:'S08',accepted:true}]
const sha = data => createHash('sha256').update(data).digest('hex')

// Independent oracle. Choose row subsets recursively without any bit masks,
// then accept assignments that satisfy the four column equations.
function reference(d) {
  function choose(xs,n) {
    if (n===0) return [[]]
    if (xs.length<n) return []
    return [...choose(xs.slice(1),n-1).map(s=>[xs[0],...s]), ...choose(xs.slice(1),n)]
  }
  const candidates = d.grid.reduce((acc,row,i) => acc.flatMap(a =>
    choose(row.filter(Boolean),d.waves[i]).map(s=>[...a,...s])),[[]])
  return candidates.filter(ws=>d.docks.every((n,j)=>d.grid.filter(row=>ws.includes(row[j])).length===n)).map(xs=>xs.join(' ')).sort()
}
test('The wave and dock counts admit exactly six ledgers by two independent enumerators',()=>{
  assert.equal(audit.ids.length,13)
  assert.equal(worlds.length,6)
  assert.deepEqual(scenarios.map(l=>l.join(' ')).sort(),reference(input))
  for (const ledger of scenarios) assert.equal(ledger.length,6)
})
test('Cross-check 32 altered sets of margins with the independent row oracle',()=>{
  for (const field of ['docks','waves']) for (let i=0;i<4;i++) for (const delta of [-2,-1,1,2]) {
    const d=structuredClone(input)
    d[field][i]=Math.max(0,Math.min(4,d[field][i]+delta))
    const a=makeAudit(d)
    assert.deepEqual(a.remaining().map(w=>a.names(w).join(' ')).sort(),reference(d))
  }
})
test('Frozen, moving, and contradictory are separate decisions over the same register',()=>{
  const settled=audit.summarize(worlds,'frozen')
  const moving=audit.summarize(worlds,'moving')
  const blocked=audit.summarize(audit.remaining(disputed),'frozen')
  assert.deepEqual(settled.candidate,['S08'])
  assert.deepEqual(settled.skip,['S07','S09','S13'])
  assert.equal(settled.ambiguous.length,9)
  assert.deepEqual(settled.absent,moving.absent)
  assert.deepEqual(moving.candidate,[])
  assert.equal(moving.hold.length,10)
  assert.equal(blocked.consistent,false)
  assert.deepEqual(blocked.hold,audit.ids)
  assert.deepEqual(blocked.skip,[])
  assert.deepEqual(blocked.candidate,[])
  assert.equal(audit.strategy([]),null)
})
test('Each undecidable slip has checkable opposite witnesses. Every forced slip lacks them',()=>{
  for (const id of audit.ids) {
    const pair=audit.witness(worlds,id)
    const appearances=scenarios.filter(xs=>xs.includes(id)).length
    if (appearances===0 || appearances===6) {assert.equal(pair,null);continue}
    assert.equal(appearances,2)
    for (const [side,ws] of Object.entries(pair)) {
      assert.equal(ws.includes(id),side==='yes')
      assert.ok(reference(input).includes(ws.join(' ')))
    }
  }
})
test('Both named counterexamples in card 05 have the advertised opposite S01 outcomes',()=>{
  const ledgerLines=String(read('cards/05-witnesses.md')).split('\n').filter(t=>t.startsWith('- W'))
  assert.equal(ledgerLines.length,2)
  ledgerLines.forEach((l,i)=>{
    const ledger=l.match(/S\d\d/g)
    assert.ok(reference(input).includes(ledger.join(' ')))
    assert.equal(ledger.includes('S01'),i===0)
  })
})
test('All six adaptive paths identify exactly one ledger in two or three questions',()=>{
  const tree=audit.strategy(worlds)
  assert.equal(tree.depth,Math.ceil(Math.log2(worlds.length)))
  assert.deepEqual([tree.id,tree.yes.id,tree.no.id,tree.no.yes.id,tree.no.no.id],['S01','S05','S02','S04','S04'])
  const lengths=[]
  for (const actual of scenarios) {
    let branch=tree
    const answers=[]
    while (branch.id) {
      const {id}=branch
      assert.ok(audit.summarize(audit.remaining(answers),'frozen').ambiguous.includes(id))
      const accepted=actual.includes(id)
      answers.push({id,accepted})
      branch=accepted?branch.yes:branch.no
    }
    assert.deepEqual(branch.accepted,actual)
    const selected=audit.remaining(answers)
    assert.equal(selected.length,1)
    assert.equal(audit.summarize(selected,'frozen').candidate.length,7)
    assert.equal(audit.summarize(selected,'moving').candidate.length,0)
    lengths.push(answers.length)
  }
  assert.deepEqual(lengths.sort(),[2,2,3,3,3,3])
})
test('All 286 fixed triples fail. The selected quartet succeeds',()=>{
  const distinguishes=qs=>new Set(scenarios.map(s=>qs.map(q=>s.includes(q)).join(' '))).size===6
  let triples=0
  for (const a of audit.ids) for (const b of audit.ids) for (const c of audit.ids) {
    if (a<b && b<c) {triples++;assert.ok(!distinguishes([a,b,c]))}
  }
  assert.equal(triples,286)
  const chosen=audit.fixed(worlds)
  assert.ok(distinguishes(chosen))
  assert.deepEqual(chosen,['S01','S02','S04','S05'])
})
test('The S08 contradiction has a three-fact core. Dropping any member restores feasibility',()=>{
  const core=audit.explainConflict(disputed)
  assert.deepEqual(core.map(f=>f.label),['Wave C','Dock 4','S08'])
  assert.equal(audit.enumerate(core).length,0)
  for (const omitted of core) assert.ok(audit.enumerate(core.filter(f=>f!==omitted)).length)
  const facts=audit.factsFor(disputed)
  for (let i=0;i<facts.length;i++) for (let j=0;j<i;j++) assert.ok(audit.enumerate([facts[i],facts[j]]).length)
  assert.deepEqual(audit.explainConflict([]),[])
})
test('Changing a single submission cell can remove the one safe resend',()=>{
  const edit=structuredClone(input)
  edit.grid[0][3]='S14'
  const a=makeAudit(edit)
  assert.deepEqual(a.remaining().map(w=>a.names(w).join(' ')).sort(),reference(edit))
  assert.ok(a.witness(a.remaining(),'S08'))
  assert.deepEqual(a.summarize(a.remaining(),'frozen').candidate,[])
})
test('Check all possible single-slip answers against direct filtering',()=>{
  for (const id of audit.ids) for (const accepted of [true,false]) {
    const subset=audit.remaining([{id,accepted}])
    assert.deepEqual(subset.map(w=>audit.names(w)),scenarios.filter(xs=>xs.includes(id)===accepted))
    assert.equal(audit.summarize(subset,'moving').candidate.length,0)
  }
})
test('Invalid IDs, data shapes, counts and ambiguous queue state fail closed',()=>{
  for (const id of ['S01','S2','',17]) {
    const bad=structuredClone(input)
    bad.grid[0][1]=id
    assert.throws(()=>makeAudit(bad))
  }
  assert.throws(()=>readRegister('No block'))
  assert.throws(()=>makeAudit({...input,grid:[]}))
  assert.throws(()=>makeAudit({...input,waves:[-1,0,0,0]}))
  assert.throws(()=>audit.remaining([{id:'S14',accepted:true}]))
  assert.throws(()=>audit.remaining([{id:'S02',accepted:'yes'}]))
  assert.throws(()=>audit.summarize(worlds,'pending'))
})
test('Every published input has exactly one receipt, one citation and its own object ID',()=>{
  const index=json('proof/index.json')
  const pin=json('proof/pin.json')
  const image=read('proof/dispatch.v5')
  assert.equal(image.length,pin.bytes)
  assert.equal(sha(image),pin.sha256)
  assert.equal(pin.chunks,index.length)
  assert.equal(new Set(index.map(r=>r.objectId)).size,8)
  assert.deepEqual(index.map(r=>r.name+'.md'),readdirSync(new URL('../cards/',import.meta.url)).sort())
  for (const row of index) {
    const card=read('cards/'+row.name+'.md')
    assert.equal(sha(card),row.sourceSha256)
    const base='proof/'+row.name
    const bytes=read(base+'.receipt.json')
    const bundle=JSON.parse(bytes)
    const cite=json(base+'.cite.json'), verified=json(base+'.verify.json')
    assert.equal(cite.bundleSha256,'sha256-'+sha(bytes))
    assert.equal(cite.bundleSha256,row.bundleSha256)
    assert.equal(verified.ok,true)
    assert.equal(verified.integrity,'record-and-replay')
    assert.equal(bundle.receipt.returned[0].objectId,row.objectId)
    assert.equal(bundle.receipt.query,row.query)
    assert.equal(bundle.receipt.receiptId,row.receiptId)
    assert.equal(verified.receiptId,row.receiptId)
    assert.deepEqual(cite.pack,{byteSha256:pin.sha256,stateRoot:pin.stateRoot})
    assert.doesNotMatch(String(bytes),/\/Users\/|\/home\/|[A-Z]:\\\\Users\\\\/)
  }
})
