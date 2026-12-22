// 在当前表单上执行一个动作。没有提交、销假确认或网络请求。
(async function leave(action, data = {}) {
  const fail = code => { throw new Error(code) }
  const check = (ok, code) => { if (!ok) fail(code) }
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  async function wait(find) {
    for (let i = 0; i < 60; i++) {
      const result = find()
      if (result) return result
      await sleep(250)
    }
    fail('CHECK_PAGE_BEFORE_RETRY')
  }
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector))
  function one(items) {
    check(items.length === 1, 'MISSING_OR_AMBIGUOUS')
    return items[0]
  }
  const field = key => one(all('[name="field' + key + '"]'))
  const fire = (el, type) => el.dispatchEvent(new Event(type, {bubbles: true}))
  function write(el, value) {
    check(typeof value === 'string' && value.trim() && !el.disabled && !el.readOnly, 'INVALID_FIELD')
    el.value = value
    fire(el, 'input')
    fire(el, 'change')
    check(el.value === value, 'VALUE_CHANGED')
  }
  function days(from, to) {
    function date(s) {
      const d = new Date(s + 'T00:00:00Z')
      check(/^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(+d) &&
        d.toISOString().slice(0, 10) === s, 'INVALID_DATE')
      return +d
    }
    const count = 1 + (date(to) - date(from)) / 86400000
    check(count >= 1, 'REVERSED_DATES')
    return count
  }
  try {
    const {from, to, flow} = data
    if (action === 'days') return {ok: true, data: days(from, to)}
    check(location.origin === 'https://ehall.jiangnan.edu.cn' &&
      /^\/infoplus\/form\/\d+\/render\/?$/.test(location.pathname), 'WRONG_PAGE')
    const text = document.body.innerText
    check(text.includes('学生日常请假') && !text.includes('登录会话已经过期') &&
      text.match(/流水号\s*[:：]\s*(\d+)/)?.[1] === flow, 'CHECK_FLOW')
    if (action === 'verify') {
      check(text.includes('填写申请(提交申请)') && !document.querySelector('.infoplus_writable')
        && /正在填写\/办理辅导员/.test(text), 'INSPECT_HISTORY')
    } else if (action === 'travel') {
      check(text.includes('正在填写/办理销假') && typeof data.traveled === 'boolean', 'CHECK_TRAVEL')
      const el = field('SFCX')
      const label = data.traveled ? '实际已出行' : '实际未出行'
      write(el, one(Array.from(el.options).filter(o => o.text.trim() === label)).value)
      check(el.selectedOptions[0]?.text.trim() === label, 'CHECK_TRAVEL')
    } else {
      check(text.includes('正在填写/办理填写申请'), 'NOT_EDITABLE')
      if (action === 'basic' || action === 'audit') {
        const count = days(from, to)
        const values = {JJLXRxm: data.contact, JJLXRlxdh: data.phone,
          QJRQFrom: from, QJRQTo: to, QJSY: data.reason}
        check(Object.values(values).every(v => typeof v === 'string' && v.trim()) &&
          typeof data.away === 'boolean' && typeof data.classes === 'boolean' &&
          ['事假', '病假'].includes(data.type), 'INCOMPLETE')
        for (const [key, value] of Object.entries(values)) {
          if (action === 'basic') write(field(key), value)
          else check(field(key).value === value, 'CHECK_' + key)
        }
        for (const [key, value] of Object.entries({SFLX: data.away ? '1' : '0',
          QJLX: data.type, SFKEAP: data.classes ? '1' : '0'})) {
          const el = one(all('input[type=radio][name=field' + key + ']').filter(x => x.value === value))
          if (action === 'basic' && !el.checked) el.click()
          check(el.checked, 'CHECK_' + key)
        }
        if (action === 'audit') {
          check(field('QJTS').value === String(count), 'CHECK_DAYS')
          if (data.away) {
            for (const key of ['MDDsheng', 'MDDshi']) {
              const el = field(key)
              check(el.value && el.selectedOptions[0]?.text.trim() === data[key], 'CHECK_DESTINATION')
            }
          }
        }
      } else if (action === 'destination') {
        check(['MDDsheng','MDDshi'].includes(data.key) && data.label?.trim(), 'CHECK_DESTINATION')
        const el = field(data.key)
        const box = el.parentElement
        const input = one(all('.active_input', box))
        input.focus()
        input.value = data.label
        fire(input, 'input')
        input.dispatchEvent(new KeyboardEvent('keyup', {key:'x', bubbles:true}))
        const item = await wait(() => {
          const matches = all('.infoplus_suggester_item', box)
            .filter(x => x.offsetWidth && x.textContent.trim() === data.label)
          return matches.length && one(matches)
        })
        item.dispatchEvent(new MouseEvent('mousedown', {bubbles:true}))
        item.click()
        await wait(() => el.value && el.selectedOptions[0]?.text.trim() === data.label)
      } else if (action === 'person') {
        const {key, name, id} = data
        check(/^(FDYbzr|KCLS_\d+|SQRbz)$/.test(key) && name?.trim() &&
          typeof id === 'string' && /^\d+$/.test(id), 'CHECK_PERSON')
        const el = field(key)
        const widget = jQuery(el)
        await wait(() => widget.data('select2'))
        widget.select2('open')
        const input = one(all('.select2-search__field').filter(x => x.offsetWidth))
        write(input, name)
        const option = await wait(() => {
          const matches = all('.select2-results__option').filter(x => {
            const label = x.textContent.trim()
            const actual = jQuery(x).data('data')?.id ?? x.id.split('-').pop()
            return String(actual) === id && (label === name || label.startsWith(name + '(')
              || label.startsWith(name + '（'))
          })
          return matches.length && one(matches)
        })
        option.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}))
        check(el.value === id, 'CHECK_PERSON')
      } else fail('UNKNOWN_ACTION')
    }
    return {ok:true, data:action}
  } catch (error) {
    const code = /^[A-Z_]+$/.test(error.message) ? error.message : 'INSPECT_PAGE'
    return {ok:false, error:{code, message:'请核对当前表单，勿重复提交。'}}
  }
})
