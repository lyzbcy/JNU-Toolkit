const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const pj = 'https://pingjiao.jiangnan.edu.cn'
const qq = 'https://wx.mail.qq.com'
function load(file,document={},origin=pj) {
  return vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../tools',file+'.js'),'utf8'),
    {document,location:{origin,hash:'#/list/1'},setTimeout:fn=>fn()})
}
const check=load('jnu-course-evaluation/scripts/check')
const course={name:'示例课程',teachers:['甲','乙'],code:'(2020-2021-1)-TEST-01'}
const schedule={term:'2020-2021-1',courses:[course]}
const compare=(...courses)=>check('compare',{schedule,tasks:{courses}}).data
test('team order does not matter, review remains mandatory',()=>{
  const r=compare({...course,teachers:['乙','甲']})
  assert.ok(r.matched && r.needsHumanReview)
})
test('wrong semester, teacher mismatch, duplicate and missing courses are flagged',()=>{
  for(const patch of [{code:'(2020-2021-2)-TEST-01'},{teachers:['甲']},{name:'另一门'}])
    assert.equal(compare({...course,...patch}).matched,false)
  assert.equal(compare(course,course).matched,false)
})
test('merge weekly rows, retain a single instructor',()=>{
  const rows=['甲','乙','甲'].map((n,i)=>({offsetWidth:1,querySelector:s=>s==='.title'?{innerText:i===2?'课程二':'课程一'}:
    s==='.glyphicon-user'?{parentElement:{textContent:' 教师 ：'+n}}:null}))
  const fn=load('jnu-course-evaluation/scripts/check',{querySelectorAll:s=>s.startsWith('h6')?
    [{offsetWidth:1,innerText:'2020-2021学年第1学期'}]:rows},'https://jwglxt.jiangnan.edu.cn')
  assert.equal(fn('schedule').data.courses.map(c=>c.teachers.length).join(','),'2,1')
})
test('select once after review and reject a locked task',async()=>{
  let clicks=0
  const radio={disabled:false,closest:()=>label}
  const label={innerText:'优秀',click(){clicks++},querySelector:()=>radio}
  const el={offsetWidth:1,querySelectorAll:()=>[label],querySelector:s=>s==='.kch'?{innerText:course.code}:
    s==='.kcmc'?{innerText:course.name}:clicks?radio:null}
  const choose=load('jnu-course-evaluation/scripts/choose',{body:{innerText:'大档分类'},querySelectorAll:()=>[el]})
  const args={...course,choice:'优秀',step:'大档分类'}
  assert.equal((await choose(args)).error.code,'REVIEW_REQUIRED')
  args.confirmed=true
  assert.equal((await choose({...args,code:'OTHER'})).ok,false)
  assert.equal((await choose(args)).data.changed,true)
  assert.equal((await choose(args)).data.changed,false)
  radio.disabled=true
  assert.equal((await choose(args)).ok,false)
  assert.equal(clicks,1)
})
const account='sample@qq.com'
function mailbox(switchUser=false) {
  let open=false
  const make=(id,subject)=>({dataset:{mailid:id},querySelector:s=>({textContent:s==='.mail-subject'?subject:'示例',click(){open=true}})})
  const rows=[make('a','项目邀请'),make('b','项目验证码')]
  const box={scrollTop:0,scrollHeight:180,clientHeight:100,isConnected:true,querySelector:()=>rows[0],querySelectorAll:()=>rows}
  const body={innerText:'测试正文',querySelectorAll:()=>[{hostname:'example.org'}]}
  const detail={innerText:'',querySelector:()=>({shadowRoot:{querySelector:()=>body}})}
  return load('qq-mail-check/scripts/inbox',{
    querySelectorAll:s=>s==='.ui-float-scroll-body'?[box]:rows,
    querySelector:s=>s.includes('user-email')?{textContent:open&&switchUser?'different@qq.com':account}:
      open&&s==='.mail-detail-subject'?{textContent:'项目邀请'}:open&&s==='.mail-detail-content'?detail:null
  },qq)
}
test('account guard, keyword, deduplication, code exclusion',async()=>{
  const fn=mailbox()
  assert.equal((await fn('scan',{account:'other@qq.com',keyword:'项目'})).ok,false)
  const r=(await fn('scan',{account,keyword:'项目',screens:4})).data
  assert.equal(r.matches.length,1)
  assert.equal(r.seen,2)
  assert.equal(r.matches[0].id,'a')
})
test('exact ID + subject, new shadow reader, changed account after click',async()=>{
  const args={account,id:'a',subject:'项目邀请'}
  const fn=mailbox()
  assert.equal((await fn('read',{...args,id:'b'})).ok,false)
  assert.equal((await fn('read',{...args,subject:'另一封'})).ok,false)
  assert.equal((await fn('read',args)).data.body,'测试正文')
  assert.equal((await mailbox(true)('read',args)).error.code,'ACCOUNT_CHANGED')
})
