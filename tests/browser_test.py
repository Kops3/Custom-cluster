from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);c=b.new_context(viewport={'width':1280,'height':1200},accept_downloads=True);page=c.new_page();errors=[];page.on('pageerror',lambda err: errors.append(str(err)))
 page.set_content((root/'simulator/index.html').read_text());page.wait_for_timeout(300)
 assert page.locator('#gear').inner_text()=='P'
 for mode in ['COMFORT','ECO','SPORT','PLUS']:
  page.locator(f'[data-mode={mode}]').click();assert page.locator(f'[data-mode={mode}]').get_attribute('aria-pressed')=='true'
 print('PASS all four drive modes')
 page.locator('#presets button').filter(has_text='Sport').click();page.locator('#up').click();assert page.locator('#gear').inner_text()=='S4';assert 'Shadow Ball' in page.locator('#event').inner_text()
 page.locator('#down').click();assert 'Energy absorption' in page.locator('#event').inner_text();print('PASS shifts and both moves')
 for name in ['Performance','Diagnostics','Trip','Drive']:
  page.locator(f'[data-page={name}]').click();assert page.locator(f'[data-page={name}]').get_attribute('aria-pressed')=='true'
 print('PASS instrument pages')
 page.locator('#presets button').filter(has_text='Heat warning').click();assert page.locator('#mood').inner_text()=='Concerned';assert page.locator('#storm').is_disabled();print('PASS critical warning priority')
 page.locator('#reset').click();page.locator('#demo').click();page.wait_for_timeout(200);assert page.locator('#scene').inner_text()=='Awakening'
 page.locator('#pauseDemo').click();v=page.locator('#timeline').input_value();page.wait_for_timeout(250);assert page.locator('#timeline').input_value()==v
 page.locator('#scenes button').filter(has_text='Primal Evolution').click();assert page.locator('#scene').inner_text()=='Primal Evolution';assert page.locator('#gear').inner_text()=='M4'
 page.locator('#scenes button').filter(has_text='Return to Shadow').click();assert page.locator('#ignition').inner_text()=='Start engine';page.locator('#exitDemo').click();assert page.locator('#gear').inner_text()=='P';print('PASS demo seek, pause and state restore')
 page.locator('#fallback').click();assert page.locator('#restore').is_enabled();page.wait_for_timeout(100);page.locator('#restore').click();assert page.locator('#fallback').is_enabled();print('PASS failsafe preview')
 with page.expect_download() as download:page.locator('#exportprofile').click()
 assert download.value.suggested_filename=='gengar-profile.json';print('PASS profile export')
 page.locator('#profilefile').set_input_files({'name':'profile.json','mimeType':'application/json','buffer':b'{"schema":1,"profile":{"miles":12,"trips":1,"moves":3,"xp":70}}'});page.wait_for_timeout(100);assert page.locator('#miles').inner_text()=='12.0 mi';print('PASS profile import')
 page.locator('#profilefile').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"schema":1,"profile":{"miles":-2,"trips":1,"moves":3,"xp":70}}'});page.wait_for_timeout(100);assert 'rejected' in page.locator('#event').inner_text();print('PASS invalid profile rejection')
 print('NOT TESTED cross-session persistence: container navigation blocked')
 page.locator('#restartDemo').click();page.locator('#pauseDemo').click();page.locator('#scenes button').filter(has_text='Maximum Power').click();page.wait_for_timeout(500);page.locator('#dash').screenshot(path=str(root/'simulator/preview.png'));page.screenshot(path=str(root/'simulator/interface.png'),full_page=True)
 assert not errors,errors
 print('PASS no browser page errors');b.close()
