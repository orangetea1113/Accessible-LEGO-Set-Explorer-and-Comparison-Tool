// scripts/fetch-sets.js
// Fetches popular LEGO sets from Rebrickable API and generates js/sets-data.js
// Preserves the original 5 sets and adds 20 new ones with correct theme names.
//
// Usage:
//   node scripts/fetch-sets.js <YOUR_API_KEY>
//   or set env var: set REBRICKABLE_KEY=xxx && node scripts/fetch-sets.js

const https = require('https');
const fs   = require('fs');
const path  = require('path');

const API_KEY = process.argv[2] || process.env.REBRICKABLE_KEY;

if (!API_KEY) {
    console.error('Usage: node fetch-sets.js <API_KEY>');
    console.error('   or: set REBRICKABLE_KEY=xxx && node fetch-sets.js');
    process.exit(1);
}

// ---------- helpers ----------
function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

function apiGet(apiPath) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'rebrickable.com',
            path: `/api/v3${apiPath}`,
            headers: { 'Authorization': `key ${API_KEY}` }
        };
        https.get(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`API ${res.statusCode}: ${data.slice(0, 200)}`));
                } else {
                    try { resolve(JSON.parse(data)); }
                    catch (e) { reject(e); }
                }
            });
        }).on('error', reject);
    });
}

function downloadImage(setNum, imageUrl) {
    return new Promise((resolve) => {
        const outPath = path.join('images', `${setNum}.jpg`);
        const file = fs.createWriteStream(outPath);
        https.get(imageUrl, (res) => {
            res.pipe(file);
            file.on('finish', () => { file.close(); resolve(outPath); });
        }).on('error', () => { fs.unlinkSync(outPath); resolve(null); });
    });
}

// ---------- data mappers ----------
const THEME_KEY_MAP = {
    'Star Wars':           'star-wars',
    'Harry Potter':        'harry-potter',
    'Art':                 'art',
    'City':                'city',
    'Technic':             'technic',
    'Friends':             'friends',
    'IDEAS':               'ideas',
    'NINJAGO':             'ninjago',
    'Disney':              'disney',
    'Super Heroes Marvel': 'marvel',
    'Super Heroes DC':    'dc',
};

function getThemeKey(themeName) {
    if (THEME_KEY_MAP[themeName]) return THEME_KEY_MAP[themeName];
    return themeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function estimateDifficulty(pieceCount) {
    if (pieceCount < 300)  return 'Easy';
    if (pieceCount < 800)  return 'Medium';
    return 'Hard';
}

function estimateBuildTime(pieceCount) {
    if (pieceCount < 200)  return '1 - 2 hours';
    if (pieceCount < 500)  return '2 - 5 hours';
    if (pieceCount < 1000) return '5 - 10 hours';
    if (pieceCount < 2000) return '10 - 20 hours';
    return '20+ hours';
}

function getTimeKey(buildTime) {
    if (buildTime.includes('1 - 2')) return '0-2';
    if (buildTime.includes('2 - 5')) return '2-5';
    if (buildTime.includes('5 - 10')) return '5-10';
    if (buildTime.includes('10 - 20')) return '10-20';
    return 'over-20';
}

function estimateAccessibility(pieceCount, themeName) {
    if (pieceCount < 200)  return 'Large pieces, easy to handle';
    if (pieceCount < 500)  return 'Color-coded instructions';
    if (themeName === 'Star Wars' || themeName === 'Technic') return 'Complex build techniques';
    return 'Standard instructions';
}

// Safely parse existing sets-data.js (which has "window.LEGO_SET_DATA = ..." prefix)
function loadOriginalSets() {
    const p = path.join(__dirname, '..', 'js', 'sets-data.js.bak');
    if (!fs.existsSync(p)) return {};
    try {
        const src = fs.readFileSync(p, 'utf8');
        // Extract the object literal between { and the last }
        const m = src.match(/window\.LEGO_SET_DATA\s*=\s*(\{[\s\S]*?\});/);
        if (!m) return {};
        // Use Function constructor (safe: only LEGO_SET_DATA format, no require/process)
        const fn = new Function(`return ${m[1]}`);
        const data = fn();
        console.log(`  Loaded ${Object.keys(data).length} original sets from .bak file.`);
        return data;
    } catch (e) {
        console.warn('  Could not load original sets:', e.message);
        return {};
    }
}

// ---------- main ----------
async function main() {
    // 0. Load original 5 sets
    const originalData = loadOriginalSets();

    // 1. Fetch popular sets (sorted by num_parts desc = big/popular sets)
    console.log('Fetching popular sets...');
    const data  = await apiGet('/lego/sets/?page_size=30&ordering=-num_parts');
    const sets  = (data.results || []).filter(s => s.set_num && s.name);
    await sleep(500);

    // 2. Collect unique theme IDs and fetch their names
    const themeIds = [...new Set(sets.map(s => s.theme).filter(Boolean))];
    console.log(`  Fetching ${themeIds.length} theme names...`);
    const themeNameMap = {};
    for (const tid of themeIds) {
        try {
            const td = await apiGet(`/lego/themes/${tid}/`);
            themeNameMap[tid] = td.name || 'Unknown';
            await sleep(200);
        } catch (e) {
            themeNameMap[tid] = 'Unknown';
        }
    }

    const results = {};
    const limit = Math.min(sets.length, 20);

    for (let i = 0; i < limit; i++) {
        const s = sets[i];
        const setNum = s.set_num.replace(/:/g, '-');
        const themeName = themeNameMap[s.theme] || 'Unknown';
        console.log(`[${i + 1}/${limit}] Processing ${setNum}: ${s.name}  (theme: ${themeName})`);

        try {
            const details = await apiGet(`/lego/sets/${encodeURIComponent(s.set_num)}/`);
            await sleep(400);

            // Download image
            let localImage = `images/${setNum}.jpg`;
            if (details.set_img_url) {
                console.log(`  Downloading image...`);
                const downloaded = await downloadImage(setNum, details.set_img_url);
                if (!downloaded) localImage = 'images/placeholder.jpg';
            }

            const difficulty = estimateDifficulty(s.num_parts);
            const buildTime  = estimateBuildTime(s.num_parts);

            results[setNum] = {
                id:             setNum,
                name:           s.name,
                image:          localImage,
                alt:            `LEGO ${s.name}`,
                theme:          themeName,
                themeKey:       getThemeKey(themeName),
                difficulty:     difficulty,
                difficultyKey:  difficulty.toLowerCase(),
                buildTime:      buildTime,
                timeKey:        getTimeKey(buildTime),
                accessibility:  estimateAccessibility(s.num_parts, themeName),
            };

        } catch (e) {
            console.warn(`  Skipping ${setNum}: ${e.message}`);
        }
    }

    // 3. Merge with original sets (keep original 5 sets)
    const merged = { ...originalData, ...results };
    const newCount  = Object.keys(results).length;
    const origCount = Object.keys(originalData).length;

    // 4. Write js/sets-data.js
    const entries = Object.entries(merged)
        .map(([id, obj]) => {
            const vals = Object.entries(obj)
                .map(([k, v]) => `        ${k}: ${JSON.stringify(v)}`)
                .join(',\n');
            return `    '${id}': {\n${vals},\n    }`;
        })
        .join(',\n\n');

    const output   = `window.LEGO_SET_DATA = {\n${entries}\n};\n`;
    const outPath = path.join(__dirname, '..', 'js', 'sets-data.js');
    fs.writeFileSync(outPath, output, 'utf8');
    console.log(`\nGenerated ${outPath} with ${Object.keys(merged).length} sets (${origCount} original + ${newCount} new).`);
}

main().catch(e => {
    console.error('Fatal error:', e.message);
    process.exit(1);
});
