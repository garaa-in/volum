"""Cloud adapter. All database operations run with the caller's Supabase JWT."""
import os
from uuid import UUID
from datetime import datetime,timezone
import httpx
from fastapi import HTTPException
from .geometry import Plan,generate

URL=os.environ['SUPABASE_URL'].rstrip('/')
KEY=os.environ['SUPABASE_PUBLISHABLE_KEY']
if not URL.startswith('https://') or not KEY.startswith('sb_publishable_'):
    raise RuntimeError('Configure a Supabase URL and publishable key')

async def call(token,path,method='GET',body=None,prefer='return=minimal'):
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r=await client.request(method,URL+path,json=body,headers={'apikey':KEY,'Authorization':'Bearer '+token,'Prefer':prefer})
    except httpx.HTTPError:
        raise HTTPException(503,'Cloud service unavailable. Retry shortly.')
    if r.status_code in (401,403):raise HTTPException(401,'Please sign in again.')
    if r.status_code>=400:raise HTTPException(502,'Cloud operation failed. Check your session and retry.')
    return r.json() if r.content else None

async def verify(req):
    auth=req.headers.get('authorization','')
    if not auth.startswith('Bearer ') or len(auth)>5000:raise HTTPException(401,'Sign in to process your plan.')
    req.state.token=auth[7:]
    user=await call(req.state.token,'/auth/v1/user')
    req.state.owner=str(UUID(user['id']))

async def save_row(req,row,replace):
    if replace:
        changes={k:v for k,v in row.items() if k!='id'}
        changes['updated_at']=datetime.now(timezone.utc).isoformat()
        result=await call(req.state.token,'/rest/v1/projects?id=eq.'+str(UUID(row['id'])),'PATCH',changes,'return=representation')
        if not result:raise HTTPException(404,'Project unavailable')
    else:
        await call(req.state.token,'/rest/v1/projects','POST',row)

async def read_row(req,identifier):
    rows=await call(req.state.token,'/rest/v1/projects?select=id,review,geometry&id=eq.'+str(identifier))
    if not rows:return None
    plan=Plan.model_validate(rows[0]['review'])
    model=generate(plan,str(identifier))
    from .projects import Edits,apply_edits
    old=rows[0]['geometry']
    if 'edits' in old:apply_edits(model,Edits.model_validate(old['edits']))
    return dict(id=str(identifier),review=plan.model_dump(mode='json'),geometry=model)

async def record(token,key,stage):
    try:
        if stage=='received':
            await call(token,'/rest/v1/processing_jobs','POST',dict(id=key,stage=stage))
        else:await call(token,'/rest/v1/processing_jobs?id=eq.'+key,'PATCH',dict(stage=stage))
    except HTTPException:pass
