(function () {
  const mode = new URLSearchParams(location.search).get('mode') || 'test';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = window.jQuery;
  const results = [];
  function record(name, pass, detail) {
    results.push({ name, pass: !!pass, detail: detail === undefined ? null : detail });
  }
  function finish() {
    const pre = document.createElement('pre');
    pre.id = 'test-results';
    pre.textContent = JSON.stringify(results, null, 2);
    document.body.appendChild(pre);
  }

  if (mode === 'demo') {
    window.__gm = {
      excludeHosts: ['pan.baidu.com', 'docs.qq.com'],
      autoClickHosts: ['mega.nz', 'pan.quark.cn'],
      autoClickSites: ['127.0.0.1:8777'],
      defaultTargetSites: ['docs.example.org'],
      textLength: 600,
    };
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => { if (window.__menu) window.__menu(); }, 200);
    });
    return;
  }

  if (mode === 'mobile') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(async () => {
        if (window.__menu) window.__menu();
        await wait(500);
        const popup = document.querySelector('.lh-popup');
        const grid = document.querySelector('.lh-grid');
        const content = document.querySelector('.lh-content');
        const r = popup.getBoundingClientRect();
        record('mobile metrics', true, {
          innerWidth: window.innerWidth,
          media: matchMedia('(max-width: 720px)').matches,
          popupWidth: Math.round(r.width),
          popupCssWidth: getComputedStyle(popup).width,
          popupMargin: getComputedStyle(popup).margin,
          popupHeight: Math.round(r.height),
          gridDisplay: getComputedStyle(grid).display,
          gridDirection: getComputedStyle(grid).flexDirection,
          gridColumns: getComputedStyle(grid).gridTemplateColumns,
          gridWidth: Math.round(grid.getBoundingClientRect().width),
          sectionWidths: [...document.querySelectorAll('.lh-section')].map(s => Math.round(s.getBoundingClientRect().width)),
          sectionOrder: [...document.querySelectorAll('.lh-section')].map(s => s.className),
          contentWidth: Math.round(content.getBoundingClientRect().width),
          contentScrollWidth: content.scrollWidth,
          contentScrollHeight: content.scrollHeight,
          contentClientHeight: content.clientHeight,
          contentOverflowY: getComputedStyle(content).overflowY,
        });
        finish();
      }, 300);
    });
    return;
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(run, 400);
  });

  async function openPanel() {
    if (window.Swal && Swal.isVisible()) Swal.close();
    await wait(80);
    window.__menu();
    await wait(80);
    const popup = document.querySelector('.lh-popup');
    if (!popup) throw new Error('settings popup did not open');
    return popup;
  }

  async function confirmBox(confirm) {
    await wait(80);
    const popup = document.querySelector('.swal2-popup:not(.lh-popup)');
    if (!popup) throw new Error('confirm popup did not open');
    if (confirm) Swal.getConfirmButton().click();
    else Swal.getCancelButton().click();
    await wait(120);
  }

  async function run() {
    try {
      const popup = await openPanel();
      const popupRect = popup.getBoundingClientRect();
      const content = popup.querySelector('.lh-content');
      record('popup opens', !!popup && !!content);
      record('desktop width expanded', popupRect.width >= 800, { width: Math.round(popupRect.width), innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio, cssWidth: getComputedStyle(popup).width, media: matchMedia('(max-width: 720px)').matches });
      record('two-column layout', getComputedStyle(popup.querySelector('.lh-grid')).gridTemplateColumns.split(' ').length === 2, getComputedStyle(popup.querySelector('.lh-grid')).gridTemplateColumns);
      record('popup fits viewport height', popupRect.height <= window.innerHeight - 16, { popupHeight: Math.round(popupRect.height), innerHeight: window.innerHeight });
      record('content scrollable', getComputedStyle(content).overflowY === 'auto', getComputedStyle(content).overflowY);
      record('initial switches', {
        redirect: popup.querySelector('#lhRedirectEnabled').checked,
        autoClickAll: popup.querySelector('#lhAutoClickAll').checked,
        addBlank: popup.querySelector('#lhAddBlank').checked,
        relative: popup.querySelector('#lhRelative').checked,
      }, {
        redirect: true, autoClickAll: false, addBlank: true, relative: false,
      });
      record('initial empty lists', popup.querySelector('#lhExcludeList').textContent.trim() === '暂未添加' && popup.querySelector('#lhAutoClickHostList').textContent.trim() === '暂未添加');

      // redirect toggle
      $('#lhRedirectEnabled').prop('checked', false).trigger('change');
      await wait(30);
      record('redirect off stores excludeAll', window.__gm.excludeAll === true && $('#lhExcludeBlock').hasClass('is-disabled') && $('#lhExcludeHost').prop('disabled'), window.__gm.excludeAll);
      $('#lhRedirectEnabled').prop('checked', true).trigger('change');
      await wait(30);
      record('redirect on clears excludeAll', !('excludeAll' in window.__gm) && !$('#lhExcludeBlock').hasClass('is-disabled') && !$('#lhExcludeHost').prop('disabled'));

      // exclude host add / validate
      $('#lhExcludeHost').val('Example.COM').trigger('input');
      $('#lhAddExcludeHost').click();
      await wait(40);
      record('add exclude host', JSON.stringify(window.__gm.excludeHosts) === JSON.stringify(['example.com']) && $('#lhExcludeList .lh-tag-text').text() === 'example.com' && $('#lhExcludeCount').text() === '1 项' && $('#lhExcludeHost').val() === '');
      $('#lhExcludeHost').val('example.com');
      $('#lhAddExcludeHost').click();
      await wait(30);
      record('duplicate host rejected', window.__gm.excludeHosts.length === 1 && $('#lhExcludeError').hasClass('is-visible') && $('#lhExcludeError').text().includes('已经在列表'), $('#lhExcludeError').text());
      $('#lhExcludeHost').val('bad host').trigger('input');
      $('#lhAddExcludeHost').click();
      await wait(30);
      record('invalid host rejected', window.__gm.excludeHosts.length === 1 && $('#lhExcludeError').hasClass('is-visible') && $('#lhExcludeError').text().includes('请输入有效域名'), $('#lhExcludeError').text());
      $('#lhExcludeHost').val('foo.bar.com').trigger('input').trigger($.Event('keydown', { key: 'Enter' }));
      await wait(40);
      record('enter key adds host', JSON.stringify(window.__gm.excludeHosts) === JSON.stringify(['example.com', 'foo.bar.com']) && $('#lhExcludeList .lh-tag').length === 2);

      // delete cancel
      $('#lhExcludeList .lh-tag-del').first().trigger('click');
      await confirmBox(false);
      let reopened = document.querySelector('.lh-popup');
      record('delete cancel keeps host and reopens', !!reopened && window.__gm.excludeHosts.length === 2 && reopened.querySelectorAll('#lhExcludeList .lh-tag').length === 2);
      // delete confirm
      $('#lhExcludeList .lh-tag-del').first().trigger('click');
      await confirmBox(true);
      reopened = document.querySelector('.lh-popup');
      record('delete confirm removes host and reopens', !!reopened && JSON.stringify(window.__gm.excludeHosts) === JSON.stringify(['foo.bar.com']) && reopened.querySelectorAll('#lhExcludeList .lh-tag').length === 1);

      // autoClickAll toggle
      $('#lhAutoClickAll').prop('checked', true).trigger('change');
      await wait(30);
      record('autoClickAll persists', window.__gm.autoClickAll === true);

      // autoClickHosts add
      $('#lhAutoClickHost').val('Pan.Baidu.COM').trigger('input');
      $('#lhAddAutoClickHost').click();
      await wait(40);
      record('add autoClick host', JSON.stringify(window.__gm.autoClickHosts) === JSON.stringify(['pan.baidu.com']) && $('#lhAutoClickHostCount').text() === '1 项');

      // autoClickSites add
      $('#lhAddAutoClickSite').click();
      await wait(40);
      record('add current site to autoClickSites', JSON.stringify(window.__gm.autoClickSites) === JSON.stringify(['127.0.0.1:8777']) && $('#lhAddAutoClickSite').prop('disabled') && $('#lhAddAutoClickSite').text() === '当前站点已添加' && $('#lhAutoClickSiteList .lh-tag-badge').text() === '当前' && $('#lhAutoClickSiteCount').text() === '1 项');
      // delete site
      $('#lhAutoClickSiteList .lh-tag-del').trigger('click');
      await confirmBox(true);
      reopened = document.querySelector('.lh-popup');
      record('delete autoClick site', !!reopened && !('autoClickSites' in window.__gm) && !reopened.querySelector('#lhAddAutoClickSite').disabled);

      // slider + willClose
      $('#lhLimitText').val(650).trigger('input');
      await wait(20);
      record('slider updates pill and fill', $('#lhLimitTextValue').text() === '650' && $('#lhLimitText')[0].style.getPropertyValue('--lh-range') === '75%', { value: $('#lhLimitTextValue').text(), fill: $('#lhLimitText')[0].style.getPropertyValue('--lh-range') });
      Swal.close();
      await wait(120);
      record('slider saved on close', window.__gm.textLength === 650, window.__gm.textLength);
      await openPanel();
      record('slider restored', Number($('#lhLimitText').val()) === 650 && $('#lhLimitTextValue').text() === '650');

      // new tab toggles
      $('#lhRelative').prop('checked', true).trigger('change');
      await wait(20);
      $('#lhAddBlank').prop('checked', false).trigger('change');
      await wait(30);
      record('addBlank off disables relative', window.__gm.isAddBlank === false && $('#lhRelative').prop('disabled') && $('#lhRelativeSwitch').hasClass('is-disabled'));
      $('#lhAddBlank').prop('checked', true).trigger('change');
      await wait(30);
      record('addBlank on re-enables relative', window.__gm.isAddBlank === true && !$('#lhRelative').prop('disabled') && !$('#lhRelativeSwitch').hasClass('is-disabled'));
      record('relative persisted', window.__gm.relative === true);

      // defaultTargetSites add
      $('#lhAddDefaultTarget').click();
      await wait(40);
      record('add default target site', JSON.stringify(window.__gm.defaultTargetSites) === JSON.stringify(['127.0.0.1:8777']) && $('#lhDefaultTargetNotice').hasClass('is-visible') && $('#lhAddBlank').prop('disabled') && $('#lhRelative').prop('disabled') && $('#lhTargetOptions').hasClass('is-disabled') && $('#lhDefaultTargetList .lh-tag-badge').text() === '当前');
      $('#lhDefaultTargetList .lh-tag-del').trigger('click');
      await confirmBox(true);
      reopened = document.querySelector('.lh-popup');
      record('delete default target site restores options', !!reopened && !('defaultTargetSites' in window.__gm) && !reopened.querySelector('#lhDefaultTargetNotice').classList.contains('is-visible') && !reopened.querySelector('#lhAddBlank').disabled && !reopened.querySelector('#lhRelative').disabled);

      // reset slider to default and verify storage cleanup
      $('#lhLimitText').val(500).trigger('input');
      Swal.close();
      await wait(120);
      record('slider reset to default deletes key', !('textLength' in window.__gm), window.__gm.textLength);

      record('notices fired', window.__notices.length >= 3, window.__notices);
    } catch (e) {
      record('exception', false, String(e && e.stack || e));
    }
    finish();
  }
})();
