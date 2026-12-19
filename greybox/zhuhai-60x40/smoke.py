from test import *
from pathlib import Path
page.goto(Path('Zhuhai-60x40.html').resolve().as_uri())
page.wait_for_function('window.__GREYBOX_API__!==undefined')
page.evaluate('window.a=window.__GREYBOX_API__; true')
for i in [1,2,3,4,5,6,7,8,9,10,0]:
 page.locator('#views button').nth(i).click()
 page.wait_for_timeout(100)
 data=page.evaluate('a.getSceneMeta()')
 assert data['cut']==(i!=1) and data['sanity_gates']['ortho_axis_error_px']<1e-7
 print(i,data['camera']['center'],flush=True)
page.click('#ref')
page.wait_for_function('document.querySelector("#original").naturalWidth==960&&document.querySelector("#plan").naturalWidth==1920')
page.click('#clean')
assert not any(page.evaluate('a.getSceneMeta().detail').values())
page.click('#clean')
page.click('#ref')
page.mouse.move(650,490);page.mouse.down();page.mouse.move(698,520);page.mouse.up();page.mouse.wheel(0,-160);page.wait_for_timeout(500)
assert page.evaluate('a.getSceneMeta().camera.center[0]')!=0
page.keyboard.press('Space');page.wait_for_timeout(350)
assert page.evaluate('a.getSceneMeta().cut')
with page.expect_download() as dl:page.locator('#png').click()
print(dl.value.suggested_filename,Path(dl.value.path()).stat().st_size)
b.close()
