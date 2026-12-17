import pytest
from backend.app.genesis import svg,dxf,interpret
from backend.app.worker import decode
from PIL import Image
from io import BytesIO

def test_vectors():
    result=interpret(*svg(b'<svg viewBox="0 0 110 60" width="110mm"><path d="M0 0H100V30H50V50H0Z"/><circle cx="20" cy="14" r="8"/><text>Bracket depth 8 mm</text></svg>'))
    assert result['dimensions']['depth']==.008 and result['metresPerUnit']==.001
    assert len(result['parts'][0]['contours'])==2
    for bad in [b'<svg><script/></svg>',b'<svg><path onclick="x()"/></svg>',b'<!DOCTYPE svg><svg/>']:
        with pytest.raises(Exception):svg(bad)
    data=b'0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n10\n20\n20\n6\n40\n4\n0\nENDSEC\n0\nEOF'
    assert interpret(*dxf(data))['parts'][0]['kind']=='circle'

def test_webp():
    buf=BytesIO()
    Image.new('RGB',(360,320),'white').save(buf,'WEBP')
    assert decode(buf.getvalue()).size==(360,320)
