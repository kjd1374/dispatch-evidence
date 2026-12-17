// The register is tiny on purpose. A world is a bit mask of the accepted slips.
// There is no queue client here. A decision never submits an order.
export function readRegister(text) {
  const part = text.split('```json\n')
  if (part.length !== 2 || !part[1].includes('\n```')) throw Error('Expected one register')
  return JSON.parse(part[1].split('\n```')[0])
}
export function pop(mask) {
  let n = 0
  for (let m = mask; m; m &= m - 1) n++
  return n
}
export function makeAudit(data) {
  const {grid, waves, docks} = data
  if (![grid, waves, docks].every(xs => Array.isArray(xs) && xs.length === 4) ||
      !grid.every(row => Array.isArray(row) && row.length === 4)) throw Error('Expected a 4 × 4 register')
  const ids = grid.flat().filter(id => id !== null)
  if (!ids.length || ids.some(id => typeof id !== 'string' || !/^S[0-9]{2}$/.test(id)) || new Set(ids).size !== ids.length)
    throw Error('Invalid or duplicate slip')
  const bits = new Map(ids.map((id,i) => [id, 1 << i]))
  function bit(id) {
    if (!bits.has(id)) throw Error('Unknown slip')
    return bits.get(id)
  }
  const names = m => ids.filter(id => m & bit(id))
  const sum = (label, cells, count) => {
    if (!Number.isInteger(count) || count < 0 || count > 4) throw Error('Invalid count')
    const mask = cells.reduce((m, id) => id === null ? m : m | bit(id), 0)
    return {label, mask, count}
  }
  const totals = [
    ...waves.map((n,i) => sum('Wave ' + 'ABCD'[i], grid[i], n)),
    ...docks.map((n,i) => sum('Dock ' + (i+1), grid.map(row => row[i]), n))
  ]
  function factsFor(answers) {
    if (!Array.isArray(answers) || answers.length > ids.length) throw Error('Invalid observations')
    return totals.concat(answers.map(({id,accepted}) => {
      if (typeof accepted !== 'boolean') throw Error('Use a yes/no answer')
      return {label:id, mask:bit(id), count:Number(accepted)}
    }))
  }
  function enumerate(facts) {
    const result = []
    outer: for (let w = 0; w < 2 ** ids.length; w++) {
      for (const f of facts) if (pop(w & f.mask) !== f.count) continue outer
      result.push(w)
    }
    return result
  }
  const base = enumerate(totals)
  function remaining(answers = []) {
    const extra = factsFor(answers).slice(totals.length)
    return base.filter(w => extra.every(f => pop(w & f.mask) === f.count))
  }
  function summarize(worlds, state) {
    if (!['frozen','moving'].includes(state)) throw Error('Unknown queue state')
    const skip = [], candidate = [], hold = [], absent = [], ambiguous = []
    const consistent = worlds.length > 0
    for (const id of ids) {
      const n = worlds.filter(w => w & bit(id)).length
      if (!consistent) hold.push(id)
      else if (n === worlds.length) skip.push(id)
      else if (n === 0) {
        absent.push(id)
        if (state === 'frozen') candidate.push(id)
        else hold.push(id)
      } else {
        ambiguous.push(id)
        hold.push(id)
      }
    }
    return {consistent, skip, candidate, hold, absent, ambiguous}
  }
  function witness(worlds,id) {
    const b = bit(id)
    const yes = worlds.find(w => w & b), no = worlds.find(w => !(w & b))
    return yes === undefined || no === undefined ? null : {yes:names(yes),no:names(no)}
  }
  // A contradiction can have several explanations. For a single disputed note
  // search by cardinality, with the original grid as background knowledge.
  function explainConflict(answers) {
    if (answers.length > 1) throw Error('Review one disputed note at a time')
    const facts = factsFor(answers)
    if (enumerate(facts).length) return []
    for (let size = 1; size <= facts.length; size++) {
      for (let mask = 1; mask < 2 ** facts.length; mask++) {
        if (pop(mask) !== size) continue
        const subset = facts.filter((_,i) => mask & (1 << i))
        if (enumerate(subset).length === 0) return subset
      }
    }
    throw Error('Could not isolate conflict')
  }
  // A yes/no question partitions the remaining worlds. Minimize the longest
  // root-to-leaf path, then the sum of path lengths, then use register order.
  const memo = new Map()
  function strategy(worlds) {
    if (worlds.length === 0) return null
    if (worlds.length === 1) return {depth:0,total:0,accepted:names(worlds[0])}
    if (worlds.length > 12) throw Error('This teaching solver supports at most twelve feasible ledgers')
    const key = worlds.join(',')
    if (memo.has(key)) return memo.get(key)
    let best
    for (const id of ids) {
      const b = bit(id)
      const yes = worlds.filter(w => w & b), no = worlds.filter(w => !(w & b))
      if (!yes.length || !no.length) continue
      const left = strategy(yes), right = strategy(no)
      const depth = 1 + Math.max(left.depth, right.depth)
      const total = worlds.length + left.total + right.total
      if (!best || depth < best.depth || (depth === best.depth && total < best.total)) {
        best = {id, depth, total, yes:left, no:right}
      }
    }
    memo.set(key,best)
    return best
  }
  function fixed(worlds) {
    if (worlds.length < 2) return []
    let best = 2 ** ids.length - 1
    for (let subset = 1; subset < 2 ** ids.length; subset++) {
      if (pop(subset) >= pop(best)) continue
      if (new Set(worlds.map(w => w & subset)).size === worlds.length) best = subset
    }
    return names(best)
  }
  return {ids, bit, names, totals, factsFor, enumerate, remaining, summarize, witness, explainConflict, strategy, fixed}
}
