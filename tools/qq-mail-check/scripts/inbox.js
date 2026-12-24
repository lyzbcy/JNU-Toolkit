// Evaluate this function expression in the connected Edge tab. No network API or storage access.
(async function inbox(action, args = {}) {
  const fail = code => ({ok:false,error:{code,message:code}})
  const ok = data => ({ok:true,data})
  const text = (node, sel) => node?.querySelector(sel)?.textContent?.trim() || ''
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
  const identity = () => text(document,'.profile-user-info .user-email').toLowerCase()
  const origin = () => location.origin === 'https://wx.mail.qq.com'
  const account = identity()
  if (!origin() || !/^[^\s@]+@qq\.com$/.test(account)) return fail('LOGIN_REQUIRED')
  if (action === 'status') return ok({inbox:location.hash === '#/list/1',account})
  if (account !== args.account?.trim().toLowerCase()) return fail('CHECK_ACCOUNT')
  const same = () => origin() && identity() === account
  const row = '.mail-list-page-item[data-mailid]'
  const sensitive = /验证码|动态口令|一次性密码|重置密码|verification code|one.time password|reset password/i
  const scrub = s => s.replace(/https?:\/\/\S+/gi,'[链接]').slice(0,160)
  if (action === 'scan') {
    const keyword = args.keyword?.trim().toLowerCase()
    const limit = args.screens ?? 5
    if (!keyword || !Number.isInteger(limit) || limit < 1 || limit > 60) return fail('CHECK_SCOPE')
    if (location.hash !== '#/list/1') return fail('OPEN_INBOX')
    const box = Array.from(document.querySelectorAll('.ui-float-scroll-body')).find(el=>el.querySelector(row))
    if (!box || !box.clientHeight) return fail('LIST_UNAVAILABLE')
    const seen = new Set(), matches = []
    let end = false, screens = 0
    box.scrollTop = 0
    await sleep(300)
    for (let n=0; n<limit; n++) {
      if (!same() || !box.isConnected || location.hash !== '#/list/1') return fail('LIST_CHANGED')
      const rows = Array.from(box.querySelectorAll(row))
      if (!rows.length) return fail('LIST_UNAVAILABLE')
      screens++
      for (const el of rows) {
        const id = el.dataset.mailid, subject = text(el,'.mail-subject')
        if (!id || !subject || seen.has(id)) continue
        seen.add(id)
        const sender = text(el,'.cmp-account-nick'), excerpt = text(el,'.mail-digest')
        const raw = [subject,sender,excerpt].join(' ')
        if (!sensitive.test(raw) && raw.toLowerCase().includes(keyword)) {
          matches.push({id,subject,sender,date:text(el,'.mail-time'),excerpt:scrub(excerpt)})
        }
      }
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
        await sleep(700)
        if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) { end=true; break }
      }
      if (n+1 < limit) {
        box.scrollTop += Math.max(1,Math.floor(box.clientHeight*0.75))
        await sleep(400)
      }
    }
    if (!same() || location.hash !== '#/list/1') return fail('LIST_CHANGED')
    return ok({screens,seen:seen.size,visibleEnd:end,matches})
  }
  if (action !== 'read' || !args.id || !args.subject || sensitive.test(args.subject)) return fail('CHECK_TARGET')
  if (location.hash !== '#/list/1') return fail('OPEN_INBOX')
  const rows = Array.from(document.querySelectorAll(row)).filter(el=>el.dataset.mailid===args.id)
  if (rows.length!==1 || text(rows[0],'.mail-subject')!==args.subject ||
      sensitive.test(text(rows[0],'.mail-digest'))) return fail('RELOCATE_TARGET')
  if (document.querySelector('.mail-detail-content')) return fail('CLOSE_PREVIOUS_DETAIL')
  rows[0].querySelector('.mail-subject').click()
  for (let n=0; n<24; n++) {
    await sleep(350)
    if (!same()) return fail('ACCOUNT_CHANGED')
    if (text(document,'.mail-detail-subject') !== args.subject) continue
    const outer = document.querySelector('.mail-detail-content')
    const inner = outer?.querySelector('.xmail-html-render-shadow-wrap > div')?.shadowRoot
    const node = inner?.querySelector('.xmail-html-render-content') || outer
    const body = node?.innerText?.trim()
    if (!body) continue
    const header = document.querySelector('.mail-detail-basic')?.innerText || ''
    const domains = Array.from(node.querySelectorAll('a[href]'),a=>a.hostname).filter(Boolean)
    return ok({subject:args.subject,header:header.slice(0,1800),body:body.slice(0,80000),
               truncated:body.length>80000,domains:[...new Set(domains)]})
  }
  return fail('DETAIL_NOT_VERIFIED')
})
