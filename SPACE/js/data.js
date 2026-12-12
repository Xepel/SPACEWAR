// ============================================================
// STAR STRIKE — game data: bosses, ships, i18n, level rules
// ============================================================

// pattern keys: fan, burst, burstAll, sweep, ring, spiral, shards, missiles, summonD, summonK, summonF
// fx: orbit (ghoomte orbs), rings (ghoomte rings), flap (pankh), glows [[x,y,size]]
export const BOSSES = [
  { key:'boss1',  en:'Scorpius Dreadnought', hi:'स्कॉर्पियस ड्रेडनॉट', dEn:'Dodge the tail laser sweep by moving up or down', dHi:'पूँछ की लेज़र से ऊपर-नीचे होकर बचो', tint:0xff3355, pats:['fan','burst','sweep','burstAll'], glows:[[0,-0.03,7],[0.05,0.27,6]], size:58 },
  { key:'boss2',  en:'Violet Hivemind', hi:'वायलेट हाइवमाइंड', dEn:'A storm of spiral bullets and drone swarms', dHi:'घूमती गोलियों का तूफ़ान और ड्रोन सेना', tint:0xb45cff, pats:['spiral','shards','summonD','ring'], orbit:true, glows:[[0,0.08,10]], size:56 },
  { key:'boss3',  en:'Helios Fortress', hi:'हीलियोस किला', dEn:'Plasma cannons and homing missiles — shoot the missiles down', dHi:'प्लाज़्मा तोपें और होमिंग मिसाइलें — मिसाइलें गिराओ', tint:0xff9a3c, pats:['burstAll','missiles','ring','sweep'], rings:true, glows:[[0,-0.02,9]], size:58 },
  { key:'boss4',  en:'Emperor Nyx', hi:'सम्राट निक्स', dEn:'Emperor of the first armada', dHi:'पहले आर्मडा का सम्राट', tint:0xff3dd5, pats:['fan','spiral','missiles','summonK','sweep'], flap:true, glows:[[0,0.02,8],[-0.025,0.27,3],[0.025,0.27,3]], size:64 },
  { key:'boss5',  en:'Kraken Leviathan', hi:'क्रैकन लेविथान', dEn:'Tentacles that rain bullets from every side', dHi:'हर तरफ़ से गोलियाँ बरसाते तंबू', tint:0x2ee6c8, pats:['shards','ring','fan','summonD'], orbit:true, size:60 },
  { key:'boss6',  en:'Iron Colossus', hi:'आयरन कोलोसस', dEn:'A war mech with heavy arm cannons', dHi:'भारी तोपों वाला युद्ध रोबोट', tint:0x6fa8ff, pats:['burstAll','sweep','missiles','burst'], glows:[[0,0.25,6]], size:60 },
  { key:'boss7',  en:'Inferno Phoenix', hi:'इन्फर्नो फ़ीनिक्स', dEn:'Wings of fire — spiral flames', dHi:'आग के पंख — घूमती लपटें', tint:0xff7a1a, pats:['spiral','fan','ring','sweep'], flap:true, size:64 },
  { key:'boss8',  en:'Void Serpent', hi:'वॉइड सर्पेंट', dEn:'The coiled dragon of darkness', dHi:'अंधकार का कुंडली मारे ड्रैगन', tint:0x9a5cff, pats:['sweep','spiral','summonK','burst'], size:60 },
  { key:'boss9',  en:'Frost Wyrm', hi:'फ्रॉस्ट वर्म', dEn:'Icy breath freezes the void', dHi:'बर्फ़ीली साँस अंतरिक्ष जमा देती है', tint:0x7fe8ff, pats:['fan','ring','sweep','shards'], flap:true, size:62 },
  { key:'boss10', en:'Hydra Triad', hi:'हाइड्रा ट्रायड', dEn:'Three heads, three attacks at once', dHi:'तीन सिर, एक साथ तीन हमले', tint:0x4dff7a, pats:['burstAll','fan','missiles','summonF'], size:62 },
  { key:'boss11', en:'Obsidian Mantis', hi:'ऑब्सिडियन मैंटिस', dEn:'Scythe arms slice the sky', dHi:'हँसिया जैसी भुजाएँ आसमान चीरती हैं', tint:0x8aff3d, pats:['sweep','fan','burst','summonK'], size:60 },
  { key:'boss12', en:'Solar Ark', hi:'सोलर आर्क', dEn:'A blazing sun core of pure energy', dHi:'शुद्ध ऊर्जा का धधकता सूरज', tint:0xffe066, pats:['ring','spiral','burstAll','missiles'], rings:true, size:62 },
  { key:'boss13', en:'Plague Hive Queen', hi:'प्लेग हाइव क्वीन', dEn:'She births endless swarms', dHi:'वो अनगिनत झुंड पैदा करती है', tint:0xb6ff4d, pats:['summonD','summonK','spiral','shards'], orbit:true, size:62 },
  { key:'boss14', en:'Thunder Titan', hi:'थंडर टाइटन', dEn:'Lightning storms crackle around it', dHi:'चारों ओर बिजली के तूफ़ान', tint:0x66ccff, pats:['sweep','burstAll','ring','burst'], rings:true, size:62 },
  { key:'boss15', en:'Nebula Wraith', hi:'नेबुला रेथ', dEn:'A ghost woven from stars', dHi:'तारों से बना भूत', tint:0xc28cff, pats:['spiral','shards','fan','summonD'], orbit:true, size:62 },
  { key:'boss16', en:'Crimson Behemoth', hi:'क्रिमसन बेहेमथ', dEn:'An armored beast that charges', dHi:'कवचधारी दानव जो सीधा हमला करता है', tint:0xff3b3b, pats:['fan','burst','missiles','sweep'], size:62 },
  { key:'boss17', en:'Quantum Eye', hi:'क्वांटम आई', dEn:'It sees every move you make', dHi:'वो तुम्हारी हर चाल देखता है', tint:0xbff6ff, pats:['ring','spiral','shards','burst'], orbit:true, rings:true, size:58 },
  { key:'boss18', en:'Lava Golem', hi:'लावा गोलेम', dEn:'Molten rock and fire', dHi:'पिघली चट्टान और आग', tint:0xff6a00, pats:['burstAll','ring','fan','summonF'], size:62 },
  { key:'boss19', en:'Star Devourer', hi:'स्टार डिवाउरर', dEn:'A black hole that eats stars', dHi:'तारों को खाने वाला ब्लैक होल', tint:0xff4ae0, pats:['spiral','ring','missiles','summonK'], rings:true, size:62 },
  { key:'boss20', en:'Spectral Manta', hi:'स्पेक्ट्रल मंटा', dEn:'A gliding mothership of light', dHi:'रोशनी का तैरता मदरशिप', tint:0x5c7bff, pats:['sweep','fan','shards','summonF'], flap:true, size:66 },
  { key:'boss21', en:'Chrono Sentinel', hi:'क्रोनो सेंटिनल', dEn:'Master of time itself', dHi:'समय का मालिक', tint:0xd4a640, pats:['ring','spiral','burstAll','missiles'], rings:true, size:62 },
  { key:'boss22', en:'Venom Arachnid', hi:'वेनम अरैक्निड', dEn:'Eight legs, endless poison', dHi:'आठ टाँगें, अनंत ज़हर', tint:0x5cff3d, pats:['shards','fan','summonD','sweep'], size:62 },
  { key:'boss23', en:'Abyss Leviathan', hi:'अबिस लेविथान', dEn:'The giant from the deep void', dHi:'गहरे अंतरिक्ष का विशालकाय', tint:0x3dd5ff, pats:['spiral','ring','summonK','missiles'], size:66 },
  { key:'boss24', en:'Galaxy Warlord', hi:'गैलेक्सी वॉरलॉर्ड', dEn:'His energy sword cuts through fleets', dHi:'उसकी ऊर्जा तलवार बेड़े काट देती है', tint:0xff3355, pats:['sweep','fan','burstAll','summonF','missiles'], size:64 },
  { key:'boss25', en:'Omega Overlord', hi:'ओमेगा ओवरलॉर्ड', dEn:'The final god of the void', dHi:'अंतरिक्ष का अंतिम देवता', tint:0xfff1b8, pats:['spiral','fan','ring','missiles','summonK','sweep','shards'], flap:true, orbit:true, size:70 },
];

export const SHIPS = [
  { key:'player', wpn:'twin', en:'X-9 Nova',      hi:'X-9 नोवा',      hp:100, speed:7.0, fire:.140, dmg:1.0, cost:0,     cur:'coin', trail:0x5fe9ff },
  { key:'ship2', wpn:'flame',  en:'Phoenix',       hi:'फ़ीनिक्स',       hp:110, speed:7.5, fire:.130, dmg:1.1, cost:2500,  cur:'coin', trail:0xff8a3d },
  { key:'ship3', wpn:'needle',  en:'Viper',         hi:'वाइपर',         hp:90,  speed:9.0, fire:.120, dmg:1.05,cost:4000,  cur:'coin', trail:0x9dff4d },
  { key:'ship4', wpn:'cannon',  en:'Raptor',        hi:'रैप्टर',         hp:140, speed:6.5, fire:.150, dmg:1.3, cost:6500,  cur:'coin', trail:0xffa040 },
  { key:'ship5', wpn:'plasma',  en:'Nebula',        hi:'नेबुला',         hp:105, speed:8.5, fire:.110, dmg:1.15,cost:40,    cur:'gold', trail:0xff5de0 },
  { key:'ship6', wpn:'missile',  en:'Titan',         hi:'टाइटन',         hp:180, speed:6.0, fire:.160, dmg:1.5, cost:12000, cur:'coin', trail:0x5f9dff },
  { key:'ship7', wpn:'beam',  en:'Specter',       hi:'स्पेक्टर',        hp:125, speed:9.5, fire:.100, dmg:1.25,cost:90,    cur:'gold', trail:0xbfe8ff },
  { key:'ship8', wpn:'mega',  en:'Solaris',       hi:'सोलारिस',        hp:165, speed:9.0, fire:.090, dmg:1.6, cost:200,   cur:'gold', trail:0xffe066 },
];

export const UPGRADES = [
  { key:'hull',   max:10, base:300, icon:'🛡', en:'Hull Armor',   hi:'हल कवच',      dEn:'+8 max hull per level',   dHi:'हर लेवल पर +8 हल' },
  { key:'power',  max:10, base:400, icon:'✦', en:'Firepower',    hi:'फ़ायरपावर',     dEn:'+12% bullet damage',      dHi:'+12% गोली की ताक़त' },
  { key:'magnet', max:8,  base:250, icon:'◎', en:'Magnet Range', hi:'मैग्नेट रेंज',   dEn:'Pull loot from further',  dHi:'दूर से लूट खींचो' },
  { key:'coin',   max:10, base:350, icon:'¢', en:'Coin Bonus',   hi:'सिक्का बोनस',   dEn:'+10% coins from loot',    dHi:'लूट से +10% सिक्के' },
];
export const upCost = (u, lvl) => Math.round(u.base * Math.pow(lvl + 1, 1.45) / 10) * 10;

export const TOTAL_LEVELS = 250;
export const isBossLevel = n => n % 10 === 0;
export const bossOf = n => BOSSES[n / 10 - 1];
export function levelRules(n) {
  const types = ['drone', 'fighter', 'fighter'];
  if (n >= 4) types.push('asteroid');
  if (n >= 12) types.push('bomber');
  if (n >= 22) types.push('kamikaze');
  if (n >= 40) types.push('fighter', 'kamikaze');
  if (n >= 80) types.push('bomber');
  return {
    need: 12 + Math.min(18, Math.floor(n / 6)),
    spawn: Math.max(.42, 1.45 - n * .006),
    hpMul: 1 + (n - 1) * .012,
    bulletMul: 1 + Math.min(.6, n * .003),
    types,
    coins: 10 + n * 2,
  };
}
export const bossHP = idx => Math.round(300 * (1 + idx * .36));

// ---------------- i18n ----------------
export const STR = {
  en: {
    tagline:'The enemy armada has invaded the galaxy. Clear 250 levels, collect coins and gold, and defeat 25 bosses.',
    play:'PLAY', levels:'LEVELS', vs:'VS MODE', hangar:'HANGAR', shop:'SHOP', settings:'SETTINGS', back:'BACK',
    level:'LEVEL', sector:'SECTOR', hull:'Hull', shield:'Shield', score:'Score', wpn:'WPN',
    coins:'Coins', gold:'Gold', lives:'Lives', nextLife:'next ♥ in',
    levelClear:'LEVEL CLEAR', bossDefeated:'BOSS DEFEATED', next:'NEXT LEVEL', map:'LEVEL MAP', earned:'Earned this level',
    destroyed:'SHIP DESTROYED', reviveAd:'REVIVE HERE · WATCH AD', retry:'RETRY · USE 1 ♥', menu:'MENU',
    noLives:'No lives left! Get an extra life to keep playing.', adLife:'WATCH AD · +1 ♥', buyLife:'BUY 1 ♥ · 15 GOLD',
    ad:'ADVERTISEMENT', adDemo:'Demo ad placeholder', adWait:'Reward in', claim:'CLAIM REWARD',
    owned:'OWNED', select:'SELECT', selected:'IN USE', buy:'BUY', max:'MAX',
    stHp:'Hull', stSpeed:'Speed', stFire:'Fire rate', stDmg:'Damage',
    upgrades:'UPGRADES', items:'ITEMS & LIVES', freebies:'FREE REWARDS',
    life1:'Extra Life', life1d:'+1 ♥', lifeFull:'Refill Lives', lifeFulld:'Fill all ♥',
    boostShield:'Start Shield', boostShieldd:'Next level starts with a shield',
    boostWpn:'Weapon Boost', boostWpnd:'Next level starts at weapon Lv3',
    exchange:'Exchange', exchanged:'1000 coins → 5 gold',
    freeCoins:'+250 Coins', freeGold:'+3 Gold', watchAd:'WATCH AD',
    vsTitle:'VS MODE', vsCpu:'VS CPU ACE', vsCpud:'1v1 duel against a rival ace. Best of 3 rounds. Win coins and gold.',
    vs2p:'2 PLAYERS', vs2pd:'Same keyboard: P1 = WASD / mouse, P2 = arrow keys. Best of 3.',
    round:'ROUND', youWin:'YOU WIN', youLose:'YOU LOSE', p1wins:'PLAYER 1 WINS', p2wins:'PLAYER 2 WINS', rival:'RIVAL ACE', p2:'PLAYER 2',
    rematch:'REMATCH',
    language:'Language', view:'Camera View (TPP / FPP)', sound:'Sound', on:'ON', off:'OFF',
    saveCode:'Save code', saveHelp:'Progress resets when the page reloads. Copy this code to keep your coins, ships and levels — paste it back here to restore.',
    load:'LOAD', copy:'COPY', loaded:'Progress loaded!', badCode:'Invalid code',
    paused:'PAUSED', resume:'RESUME', quit:'QUIT TO MENU',
    warning:'WARNING', locked:'Locked', notEnough:'Not enough!', purchased:'Purchased!',
    controls:'Mouse / touch or WASD to fly · auto fire · SPACE = EMP · 1-4 = items · P = pause · V = TPP/FPP view',
    loot:'Loot: ¢ coins · ▮ gold · W weapon · H hull · S shield · M magnet · 2X coins · R rapid · T slow time · E EMP · ♥ life · ✈ other plane power · A wingmen',
    wn_twin:'Twin Laser', wn_flame:'Fire Spread', wn_needle:'Rapid Needles', wn_cannon:'Heavy Cannon', wn_plasma:'Plasma Wave', wn_missile:'Homing Missiles', wn_beam:'Light Beam', wn_mega:'Solar Mega Beam',
    weapon:'Weapon', pPower:'POWER', pWing:'WINGMEN!', items:'Battle Items',
    itShield:'Shield Charge', itShieldd:'Tap in battle: instant full shield', itHeal:'Repair Kit', itHeald:'Tap in battle: +40% hull',
    itMagnet:'Magnet Charge', itMagnetd:'Tap in battle: pull all loot 12s', itRapid:'Overdrive', itRapidd:'Tap in battle: double fire rate 10s',
    owned:'Owned', fppName:'FPP · COCKPIT VIEW', tppName:'TPP · CHASE VIEW', pWeapon:'WEAPON LV', pHull:'HULL +30', pShield:'SHIELD UP', pEmp:'EMP +1', pMagnet:'MAGNET!', pX2:'2X COINS', pRapid:'RAPID FIRE', pSlow:'SLOW TIME', pLife:'+1 LIFE', pChest:'TREASURE!', pMax:'MAX POWER',
    mStart: n => `Captain Nova here. Level ${n} — clear the enemy squadrons!`,
    mBoss: 'Warning! A massive enemy ship is entering the sector!',
    mHalf: 'Its armor is cracking — it is getting angrier! Stay sharp!',
    mDown: 'Boss destroyed! Outstanding shooting, Captain!',
    mLow: 'Hull critical! Grab a green H pickup!',
    mVs: 'Rival ace detected. One on one — show them who rules the sky!',
    victoryAll:'You defeated all 25 bosses! The galaxy is free.',
  },
  hi: {
    tagline:'दुश्मन आर्मडा ने आकाशगंगा पर हमला कर दिया है। 250 लेवल पार करो, सिक्के और सोना इकट्ठा करो, और 25 बॉस को हराओ।',
    play:'खेलें', levels:'लेवल', vs:'वीएस मोड', hangar:'हैंगर', shop:'दुकान', settings:'सेटिंग्स', back:'वापस',
    level:'लेवल', sector:'सेक्टर', hull:'हल', shield:'शील्ड', score:'स्कोर', wpn:'हथियार',
    coins:'सिक्के', gold:'सोना', lives:'जानें', nextLife:'अगली ♥',
    levelClear:'लेवल पूरा', bossDefeated:'बॉस हार गया', next:'अगला लेवल', map:'लेवल मैप', earned:'इस लेवल में कमाया',
    destroyed:'शिप नष्ट हो गया', reviveAd:'यहीं रिवाइव · ऐड देखें', retry:'फिर खेलें · 1 ♥ लगेगी', menu:'मेन्यू',
    noLives:'जानें खत्म! खेलते रहने के लिए एक्स्ट्रा जान लें।', adLife:'ऐड देखें · +1 ♥', buyLife:'1 ♥ खरीदें · 15 सोना',
    ad:'विज्ञापन', adDemo:'डेमो विज्ञापन', adWait:'इनाम मिलेगा', claim:'इनाम लें',
    owned:'आपका', select:'चुनें', selected:'चालू', buy:'खरीदें', max:'मैक्स',
    stHp:'हल', stSpeed:'स्पीड', stFire:'फ़ायर रेट', stDmg:'ताक़त',
    upgrades:'अपग्रेड', items:'आइटम और जानें', freebies:'मुफ़्त इनाम',
    life1:'एक्स्ट्रा जान', life1d:'+1 ♥', lifeFull:'सारी जानें भरें', lifeFulld:'सभी ♥ फुल',
    boostShield:'शुरुआती शील्ड', boostShieldd:'अगला लेवल शील्ड के साथ शुरू होगा',
    boostWpn:'हथियार बूस्ट', boostWpnd:'अगला लेवल हथियार Lv3 से शुरू',
    exchange:'बदलें', exchanged:'1000 सिक्के → 5 सोना',
    freeCoins:'+250 सिक्के', freeGold:'+3 सोना', watchAd:'ऐड देखें',
    vsTitle:'वीएस मोड', vsCpu:'CPU ऐस से मुकाबला', vsCpud:'दुश्मन ऐस पायलट से 1v1 लड़ाई। 3 राउंड में से 2 जीतो। सिक्के और सोना पाओ।',
    vs2p:'2 खिलाड़ी', vs2pd:'एक ही कीबोर्ड: P1 = WASD / माउस, P2 = एरो कीज़। 3 राउंड।',
    round:'राउंड', youWin:'आप जीते', youLose:'आप हारे', p1wins:'प्लेयर 1 जीता', p2wins:'प्लेयर 2 जीता', rival:'दुश्मन ऐस', p2:'प्लेयर 2',
    rematch:'फिर से',
    language:'भाषा', view:'कैमरा व्यू (TPP / FPP)', sound:'साउंड', on:'चालू', off:'बंद',
    saveCode:'सेव कोड', saveHelp:'पेज रीलोड होने पर प्रोग्रेस हट जाती है। अपने सिक्के, शिप और लेवल बचाने के लिए यह कोड कॉपी करें — वापस पाने के लिए यहीं पेस्ट करें।',
    load:'लोड करें', copy:'कॉपी', loaded:'प्रोग्रेस लोड हो गई!', badCode:'गलत कोड',
    paused:'रुका हुआ', resume:'जारी रखें', quit:'मेन्यू पर जाएँ',
    warning:'चेतावनी', locked:'लॉक्ड', notEnough:'पर्याप्त नहीं!', purchased:'खरीद लिया!',
    controls:'माउस / उँगली या WASD से उड़ाएँ · गोलियाँ अपने आप · SPACE = EMP · 1-4 = आइटम · P = पॉज़ · V = TPP/FPP व्यू',
    loot:'लूट: ¢ सिक्के · ▮ सोना · W हथियार · H हल · S शील्ड · M मैग्नेट · 2X सिक्के · R रैपिड · T स्लो टाइम · E EMP · ♥ जान · ✈ दूसरे विमान की पावर · A साथी विमान',
    wn_twin:'ट्विन लेज़र', wn_flame:'आग की बौछार', wn_needle:'रैपिड नीडल', wn_cannon:'भारी तोप', wn_plasma:'प्लाज़्मा वेव', wn_missile:'होमिंग मिसाइल', wn_beam:'लाइट बीम', wn_mega:'सोलर मेगा बीम',
    weapon:'हथियार', pPower:'पावर', pWing:'साथी विमान!', items:'युद्ध आइटम',
    itShield:'शील्ड चार्ज', itShieldd:'लड़ाई में दबाओ: तुरंत पूरी शील्ड', itHeal:'रिपेयर किट', itHeald:'लड़ाई में दबाओ: +40% हल',
    itMagnet:'मैग्नेट चार्ज', itMagnetd:'लड़ाई में दबाओ: 12 सेकंड सारा लूट खिंचेगा', itRapid:'ओवरड्राइव', itRapidd:'लड़ाई में दबाओ: 10 सेकंड डबल फ़ायर',
    owned:'पास में', fppName:'FPP · कॉकपिट व्यू', tppName:'TPP · पीछे से व्यू', pWeapon:'हथियार LV', pHull:'हल +30', pShield:'शील्ड चालू', pEmp:'EMP +1', pMagnet:'मैग्नेट!', pX2:'2X सिक्के', pRapid:'रैपिड फ़ायर', pSlow:'स्लो टाइम', pLife:'+1 जान', pChest:'खज़ाना!', pMax:'मैक्स पावर',
    mStart: n => `कैप्टन नोवा रिपोर्टिंग। लेवल ${n} — दुश्मन के स्क्वॉड्रन को गिरा दो!`,
    mBoss: 'चेतावनी! विशाल दुश्मन जहाज़ इस सेक्टर में आ रहा है!',
    mHalf: 'उसका कवच टूट रहा है — अब वो और ख़तरनाक होगा! ध्यान से!',
    mDown: 'बॉस नष्ट! शानदार निशाना, कैप्टन!',
    mLow: 'हल बुरी तरह डैमेज है! हरा H पावर-अप उठाओ!',
    mVs: 'दुश्मन ऐस पायलट सामने है। आमने-सामने की लड़ाई — दिखा दो असली बादशाह कौन है!',
    victoryAll:'आपने सभी 25 बॉस को हरा दिया! आकाशगंगा आज़ाद है।',
  },
};
