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
        im=Image.open(io.BytesIO(data),formats=['PNG','JPEG'])
        if im.width*im.height>16000000 or getattr(im,'n_frames',1)!=1:raise ValueError()
        im=ImageOps.exif_transpose(im)
    if min(im.size)<120 or max(im.size)>min(im.size)*8:raise ValueError()
    im.thumbnail((1600,1600),Image.Resampling.LANCZOS)
    white=Image.new('RGB',im.size,'white')
    rgba=im.convert('RGBA')
    white.paste(rgba,mask=rgba.getchannel('A'))
    return white

def run(data,number=1):
    if sys.platform=='linux':
        import resource
        resource.setrlimit(resource.RLIMIT_CPU,(85,90))
    emit('decoding')
    try:im=decode(data,number)
    except Exception:
        emit('failed',detail='Select an existing page in a readable PDF (up to 20 pages) or a single PNG/JPEG, at least 120 pixels per side and up to 16 megapixels.')
        return
    from .ai.vision import analyze
    im,result=analyze(im,emit)
    out=io.BytesIO()
    im.save(out,'JPEG',quality=94)
    emit('review',result=dict(result,width=im.width,height=im.height,image='data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode()))

if __name__=='__main__':run(sys.stdin.buffer.read(),int(sys.argv[1]) if len(sys.argv)>1 else 1)
