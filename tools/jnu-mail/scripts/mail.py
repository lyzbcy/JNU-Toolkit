"""Campus webmail through the user's authenticated browser; no credential export."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.request import Request, urlopen, build_opener, ProxyHandler
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ORIGIN = 'https://mail.jiangnan.edu.cn/'
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')


class MailError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def valid_account(value):
    return bool(re.fullmatch(r'[^\s@]+@(?:stu\.|vip\.)?jiangnan\.edu\.cn', value))


class Bridge:
    def __init__(self, url):
        u = urlsplit(url)
        if u.scheme != 'http' or u.hostname not in ('127.0.0.1', 'localhost', '::1') or u.username or u.password:
            raise MailError('invalid_daemon', '桥地址必须是本机 HTTP 地址。')
        self.url = url.rstrip('/') + '/command'
        self.opener = build_opener(ProxyHandler({}))

    def call(self, action, **args):
        payload = json.dumps({'action':action, 'args':args, 'session':'jnu-mail'}).encode()
        try:
            with self.opener.open(Request(self.url, payload, {'Content-Type':'application/json'}), timeout=95) as res:
                v = json.load(res)
        except Exception:
            raise MailError('bridge_unavailable', '本机浏览器桥读取失败，请检查扩展连接。') from None
        if not v.get('ok'):
            e = v.get('error', {})
            if 'no tab matching' in e.get('message', '').lower():
                raise MailError('tab_missing', '本会话尚无邮箱标签。')
            raise MailError(e.get('code', 'bridge_error'), '浏览器操作未完成，请检查页面与扩展状态。')
        return v['data']


class Mailbox:
    def __init__(self, bridge, account):
        if not valid_account(account):
            raise MailError('invalid_account', '请指定本人完整江南大学邮箱地址。')
        self.b, self.account = bridge, account.lower()
        self.reader = (HERE/'page.js').read_text(encoding='utf-8')

    def page(self, action, **arg):
        code = f'({self.reader})({json.dumps(action)},{json.dumps(self.account)},{json.dumps(arg)})'
        v = self.b.call('evaluate', code=code)['value']
        if v['status'] in ('identity_changed', 'wrong_origin'):
            raise MailError(v['status'], '邮箱账号或页面发生变化，操作已停止。')
        return v

    def open(self):
        tabs = self.b.call('list_browser_tabs')['tabs']
        matches = [t for t in tabs if urlsplit(t['url']).hostname == 'mail.jiangnan.edu.cn']
        if matches:
            self.b.call('attach_tab', tabId=matches[0]['tabId'])
        else:
            self.b.call('navigate', url=ORIGIN, newTab=True, group_title='学校邮箱待办')

    def poll(self, action, old_page=None, **arg):
        for _ in range(50):
            v = self.page(action, **arg)
            if v['status'] != 'loading' and (old_page is None or v.get('page') != old_page):
                return v
            time.sleep(.4)
        raise MailError('load_timeout', '邮箱页面加载未完成，扫描结果不可视为完整。')

    def login(self):
        s = self.page('status')
        if s['status'] == 'authenticated':
            return s
        # Real pointer input triggers Edge's saved-login autofill, not password extraction.
        try:
            self.b.call('cdp', method='Emulation.setFocusEmulationEnabled', params={'enabled':True})
            try:
                self.b.call('mouse_click', selector='input[type=text]', focus_emulation=True)
            except MailError:
                self.b.call('cdp', method='Page.bringToFront', params={})
                self.b.call('mouse_click', selector='input[type=text]', focus_emulation=True)
            s = self.page('status')
            if s['status'] == 'authenticated':
                return s
            if not s.get('accountMatches') or not s.get('filled'):
                raise MailError('manual_login_required', '保存的登录信息未匹配，请在学校邮箱页完成本人登录。')
            # Locate the observed login control without returning page HTML or field values.
            code = "(()=>{const b=[...document.querySelectorAll('input,button')].find(x=>(x.value||x.textContent).trim()==='登录邮箱');if(!b)return false;b.click();return true})()"
            if not self.b.call('evaluate', code=code)['value']:
                raise MailError('login_control_missing', '登录控件不存在。')
            for _ in range(30):
                try:
                    s = self.page('status')
                    if s['status'] == 'authenticated':
                        return s
                except MailError as e:
                    if e.code not in ('extension_error',):
                        raise
                time.sleep(.5)
            raise MailError('manual_login_required', '登录未完成，请在浏览器检查验证码或错误提示。')
        finally:
            self.b.call('cdp', method='Emulation.setFocusEmulationEnabled', params={'enabled':False})

    def inbox(self):
        if self.page('status')['status'] != 'authenticated':
            raise MailError('manual_login_required', '请先执行 login 或在浏览器完成登录。')
        self.page('inbox')  # Exactly one navigation; readiness polling never resets src.
        for _ in range(50):
            v = self.page('list')
            if v['status'] == 'ready' and v.get('page') in ('0', None):
                return v
            if v['status'] not in ('ready','loading'):
                raise MailError('list_unavailable', '邮箱列表尚不可读。')
            time.sleep(.4)
        raise MailError('load_timeout', '收件箱首页加载未完成。')

    def scan(self, pages=6, limit=30, keyword=''):
        page, seen, rows, scanned = self.inbox(), set(), [], 0
        for index in range(pages):
            if page['status'] != 'ready':
                raise MailError('list_unavailable', '邮箱列表尚不可读。')
            fingerprint = tuple(r['id'] for r in page['rows'])
            if fingerprint in seen:
                raise MailError('repeated_page', '邮箱翻页重复，停止扫描，不视为全量。')
            seen.add(fingerprint)
            scanned += 1
            matched = [r for r in page['rows'] if keyword.casefold() in (' '.join([r['subject'],r['from'],r['preview']])).casefold()]
            rows.extend(matched)
            if len(rows) >= limit or page['end'] or index == pages-1:
                return {'results':rows[:limit], 'pages_scanned':scanned,
                        'scan_incomplete':not page['end'] or len(rows)>limit,
                        'observed_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
            old = page['page']
            self.page('next')
            page = self.poll('list', old_page=old)

    def read(self, id, subject, pages=10):
        page = self.inbox()
        for index in range(pages):
            if any(r['id']==id and r['subject']==subject for r in page.get('rows', [])):
                if self.page('open', id=id, subject=subject)['status'] != 'opening':
                    raise MailError('not_found', '目标邮件发生变化。')
                return self.poll('read', subject=subject)
            if page.get('end'):
                break
            old = page['page']
            self.page('next')
            page = self.poll('list', old_page=old)
        raise MailError('not_found_in_range', '扫描范围内未找到精确邮件；不代表邮件不存在。')


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--daemon-url', default='http://127.0.0.1:10086')
    p.add_argument('--account', required=True)
    sub = p.add_subparsers(dest='command', required=True)
    sub.add_parser('login-status'); sub.add_parser('login')
    scan = sub.add_parser('scan'); read = sub.add_parser('read')
    for cmd in (scan, read):
        cmd.add_argument('--pages', type=int, default=6)
        cmd.add_argument('--output', type=Path)
    scan.add_argument('--limit', type=int, default=30); scan.add_argument('--keyword', default='')
    read.add_argument('--id', required=True); read.add_argument('--subject', required=True)
    a = p.parse_args(argv)
    try:
        if not 1 <= getattr(a,'pages',1) <= 40 or not 1 <= getattr(a,'limit',1) <= 200:
            raise MailError('invalid_range', '页数须1—40，结果上限须1—200。')
        out = getattr(a,'output', None)
        if out and (HERE.parents[2] == out.resolve() or HERE.parents[2] in out.resolve().parents):
            raise MailError('private_output_required', '私人输出请选择仓库外路径。')
        box = Mailbox(Bridge(a.daemon_url), a.account)
        box.open()
        if a.command == 'login-status': data = box.page('status')
        elif a.command == 'login': data = box.login()
        elif a.command == 'scan': data = box.scan(a.pages,a.limit,a.keyword)
        else: data = box.read(a.id,a.subject,a.pages)
        result = {'ok':True,'data':data}
        if out:
            out.parent.mkdir(parents=True,exist_ok=True)
            out.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
            result = {'ok':True,'data':{'saved':str(out.resolve()),'scan_incomplete':data.get('scan_incomplete')}}
        print(json.dumps(result,ensure_ascii=False))
        return 0
    except MailError as e:
        print(json.dumps({'ok':False,'error':{'code':e.code,'message':str(e)}},ensure_ascii=False))
        return 1


if __name__ == '__main__':
    from update import schedule, staged_command
    next_command = staged_command()
    if next_command:
        sys.exit(subprocess.call([sys.executable,str(next_command),*sys.argv[1:]]))
    try:
        sys.exit(main())
    finally:
        schedule()
