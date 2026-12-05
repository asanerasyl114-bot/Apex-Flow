"""Run with python3 server.py, using only the Python standard library."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from contextlib import closing
from datetime import datetime, timezone
import hmac, json, os, re, secrets, socket, sqlite3, time

ROOT = Path(__file__).resolve().parent
CATALOG = {g[0]: g for g in json.loads((ROOT / 'catalog.json').read_text())}
KEY = os.environ.get('CASHIER_CODE') or secrets.token_urlsafe(12)
DB = os.environ.get('MARKET_DB', str(ROOT / 'market.sqlite3'))

def initialize():
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS stock (sku TEXT PRIMARY KEY, qty INTEGER NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, token TEXT UNIQUE, items TEXT, total INTEGER, status TEXT, created REAL, paid TEXT)')
        db.executemany('INSERT OR IGNORE INTO stock VALUES (?,?)', [(k,g[4]) for k,g in CATALOG.items()])

def record(row):
    return dict(id=row['id'], token=row['token'], items=json.loads(row['items']), total=row['total'], status=row['status'], paid=row['paid'])

def expire(db):
    for row in db.execute("SELECT id, items FROM orders WHERE status='waiting' AND created<?",(time.time()-900,)).fetchall():
        db.executemany('UPDATE stock SET qty=qty+? WHERE sku=?',[(q,k) for k,q in json.loads(row['items']).items()])
        db.execute("UPDATE orders SET status='expired' WHERE id=?",(row['id'],))

class HttpError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code=code

def action(db, method, path, data, authorized):
    if path in ('queue','confirm') and not authorized:
        raise HttpError(403,'Неверный код кассира')
    db.execute('BEGIN IMMEDIATE')
    expire(db)
    if method=='GET' and path=='stock':
        return dict(db.execute('SELECT sku,qty FROM stock'))
    if method=='GET' and path=='queue':
        return [record(r) for r in db.execute("SELECT * FROM orders WHERE status='waiting' ORDER BY id")]
    if method=='GET' and re.fullmatch(r'order/[a-f0-9]{48}',path):
        row=db.execute('SELECT * FROM orders WHERE token=?',(path[6:],)).fetchone()
        if row:return record(row)
    if method=='POST' and path=='order':
        token,items=data.get('token'),data.get('items')
        if not isinstance(token,str) or not re.fullmatch(r'[a-f0-9]{48}',token) or not isinstance(items,dict) or not items:
            raise HttpError(400,'Некорректный заказ')
        existing=db.execute('SELECT * FROM orders WHERE token=?',(token,)).fetchone()
        if existing:return record(existing)
        total=0
        for k,q in items.items():
            if k not in CATALOG or type(q) is not int or not 1<=q<=999:raise HttpError(400,'Проверьте количество')
            if not db.execute('UPDATE stock SET qty=qty-? WHERE sku=? AND qty>=?',(q,k,q)).rowcount:
                raise HttpError(409,'Заканчивается товар «'+CATALOG[k][1]+'». Вернитесь к полкам и измените корзину.')
            total+=q*CATALOG[k][2]
        db.execute("INSERT INTO orders(token,items,total,status,created) VALUES (?,?,?,'waiting',?)",(token,json.dumps(items),total,time.time()))
        return record(db.execute('SELECT * FROM orders WHERE token=?',(token,)).fetchone())
    if method=='POST' and path=='confirm':
        oid=data.get('id')
        if type(oid) is not int:raise HttpError(400,'Проверьте номер заказа')
        row=db.execute('SELECT status FROM orders WHERE id=?',(oid,)).fetchone()
        if not row or row[0]=='expired':raise HttpError(409,'Срок брони истёк')
        db.execute("UPDATE orders SET status='paid',paid=? WHERE id=? AND status='waiting'",(datetime.now(timezone.utc).isoformat(),oid))
        return {'ok':True}
    raise HttpError(404,'Заказ или страница не найдены')

class Handler(BaseHTTPRequestHandler):
    def respond(self,code,content,mime):
        self.send_response(code); self.send_header('Content-Type',mime); self.send_header('Content-Length',str(len(content))); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(content)
    def run(self):
        path=self.path.partition('?')[0].strip('/')
        if not path.startswith('api/'):
            files={'':'index.html','index.html':'index.html',**{x:x for x in ('catalog.js','art.js','walk.js','shop.js','style.css')}}
            if re.fullmatch(r'assets/(?:cover|gym|desk|floor|roof|product(?:[0-9]|1[0-9]|2[0-3])|[0-7])\.webp',path):files[path]=path
            if path not in files or self.command!='GET':return self.send_error(404)
            file=ROOT/'docs'/files[path]
            content=file.read_bytes()
            if file.suffix=='.html':content=content.replace(b'<html lang=',b'<html data-live lang=',1)
            return self.respond(200,content,{'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'}[file.suffix]+'; charset=utf-8')
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<=size<=8192:raise HttpError(413,'Слишком большой запрос')
            data=json.loads(self.rfile.read(size)) if size else {}
            if not isinstance(data,dict):raise ValueError()
            with closing(sqlite3.connect(DB,timeout=15)) as db, db:
                db.row_factory=sqlite3.Row
                result=action(db,self.command,path[4:],data,hmac.compare_digest(self.headers.get('X-Cashier','').encode(),KEY.encode()))
            code=200
        except HttpError as e:code,result=e.code,{'error':str(e)}
        except (ValueError,UnicodeError):code,result=400,{'error':'Некорректные данные'}
        except sqlite3.Error:code,result=503,{'error':'Касса занята. Повторите попытку.'}
        self.respond(code,json.dumps(result,ensure_ascii=False).encode(),'application/json; charset=utf-8')
    do_GET=do_POST=run
    def log_message(self,*args):pass

if __name__=='__main__':
    initialize()
    port=int(os.environ.get('PORT','8000'))
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
        try:s.connect(('192.0.2.1',9)); host=s.getsockname()[0]
        except OSError:host=socket.gethostbyname(socket.gethostname())
    print(f'Покупателям: http://{host}:{port}/\nКасса: http://localhost:{port}/#cashier\nКод кассира: {KEY}',flush=True)
    ThreadingHTTPServer(('0.0.0.0',port),Handler).serve_forever()
