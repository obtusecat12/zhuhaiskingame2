import os, shutil
from playwright.sync_api import sync_playwright
exe = os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chromium')
p = sync_playwright().start()
b = p.chromium.launch(
    executable_path=exe,
    args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
)
page = b.new_page(viewport={'width': 1440, 'height': 960}, accept_downloads=True)
page.on('console', lambda m: print(m.type, m.text[:400]))
page.on('pageerror', lambda m: print('ERROR', m))
if __name__ == '__main__':
    print('WebGL2:', page.evaluate("!!document.createElement('canvas').getContext('webgl2')"))
    b.close()
