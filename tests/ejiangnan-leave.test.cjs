const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync(__dirname + '/../tools/ejiangnan-leave/scripts/form.js', 'utf8')
const title = '学生日常请假 流水号:42 '
function page(stage, fields = {}) {
  const document = {
    body: {innerText: title + stage},
    querySelector: () => null,
    querySelectorAll: key => fields[key] || []
  }
  const location = {origin:'https://ehall.jiangnan.edu.cn', pathname:'/infoplus/form/1/render'}
  return vm.runInNewContext(source, {document, location, Event})
}
test('inclusive calendar days', async () => {
  const run = page('')
  for (const [from,to,n] of [['2032-02-28','2032-03-01',3],['2030-01-01','2030-01-01',1]]) {
    assert.equal((await run('days',{from,to})).data,n)
  }
  for (const to of ['2030-02-29','2030-01-01']) {
    assert.equal((await run('days',{from:'2030-02-01',to})).ok,false)
  }
})
test('only explicit travel on the selected flow', async () => {
  const options = ['实际已出行','实际未出行'].map(text => ({text,value:text}))
  const el = {options, dispatchEvent(){}, get selectedOptions(){return options.filter(o=>o.value===this.value)}}
  const run = page('正在填写/办理销假', {'[name="fieldSFCX"]':[el]})
  for (const args of [{flow:'42'},{flow:'42',traveled:'false'},{flow:'4',traveled:true}]) {
    assert.equal((await run('travel',args)).ok,false)
    assert.equal(el.value,undefined)
  }
  for (const traveled of [true,false]) {
    assert.ok((await run('travel',{flow:'42',traveled})).ok)
    assert.equal(el.value, options[traveled ? 0 : 1].text)
  }
})
test('pending requires exact flow, history and reviewer', async () => {
  const stage = '填写申请(提交申请) 正在填写/办理辅导员'
  assert.ok((await page(stage)('verify',{flow:'42'})).ok)
  assert.equal((await page(stage)('verify',{flow:'43'})).ok,false)
  for (const part of stage.split(' ')) assert.equal((await page(part)('verify',{flow:'42'})).ok,false)
})

test('fill and independently audit basic fields and destination', async () => {
  const fields = {}
  const input = () => ({value:'',dispatchEvent(){}})
  for (const key of ['JJLXRxm','JJLXRlxdh','QJRQFrom','QJRQTo','QJSY','QJTS','MDDsheng','MDDshi']) {
    fields['[name="field'+key+'"]'] = [input()]
  }
  for (const key of ['SFLX','QJLX','SFKEAP']) {
    fields['input[type=radio][name=field'+key+']'] = (key === 'QJLX' ? ['病假','事假'] : ['1','0'])
      .map(value => ({value,click(){this.checked=true}}))
  }
  const run = page('正在填写/办理填写申请',fields)
  const data = {flow:'42',from:'2030-01-01',to:'2030-01-02',contact:'示例',phone:'模拟',
    reason:'测试',away:true,classes:false,type:'事假',MDDsheng:'测试省',MDDshi:'测试市'}
  assert.ok((await run('basic',data)).ok)
  assert.equal((await run('audit',data)).error.code,'CHECK_DAYS')
  fields['[name="fieldQJTS"]'][0].value = '2'
  assert.equal((await run('audit',data)).error.code,'CHECK_DESTINATION')
  for (const key of ['MDDsheng','MDDshi']) {
    Object.assign(fields['[name="field'+key+'"]'][0],{value:'test',selectedOptions:[{text:data[key]}]})
  }
  assert.ok((await run('audit',data)).ok)
  assert.equal((await run('audit',{...data,type:'病假'})).ok,false)
})

test('select the right ID among identical names and reject duplicates',async () => {
  const el = {value:''}
  const options = ['11','22'].map(id => ({id,textContent:'测试',dispatchEvent(){el.value=id}}))
  const fields = {'[name="fieldKCLS_0"]':[el],'.select2-results__option':options,
    '.select2-search__field':[{offsetWidth:1, dispatchEvent(){}}]}
  const document = {body:{innerText:title+'正在填写/办理填写申请'},querySelectorAll:key=>fields[key]}
  const location = {origin:'https://ehall.jiangnan.edu.cn',pathname:'/infoplus/form/2/render'}
  const jQuery = obj => ({data:()=>obj,select2(){}})
  const run = vm.runInNewContext(source,{document,location,jQuery,Event,MouseEvent:Event})
  const args = {flow:'42',key:'KCLS_0',name:'测试',id:'22'}
  assert.ok((await run('person',args)).ok)
  assert.equal(el.value,'22')
  options.push(options[1])
  assert.equal((await run('person',args)).error.code,'MISSING_OR_AMBIGUOUS')
})
