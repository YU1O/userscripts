(async () => {
  const tests = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const record = (name, pass, detail) => tests.push({ name, pass: !!pass, detail: detail === undefined ? null : detail });

  await wait(120);
  try {
    const L = window.__LinkCore;
    record('LinkCore exposed', !!L);

    // trimTrailingPunct
    record('trim trailing period', L.trimTrailingPunct('https://example.com/a.') === 'https://example.com/a', L.trimTrailingPunct('https://example.com/a.'));
    record('trim trailing Chinese punctuation', L.trimTrailingPunct('https://example.com/a。') === 'https://example.com/a', L.trimTrailingPunct('https://example.com/a。'));
    record('trim trailing comma and period', L.trimTrailingPunct('https://example.com/a,.') === 'https://example.com/a', L.trimTrailingPunct('https://example.com/a,.'));
    record('trim unmatched closing paren', L.trimTrailingPunct('https://example.com/a)') === 'https://example.com/a', L.trimTrailingPunct('https://example.com/a)'));
    record('keep balanced parens', L.trimTrailingPunct('https://example.com/a_(b)') === 'https://example.com/a_(b)', L.trimTrailingPunct('https://example.com/a_(b)'));
    record('trim paren then trailing period', L.trimTrailingPunct('https://example.com/a).') === 'https://example.com/a', L.trimTrailingPunct('https://example.com/a).'));

    // canConvertText
    record('canConvert normal text', L.canConvertText('https://example.com', '', 500) === true);
    record('canConvert rejects at length limit', L.canConvertText('abcdef', '', 6) === false);
    record('canConvert rejects forbidden protocol', L.canConvertText('tg://resolve?domain=x', '', 500) === false);
    record('canConvert rejects ancestor SHA-1', L.canConvertText('https://example.com', 'SHA-1: abc', 500) === false);
    record('canConvert rejects ancestor MD5', L.canConvertText('https://example.com', 'MD5: abc', 500) === false);

    // parseTextLink
    let p = L.parseTextLink('https://example.com/x?x=1');
    record('parse https URL', !p.isMail && p.attrs.href === 'https://example.com/x?x=1' && p.attrs.target === '_blank', p);
    p = L.parseTextLink('example.com/path');
    record('parse plain domain', !p.isMail && p.attrs.href === 'https://example.com/path' && p.attrs.target === '_blank', p);
    p = L.parseTextLink('test@example.com');
    record('parse email', p.isMail && p.attrs.class === 'text2Link' && p.attrs.href === 'mailto:test@example.com', p);
    p = L.parseTextLink('https://example.com/@user');
    record('parse URL with @ is not email', !p.isMail && p.attrs.href === 'https://example.com/@user', p);
    p = L.parseTextLink('thunder://abc');
    record('parse thunder link', !p.isMail && p.attrs.href === 'thunder://abc' && p.attrs.title === '使用迅雷下载', p);
    p = L.parseTextLink('ed2k://|file|a|1|0123456789abcdef0123456789abcdef|/');
    record('parse ed2k link', !p.isMail && p.attrs.href === 'ed2k://|file|a|1|0123456789abcdef0123456789abcdef|/' && p.attrs.title === '使用BT软件下载', p);
    const magnetHash = '0123456789abcdef0123456789abcdef01234567';
    p = L.parseTextLink('MAGNET:?xt=urn:btih:' + magnetHash);
    record('parse uppercase magnet', !p.isMail && p.attrs.href === 'magnet:?xt=urn:btih:' + magnetHash && p.attrs.title === '使用BT软件下载', p);
    p = L.parseTextLink('/12345678901234567890123');
    record('parse baidu 23-char path', !p.isMail && p.attrs.href === 'https://pan.baidu.com/s/12345678901234567890123' && p.attrs.target === '_blank', p);
    p = L.parseTextLink('/abcdefgh');
    record('parse baidu short path', !p.isMail && p.attrs.href === 'https://pan.baidu.com/s/abcdefgh' && p.attrs.target === '_blank', p);

    // mapHost
    record('mapHost baidu yun', L.mapHost('yun.baidu.com', [], []) === 'pan.baidu.com');
    record('mapHost 123 alias', L.mapHost('123684.com', [], []) === 'www.123pan.com');
    record('mapHost ctfile rule', L.mapHost('foo.ctfile.com', [], []) === 'ctfile.com');
    record('mapHost custom ctpan', L.mapHost('custom.example.com', ['custom.example.com'], []) === 'ctfile.com');
    record('mapHost cloudreve host', L.mapHost('pan.bilnn.com', [], []) === 'cloudreve');
    record('mapHost custom cloudreve', L.mapHost('drive.example.com', [], ['drive.example.com']) === 'cloudreve');
    record('mapHost alias 1drv', L.mapHost('1drv.ms', [], []) === 'onedrive.live.com');
    record('mapHost unknown host', L.mapHost('unknown.example.com', [], []) === 'unknown.example.com');
    record('mapHost no suffix spoof', L.mapHost('fake.yunpan.com.evil.com', [], []) !== 'yunpan.360.cn');
    record('mapHost removed dead site aliases stay unchanged', L.mapHost('www.dubox.com', [], []) === 'www.dubox.com' && L.mapHost('www.own-cloud.cn', [], []) === 'www.own-cloud.cn');

    // isLinkTextHref
    record('isLinkTextHref baidu jump', L.isLinkTextHref('https://jump.bdimg.com/safecheck/index?url=abc') === true);
    record('isLinkTextHref normal', L.isLinkTextHref('https://example.com') === false);

    // cleanRedirect
    const target = 'https://pan.baidu.com/s/12345678901234567890123';
    let r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent(target),
      textContent: target,
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect normal', !!r && r.changed === true && r.href === target && r.mark === '【净化】', r);
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent(encodeURIComponent(target)),
      textContent: target,
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect double encoded', !!r && r.changed === true && r.href === target && r.mark === '【净化】', r);
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent(target),
      textContent: target,
      host: 'example.org',
      currentHref: target
    });
    record('cleanRedirect current page skip', r === null, r);
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent('https://example.org/t123.html'),
      textContent: 't123',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect t-page no rewrite', !!r && r.changed === false && !('href' in r), r);
    r = L.cleanRedirect({
      href: 'https://example.org/login?url=' + encodeURIComponent(target),
      textContent: 'go',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect skip login path', r === null, r);
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent(target),
      textContent: '登录后跳转',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect skip login text', r === null, r);
    r = L.cleanRedirect({
      href: 'https://v.qq.com/go?url=' + encodeURIComponent(target),
      textContent: 'go',
      host: 'v.qq.com',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect skip excluded host', r === null, r);
    r = L.cleanRedirect({
      href: 'https://www.google.com/url?q=' + encodeURIComponent(target + '&from=x'),
      textContent: 'go',
      host: 'www.google.com',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect google strips extra params', !!r && r.changed === true && r.href === target, r);
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + 'https://pan.baidu.com/s/abc______def',
      textContent: 'go',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect underscores restore dots', !!r && r.changed === true && r.href === 'https://pan.baidu.com/s/abc.def', r);
    const b64Target = 'https://pan.baidu.com/s/abc';
    r = L.cleanRedirect({
      href: 'https://example.org/go?url=' + btoa(b64Target),
      textContent: 'go',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    });
    record('cleanRedirect base64', !!r && r.changed === true && r.href === b64Target && r.mark === '【Base64】', r);
    record('sanitizeRedirectUrl https allowed', L.sanitizeRedirectUrl('https://example.com/path?q=1#top') === 'https://example.com/path?q=1#top');
    record('sanitizeRedirectUrl http allowed', L.sanitizeRedirectUrl('http://example.com/a') === 'http://example.com/a');
    record('sanitizeRedirectUrl trims whitespace', L.sanitizeRedirectUrl('  https://example.com  ') === 'https://example.com/');
    record('sanitizeRedirectUrl rejects javascript', L.sanitizeRedirectUrl('javascript:alert(1)') === null);
    record('sanitizeRedirectUrl rejects data', L.sanitizeRedirectUrl('data:text/html,hi') === null);
    record('sanitizeRedirectUrl rejects file', L.sanitizeRedirectUrl('file:///C:/x') === null);
    record('sanitizeRedirectUrl rejects mailto', L.sanitizeRedirectUrl('mailto:a@b.com') === null);
    record('sanitizeRedirectUrl rejects ftp', L.sanitizeRedirectUrl('ftp://example.com/a') === null);
    record('sanitizeRedirectUrl rejects malformed', L.sanitizeRedirectUrl('not a url') === null);
    record('cleanRedirect rejects javascript target', L.cleanRedirect({
      href: 'https://example.org/go?url=' + encodeURIComponent('javascript:alert(1)'),
      textContent: 'go',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    }) === null);
    record('cleanRedirect rejects base64 javascript target', L.cleanRedirect({
      href: 'https://example.org/go?url=' + btoa('javascript:alert(1)'),
      textContent: 'go',
      host: 'example.org',
      currentHref: 'http://127.0.0.1:8778/pure'
    }) === null);

    // shouldAddBlankTarget
    const blankBase = {
      href: 'https://external.example/page',
      target: '',
      innerText: 'ext',
      rel: '',
      className: '',
      rawHref: 'https://external.example/page',
      isRootHref: false,
      isDefaultSite: false,
      isAddBlank: true,
      relative: false,
      isAmazonHost: false
    };
    const blank = overrides => L.shouldAddBlankTarget(Object.assign({}, blankBase, overrides));
    record('blank external absolute', blank({}) === true);
    record('blank relative skipped by default', blank({ href: 'http://127.0.0.1:8778/local', rawHref: '/local' }) === false);
    record('blank relative enabled', blank({ href: 'http://127.0.0.1:8778/local', rawHref: '/local', relative: true }) === true);
    record('blank already blank skipped', blank({ target: '_blank' }) === false);
    record('blank empty href skipped', blank({ href: '' }) === false);
    record('blank javascript skipped', blank({ href: 'javascript:void(0)' }) === false);
    record('blank pagination skipped', blank({ href: 'https://example.com/list/page/2' }) === false);
    record('blank pagination text skipped', blank({ innerText: '下一页' }) === false);
    record('blank rel next skipped', blank({ rel: 'next' }) === false);
    record('blank class nxt skipped', blank({ className: 'btn-nxt' }) === false);
    record('blank root href skipped', blank({ isRootHref: true }) === false);
    record('blank anchor skipped', blank({ rawHref: '#section' }) === false);
    record('blank user.js skipped', blank({ href: 'https://example.com/x.user.js' }) === false);
    record('blank default target site skipped', blank({ isDefaultSite: true }) === false);
    record('blank disabled skipped', blank({ isAddBlank: false }) === false);
    record('blank amazon keeps relative link', blank({ href: 'https://www.amazon.com/local', rawHref: '/local', isAmazonHost: true }) === true);

    // 提取码匹配规则
    const exactRe = L.getExactCodeRe('[a-z\\d]{4}');
    record('exact code regex cached', exactRe === L.getExactCodeRe('[a-z\\d]{4}'));
    record('exact code regex matches whole value case-insensitively', exactRe.test('ab12') && exactRe.test('AB12'));
    record('exact code regex rejects partial match', !exactRe.test('xab12') && !exactRe.test('ab12x') && !exactRe.test('ab1'));
    record('findExactCode picks first valid candidate', L.findExactCode(['', null, 'ab12', 'cd34'], '[a-z\\d]{4}') === 'ab12', L.findExactCode(['', null, 'ab12', 'cd34'], '[a-z\\d]{4}'));
    record('findExactCode respects candidate priority', L.findExactCode(['xy99', 'ab12'], '[a-z\\d]{4}') === 'xy99');
    record('findExactCode returns undefined when invalid', L.findExactCode(['', null, 'ab1'], '[a-z\\d]{4}') === undefined);

    let m = L.matchScanCode('提取码：ab12', '[a-z\\d]{4}');
    record('scan code colon text', !!m && (m[1] || m[2]) === 'ab12', m);
    m = L.matchScanCode('密码: AB12', '[a-z\\d]{4}');
    record('scan code case-insensitive', !!m && (m[1] || m[2]) === 'AB12', m);
    m = L.matchScanCode('下载：https://example.com 提取码 ab12', '[a-z\\d]{4}');
    record('scan code inside longer text', !!m && (m[1] || m[2]) === 'ab12', m);
    m = L.matchScanCode(': ab12', '[a-z\\d]{4}');
    record('scan code bare colon form', !!m && (m[1] || m[2]) === 'ab12', m);
    record('scan code rejects http-like token', L.matchScanCode('提取码：http', '[a-z\\d]{4}') === null);
    record('scan code no match', L.matchScanCode('没有提取码', '[a-z\\d]{4}') === null);
    record('scan code rejects 解压密码', L.matchScanCode('解压密码：ab12', '[a-z\\d]{4}') === null);
    record('scan code rejects 压缩密码', L.matchScanCode('压缩密码：ab12', '[a-z\\d]{4}') === null);
    record('scan code rejects traditional 解壓密碼', L.matchScanCode('解壓密碼：ab12', '[a-z\\d]{4}') === null);
    record('scan code rejects traditional 壓縮密碼', L.matchScanCode('壓縮密碼：ab12', '[a-z\\d]{4}') === null);
    m = L.matchScanCode('解压密码：ab12 提取码：cd34', '[a-z\\d]{4}');
    record('scan code skips unzip password and finds code', !!m && (m[1] || m[2]) === 'cd34', m);
    record('selected text pure code', L.parseSelectedTextCode(' ab12 ', '[a-z\\d]{4}') === 'ab12');
    record('selected text long code', L.parseSelectedTextCode('abcdefgh1234', '[a-z\\d]{4,16}') === 'abcdefgh1234');
    record('selected text rejects mismatched pure code', L.parseSelectedTextCode('ab', '[a-z\\d]{4}') === null);
    record('selected text labeled code', L.parseSelectedTextCode('提取码：cd34', '[a-z\\d]{4}') === 'cd34');
    record('selected text ignores URL', L.parseSelectedTextCode('https://example.com', '[a-z\\d]{4}') === null);
    record('selected text empty', L.parseSelectedTextCode('   ', '[a-z\\d]{4}') === null);
    record('selected text non-string', L.parseSelectedTextCode(null, '[a-z\\d]{4}') === null);
    const scanRe = L.getScanCodeRe('[a-z\\d]{4}');
    record('scan code regex cached', scanRe === L.getScanCodeRe('[a-z\\d]{4}'));

    m = L.matchHashCode('#ab12', '[a-z\\d]{4}');
    record('hash code match', !!m && m[1] === 'ab12', m);
    m = L.matchHashCode('#%61%62%31%32', '[a-z\\d]{4}');
    record('hash code decodes URL encoding', !!m && m[1] === 'ab12', m);
    record('hash code no match', L.matchHashCode('#abc', '[a-z\\d]{4}') === null);
    record('hash code keeps original case sensitivity', L.matchHashCode('#AB12', '[a-z\\d]{4}') === null);
    const hashRe = L.getHashCodeRe('[a-z\\d]{4}');
    record('hash code regex cached', hashRe === L.getHashCodeRe('[a-z\\d]{4}'));

    const fakeSites = { 'site-a.test': {}, 'site-b.test': {}, 'lanzou.com': {}, 'ctfile.com': {} };
    const other = L.getOtherMatchers('site-a.test', fakeSites);
    record('other matchers exclude self and include other site keys',
      !other.includes('site-a.test') && other.includes('site-b.test') && other.includes('lanzou.com') && other.includes('ctfile.com'), other);
    record('other matchers include lanzou/ctfile regexes',
      other.some(x => x instanceof RegExp && x.test('foo.lanzouw.com')) && other.some(x => x instanceof RegExp && x.test('a123.com')), other);
    record('other matchers cached', other === L.getOtherMatchers('site-a.test', fakeSites));
    const otherLanzou = L.getOtherMatchers('lanzou.com', fakeSites);
    record('other matchers omit lanzou regex for lanzou site', !otherLanzou.some(x => x instanceof RegExp && x.test('foo.lanzouw.com')), otherLanzou);
    const otherCtfile = L.getOtherMatchers('ctfile.com', fakeSites);
    record('other matchers omit ctfile regex for ctfile site', !otherCtfile.some(x => x instanceof RegExp && x.test('a123.com')), otherCtfile);

    // 站点数据完整性
    const Y = window.__YunDisk;
    const siteKeys = Object.keys(Y.sites);
    record('site rules count 23', siteKeys.length === 23, siteKeys.length);
    record('dead site rules removed', !siteKeys.includes('dubox.com') && !siteKeys.includes('own-cloud.cn') && !siteKeys.includes('eyun.baidu.com'), siteKeys.filter(k => ['dubox.com','own-cloud.cn','eyun.baidu.com'].includes(k)));
    record('all site rules have required fields',
      siteKeys.every(k => Y.sites[k].inputSelector && Y.sites[k].buttonSelector && Y.sites[k].regStr), siteKeys.filter(k => !(Y.sites[k].inputSelector && Y.sites[k].buttonSelector && Y.sites[k].regStr)));
    record('all site regStr compile', siteKeys.every(k => {
      try {
        L.getExactCodeRe(Y.sites[k].regStr);
        L.getScanCodeRe(Y.sites[k].regStr);
        L.getHashCodeRe(Y.sites[k].regStr);
        return true;
      } catch (e) {
        return false;
      }
    }));
    record('canonical site hosts map to themselves', siteKeys.every(k => Y.mapHost(k) === k), siteKeys.filter(k => Y.mapHost(k) !== k));
    record('pans list has no duplicates', new Set(Y.pans).size === Y.pans.length);
    record('pans count 31', Y.pans.length === 31, Y.pans.length);
  } catch (e) {
    record('test harness exception', false, String(e && e.stack || e));
  }
  const failures = tests.filter(t => !t.pass);
  const pre = document.createElement('pre');
  pre.id = 'pure-results';
  pre.textContent = JSON.stringify({ total: tests.length, pass: tests.length - failures.length, fail: failures.length, failures, tests }, null, 2);
  document.body.appendChild(pre);
})();
