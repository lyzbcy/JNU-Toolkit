// Read-only DOM collectors and offline comparison. Never modifies a form.
(function check(action, args={}) {
  const fail = code => ({ok:false,error:{code,message:code}})
  const ok = data => ({ok:true,data})
  const all = (d,s) => Array.from(d.querySelectorAll(s))
  // The timetable page overrides Array.prototype.filter. Use explicit iteration.
  const people = s => {
    const names=new Set()
    for (const n of s.split(/[、,，]/)) if(n.trim()) names.add(n.trim())
    return [...names].sort()
  }
  if (action==='schedule') {
    if (location.origin!=='https://jwglxt.jiangnan.edu.cn') return fail('WRONG_SITE')
    const h = all(document,'h6.pull-left').find(e=>e.offsetWidth)?.innerText
    const term = h?.match(/(\d{4}-\d{4})学年第(\d+)学期/)
    if (!term) return fail('CHECK_TERM')
    const courses = new Map()
    for (const item of all(document,'.timetable_con.text-left')) {
      if (!item.offsetWidth) continue
      const name = item.querySelector('.title')?.innerText.trim()
      const t = item.querySelector('.glyphicon-user')?.parentElement.textContent.match(/教师\s*[:：](.+)/)
      if (!name || !t || item.querySelector('font[color=red]')) return fail('CHECK_LIST_VIEW')
      courses.set(name, people([...(courses.get(name)||[]),t[1]].join(',')))
    }
    if (!courses.size) return fail('NO_SCHEDULE')
    return ok({term:term[1]+'-'+term[2],courses:Array.from(courses,([name,teachers])=>({name,teachers}))})
  }
  if (action==='tasks') {
    if (location.origin!=='https://pingjiao.jiangnan.edu.cn') return fail('WRONG_SITE')
    const courses = all(document,'.kcxq').filter(e=>e.offsetWidth).map(el=>{
      const tags = all(el,'.ant-tag')
      return {name:el.querySelector('.kcmc')?.innerText.trim(),code:el.querySelector('.kch')?.innerText.trim(),
        teachers:people(tags.map(t=>t.title||t.innerText).join(',')),shown:tags.map(t=>t.innerText.trim()),
        selected:el.querySelector('input:checked')?.closest('label')?.innerText.trim() || ''}
    })
    if (!courses.length) return fail('CHECK_TASK_PAGE')
    return ok({courses})
  }
  if (action!=='compare') return fail('UNKNOWN_ACTION')
  const {schedule,tasks}=args
  if (!schedule?.term || !schedule.courses?.length || !tasks?.courses?.length) return fail('EMPTY_INPUT')
  const issues=[]
  const byName = new Map(schedule.courses.map(c=>[c.name,c]))
  if (byName.size!==schedule.courses.length) issues.push('课表重名')
  const seen=new Set()
  for (const c of tasks.courses) {
    if (!c.code?.startsWith('('+schedule.term+')-')) issues.push('学期或教学班待核对 '+c.name)
    if (seen.has(c.name)) issues.push('重复课程 '+c.name)
    seen.add(c.name)
    const entry=byName.get(c.name)
    if (!entry) issues.push('课表缺少 '+c.name)
    else if (!c.teachers?.length || people(entry.teachers.join(',')).join(',')!==people(c.teachers.join(',')).join(','))
      issues.push('教师差异 '+c.name)
  }
  for (const name of byName.keys()) if (!seen.has(name)) issues.push('评教未列 '+name)
  return ok({term:schedule.term,matched:issues.length===0,issues,courses:tasks.courses,needsHumanReview:true})
})
