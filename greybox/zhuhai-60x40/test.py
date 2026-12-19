import os
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get('CHROME_PATH'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':1440,'height':960},accept_downloads=True)
page.on('console',lambda m: print(m.type,m.text[:800]))
page.on('pageerror',lambda m: print('ERROR',m))
if __name__=='__main__':
 print(page.evaluate("!!document.createElement('canvas').getContext('webgl2')"))
 b.close()
