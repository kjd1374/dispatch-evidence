import assert from 'node:assert/strict'
import {makeAudit,readRegister} from '../engine.mjs'
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,mkdtempSync,lstatSync} from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const join = (...xs) => path.join(root, ...xs)
const text = p => readFileSync(p,'utf8')
const json = p => JSON.parse(text(p))
const write = (file,obj) => writeFileSync(file,JSON.stringify(obj,null,2)+'\n')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const mode = process.argv[2] || 'check'
assert.ok(['check','fresh','record'].includes(mode))
const here = join('proof')
const local = join('.local')
mkdirSync(local,{recursive:true})
const dir = mkdtempSync(path.join(local,'replay-'))
const temp = (...xs) => path.join(dir,...xs)
for (const d of ['home','tmp','cards','new']) mkdirSync(temp(d))
const env = {HOME:temp('home'), USERPROFILE:temp('home'), TMPDIR:temp('tmp'), TEMP:temp('tmp'), TMP:temp('tmp'), LANG:'C'}
if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot
const flags = ['--permission','--allow-fs-read='+root,'--allow-fs-write='+dir]
const bin = cmd => join('node_modules','@knolo',cmd,'bin',cmd==='cli'?'knolo.mjs':'knolo-'+cmd+'.mjs')
const invoke = (cmd,args) => execFileSync(process.execPath,[...flags,bin(cmd),...args],{
  cwd:dir,env,encoding:'utf8',timeout:25000,stdio:['ignore','pipe','pipe']
})
const receipt = (...args) => JSON.parse(invoke('cli',['receipt',...args]))
const questions = [
  ['01-register','thirteen packing wave'],
  ['02-frozen','settled pending pause'],
  ['03-moving','blind resend delayed'],
  ['04-forced','three eligible slips'],
  ['05-witnesses','swap first two waves'],
  ['06-budget','fixed checklist questions'],
  ['07-conflict','clerk contradiction'],
  ['08-korean','"추가 발주 판단"']
]

// Stage an explicit list of eight synthetic sources. No home discovery or private roots.
assert.ok(lstatSync(join('cards')).isDirectory())
for (const [name] of questions) {
  const file = name+'.md'
  assert.ok(lstatSync(join('cards',file)).isFile())
  copyFileSync(join('cards',file),temp('cards',file))
}
const configuration = temp('box.json')
write(configuration,{
  agentId:'dispatch-reviewer', agents:['dispatch-reviewer'], autoRebuild:false,
  output:temp('box'), grokHome:temp('home'),
  scopes:{files:{roots:[temp('cards')]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}
})
invoke('box',['build','--config',configuration])
const report = JSON.parse(invoke('box',['export','--config',configuration,'--scope','files','--license','Apache-2.0','--out',temp('share')]))
assert.equal(report.ok,true)
for (const name of ['findings','overrides','confirmations']) assert.deepEqual(report[name],[])
assert.equal(report.images.length,1)
const {scope,sha256,stateRoot,bytes,chunks} = report.images[0]
assert.equal(scope,'files')
assert.equal(chunks,questions.length)
const image = temp('share','files.v5')
const pin = {sha256,stateRoot,bytes,chunks}
assert.equal(hash(readFileSync(image)),sha256)
assert.equal(readFileSync(image).length,bytes)
const config = temp('box','knolo-mcp.json')
const cfg = json(config)
assert.deepEqual(cfg.mounts.map(m => m.id),['files'])
assert.equal(cfg.mounts[0].sha256,sha256)
assert.deepEqual(readFileSync(cfg.mounts[0].path),readFileSync(image))
const fromProof = f => path.join(here,f)
const fresh = f => temp('new',f)

function checkBundle(folder,name,query,digest) {
  const bundleFile = folder(name+'.receipt.json')
  const bundle = json(bundleFile)
  const r = bundle.receipt
  assert.deepEqual(bundle.pack,{byteSha256:sha256,stateRoot})
  assert.equal(r.query,query)
  assert.equal(r.hitCount,1)
  assert.equal(r.match,'all')
  assert.equal(r.imageId,'files')
  assert.equal(r.returned.length,1)
  assert.equal(r.returned[0].objectId,digest)
  const verify = receipt('verify',bundleFile,'--pack',image)
  const cite = receipt('cite',bundleFile,'--pack',image)
  assert.equal(verify.ok,true)
  assert.equal(verify.receiptId,r.receiptId)
  assert.equal(verify.byteSha256,sha256)
  assert.equal(verify.stateRoot,stateRoot)
  assert.equal(cite.bundleSha256,'sha256-'+hash(readFileSync(bundleFile)))
  assert.deepEqual(cite.pack,bundle.pack)
  for (const [type,value] of [['verify',verify],['cite',cite]]) {
    const filename = folder(name+'.'+type+'.json')
    if (folder===fromProof) assert.deepEqual(value,json(filename))
    else write(filename,value)
  }
  return [r.receiptId,cite.bundleSha256]
}

if (mode !== 'record') {
  assert.deepEqual(pin,json(fromProof('pin.json')))
  assert.deepEqual(readFileSync(image),readFileSync(fromProof('dispatch.v5')))
  const index = json(fromProof('index.json'))
  assert.equal(index.length,questions.length)
  for (const [i,[name,query]] of questions.entries()) {
    const row = index[i]
    assert.equal(row.name,name)
    assert.equal(row.query,query)
    assert.equal(row.sourceSha256,hash(readFileSync(temp('cards',name+'.md'))))
    const [id,digest] = checkBundle(fromProof,name,query,row.objectId)
    assert.equal(row.receiptId,id)
    assert.equal(row.bundleSha256,digest)
  }
  console.log('Pinned image rebuilt byte for byte. Eight published verify and cite outputs reproduced.')
}

// One stdio server, one request at a time. No shell, HTTP host, model or stored identity.
async function session(work) {
  const child = spawn(process.execPath,[...flags,bin('mcp'),'--config',config],{
    cwd:dir,env,stdio:['pipe','pipe','pipe']
  })
  const done = once(child,'close')
  let diagnostic = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data',chunk => { diagnostic = (diagnostic+chunk).slice(-1500) })
  const timer = setTimeout(()=>child.kill(),30000)
  const reader = createInterface({input:child.stdout,crlfDelay:Infinity})
  const messages = reader[Symbol.asyncIterator]()
  let serial = 0
  function send(message) { child.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n') }
  async function call(method,params) {
    const id = ++serial
    send({id,method,params})
    for (;;) {
      const msg = await messages.next()
      if (msg.done) throw Error('MCP ended early. '+diagnostic)
      const frame = JSON.parse(msg.value)
      if (frame.id === undefined) continue
      assert.equal(frame.id,id)
      if (frame.error || frame.result?.isError) throw Error(JSON.stringify(frame.error || frame.result.content))
      return frame.result
    }
  }
  try {
    await call('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'dispatch-evidence',version:'1.0.0'}})
    send({method:'notifications/initialized'})
    await work(async (name,args) => (await call('tools/call',{name,arguments:args})).structuredContent)
  } finally {
    child.stdin.end()
    const [code,signal] = await done
    clearTimeout(timer)
    assert.equal(code,0,'MCP failed '+(signal||diagnostic))
  }
}

const index = []
await session(async tool=>{
  const status = await tool('knolo_verify',{imageId:'files'})
  assert.equal(status.results.length,1)
  assert.equal(status.results[0].valid,true)
  assert.equal(status.results[0].byteSha256,sha256)
  assert.equal(status.results[0].stale,false)
  assert.equal(status.results[0].stateRoot,stateRoot)
  for (const [name,query] of questions) {
    const r = await tool('knolo_search',{query,imageIds:['files'],limit:1})
    assert.equal(r.hits.length,1,'No result for '+name)
    const {imageId,objectId,match,receiptId} = r.hits[0]
    assert.equal(match,'all')
    assert.equal(imageId,'files')
    assert.equal(r.hits[0].stateRoot,stateRoot)
    assert.equal(r.receipts[0].receiptId,receiptId)
    assert.match(receiptId,/^qr_[0-9a-f]{24}$/)
    const source = text(temp('cards',name+'.md'))
    const item = await tool('knolo_get',{imageId,objectId,stateRoot})
    const expected = 'source: cards/'+name+'.md\nlocator: lines 1-'+source.split('\n').length+'\n\n'+source.trim()
    assert.equal(item.content,expected,'Retrieved card differs from source '+name)
    if (mode !== 'record') assert.equal(json(fromProof('index.json'))[index.length].objectId,objectId)
    index.push({name,query,objectId,sourceSha256:hash(source),receiptId})
  }
})
for (const row of index) {
  if (mode==='check') break
  const {name,query,receiptId,objectId} = row
  assert.equal(receipt('export',receiptId,'--config',config,'--out',fresh(name+'.receipt.json')).ok,true)
  const [id,digest] = checkBundle(fresh,name,query,objectId)
  assert.equal(id,receiptId)
  row.bundleSha256 = digest
}
console.log('MCP verified the mount. All eight searches and pinned reads match the source text.')
if (mode!=='check') {
  write(fresh('index.json'),index)
  write(fresh('pin.json'),pin)
  copyFileSync(image,fresh('dispatch.v5'))
  if (mode==='record') {
    // Never rewrite a checked-in receipt set as a side effect of a test.
    mkdirSync(here)
    for (const name of ['index.json','pin.json','dispatch.v5',...questions.flatMap(([n])=>['receipt','verify','cite'].map(k=>n+'.'+k+'.json'))]) {
      const data = readFileSync(fresh(name))
      assert.ok(!data.includes(Buffer.from(root)))
      copyFileSync(fresh(name),fromProof(name))
    }
  }
  console.log('Eight fresh bundles exported, verified, and cited in '+path.relative(root,temp('new')))
}
// Negative control. Add a slip to the register, leaving the other cards alone.
// The other cards are now stale. Keep this test image outside the published tree.
const sourceFile=temp('cards','01-register.md')
const source=text(sourceFile)
const original=makeAudit(readRegister(source))
const updated=source.replace('"S03", null','"S03", "S14"').replaceAll('thirteen','fourteen').replace('leaves seven','leaves eight').replace('the seven','the eight')
const other=makeAudit(readRegister(updated))
assert.deepEqual(original.summarize(original.remaining(),'frozen').candidate,['S08'])
assert.ok(other.witness(other.remaining(),'S08'))
assert.deepEqual(other.summarize(other.remaining(),'frozen').candidate,[])
writeFileSync(sourceFile,updated)
const variant=temp('variant.json')
const difference=json(configuration)
difference.output=temp('variant')

write(variant,difference)
invoke('box',['build','--config',variant])
const alternate=temp('variant','files.v5')
assert.notEqual(hash(readFileSync(alternate)),sha256)
const example=(mode==='record'?fresh:fromProof)('01-register.receipt.json')
let mismatch=''
try {receipt('verify',example,'--pack',alternate)}
catch(e){mismatch=String(e.stderr)+String(e.stdout)}
assert.match(mismatch,/mismatch|different|pin|does not match/i)
console.log('Negative control passed. Old receipt rejected for alternate register. S08 is now ambiguous.')
console.log(JSON.stringify(pin))
