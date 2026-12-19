import asyncio, gzip, json, logging, os, secrets, sys, time
from pathlib import Path
from collections import deque
from urllib.parse import urlsplit
from uuid import uuid4, UUID

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, HTMLResponse
from .projects import router
from typing import Literal
from fastapi.exceptions import RequestValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware

ROOT = Path(__file__).resolve().parents[2]
LOCAL = os.getenv('VOLUM_MODE','local') == 'local'
ORIGIN = (os.getenv('PUBLIC_ORIGIN') or os.getenv('RENDER_EXTERNAL_URL','')).rstrip('/')
if not LOCAL and not ORIGIN.startswith('https://'):
    raise RuntimeError('Configure HTTPS PUBLIC_ORIGIN')
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(router)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=['localhost','127.0.0.1'] if LOCAL else [urlsplit(ORIGIN).hostname])
sessions, jobs, rates = {}, {}, {}
MAX = 10 * 1024 * 1024
log = logging.getLogger('volum')

def fail(message, status):
    return JSONResponse({'detail':message},status_code=status)

@app.exception_handler(RequestValidationError)
async def invalid(req,exc):
    return fail('Invalid field: ' + '.'.join(map(str,exc.errors()[0]['loc'][:4])),422)

@app.middleware('http')
async def access(req:Request, call_next):
    now=time.monotonic()
    if LOCAL and req.client.host not in ('127.0.0.1','::1'):
        return fail('Loopback access only',403)
    origin=req.headers.get('origin')
    if origin and origin != (str(req.base_url).rstrip('/') if LOCAL else ORIGIN):
        return fail('Use the application origin',403)
    if req.method not in ('GET','HEAD'):
        if req.headers.get('transfer-encoding'):return fail('Content length required',411)
        size=req.headers.get('content-length','')
        if not size.isdigit() or len(size)>9 or int(size)> (MAX if req.url.path=='/api/blueprints/analyze' else 512000):
            return fail('File or request too large. Maximum plan size is 10 MiB.',413)
    if req.url.path.startswith('/api/'):
        guest_route=(req.method=='POST' and req.url.path in ('/api/blueprints/analyze','/api/projects/validate','/api/projects/generate')) or (req.method=='GET' and req.url.path.startswith('/api/jobs/'))
        if LOCAL or (guest_route and 'authorization' not in req.headers):
            req.state.guest=not LOCAL
            sid=req.cookies.get('volum')
            if sessions.get(sid,0)<=now:
                return fail('Reload the studio to renew your session',401)
            req.state.owner=sid
        else:
            from .cloud import verify
            try:await verify(req)
            except HTTPException as e:return fail(e.detail,e.status_code)
        owner=req.state.owner
        if len(rates)>1000:
            for k in list(rates):
                if not rates[k] or now-rates[k][-1]>60:rates.pop(k,None)
            if len(rates)>1000:return fail('Busy. Retry in one minute.',429)
        if req.method!='GET':
            q=rates.setdefault(owner,deque())
            while q and now-q[0]>60:q.popleft()
            if len(q)>=40:return fail('Please wait a minute before submitting more changes',429)
            q.append(now)
    res=await call_next(req)
    res.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'})
    if res.status_code==200 and req.method=='GET' and req.url.path.startswith(('/sheets/','/genesis/')):
        res.headers['Cache-Control']='public, max-age=300' if req.url.path.endswith(('.png','.pdf','.wasm')) else 'no-cache'
    if not LOCAL:
        from .cloud import URL
        res.headers['Content-Security-Policy']=f"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' {URL}; media-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        if req.url.path=='/genesis/kernel.js':
            res.headers['Content-Security-Policy']="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'"
        res.headers['Permissions-Policy']='camera=(), microphone=(self), geolocation=()'
    return res

def bundle():
    import re
    html=(ROOT/'index.html').read_text('utf8')
    if LOCAL and soundtrack.is_file():
        html=html.replace('id="soundtrack"', 'id="soundtrack" src="/local-track.mp3"')
    if not LOCAL:
        from .cloud import URL,KEY
        html=re.sub(r' src="data:audio/mpeg;base64,[^"]+"','',html)
        html=html.replace('id="musicToggle"','id="musicToggle" hidden style="display:none"')
        html=html.replace('<label>Music volume','<label hidden style="display:none">Music volume')
        html=html.replace('localStorage.', 'volumSession.')
        html=html.replace('<body>', '<body><script>const volumSession={m:new Map(),setItem(k,v){this.m.set(k,v)},getItem(k){return this.m.get(k)},removeItem(k){this.m.delete(k)}}</script>',1)
        html=html.replace('<head>', '<head><meta name="cloud" content="enabled">',1)
    html=html.replace('</head>', '<link rel="icon" href="data:,"><link href="/envelope.css" rel="stylesheet"><link href="/genesis/genesis.css" rel="stylesheet"></head>')
    html=html.replace('<nav id="nav">','<nav id="nav"><button data-v="genesis">Genesis</button>')
    html=html.replace('</body>',(ROOT/'frontend/genesis/page.html').read_text('utf8')+'</body>')
    return html.replace('</body>', '<script src="/studio.js"></script><script src="/build.js"></script><script src="/GLTFExporter.js"></script><script src="/exports.js"></script><script src="/vora.js"></script><script src="/genesis/exports.js"></script><script src="/genesis/app.js"></script><script src="/genesis/hero.js"></script></body>')

soundtrack=ROOT/'.cache/volum-private.mp3'
if LOCAL and soundtrack.is_file():
    @app.get('/local-track.mp3')
    def local_track():
        return FileResponse(soundtrack,media_type='audio/mpeg')

SITE=bundle()
COMPRESSED_SITE=gzip.compress(SITE.encode(),compresslevel=5)

@app.get('/settings')
def settings():
    if LOCAL:return {'mode':'local','whisper':WHISPER}
    from .cloud import URL,KEY
    return {'mode':'cloud','url':URL,'key':KEY}

@app.get('/')
async def home(req:Request):
    compressed='gzip' in [v.strip() for v in req.headers.get('accept-encoding','').split(',')]
    response=HTMLResponse(COMPRESSED_SITE if compressed else SITE,headers={'Vary':'Accept-Encoding'})
    if compressed:
        response.headers['Content-Encoding']='gzip'
    if not LOCAL:
        now=time.monotonic()
        sid=req.cookies.get('volum')
        if sessions.get(sid,0)<=now:
            for key in list(sessions):
                if sessions[key]<=now:sessions.pop(key,None)
            if len(sessions)>=4000:sessions.pop(next(iter(sessions)))
            sid=secrets.token_urlsafe(32)
        sessions[sid]=now+7200
        response.set_cookie('volum',sid,secure=True,httponly=True,samesite='strict',max_age=7200)
    if LOCAL:
        now=time.monotonic()
        for key in list(sessions):
            if sessions[key]<=now:
                sessions.pop(key)
                rates.pop(key,None)
        sid=req.cookies.get('volum')
        if sid not in sessions:
            if len(sessions)>=100:return fail('Local session capacity reached',503)
            sid=secrets.token_urlsafe(32)
        sessions[sid]=now+28800
        response.set_cookie('volum',sid,httponly=True,samesite='strict',max_age=28800)
    return response

@app.get('/health')
def health():
    return {'status':'ok','mode':'local' if LOCAL else 'cloud','segmentation':(ROOT/'weights/residential.onnx').is_file()}

def expire():
    for key,row in list(jobs.items()):
        if time.monotonic()-row['created']>900:jobs.pop(key,None)

async def process(row,data,key,token,page,engine,fmt,quick=False):
    if token:
        from .cloud import record
        await record(token,key,'received')
    proc=None
    try:
        proc=await asyncio.create_subprocess_exec(sys.executable,'-m','backend.app.worker',str(page),engine,fmt,str(int(quick)),cwd=ROOT,
            stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL,
            env={**{k:v for k,v in os.environ.items() if k.upper() in ('SYSTEMROOT','PATH','TEMP','TMP','WINDIR','LANG','LOCALAPPDATA','LD_LIBRARY_PATH')},'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','MALLOC_ARENA_MAX':'2','MALLOC_TRIM_THRESHOLD_':'65536','MALLOC_MMAP_THRESHOLD_':'131072'},
            limit=8*1024*1024)
        async with asyncio.timeout(60 if LOCAL else 100):
            proc.stdin.write(data)
            await proc.stdin.drain()
            proc.stdin.close()
            while line:=await proc.stdout.readline():
                msg=json.loads(line)
                row.update(msg)
                log.info(json.dumps({'event':'plan','stage':row['stage']}))
            if await proc.wait() or row['stage'] not in ('review','failed'):
                raise ValueError()
    except TimeoutError:
        row.update(stage='failed',detail='Processing timed out. Crop the plan and try again.')
    except Exception:
        row.update(stage='failed',detail='Plan processing failed. Use a clean single-floor plan or trace manually.')
    finally:
        if proc and proc.returncode is None:
            proc.kill()
            await proc.wait()
        row['running']=False
        if token:await record(token,key,row['stage'])

tasks=set()
@app.post('/api/blueprints/analyze',status_code=202)
async def analyze(req:Request,page:int=1,engine:Literal['architecture','genesis','pages','lines','envelope']='architecture',quick:bool=False):
    if not 1<=page<=20:raise HTTPException(422,'Select page 1 to 20.')
    expire()
    if any(j['running'] for j in jobs.values()):raise HTTPException(429,'Another plan is processing. Retry shortly.')
    data=await req.body()
    fmt='image/png' if data.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if data.startswith(b'\xff\xd8\xff') else 'application/pdf' if data.startswith(b'%PDF-') else None
    if data[:4]==b'RIFF' and data[8:12]==b'WEBP':fmt='image/webp'
    if engine=='genesis' and len(data)<=512000:
        start=data[:2048].lstrip()
        if start.startswith((b'<svg',b'<?xml',b'\xef\xbb\xbf<')):fmt='image/svg+xml'
        elif start.startswith((b'0',b'999')) and b'SECTION' in start:fmt='application/dxf'
    if engine=='pages' and fmt!='application/pdf':raise HTTPException(415,'Choose a PDF.')
    if not fmt or req.headers.get('content-type','').split(';')[0]!=fmt:
        raise HTTPException(415,'Use a supported drawing with a matching file format.')
    if any(j['running'] for j in jobs.values()):
        raise HTTPException(429,'Another plan is processing. Retry shortly.')
    if getattr(req.state,'guest',False):
        now=time.monotonic()
        recent=rates.setdefault('analysis:'+req.state.owner,deque())
        while recent and now-recent[0]>60:recent.popleft()
        if len(recent)>=4:raise HTTPException(429,'Please wait a minute before analyzing another plan.')
        recent.append(now)
    if len(jobs)>=(8 if LOCAL else 3):jobs.pop(next(iter(jobs)))
    key=str(uuid4())
    jobs[key]=dict(owner=req.state.owner,created=time.monotonic(),stage='received',running=True)
    task=asyncio.create_task(process(jobs[key],data,key,getattr(req.state,'token',None),page,engine,fmt.split('/')[-1].split('+')[0],quick))
    tasks.add(task)
    task.add_done_callback(tasks.discard)
    return {'job_id':key}

@app.get('/api/jobs/{job_id}')
async def status(job_id:UUID,req:Request):
    expire()
    j=jobs.get(str(job_id))
    if not j or j['owner']!=req.state.owner:raise HTTPException(404,'Job unavailable')
    if j['running'] and j['stage'] in ('review','failed'):
        return {'stage':'finalizing'}
    return {k:v for k,v in j.items() if k in ('stage','result','detail')}

SHEETS=ROOT/'frontend/sheets'
catalog=json.loads((SHEETS/'index.json').read_text('utf8'))
allowed_sheets={item['id']+ext for item in catalog for ext in ('.png','.pdf')}

@app.get('/sheets/{name}')
def sheet(name:str):
    if name=='index.json':return catalog
    if name not in allowed_sheets:raise HTTPException(404,'Unknown sheet')
    return FileResponse(SHEETS/name)

@app.get('/genesis/{asset}')
def genesis_asset(asset:str):
    if asset not in ('kernel.js','manifold.js','manifold.wasm','app.js','genesis.css','samples.json','exports.js','hero.js'):
        raise HTTPException(404,'Unknown resource')
    return FileResponse(ROOT/'frontend/genesis'/asset,media_type={'.wasm':'application/wasm','.js':'application/javascript','.css':'text/css','.json':'application/json'}[Path(asset).suffix])

@app.get('/envelope.css')
def envelope_css():
    return FileResponse(ROOT/'frontend/envelope.css', media_type='text/css')

@app.get('/studio.js')
def studio_js():
    return FileResponse(ROOT/'frontend/studio.js',media_type='text/javascript')

@app.get('/build.js')
def build_js():
    from fastapi.responses import Response
    scripts=['journey','build']
    return Response('\n'.join((ROOT/'frontend'/f'{name}.js').read_text('utf8') for name in scripts),media_type='text/javascript')

@app.get('/GLTFExporter.js')
def gltf():
    return FileResponse(ROOT/'frontend/GLTFExporter.js',media_type='text/javascript')

@app.get('/exports.js')
def exports_js():
    return FileResponse(ROOT/'frontend/exports.js',media_type='text/javascript')


@app.get('/vora.js')
def assistant():
    from fastapi.responses import Response
    modules=['vora','levels','building','vora-scene','vora-local','vora-voice','envelope-model','envelope-furniture','envelope-view','envelope']
    return Response('\n'.join((ROOT/'frontend'/f'{m}.js').read_text('utf8') for m in modules),media_type='text/javascript')

WHISPER=LOCAL and (Path.home()/'.cache/whisper/tiny.pt').is_file() and (Path(sys._base_executable).parent/'Lib/site-packages/whisper').is_dir()
voice_lock=asyncio.Lock()
if WHISPER:
    @app.post('/api/voice/{lang}')
    async def transcribe(lang:Literal['en','hi'],req:Request):
        if voice_lock.locked():return fail('Busy',429)
        pcm=await req.body()
        if req.headers.get('content-type')!='application/octet-stream' or len(pcm)%2 or not 9600<=len(pcm)<=320000:
            return fail('Invalid audio',422)
        async with voice_lock:
            proc=await asyncio.create_subprocess_exec(sys._base_executable,'-I',str(ROOT/'backend/app/speech.py'),lang,
                stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL)
            try:
                out,_=await asyncio.wait_for(proc.communicate(pcm),timeout=45)
                if proc.returncode:return fail('Local recognition unavailable',503)
                return {'text':out.decode('utf8')[:450]}
            except TimeoutError:return fail('Local recognition timed out',504)
            finally:
                if proc.returncode is None:proc.kill();await proc.wait()
