(action, expected, arg = {}) => {
  if (location.origin !== 'https://mail.jiangnan.edu.cn') return {status:'wrong_origin'};
  const account = document.querySelector('#useraddr')?.textContent.trim().toLowerCase();
  if (!account) {
    const user = document.querySelector('input[type=text]');
    const pass = document.querySelector('input[type=password]');
    return {status:'login_required', accountMatches:user?.value.trim().toLowerCase() === expected,
      filled:!!user?.value && !!pass?.value}; // Never return the password.
  }
  if (account !== expected) return {status:'identity_changed'};
  if (action === 'status') return {status:'authenticated'};
  const f = document.querySelector('#mainFrame'), d = f?.contentDocument;
  if (!d || d.readyState !== 'complete') return {status:'loading'};
  if (action === 'inbox') {
    const a = document.querySelector('#folder_1');
    if (!a) return {status:'unavailable'};
    f.src = a.href; return {status:'loading'};
  }
  if (action === 'read') {
    if (d.querySelector('#subject')?.textContent.trim() !== arg.subject) return {status:'loading'};
    const body = d.querySelector('#contentDiv');
    if (!body?.innerText.trim()) return {status:'loading'};
    const text = body.innerText, all = d.body.innerText;
    return {status:'ready', subject:arg.subject, body:text.slice(0,80000), truncated:text.length>80000,
      header:all.slice(0,Math.max(0,all.indexOf(text))).slice(0,4000),
      links:[...body.querySelectorAll('a[href]')].slice(0,80).map(a=>({text:a.textContent.slice(0,120),url:a.href}))};
  }
  if (f.contentWindow.location.pathname !== '/cgi-bin/mail_list' ||
      new URL(f.contentWindow.location.href).searchParams.get('folderid') !== '1') return {status:'loading'};
  const inputs = [...d.querySelectorAll('input[type=checkbox][name=mailid]')];
  if (!inputs.length && !/共\s*0\s*封/.test(d.body.innerText)) return {status:'loading'};
  if (action === 'open') {
    const row = inputs.find(x=>x.value === arg.id)?.closest('tr');
    const a = row?.querySelector('td.gt u');
    if (!a || a.textContent.trim() !== arg.subject) return {status:'not_found'};
    a.click(); return {status:'opening'};
  }
  const next = [...d.querySelectorAll('a')].find(a=>a.textContent.trim() === '下一页');
  if (action === 'next') { if (!next) return {status:'end'}; f.src=next.href;return {status:'loading'}; }
  const rows = inputs.map(x=>{const r=x.closest('tr');return {id:x.value,
    subject:r?.querySelector('td.gt u')?.textContent.trim() || '',
    from:r?.querySelector('td.tl')?.textContent.trim() || '',
    date:r?.querySelector('td.dt')?.textContent.trim() || '',
    preview:r?.querySelector('td.gt b.no')?.textContent.trim().slice(0,300) || ''};});
  return {status:'ready', rows, end:!next, page:new URL(f.contentWindow.location.href).searchParams.get('page')};
}
