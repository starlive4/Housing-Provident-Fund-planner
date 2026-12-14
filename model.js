const roundCent = value => Math.round(value + 1e-7)

function installment(principal, rate, term) {
  return rate ? principal * rate / -Math.expm1(-term * Math.log1p(rate)) : principal / term
}

function scheduledPrincipal(plan, debt, interest, elapsed, equalPrincipal) {
  if (elapsed === plan.term) return debt
  const amount = equalPrincipal
    ? roundCent(plan.principal * elapsed / plan.term) - roundCent(plan.principal * (elapsed - 1) / plan.term)
    : roundCent(plan.installment) - interest
  return Math.min(Math.max(0, debt - 1), Math.max(0, amount))
}

function scheduledPayment(plan, debt, rate, elapsed, equalPrincipal) {
  const interest = roundCent(debt * rate)
  return scheduledPrincipal(plan, debt, interest, elapsed, equalPrincipal) + interest
}

function availableFund(balance, remainingPrincipal, reserveForAmount, proportionalReserve) {
  let amount = Math.max(0, Math.min(remainingPrincipal, balance - 1))
  // Check the upper endpoint first, including settlement and tiny remaining balances.
  if (amount > 0) {
    const allowed = balance - reserveForAmount(amount) - 1
    if (amount <= allowed) return amount
    amount = allowed
  }
  if (proportionalReserve && amount > 0 && amount < remainingPrincipal) {
    const { slope, roundingAllowance } = proportionalReserve
    // The rounded reserve cannot be lower than the proportional reserve minus this allowance.
    const capacity = balance - 1 - remainingPrincipal * slope + roundingAllowance
    const gradient = 1 - slope
    const tolerance = 1e-7 + Number.EPSILON * (balance + remainingPrincipal * slope) * 8
    if (capacity + tolerance < Math.min(0, amount * gradient)) return 0
    if (gradient > 0) amount = Math.min(amount, Math.floor((capacity + tolerance) / gradient))
  }
  while (amount > 0) {
    const allowed = balance - reserveForAmount(amount) - 1
    if (amount <= allowed) return amount
    // A smaller prepayment cannot lower the reserve. Skip every amount above this bound.
    amount = allowed
  }
  return 0
}

function simulate(x, equalPrincipal, prepayments = [], policy = {}) {
  const term = x.y * 12
  const rate = x.r / 1200
  const deposit = roundCent(x.d * 100)
  let debt = roundCent(x.p * 100)
  let balance = roundCent((x.b - x.w) * 100)
  let plan = { principal: debt, term, installment: installment(debt, rate, term) }
  let planStart = 0
  const gate = roundCent(scheduledPayment(plan, debt, rate, 1, equalPrincipal) * x.k)
  let activeGate = gate, start = 0, active = false
  let interest = 0, cash = 0, used = 0, wait = 0, gap = 0, count = 0
  let extraCash = 0, extraFund = 0
  const rows = []
  const events = []
  const byMonth = new Map()

  for (const event of prepayments) {
    const result = { ...event, applied: false }
    events.push(result)
    const minimumCash = event.source === 'cash' ? 1 : 0
    if (!Number.isInteger(event.month) || event.month < 1 || event.month >= term || !Number.isSafeInteger(event.cashCents) || event.cashCents < minimumCash) {
      result.reason = '请检查还款月份和现金金额。'
      continue
    }
    if (!byMonth.has(event.month)) byMonth.set(event.month, [])
    byMonth.get(event.month).push(result)
  }

  for (let m = 1; m <= term && debt > 0; m++) {
    const i = roundCent(debt * rate)
    const p = scheduledPrincipal(plan, debt, i, m - planStart, equalPrincipal)
    const pay = i + p
    const threshold = activeGate
    balance += deposit
    if (!active && balance >= activeGate) {
      active = true
      if (!start) start = m
    }
    const fund = active ? Math.min(pay, Math.max(0, balance - (x.keep ? activeGate : 0))) : 0
    const c = pay - fund
    debt -= p
    balance -= fund
    interest += i
    cash += c
    used += fund
    if (!active) wait += c
    if (pay > deposit) { gap += pay - deposit; count++ }
    let ec = 0, ef = 0

    for (const event of byMonth.get(m) ?? []) {
      if (!debt || event.cashCents > debt) {
        event.reason = debt ? '现金金额超过剩余本金 ' + (debt / 100).toFixed(2) + ' 元。' : '该笔办理前贷款已经结清。'
        continue
      }
      const outstanding = debt - event.cashCents
      const before = scheduledPayment(plan, debt, rate, m - planStart + 1, equalPrincipal)
      const beforeGate = roundCent(before * x.k)
      const basis = policy.basis ?? 'first'
      function afterPayment(principal) {
        if (!principal) return 0
        const nextPlan = { principal, term: term - m, installment: installment(principal, rate, term - m) }
        return scheduledPayment(nextPlan, principal, rate, 1, equalPrincipal)
      }
      function reserveForAmount(amount) {
        if (basis === 'first') return gate
        if (basis === 'before') return beforeGate
        return roundCent(afterPayment(outstanding - amount) * x.k)
      }
      const monthsLeft = term - m
      const nominalMonthly = equalPrincipal ? 1 / monthsLeft + rate : installment(1, rate, monthsLeft)
      const monthlyAllowance = rate === 0 ? (Math.ceil(monthsLeft / 2) - 1) / monthsLeft : 1
      const proportionalReserve = basis === 'after'
        ? { slope: nominalMonthly * x.k, roundingAllowance: monthlyAllowance * x.k + (Number.isInteger(x.k) ? 0 : 0.5) }
        : undefined
      const fundCents = event.source === 'cash' ? 0 : availableFund(balance, outstanding, reserveForAmount, proportionalReserve)
      const remaining = outstanding - fundCents
      const newPlan = { principal: remaining, term: term - m, installment: installment(remaining, rate, term - m) }
      const after = afterPayment(remaining)
      const thresholds = { first: gate, before: beforeGate, after: roundCent(after * x.k) }
      const reserve = thresholds[basis]
      const balanceAfter = balance - fundCents
      Object.assign(event, { before, after, thresholds, reserve, balanceBefore: balance, balanceAfter, fundCents })

      if (balanceAfter <= reserve) {
        event.reason = '还后余额未严格高于选定门槛，还差 ' + ((reserve + 1 - balanceAfter) / 100).toFixed(2) + ' 元。'
        continue
      }
      if (fundCents + event.cashCents === 0) {
        event.reason = '本月可用公积金和现金还本金额均为 0。'
        continue
      }

      event.applied = true
      event.remainingPrincipal = remaining
      event.interestPaid = interest
      debt = remaining
      balance = balanceAfter
      ef += fundCents
      ec += event.cashCents
      plan = newPlan
      planStart = m
      if (policy.reopen) {
        active = false
        activeGate = reserve
      }
    }
    extraCash += ec
    extraFund += ef
    rows.push({ m, pay, p, i, d: deposit, fund, c, ec, ef, cashTotal: c + ec, debt, balance, threshold })
  }
  for (const event of events) {
    if (event.applied) event.remainingInterest = interest - event.interestPaid
    if (!event.applied && !event.reason) event.reason = '该月前贷款已经结清。'
  }
  return {
    rows, events, gate, start, interest, cash: cash + extraCash, used: used + extraFund, extraCash, extraFund,
    scheduledCash: cash, wait, gap, count, balance, first: rows[0].pay, last: rows.at(-1).pay,
    limit: Math.max(0, Math.min(roundCent((x.h - x.p) * 100), roundCent(x.b * 100) - gate)),
  }
}

const sums = ['pay', 'p', 'i', 'd', 'fund', 'c', 'ef', 'ec']
function annual(rows) {
  const years = []
  for (const monthly of rows) {
    const m = Math.ceil(monthly.m / 12)
    const year = years[m - 1] ??= { m }
    for (const key of sums) year[key] = (year[key] || 0) + monthly[key]
    year.debt = monthly.debt
    year.balance = monthly.balance
  }
  return years
}
const keys = [...sums, 'debt', 'balance']
const heads = ['常规本息', '常规本金', '利息', '缴存', '公积金月供', '现金月供', '公积金提前还本', '现金提前还本', '期末贷款', '期末公积金']
function csv(rows, period, method) {
  return [['方式', period, ...heads], ...rows.map(row => [method, row.m, ...keys.map(key => (row[key] / 100).toFixed(2))])]
    .map(values => values.join(',')).join('\r\n')
}
