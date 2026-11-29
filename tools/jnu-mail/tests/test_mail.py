import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from io import BytesIO
from zipfile import ZipFile
from hashlib import sha256
from unittest.mock import patch

SCRIPTS=Path(__file__).resolve().parents[1]/'scripts'
sys.path.insert(0,str(SCRIPTS))
spec=importlib.util.spec_from_file_location('campus_mail',SCRIPTS/'mail.py')
mail=importlib.util.module_from_spec(spec); spec.loader.exec_module(mail)
import update

ACCOUNT='student@stu.jiangnan.edu.cn'


class FakeBridge:
    def __init__(self): self.calls=[]
    def call(self,action,**args):
        self.calls.append((action,args))
        return {'value':True}


class Tests(unittest.TestCase):
    def box(self): return mail.Mailbox(FakeBridge(),ACCOUNT)

    def test_account_and_loopback(self):
        self.assertTrue(mail.valid_account(ACCOUNT))
        self.assertFalse(mail.valid_account('student@example.test'))
        with self.assertRaises(mail.MailError): mail.Bridge('https://example.test')

    def test_slow_inbox_does_not_reset_or_read_stale_page(self):
        b=self.box()
        with patch.object(b,'page',side_effect=[{'status':'authenticated'},{'status':'loading'},
                {'status':'ready','page':'5'},{'status':'loading'}, {'status':'ready','page':'0'}]) as p, patch.object(mail.time,'sleep'):
            self.assertEqual(b.inbox()['page'],'0')
        self.assertEqual([c.args[0] for c in p.call_args_list].count('inbox'),1)

    def test_scan_complete_and_keyword(self):
        b=self.box(); page={'status':'ready','page':'0','end':True,'rows':[
            {'id':'synthetic','subject':'面试邀请','from':'example','preview':''}]}
        with patch.object(b,'inbox',return_value=page):
            result=b.scan(keyword='面试')
        self.assertFalse(result['scan_incomplete']); self.assertEqual(len(result['results']),1)

    def test_scan_limit_incomplete(self):
        b=self.box(); page={'status':'ready','page':'0','end':True,'rows':[
            {'id':str(n),'subject':'通知','from':'example','preview':''} for n in range(2)]}
        with patch.object(b,'inbox',return_value=page):
            self.assertTrue(b.scan(limit=1)['scan_incomplete'])

    def test_repeated_page_stops(self):
        b=self.box(); page={'status':'ready','page':'0','end':False,'rows':[]}
        with patch.object(b,'inbox',return_value=page),patch.object(b,'page'),patch.object(b,'poll',return_value=page):
            with self.assertRaises(mail.MailError) as e: b.scan()
        self.assertEqual(e.exception.code,'repeated_page')

    def test_login_mismatch_never_submits(self):
        b=self.box()
        with patch.object(b,'page',return_value={'status':'login_required','filled':True,'accountMatches':False}):
            with self.assertRaises(mail.MailError): b.login()
        self.assertFalse(any(c[0]=='evaluate' for c in b.b.calls))
        self.assertEqual(b.b.calls[-1][1]['params'],{'enabled':False})

    def test_exact_detail_subject_and_range(self):
        b=self.box()
        with patch.object(b,'inbox',return_value={'end':True,'rows':[{'id':'synthetic','subject':'A'}]}):
            with self.assertRaises(mail.MailError): b.read('synthetic','B')

    def test_no_password_export_expression(self):
        reader=(SCRIPTS/'page.js').read_text(encoding='utf-8')
        self.assertNotIn('password:pass.value',reader)
        self.assertNotIn('document.cookie',reader)
        self.assertNotIn('localStorage',reader)

    def test_updater_versions_and_network_failure_preserves_install(self):
        self.assertGreater(update.version('1.10.0'),update.version('1.9.0'))
        before=(SCRIPTS/'mail.py').read_bytes()
        with tempfile.TemporaryDirectory() as t,patch.object(update,'CACHE',Path(t)),patch.object(update,'get',side_effect=OSError('offline')):
            update.update()
            self.assertFalse((Path(t)/'current').exists())
        self.assertEqual(before,(SCRIPTS/'mail.py').read_bytes())

    def test_updater_wrong_digest_not_staged(self):
        with tempfile.TemporaryDirectory() as t,patch.object(update,'CACHE',Path(t)),patch.object(update,'get',side_effect=[b'9.0.0',json.dumps({'draft':False,'prerelease':False,'assets':[{'name':'jnu-mail.zip','browser_download_url':'https://github.com/lyzbcy/JNU-Toolkit/releases/download/mail-v9.0.0/jnu-mail.zip','digest':'sha256:bad'}]}).encode(),b'bad']):
            update.update()
            self.assertFalse((Path(t)/'current').exists())

    def test_verified_upgrade_and_tamper_detection(self):
        blob=BytesIO()
        with ZipFile(blob,'w') as z:
            for f in update.FILES:
                z.writestr('jnu-mail/'+f,b'9.0.0' if f=='VERSION' else b'synthetic fixture')
        raw=blob.getvalue()
        meta={'draft':False,'prerelease':False,'assets':[{'name':'jnu-mail.zip','browser_download_url':'https://github.com/lyzbcy/JNU-Toolkit/releases/download/mail-v9.0.0/jnu-mail.zip','digest':'sha256:'+sha256(raw).hexdigest()}]}
        with tempfile.TemporaryDirectory() as t,patch.object(update,'CACHE',Path(t)),patch.object(update,'get',side_effect=[b'9.0.0',json.dumps(meta).encode(),raw]):
            update.update()
            self.assertEqual(update.staged_command(),Path(t)/'9.0.0/scripts/mail.py')
            (Path(t)/'9.0.0/scripts/mail.py').write_bytes(b'tampered')
            self.assertIsNone(update.staged_command())


if __name__=='__main__':unittest.main()
