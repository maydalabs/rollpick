const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const docs = path.join(__dirname,'../docs');
const html = fs.readFileSync(path.join(docs,'index.html'),'utf8');

test('all three playable clips precede the interactive prediction and results', () => {
  const gallery = html.slice(0,html.indexOf('id="predict"'));
  assert.equal((gallery.match(/<video /g)||[]).length,3);
  for (const id of 'ABC') {
    assert.ok(gallery.includes('src="media/'+id+'.mp4" poster="media/'+id+'.jpg"'));
    assert.ok(gallery.includes('data-ad="'+id+'"'));
    assert.ok(html.includes('data-vote="'+id+'"'));
  }
  assert.ok(gallery.includes('id="compare"'));
  assert.ok(html.indexOf('id="results"') > gallery.length);
});

test('public assets and section links resolve, and baseline CSV matches the model', () => {
  for (const [,ref] of html.matchAll(/(?:src|href|poster)="([^"]+)"/g)) {
    if (ref.startsWith('#')) assert.ok(html.includes('id="'+ref.slice(1)+'"'),ref);
    else if (!ref.startsWith('https:')) assert.ok(fs.existsSync(path.join(docs,ref)),ref);
  }
  assert.equal(fs.readFileSync(path.join(docs,'rollpick-simulated.csv'),'utf8'),require('../docs/model.js').csv());
  assert.ok(html.includes('Fictional app and simulated results.'));
});
