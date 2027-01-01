(async () => {
  const tests = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const record = (name, pass, detail) => tests.push({ name, pass: !!pass, detail: detail === undefined ? null : detail });
  const fixture = html => { document.getElementById('fixtures').innerHTML = html; };
  const fire = (el, type = 'mousedown') => {
    const ev = new MouseEvent(type, { bubbles: true, cancelable: true, view: window });
    el.dispatchEvent(ev);
  };
  const fireLink = (id) => {
    const el = document.getElementById(id);
    fire(el);
    return el;
  };
  const resetTargets = () => {
    document.querySelectorAll('#fixtures a').forEach(a => a.removeAttribute('target'));
  };

  await wait(120);
  try {
    const startupStyles = [...document.querySelectorAll('style[data-lh]')].map(s => s.textContent);
    record('startup injects text2Link style', startupStyles.some(s => s.includes('.text2Link a')));
    record('startup skips panel css', !startupStyles.some(s => s.includes('.lh-popup')));

    const Y = window.__YunDisk;
    record('YunDisk exposed', !!Y);
    record('site count', Object.keys(Y.sites).length === 23, Object.keys(Y.sites).length);
    record('pans includes terabox', Y.pans.includes('terabox.com') && Y.pans.includes('www.teraboxshare.com'));
    record('mapHost baidu yun', Y.mapHost('yun.baidu.com') === 'pan.baidu.com');
    record('mapHost 123 alias', Y.mapHost('123684.com') === 'www.123pan.com');
    record('mapHost ctfile custom rule', Y.mapHost('foo.ctfile.com') === 'ctfile.com');
    record('mapHost cloudreve host', Y.mapHost('pan.bilnn.com') === 'cloudreve');
    record('mapHost unknown host', Y.mapHost('unknown.example.com') === 'unknown.example.com');
    record('mapHost no suffix spoof', Y.mapHost('fake.yunpan.com.evil.com') !== 'yunpan.360.cn');

    // 1. text2Link: URL + trailing punctuation + email
    window.__gm = {};
    fixture('<p id="p1">看这个 https://example.com/path?x=1. 还有 test@example.com</p>');
    const p1 = document.getElementById('p1');
    fire(p1.firstChild);
    await wait(60);
    const links = [...p1.querySelectorAll('a')];
    record('text2Link link count', links.length === 2, links.map(a => a.href));
    if (links.length === 2) {
      record('text2Link url href trimmed', links[0].href === 'https://example.com/path?x=1', links[0].href);
      record('text2Link url label trimmed', links[0].textContent === 'https://example.com/path?x=1', links[0].textContent);
      record('text2Link url target blank', links[0].target === '_blank', links[0].target);
      record('text2Link mail href', links[1].href === 'mailto:test@example.com', links[1].href);
    }

    // 1b. text2Link: mail followed by URL keeps both anchors
    fixture('<p id="p-mail-url">联系 test@example.com 或访问 https://example.com/x</p>');
    const pMailUrl = document.getElementById('p-mail-url');
    fire(pMailUrl.firstChild);
    await wait(60);
    const mailUrlLinks = [...pMailUrl.querySelectorAll('a')];
    record('text2Link mail then url count', mailUrlLinks.length === 2, mailUrlLinks.map(a => a.href));
    if (mailUrlLinks.length === 2) {
      record('text2Link mail then url mail href', mailUrlLinks[0].href === 'mailto:test@example.com', mailUrlLinks[0].href);
      record('text2Link mail then url link href', mailUrlLinks[1].href === 'https://example.com/x', mailUrlLinks[1].href);
    }

    // 1c. text2Link skips editable / no-linkify areas and supports new gTLDs
    fixture('<div id="editbox" contenteditable="true">访问 https://example.com/edit-path</div><div id="nolink" class="no-linkify">访问 https://example.com/no-link-path</div>');
    fire(document.getElementById('editbox').firstChild);
    fire(document.getElementById('nolink').firstChild);
    await wait(80);
    record('text2Link skips contentEditable',
      !document.querySelector('#editbox a') && document.getElementById('editbox').textContent.includes('https://example.com/edit-path'));
    record('text2Link skips .no-linkify',
      !document.querySelector('#nolink a') && document.getElementById('nolink').textContent.includes('https://example.com/no-link-path'));

    fixture('<p id="p-tld">访问 https://example.online/path?x=1. 和 https://example.site/news</p>');
    const pTld = document.getElementById('p-tld');
    fire(pTld.firstChild);
    await wait(80);
    const tldLinks = [...pTld.querySelectorAll('a')];
    record('text2Link supports new gTLDs',
      tldLinks.length === 2 && tldLinks[0].href === 'https://example.online/path?x=1' && tldLinks[1].href === 'https://example.site/news',
      tldLinks.map(a => a.href));

    const addedTlds = ['biz','name','pro','mobi','asia','site','tech','online','club','shop','store','blog','cloud','host','space','press','live','news','media','work','life','world','dev','design','video','music','games'];
    const tldGroups = [];
    for (let i = 0; i < addedTlds.length; i += 5) tldGroups.push(addedTlds.slice(i, i + 5));
    fixture(tldGroups.map((g, gi) => '<p id="p-tld-g' + gi + '">' + g.map(s => 'https://example.' + s + '/p').join(' ') + '</p>').join(''));
    for (let gi = 0; gi < tldGroups.length; gi++) fire(document.getElementById('p-tld-g' + gi).firstChild);
    await wait(150);
    const allTldLinks = tldGroups.flatMap((g, gi) => [...document.querySelectorAll('#p-tld-g' + gi + ' a')].map(a => a.href));
    const expectedTldLinks = addedTlds.map(s => 'https://example.' + s + '/p');
    record('text2Link supports every added gTLD',
      allTldLinks.length === expectedTldLinks.length && expectedTldLinks.every(h => allTldLinks.includes(h)),
      { count: allTldLinks.length, expected: expectedTldLinks.length });

    // 2. Relative / absolute new-tab logic
    window.__gm = {};
    fixture('<a id="a1" href="https://external.example/page">ext</a><a id="a2" href="/local/page">local</a><a id="a3" href="//cdn.example/x">proto</a>');
    fireLink('a1'); fireLink('a2'); fireLink('a3');
    await wait(30);
    record('newtab absolute gets blank', document.getElementById('a1').target === '_blank', document.getElementById('a1').target);
    record('newtab relative stays same (default)', document.getElementById('a2').target === '', document.getElementById('a2').target);
    record('newtab protocol-relative gets blank', document.getElementById('a3').target === '_blank', document.getElementById('a3').target);

    window.__gm = { relative: true };
    fixture('<a id="a2" href="/local/page">local</a><a id="h1" href="#section">anchor</a><a id="pg" href="https://example.com/list/page/2">下一页</a>');
    fireLink('a2'); fireLink('h1'); fireLink('pg');
    await wait(30);
    record('newtab relative enabled', document.getElementById('a2').target === '_blank', document.getElementById('a2').target);
    record('newtab anchor skipped', document.getElementById('h1').target === '', document.getElementById('h1').target);
    record('newtab pagination skipped', document.getElementById('pg').target === '', document.getElementById('pg').target);

    window.__gm = { defaultTargetSites: [location.host] };
    fixture('<a id="d1" href="https://external.example/page">ext</a><a id="d2" href="/local/page">local</a>');
    fireLink('d1'); fireLink('d2');
    await wait(30);
    record('newtab defaultTargetSites blocks external', document.getElementById('d1').target === '', document.getElementById('d1').target);
    record('newtab defaultTargetSites blocks relative', document.getElementById('d2').target === '', document.getElementById('d2').target);

    window.__gm = { isAddBlank: false };
    fixture('<a id="d3" href="https://external.example/page">ext</a>');
    fireLink('d3');
    await wait(30);
    record('newtab can be disabled', document.getElementById('d3').target === '', document.getElementById('d3').target);

    // 3. Redirect cleanup
    window.__gm = {};
    fixture('<a id="r1" href="https://example.org/go?url=https%3A%2F%2Fpan.baidu.com%2Fs%2F12345678901234567890123">https://pan.baidu.com/s/12345678901234567890123</a>');
    fireLink('r1');
    await wait(30);
    record('redirect cleanup', document.getElementById('r1').href === 'https://pan.baidu.com/s/12345678901234567890123', document.getElementById('r1').href);
    record('redirect cleanup title mark', document.getElementById('r1').title.includes('【净化】'), document.getElementById('r1').title);

    // 4. addCode scan from nearby text
    window.__gm = {};
    fixture('<div id="scanbox">分享：<a id="bdlink" href="https://pan.baidu.com/s/12345678901234567890123">链接</a> 提取码：ab12</div>');
    fireLink('bdlink');
    await wait(50);
    record('addCode scan sets hash', document.getElementById('bdlink').hash === '#ab12', document.getElementById('bdlink').href);

    // 4b. selected text priority
    window.__gm = {};
    fixture('<div id="sel-code">cd34</div><a id="sel-link" href="https://pan.baidu.com/s/12345678901234567890123">链接</a>');
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('sel-code'));
    sel.removeAllRanges(); sel.addRange(range);
    fireLink('sel-link');
    await wait(50);
    record('selected text code priority', document.getElementById('sel-link').hash === '#cd34', document.getElementById('sel-link').href);
    sel.removeAllRanges();

    window.__gm = {};
    fixture('<div id="sel-label">提取码：ef56</div><a id="sel-link2" href="https://pan.baidu.com/s/12345678901234567890123">链接</a>');
    range.selectNodeContents(document.getElementById('sel-label'));
    sel.removeAllRanges(); sel.addRange(range);
    fireLink('sel-link2');
    await wait(50);
    record('selected labeled code priority', document.getElementById('sel-link2').hash === '#ef56', document.getElementById('sel-link2').href);
    sel.removeAllRanges();

    window.__gm = {};
    fixture('<div id="sel-bad">hello</div><a id="sel-link3" href="https://pan.baidu.com/s/12345678901234567890123">链接</a>');
    range.selectNodeContents(document.getElementById('sel-bad'));
    sel.removeAllRanges(); sel.addRange(range);
    fireLink('sel-link3');
    await wait(50);
    record('selected invalid code ignored', document.getElementById('sel-link3').hash === '', document.getElementById('sel-link3').href);
    sel.removeAllRanges();

    window.__gm = {};
    fixture('<div id="sel-bad-fallback">hello</div><div>提取码：cd34</div><a id="sel-link4" href="https://pan.baidu.com/s/12345678901234567890123">链接</a>');
    range.selectNodeContents(document.getElementById('sel-bad-fallback'));
    sel.removeAllRanges(); sel.addRange(range);
    fireLink('sel-link4');
    await wait(50);
    record('selected invalid falls back to page scan', document.getElementById('sel-link4').hash === '#cd34', document.getElementById('sel-link4').href);
    sel.removeAllRanges();

    // 5. addCode for passwords in URL (no change expected)
    window.__gm = {};
    fixture('<a id="q1" href="https://pan.quark.cn/s/abcdef123456?pwd=ab12">https://pan.quark.cn/s/abcdef123456</a>');
    fireLink('q1');
    await wait(30);
    record('quark password url kept', document.getElementById('q1').href === 'https://pan.quark.cn/s/abcdef123456?pwd=ab12', document.getElementById('q1').href);

    // 6. autoFill fixtures
    fixture('<input id="accessCode" style="display:block;width:120px;height:20px"><div class="verify-submit" style="width:80px;height:20px">提取文件</div>');
    window.__clicked = 0;
    document.querySelector('.verify-submit').addEventListener('click', () => window.__clicked++);
    history.replaceState(null, '', '/#85qa');
    Y.autoFill('pan.baidu.com');
    await wait(150);
    record('autoFill baidu enterprise', document.querySelector('#accessCode').value === '85qa' && window.__clicked === 1,
      { value: document.querySelector('#accessCode').value, clicked: window.__clicked });

    fixture('<input id="ct-passcode" style="display:block;width:120px;height:20px"><button type="button" class="ct-button-primary" style="width:80px;height:20px">解锁</button>');
    window.__clicked = 0;
    document.querySelector('.ct-button-primary').addEventListener('click', () => window.__clicked++);
    history.replaceState(null, '', '/#6770');
    Y.autoFill('ctfile.com');
    await wait(800);
    record('autoFill ctfile delayed', document.querySelector('#ct-passcode').value === '6770' && window.__clicked === 1,
      { value: document.querySelector('#ct-passcode').value, clicked: window.__clicked });

    fixture('<input class="pwd-input" style="display:block;width:120px;height:20px"><input type="submit" class="submit-btn" value="极速查看文件" style="width:80px;height:20px">');
    window.__clicked = 0;
    document.querySelector('.submit-btn').addEventListener('click', e => { e.preventDefault(); window.__clicked++; });
    history.replaceState(null, '', '/#b6dd');
    Y.autoFill('yunpan.360.cn');
    await wait(150);
    record('autoFill 360', document.querySelector('.pwd-input').value === 'b6dd' && window.__clicked === 1,
      { value: document.querySelector('.pwd-input').value, clicked: window.__clicked });

    window.__gm = {};
    fixture('<input placeholder="请输入提取码" style="display:block;width:120px;height:20px"><a class="btn-token" style="display:block;width:80px;height:20px">确定</a>');
    window.__clicked = 0;
    document.querySelector('.btn-token').addEventListener('click', () => window.__clicked++);
    let bubbledInput = 0;
    const onBubbledInput = (ev) => { if (ev.target && ev.target.matches && ev.target.matches('input[placeholder="请输入提取码"]')) bubbledInput++; };
    document.addEventListener('input', onBubbledInput);
    history.replaceState(null, '', '/#ab12');
    Y.autoFill('yun.139.com');
    await wait(1250);
    document.removeEventListener('input', onBubbledInput);
    record('autoFill input event bubbles', document.querySelector('input[placeholder="请输入提取码"]').value === 'ab12' && window.__clicked === 1 && bubbledInput === 1,
      { value: document.querySelector('input[placeholder="请输入提取码"]').value, clicked: window.__clicked, bubbled: bubbledInput });

    fixture('<input class="password-input" style="display:block;width:120px;height:20px"><button type="button" class="button" style="width:80px;height:20px">确定</button>');
    window.__clicked = 0;
    document.querySelector('.button').addEventListener('click', () => window.__clicked++);
    history.replaceState(null, '', '/#ab12');
    Y.autoFill('bhpan.buaa.edu.cn');
    await wait(150);
    record('autoFill bhpan', document.querySelector('.password-input').value === 'ab12' && window.__clicked === 1,
      { value: document.querySelector('.password-input').value, clicked: window.__clicked });

    // 7. Panel opens and lazy CSS works
    history.replaceState(null, '', '/');
    window.__gm = {};
    window.__menu();
    await wait(200);
    const popup = document.querySelector('.lh-popup');
    record('settings panel opens', !!popup);
    const panelStyles = [...document.querySelectorAll('style[data-lh]')].map(s => s.textContent);
    record('panel css injected on open', panelStyles.some(s => s.includes('.lh-popup')));
    if (popup) {
      const cs = getComputedStyle(popup);
      record('settings panel styled', cs.width === '860px', cs.width);
      const primary = getComputedStyle(document.querySelector('.lh-btn-primary')).backgroundColor;
      record('panel bilibili blue accent', primary === 'rgb(0, 174, 236)', primary);
    }
  } catch (e) {
    record('test harness exception', false, String(e && e.stack || e));
  }
  const failures = tests.filter(t => !t.pass);
  const pre = document.createElement('pre');
  pre.id = 'core-results';
  pre.textContent = JSON.stringify({ total: tests.length, pass: tests.length - failures.length, fail: failures.length, failures, tests }, null, 2);
  document.body.appendChild(pre);
})();
