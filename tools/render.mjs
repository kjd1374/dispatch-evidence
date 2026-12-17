import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {readRegister} from '../engine.mjs'
const path = p => fileURLToPath(new URL('../'+p,import.meta.url))
const source = f => readFileSync(path(f),'utf8')
const read = f => JSON.parse(source(f))
const list = read('proof/index.json')
const pin = read('proof/pin.json')
const cards = list.map(row => {
  const content=source('cards/'+row.name+'.md')
  assert.equal(createHash('sha256').update(content).digest('hex'),row.sourceSha256)
  return { ...row, content, verification:read('proof/'+row.name+'.verify.json'), citation:read('proof/'+row.name+'.cite.json') }
})
const data = {input:readRegister(cards[0].content),cards,pin}
const engine = source('engine.mjs').replace(/^export /gm,'')
const inlineData = JSON.stringify(data).replaceAll('<','\\u003c')
const runtime = "'use strict'\n"+engine+'\nconst sample = '+inlineData+'\n'+source('ui/desk.js')
assert.doesNotMatch(runtime,/<\/script/i)
const page=source('ui/page.html').replace('/*style*/',()=>source('ui/desk.css')).replace('/*code*/',()=>runtime)
if(process.argv.includes('--check')) assert.equal(source('index.html'),page,'Run npm run render')
else writeFileSync(path('index.html'),page)
console.log('Self-contained workbook, '+Buffer.byteLength(page)+' bytes')
