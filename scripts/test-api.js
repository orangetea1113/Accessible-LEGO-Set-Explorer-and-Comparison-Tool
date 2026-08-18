const https = require('https');
const options = {
    hostname: 'rebrickable.com',
    path: '/api/v3/lego/sets/75192-1/?key=e74b4f40f65e01a7a19a24aa17d91c3e',
    headers: {}
};
https.get(options, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => {
        const j = JSON.parse(d);
        console.log('theme:', JSON.stringify(j.theme));
        console.log('name:', j.name);
        console.log('set_img_url:', j.set_img_url);
        console.log('num_parts:', j.num_parts);
    });
}).on('error', e => console.error(e));
