from .model import Model
from .edits import Edits,apply_edits
from uuid import UUID
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse
from .geometry import Plan,generate,check

router=APIRouter(prefix='/api/projects')
local={}

async def store(req,model,plan,replace=False):
    model=Model.model_validate(model).model_dump(mode='json',exclude_none=True)
    if getattr(req.state,'guest',False):return model
    row=dict(id=model['id'],name=model['name'],geometry=model,review=plan.model_dump(mode='json'))
    if hasattr(req.state,'token'):
        from .cloud import save_row
        await save_row(req,row,replace)
    else:
        if len(local)>=100 and not replace:local.pop(next(iter(local)))
        local[(req.state.owner,row['id'])]=row
    return model

async def find(req,id):
    if hasattr(req.state,'token'):
        from .cloud import read_row
        row=await read_row(req,id)
    else:row=local.get((req.state.owner,str(id)))
    if not row:raise HTTPException(404,'Project unavailable')
    return row

@router.post('/validate')
def validate(plan:Plan):
    return Model.model_validate(generate(plan)).model_dump(mode="json",exclude_none=True)

@router.post('/generate')
async def create(plan:Plan,request:Request):
    check(plan.confirmed,'Confirm the reviewed plan first.')
    return await store(request,generate(plan),plan)

@router.get('/{project_id}')
async def get(project_id:UUID,request:Request):
    return await find(request,project_id)

@router.patch('/{project_id}')
async def update(project_id:UUID,plan:Plan,request:Request):
    await find(request,project_id)
    check(plan.confirmed,'Confirm the reviewed plan first.')
    return await store(request,generate(plan,str(project_id)),plan,True)

@router.post('/{project_id}/export')
async def export(project_id:UUID,request:Request):
    return JSONResponse((await find(request,project_id))['geometry'],headers={'Content-Disposition':'attachment; filename="volum.json"'})

@router.post('/{project_id}/versions')
async def version(project_id:UUID,changes:Edits,request:Request):
    row=await find(request,project_id)
    model=apply_edits(row['geometry'],changes)
    return await store(request,model,Plan.model_validate(row['review']),True)
