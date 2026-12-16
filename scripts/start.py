"""Launch an isolated local studio. Do not expose this development server publicly."""
import os
import socket
import time
import threading
import webbrowser
from pathlib import Path
from urllib.request import urlopen

import uvicorn

if __name__=='__main__':
    os.chdir(Path(__file__).resolve().parents[1])
    os.environ['VOLUM_MODE']='local'
    with socket.socket() as sock:
        try:sock.bind(('127.0.0.1',8000))
        except OSError:sock.bind(('127.0.0.1',0))
        address='http://127.0.0.1:'+str(sock.getsockname()[1])
        def launch():
            for _ in range(80):
                try:
                    with urlopen(address+'/health',timeout=1) as res:
                        if res.status==200:
                            webbrowser.open(address)
                            break
                except OSError:time.sleep(.2)
        print('VOLUM studio',address,'- Ctrl+C to stop')
        threading.Thread(target=launch,daemon=True).start()
        config=uvicorn.Config('backend.app.main:app',access_log=False)
        import sys
        sys.path.insert(0,str(Path.cwd()))
        uvicorn.Server(config).run(sockets=[sock])
