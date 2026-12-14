import json, sqlite3, secrets, hashlib, hmac, math
from datetime import date, datetime, timezone
from urllib.request import urlopen, Request
import xml.etree.ElementTree as ET
import threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from http.cookies import SimpleCookie
ROOT=Path(__file__).resolve().parent
DB=ROOT/'finance.sqlite3'
def db():
 c=sqlite3.connect(DB); c.execute('PRAGMA foreign_keys=ON'); return c
with db() as c:
 c.executescript('CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL, data TEXT NOT NULL DEFAULT "{}"); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id)); CREATE TABLE IF NOT EXISTS leaderboard_consent(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE);')
# Official rates: RUB per single unit, cached across server restarts.
with db() as c:
 c.execute('CREATE TABLE IF NOT EXISTS fx_cache (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, fetched_day TEXT NOT NULL)')
FX_LOCK=threading.Lock()
FX_RETRY=0
FX_CODES=('USD','EUR','CNY','GBP','KZT','JPY')
def parse_rates(raw):
 root=ET.fromstring(raw); rates={'RUB':1.0}
 for row in root.findall('Valute'):
  code=row.findtext('CharCode')
  if code in FX_CODES:
   value=float(row.findtext('Value').replace(',','.'))/int(row.findtext('Nominal'))
   if not math.isfinite(value) or value<=0: raise ValueError('Invalid rate')
   rates[code]=value
 if not all(k in rates for k in FX_CODES): raise ValueError('Incomplete rates')
 effective=datetime.strptime(root.attrib['Date'],'%d.%m.%Y').date().isoformat()
 return {'rates':rates,'date':effective,'source':'Банк России','fetched_at':datetime.now(timezone.utc).isoformat()}
def exchange_rates():
 global FX_RETRY
 with FX_LOCK:
  with db() as c: row=c.execute('SELECT payload,fetched_day FROM fx_cache WHERE id=1').fetchone()
  day=date.today().isoformat()
  if row and row[1]==day: return dict(json.loads(row[0]),stale=False)
  if time.monotonic()>=FX_RETRY:
   try:
    with urlopen(Request('https://www.cbr.ru/scripts/XML_daily.asp',headers={'User-Agent':'PersonalFinance/22'}),timeout=7) as response:
     payload=parse_rates(response.read(250000))
    with db() as c: c.execute('INSERT OR REPLACE INTO fx_cache VALUES(1,?,?)',(json.dumps(payload,ensure_ascii=False),day))
    return dict(payload,stale=False)
   except Exception:
    FX_RETRY=time.monotonic()+900
  return dict(json.loads(row[0]),stale=True) if row else {'rates':{'RUB':1},'date':None,'source':'Банк России','stale':True}
def digest(p,s): return hashlib.pbkdf2_hmac('sha256',p.encode(),bytes.fromhex(s),300000).hex()
def overspend(data,month):
 """Total positive category overruns / total category limits, percentage."""
 try:
  finance=data.get('finance',{})
  limits={}
  def category(v): return v.strip().lower() if isinstance(v,str) else ''
  def number(v):
   if isinstance(v,bool) or not isinstance(v,(int,float)): return 0
   try: x=float(v)
   except (ValueError,TypeError,OverflowError): return 0
   return x if math.isfinite(x) and x>0 else 0
  for b in finance.get('budgets',[]):
   if not isinstance(b,dict): continue
   cat=category(b.get('category'))
   limit=number(b.get('limit'))
   if cat and limit: limits[cat]=limit
  if not limits: return None
  expenses={k:0 for k in limits}
  for tx in finance.get('transactions',[]):
   if not isinstance(tx,dict) or tx.get('kind')!='expense': continue
   cat=category(tx.get('category'))
   day=tx.get('date')
   if cat in limits and isinstance(day,str) and day.startswith(month+'-'):
    expenses[cat]+=number(tx.get('amount'))
  pct=sum(max(0,expenses[k]-v) for k,v in limits.items())/sum(limits.values())*100
  return math.floor(pct*10+0.5)/10 if math.isfinite(pct) and math.isfinite(pct*10) else None
 except (AttributeError,TypeError,ValueError,ZeroDivisionError,OverflowError): return None
def leaderboard_data(c,user):
 month=date.today().strftime('%Y-%m')
 enabled=bool(c.execute('SELECT 1 FROM leaderboard_consent WHERE user_id=?',(user[0],)).fetchone())
 own=overspend(json.loads(user[2]),month)
 rows=[]
 if enabled:
  ranked=[]
  for uid,raw in c.execute('SELECT users.id,users.data FROM users JOIN leaderboard_consent ON users.id=leaderboard_consent.user_id'):
   try: pct=overspend(json.loads(raw),month)
   except (ValueError,TypeError): continue
   if pct is not None: ranked.append((pct,uid))
  ranked.sort()
  rank=0;last=None
  for i,(pct,uid) in enumerate(ranked,1):
   if pct!=last: rank=i;last=pct
   rows.append({'rank':rank,'label':'Вы' if uid==user[0] else 'Участник '+str(i).zfill(2),'percent':pct,'self':uid==user[0]})
 return {'month':month,'enabled':enabled,'self_percent':own,'rows':rows}
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
 def reply(self,status,data,cookie=None):
  b=json.dumps(data,ensure_ascii=False).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(b)))
  if cookie: self.send_header('Set-Cookie',cookie)
  self.end_headers(); self.wfile.write(b)
 def token(self):
  c=SimpleCookie(self.headers.get('Cookie','')); return c['session'].value if 'session' in c else ''
 def user(self,c): return c.execute('SELECT users.id,name,data FROM users JOIN sessions ON users.id=sessions.user_id WHERE token=?',(self.token(),)).fetchone()
 def do_GET(self):
  if self.path=='/api/rates': return self.reply(200,exchange_rates())
  if self.path=='/api/state':
   with db() as c: u=self.user(c)
   return self.reply(200,{'name':u[1],'data':json.loads(u[2])} if u else {'name':None})
  if self.path=='/api/leaderboard':
   with db() as c:
    u=self.user(c)
    if not u: return self.reply(401,{'error':'Войдите в аккаунт'})
    return self.reply(200,leaderboard_data(c,u))
  if self.path not in ('/','/index.html','/game.html','/style.css','/app.js','/city-map.jpg'): return self.send_error(404)
  super().do_GET()
 def do_POST(self):
  try:
   n=int(self.headers.get('Content-Length',0)); assert 0<n<=2000000; d=json.loads(self.rfile.read(n)); assert isinstance(d,dict)
   with db() as c:
    if self.path in ('/api/login','/api/register'):
     name=d['name'].strip(); p=d['password']; assert 3<=len(name)<=50 and 8<=len(p)<=128
     if self.path.endswith('register'):
      salt=secrets.token_hex(16)
      try: c.execute('INSERT INTO users(name,salt,password) VALUES(?,?,?)',(name,salt,digest(p,salt)))
      except sqlite3.IntegrityError: return self.reply(409,{'error':'Имя уже занято'})
     u=c.execute('SELECT id,salt,password FROM users WHERE name=?',(name,)).fetchone()
     if not u or not hmac.compare_digest(u[2],digest(p,u[1])): return self.reply(401,{'error':'Неверное имя или пароль'})
     token=secrets.token_hex(32); c.execute('INSERT INTO sessions VALUES(?,?)',(token,u[0])); c.commit(); return self.reply(200,{'ok':True},'session='+token+'; HttpOnly; SameSite=Strict; Path=/')
    if self.path=='/api/logout':
     c.execute('DELETE FROM sessions WHERE token=?',(self.token(),)); c.commit(); return self.reply(200,{'ok':True},'session=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict')
    u=self.user(c)
    if not u: return self.reply(401,{'error':'Войдите в аккаунт'})
    if self.path=='/api/leaderboard/consent':
     enabled=d.get('enabled')
     if not isinstance(enabled,bool): return self.reply(400,{'error':'Неверная настройка участия'})
     if enabled: c.execute('INSERT OR IGNORE INTO leaderboard_consent(user_id) VALUES(?)',(u[0],))
     else: c.execute('DELETE FROM leaderboard_consent WHERE user_id=?',(u[0],))
     c.commit(); return self.reply(200,{'enabled':enabled})
    if self.path=='/api/state':
     assert isinstance(d.get('finance'),dict) and isinstance(d.get('pet'),dict); c.execute('UPDATE users SET data=? WHERE id=?',(json.dumps(d,ensure_ascii=False),u[0])); c.commit(); return self.reply(200,{'ok':True})
    return self.reply(404,{'error':'Не найдено'})
  except (ValueError,TypeError,KeyError,AssertionError): self.reply(400,{'error':'Проверьте данные: имя от 3 символов, пароль от 8'})
if __name__=='__main__':
 import webbrowser, threading
 httpd=ThreadingHTTPServer(('127.0.0.1',8000),Handler)
 print('Приложение запущено. Не закрывайте это окно.')
 threading.Timer(0.5, lambda: webbrowser.open('http://127.0.0.1:8000')).start()
 httpd.serve_forever()
