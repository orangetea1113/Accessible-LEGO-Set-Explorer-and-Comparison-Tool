const fs = require('fs');
const path = require('path');
const dir = __dirname;

const files = [
  'js/state.js',
  'js/shell.js',
  'js/supabase-config.js',
  'js/supabase-auth.js',
  'js/supabase-sync.js',
  'js/sets-data.js',
  'js/browse.js',
  'js/image-lightbox.js'
];

files.forEach(f => {
  const fullPath = path.join(dir, f);
  try {
    const code = fs.readFileSync(fullPath, 'utf8');
    new Function(code); // parse-only check
    console.log('OK: ' + f + ' (' + code.length + ' bytes)');
  } catch (e) {
    console.log('ERROR in ' + f + ': ' + e.message);
  }
});
