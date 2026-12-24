// One confirmed choice per call. No save, next, or submit.
(async function choose({confirmed,code,name,step,choice}={}) {
  const fail=code=>({ok:false,error:{code,message:code}})
  if (confirmed!==true) return fail('REVIEW_REQUIRED')
  if (location.origin!=='https://pingjiao.jiangnan.edu.cn') return fail('WRONG_SITE')
  const options={'大档分类':['优秀','良好'],'小档分类':['A+','A','A-','B+','B','B-']}
  if (!Object.hasOwn(options,step) || !options[step].includes(choice) ||
      !document.body.innerText.includes(step) || !code || !name) return fail('CHECK_STEP')
  const find=()=>Array.from(document.querySelectorAll('.kcxq')).filter(el=>el.offsetWidth &&
    el.querySelector('.kch')?.innerText.trim()===code && el.querySelector('.kcmc')?.innerText.trim()===name)
  const rows=find()
  if (rows.length!==1) return fail('CHECK_COURSE')
  const labels=Array.from(rows[0].querySelectorAll('label')).filter(l=>l.innerText.trim()===choice)
  const radio=labels.length===1 && labels[0].querySelector('input[type=radio]')
  if (!radio || radio.disabled) return fail('CHECK_LOCK_OR_OPTION')
  const current=rows[0].querySelector('input:checked')
  if (current && current!==radio) return fail('EXISTING_CHOICE')
  if (!current) labels[0].click()
  await new Promise(resolve=>setTimeout(resolve,300))
  const now=find()
  if (now.length!==1 || now[0].querySelector('input:checked')?.closest('label')?.innerText.trim()!==choice)
    return fail('VERIFY_BEFORE_RETRY')
  return {ok:true,data:{code,name,step,choice,changed:!current}}
})
