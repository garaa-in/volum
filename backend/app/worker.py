"""One isolated plan per process. Emit only trusted stage names and sanitized results."""
import sys, io, json, base64, math, time, re
from PIL import Image, ImageOps
import pypdfium2 as pdf

timings={}
last_stage=None
started=time.perf_counter()

def emit(stage,**values):
    global last_stage,started
    now=time.perf_counter()
    if last_stage:
        timings[last_stage]=round((now-started)*1000)
    last_stage,started=stage,now
    if stage=='review':
        values['result']['timingsMs']=timings.copy()
    print(json.dumps(dict(stage=stage,**values),allow_nan=False),flush=True)

def page_index(data):
    thumbs=[]
    with pdf.PdfDocument(data) as doc:
        if not 1<=len(doc)<=20:
            raise ValueError()
        for page in doc:
            w,h=page.get_size()
            if not all(math.isfinite(v) and 20<v<15000 for v in (w,h)):
                raise ValueError()
            image=page.render(scale=min(2,240/max(w,h))).to_pil().convert('RGB')
            out=io.BytesIO()
            image.save(out,'JPEG',quality=72)
            thumbs.append('data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode())
            page.close()
    return thumbs

def embedded_text(data,number,size):
    # Restrict the fast path to explicit calibration evidence on unrotated sheets.
    with pdf.PdfDocument(data) as doc:
        page=doc[number-1]
        if page.get_rotation():return None
        text=page.get_textpage()
        try:
            count=text.count_chars()
            if not 1<=count<=16000:return None
            raw=text.get_text_range(0,count)
            if not re.search(r'calibrate\s*width',raw,re.I):return None
            width,height=page.get_size()
            rows=[]
            for match in re.finditer(r'[^\r\n]+',raw):
                line=match.group().strip()
                if not line:continue
                a,b,c,d=text.get_charbox(match.start())
                x=(a+c)*size[0]/(2*width)
                y=(1-(b+d)/(2*height))*size[1]
                if math.isfinite(x+y):
                    rows.append(dict(text=line[:160],at=[x,y]))
                if len(rows)>=80:break
            return rows or None
        finally:text.close()

def decode(data,number=1,limit=1600):
    if data.startswith(b'%PDF-'):
        with pdf.PdfDocument(data) as doc:
            if not 1<=number<=len(doc)<=20:raise ValueError()
            page=doc[number-1]
            w,h=page.get_size()
            if not all(math.isfinite(x) and 20<x<15000 for x in (w,h)):raise ValueError()
            im=page.render(scale=min(3.2 if limit>1600 else 4,limit/max(w,h))).to_pil().copy()
    else:
        im=Image.open(io.BytesIO(data),formats=['PNG','JPEG','WEBP'])
        if im.width*im.height>16000000 or getattr(im,'n_frames',1)!=1:raise ValueError()
        im=ImageOps.exif_transpose(im)
    if min(im.size)<120 or max(im.size)>min(im.size)*8:raise ValueError()
    im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
    white=Image.new('RGB',im.size,'white')
    rgba=im.convert('RGBA')
    white.paste(rgba,mask=rgba.getchannel('A'))
    return white

def run(data,number=1,engine="architecture",fmt="",quick="0"):
    if sys.platform=='linux':
        import resource
        resource.setrlimit(resource.RLIMIT_CPU,(85,90))
    emit('decoding')
    if engine=='pages':
        try:emit('review',result={'pages':page_index(data)})
        except Exception:emit('failed',detail='Choose a readable PDF with 1–20 pages.')
        return
    if engine=='envelope' or (engine in ('architecture','genesis') and number==1 and fmt not in ('svg','dxf')):
        try:
            from .envelope import extract,preview,schedule
            explicit=engine=='envelope'
            # Preserve fast single-sheet processing for ordinary landscape floor PDFs.
            scan=True
            dims=None
            if data.startswith(b'%PDF-'):
                with pdf.PdfDocument(data) as doc:
                    if not 1<=number<=len(doc)<=20:raise ValueError()
                    page=doc[number-1]
                    w,h=page.get_size()
                    labels=page.get_textpage()
                    try:
                        if 0<labels.count_chars()<=16000:
                            dims=schedule(labels.get_text_range())
                    finally:labels.close()
                    scan=explicit or bool(dims) or len(doc)>1 or h>w
            im=decode(data,number,2700 if data.startswith(b'%PDF-') else 1900) if scan else None
            if im and (dims or explicit or im.height>im.width or im.width>900):
                result=extract(im,number,emit,auto=not explicit and not dims,dimensions=dims)
                if dims and not result:
                    emit('failed',detail='The printed dimensions disagree with the outline or core positions. Check the roof drawing and measurement table.')
                    return
                if result:
                    result['references']=[]
                    if data.startswith(b'%PDF-'):
                        emit('preparing reference views')
                        budget=2200000
                        with pdf.PdfDocument(data) as doc:
                            for i,page in enumerate(doc,1):
                                if i==number:continue
                                w,h=page.get_size()
                                if not all(math.isfinite(n) and 20<n<15000 for n in (w,h)):continue
                                thumb=page.render(scale=min(2,760/max(w,h))).to_pil().convert('RGB')
                                frame=preview(thumb,760,78)
                                page.close()
                                if len(frame)>budget:break
                                result['references'].append(dict(page=i,image=frame))
                                budget-=len(frame)
                    emit('review',result=result)
                    return
            del im
            if explicit:
                emit('failed',detail='No clear closed outline. Crop a dark roof or footprint plan on a white background and retry.')
                return
        except Exception:
            if engine=='envelope':
                emit('failed',detail='Could not read this sheet. Check the page number or crop the roof plan and retry.')
                return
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
    emit('preparing')
    labels=[] if engine=='lines' else None
    if data.startswith(b'%PDF-'):
        try:labels=embedded_text(data,number,im.size) or labels
        except Exception:pass
    from .ai.vision import analyze
    im,result=analyze(im,emit,quick=quick=='1' or engine=='lines',labels=labels)
    result['textSource']='PDF' if labels else 'manual' if labels==[] else 'OCR'
    emit('encoding')
    out=io.BytesIO()
    im.save(out,'JPEG',quality=94)
    emit('review',result=dict(result,width=im.width,height=im.height,image='data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode()))

if __name__=='__main__':run(sys.stdin.buffer.read(),int(sys.argv[1]) if len(sys.argv)>1 else 1,*sys.argv[2:5])
