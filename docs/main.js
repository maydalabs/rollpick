(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const put = (selector, text) => { $(selector).textContent = text; };
  const on = (selector, fn) => all(selector).forEach(button => button.addEventListener('click', () => fn(button)));
  const toggle = (key,value) => all('[data-' + key + ']').forEach(button => button.setAttribute('aria-pressed', button.dataset[key] === value));
  const clips = {
    A: ['media/A.mp4','media/A.jpg','media/A.vtt','The backlog'],
    B: ['media/B.mp4','media/B.jpg','media/B.vtt','The choice'],
    C: ['media/C.mp4','media/C.jpg','media/C.vtt','The walkthrough']
  };
  const theater = $('#theater'), video = $('#theater video');
  let sequence = false, playing = '', generation = 0;
  // The three muted previews share a clock. The main player has the complete sound and captions.
  const samples = all('.poster video');
  let comparing = false, frame = 0, attempt = 0;
  function finishCompare(message) {
    if (!comparing) return;
    ++attempt;
    comparing = false;
    cancelAnimationFrame(frame);
    for (const v of samples) {
      v.pause();
      v.load(); // Return to the illustrated poster.
    }
    $('.rack').classList.remove('previewing');
    $('#compare').setAttribute('aria-pressed','false');
    put('#compare span','Compare the first 3 seconds');
    put('#syncStatus',message || 'Preview stopped.');
  }
  function syncFrame() {
    if (!comparing) return;
    const clock = Math.min(...samples.map(v => v.currentTime));
    if (clock >= 2.97) return finishCompare('Preview complete. Choose an ad to watch with sound.');
    for (const v of samples) {
      if (!v.seeking && v.currentTime > clock + 0.12) v.currentTime = clock;
    }
    frame = requestAnimationFrame(syncFrame);
  }
  on('#compare', async () => {
    if (comparing) return finishCompare();
    const session = ++attempt;
    comparing = true;
    $('.rack').classList.add('previewing');
    $('#compare').setAttribute('aria-pressed','true');
    put('#compare span','Stop comparison');
    put('#syncStatus','Playing three muted openings together.');
    try {
      await Promise.all(samples.map(v => { v.muted = true; return v.play(); }));
      if (session !== attempt) return;
      for (const v of samples) v.currentTime = 0;
      syncFrame();
    } catch {
      if (session === attempt) finishCompare('Select one of the three ads to play it individually.');
    }
  });
  on('[data-try],[data-vote]',() => finishCompare());
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishCompare(); });
  function play(id,reel = false) {
    finishCompare();
    const [src,cover,captions,name] = clips[id];
    sequence = reel;
    playing = id;
    const version = ++generation;
    if (!theater.open) theater.showModal();
    $(".endActions").hidden = false;
    put('#playing', id + ' / ' + name + '  ·  10s');
    put('#playerMsg', reel ? 'Playing all three  ·  ' + ('ABC'.indexOf(id) + 1) + ' of 3' : 'Choose a clip or try Rollpick yourself.');
    toggle('clip',id);
    $('#all').setAttribute('aria-pressed',reel);
    video.setAttribute('aria-label','Rollpick ad ' + id + ', ' + name);
    const track = document.createElement('track');
    Object.assign(track, {kind:'captions', srclang:'en', label:'English', src:captions});
    video.replaceChildren(track);
    video.poster = cover;
    video.src = src;
    video.play().catch(() => {
      if (version === generation) put('#playerMsg','Use the player controls to start the clip.');
    });
  }
  on('[data-ad]', b => play(b.dataset.ad));
  on('[data-clip]', b => play(b.dataset.clip));
  on('#all, #reel',() => play('A',true));
  on('#toApp',() => { theater.close(); $('.try').click(); });
  on('#toVote',() => {
    theater.close();
    $('#predict').scrollIntoView({block:'center'});
    $('[data-vote]').focus({preventScroll:true});
  });
  on('#close',() => theater.close());
  theater.addEventListener('click',e => {
    if (e.target !== theater) return;
    const r = theater.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) theater.close();
  });
  theater.addEventListener('close',() => {
    generation++;
    sequence = false;
    video.pause();
    video.removeAttribute('src');
    video.replaceChildren();
    video.load();
  });
  video.addEventListener('ended',() => {
    if (sequence && playing !== 'C' && theater.open) play(playing === 'A' ? 'B' : 'C',true);
    else {
      put('#playerMsg', sequence ? 'That’s all three. Which would you back?' : 'Replay or pick another opening.');
      sequence = false;
      $('#all').setAttribute('aria-pressed',false);
    }
  });

  const { rows:base, metrics, scenario, csv } = globalThis.RollModel;
  const goals = {
    views: ['3-second views', 'Per 1k views', 'B asks viewers to choose between two shots. In this simulation, 41% stay for three seconds. Only 20% of clickers install.'],
    clicks: ['Clicks','Per click','B turns 2.5% of impressions into clicks. A attracts fewer clicks, yet converts 30% of them into installs.'],
    installs: ['Installs','Per install','A brings in 600 installers at $2 each. Check how many choose a favorite before spending more.'],
    keepers: ['First saves','Per save','C gets 400 installs, the fewest of the three. But 60% save a shot. That’s twice as many first saves as A at half the cost per save.'],
    returns: ['Repeat savers on day 7','Per return','C brings back 24% of its installers on day seven, versus 5% for A. Return rates are assumptions here. A real test needs eight full days of follow-up.']
  };
  const num = x => x.toLocaleString('en-US');
  const money = x => x === null ? '—' : '$' + x.toFixed(2);
  const pct = x => (x * 100).toLocaleString('en-US',{maximumFractionDigits:2}) + '%';
  const fields = [
    ['Spend','spend',money],['Impressions','impressions',num],['3s views','views',num],['Hook rate','hook',pct],
    ['Clicks','clicks',num],['CTR','ctr',pct],['Installs','installs',num],['Click → install','cvr',pct],['CPI','cpi',money],
    ['First saves','keepers',num],['First save rate','activation',pct],['Cost / save','cpa',money],['Day 7 saves','returns',num],
    ['Day 7 / installs','d7',pct],['Cost / return','cpr',money]
  ];
  let goal = 'keepers', pick = null;
  const sliders = all('[data-rate]');
  function draw() {
    toggle('goal',goal);
    const [title,unit,insight] = goals[goal];
    const rates = Object.fromEntries(sliders.map(s => [s.dataset.rate,Number(s.value)/100]));
    const rows = scenario(base,rates);
    const baseline = rows.every((r,i) => r.keepers === base[i].keepers);
    const max = Math.max(...rows.map(r => r[goal]));
    const tops = rows.filter(r => r[goal] === max);
    const winner = tops[0], tied = tops.length > 1;
    const cost = r => r[goal] ? r.spend * (goal === 'views' ? 1000 : 1) / r[goal] : null;
    put('#metricTitle',title);
    put('#unit',unit);
    for (const r of rows) {
      const lane = $('.lane.' + r.id);
      lane.querySelector('.bar').style.width = max ? 'calc((100% - var(--gutter)) * ' + (r[goal]/max).toFixed(5) + ')' : '0%';
      lane.querySelector('.track strong').textContent = num(r[goal]);
      lane.querySelector('.cost').textContent = money(cost(r));
      lane.classList.toggle('best', max > 0 && r[goal] === max);
      put('.slider.'+r.id+' output',pct(rates[r.id]) + ' → ' + r.keepers + ' saves · ' + money(metrics(r).cpa) + ' each');
      $('#rate'+r.id).setAttribute('aria-valuetext',pct(rates[r.id]));
    }
    put('.simtag',baseline ? 'Simulated campaign' : 'Custom simulation');
    put('#champ',!max ? 'No winner' : tied ? tops.map(r => r.id).join(' + ') + ' tie' : 'Winner  /  ' + winner.id + '  ·  ' + clips[winner.id][3]);
    put('#bigNum',max ? money(cost(winner)) + ' ' + unit.toLowerCase() : 'No saves yet');
    let note = insight;
    if (!baseline && ['keepers','returns'].includes(goal)) {
      note = !max ? 'No one reaches this step. With zero completions, a cost per person cannot be calculated.' :
        tied ? 'The leading ads have the same outcome at equal spend. Try day-seven saves as a second check.' :
        goal === 'keepers' ? winner.id + ' turns ' + pct(rates[winner.id]) + ' of ' + num(winner.installs) + ' installs into ' + num(max) + ' first saves. The original ad spend hasn’t changed.' :
        winner.id + ' brings back ' + num(max) + ' people on day seven. That’s ' + pct(metrics(winner).d7) + ' of its installers.';
    }
    put('#insight',note);
    const rival = Math.max(rows[1].keepers,rows[2].keepers);
    const exact = rival / 6;
    const beat = Math.floor(exact) + 1;
    put('#threshold', 'A needs ' + beat + '% to beat both other ads on first saves.' + (Number.isInteger(exact) && rival > 0 ? ' At ' + exact + '% it ties for first with ' + rival + ' saves.' : ' The higher of B and C has ' + rival + ' saves.'));
    if (pick) {
      $('#voted').hidden = false;
      const r = rows.find(r => r.id === pick);
      put('#voted','You backed ' + pick + '. ' + (baseline ? 'In the original simulation' : 'At these rates') + ', it earns ' + r.keepers + ' first saves' + (r.keepers ? ' at ' + money(metrics(r).cpa) + ' each.' : '.'));
    }
    const combined = rows.map(r => ({...r,...metrics(r)}));
    $('#rows').innerHTML = fields.map(([label,key,format]) => '<tr><th scope="row">' + label + '</th>' + combined.map(r => '<td>' + format(r[key]) + '</td>').join('') + '</tr>').join('');
    $('#export').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv(rows));
  }
  on('[data-goal]',b => {goal = b.dataset.goal; draw();});
  on('[data-vote]',b => {
    pick = b.dataset.vote;
    toggle('vote',pick);
    goal = 'keepers';
    draw();
    $('#results').scrollIntoView();
  });
  sliders.forEach(s => s.addEventListener('input',() => {
    if (goal !== 'returns') goal = 'keepers';
    draw();
  }));
  on('#reset',() => {sliders.forEach(s => s.value = s.defaultValue);draw();});
  draw();
})();
