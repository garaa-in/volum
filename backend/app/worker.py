"""One isolated plan per process. Emit only trusted stage names and sanitized results."""
import sys, io, json, base64, math
from PIL import Image, ImageOps
import pypdfium2 as pdf

def emit(stage,**values):
    print(json.dumps(dict(stage=stage,**values),allow_nan=False),flush=True)

def decode(data,number=1):
    if data.startswith(b'%PDF-'):
        with pdf.PdfDocument(data) as doc:
            if not 1<=number<=len(doc)<=20:raise ValueError()
            page=doc[number-1]
            w,h=page.get_size()
            if not all(math.isfinite(x) and 20<x<15000 for x in (w,h)):raise ValueError()
            im=page.render(scale=min(4,1600/max(w,h))).to_pil().copy()
    else:
        im=Image.open(io.BytesIO(data),formats=['PNG','JPEG','WEBP'])
        if im.width*im.height>16000000 or getattr(im,'n_frames',1)!=1:raise ValueError()
        im=ImageOps.exif_transpose(im)
    if min(im.size)<120 or max(im.size)>min(im.size)*8:raise ValueError()
    im.thumbnail((1600,1600),Image.Resampling.LANCZOS)
    white=Image.new('RGB',im.size,'white')
    rgba=im.convert('RGBA')
    white.paste(rgba,mask=rgba.getchannel('A'))
    return white

def run(data,number=1,engine="architecture",fmt="",quick="0"):
    if sys.platform=='linux':
        import resource
        resource.setrlimit(resource.RLIMIT_CPU,(85,90))
    emit('decoding')
    if engine=='genesis':
        from .genesis import interpret,raster,svg,dxf
        try:
            if fmt in ('svg','dxf'):
                if len(data)>512000:raise ValueError('Vector file too large. Limit 500 KB.')
                raw=(svg if fmt=='svg' else dxf)(data)
            else:
                im=decode(data,number)
                emit('extracting outlines')
                raw=raster(im,emit)
            emit('validating contours')
            emit('review',result=interpret(*raw))
        except Exception as e:
            # Only our fixed, human-readable validation messages can leave the worker.
            tb=e.__traceback__
            while tb.tb_next:tb=tb.tb_next
            safe=tb.tb_frame.f_code.co_name in ('check','dxf','run') and type(e) is ValueError and tb.tb_frame.f_globals.get('__name__') in (__name__,'backend.app.genesis')
            emit('failed',detail=str(e) if safe and str(e).startswith(('Use ','No closed','Too many','Unsupported','Flatten','SVG ','Invalid SVG','Simplify','Incomplete','Malformed','Convert rounded','Vector file')) else 'Could not decode this drawing. Check the file, page or closed profiles.')
        return
    try:im=decode(data,number)
    except Exception:
        emit('failed',detail='Select an existing page in a readable PDF (up to 20 pages) or a single PNG/JPEG, at least 120 pixels per side and up to 16 megapixels.')
        return
    from .ai.vision import analyze
    im,result=analyze(im,emit,quick=quick=="1")
    out=io.BytesIO()
    im.save(out,'JPEG',quality=94)
    emit('review',result=dict(result,width=im.width,height=im.height,image='data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode()))

if __name__=='__main__':run(sys.stdin.buffer.read(),int(sys.argv[1]) if len(sys.argv)>1 else 1,*sys.argv[2:5])
