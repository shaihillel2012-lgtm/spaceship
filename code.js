const ship = document.getElementById('ship');
const laserTemplate = document.getElementById('lazer');

// Synthesized sound effects: no external WAV files are required.
const laserSound = { kind: 'laser' };
const asteroidHitSound = { kind: 'hit' };
let sfxAudioContext = null;

// =================================
// AUDIO SETTINGS + SAVE ME BACKGROUND MUSIC
// =================================

const audioPreferences = (() => {
    try {
        return JSON.parse(localStorage.getItem('spaceGameAudio') || '{}');
    } catch {
        return {};
    }
})();

let soundVolume = Math.max(0, Math.min(1, Number(audioPreferences.soundVolume ?? 0.7)));
let musicVolume = Math.max(0, Math.min(1, Number(audioPreferences.musicVolume ?? 0.22)));
let soundEnabled = audioPreferences.soundEnabled !== false;
let musicEnabled = audioPreferences.musicEnabled !== false;

// Put save-me.mp3 in the same folder as index.html and code.js.
const backgroundMusic = new Audio('./save-me.mp3');
backgroundMusic.loop = true;
backgroundMusic.preload = 'auto';

function saveAudioPreferences() {
    try {
        localStorage.setItem('spaceGameAudio', JSON.stringify({
            soundVolume, musicVolume, soundEnabled, musicEnabled
        }));
    } catch (error) {
        console.warn('לא ניתן לשמור הגדרות שמע', error);
    }
}

function playGameSound(audio, baseVolume = 1) {
    if (!soundEnabled || soundVolume <= 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    try {
        sfxAudioContext ||= new AudioContextClass();
        if (sfxAudioContext.state === 'suspended') {
            sfxAudioContext.resume().catch(() => {});
        }

        const context = sfxAudioContext;
        const now = context.currentTime;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const isLaser = audio?.kind === 'laser';
        const peak = Math.max(0.001, Math.min(0.16, baseVolume * soundVolume * 0.13));

        oscillator.type = isLaser ? 'sawtooth' : 'triangle';
        oscillator.frequency.setValueAtTime(isLaser ? 760 : 240, now);
        oscillator.frequency.exponentialRampToValueAtTime(isLaser ? 260 : 72, now + (isLaser ? 0.095 : 0.18));
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (isLaser ? 0.11 : 0.21));
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now);
        oscillator.stop(now + (isLaser ? 0.12 : 0.22));
    } catch (error) {
        console.debug('Sound effect unavailable:', error);
    }
}

function startBackgroundMusic() {
    if (!musicEnabled) return;

    // The MP3 must be beside index.html and named exactly save-me.mp3.
    backgroundMusic.volume = Math.max(0, Math.min(1, musicVolume));
    backgroundMusic.muted = false;

    if (backgroundMusic.readyState === 0) {
        backgroundMusic.load();
    }

    const playPromise = backgroundMusic.play();
    if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(error => {
            console.warn('Music could not start:', error);
            const status = document.getElementById('audioStatus');
            if (status) {
                status.textContent = 'לא נמצאה מוזיקה. בדוק שהקובץ save-me.mp3 נמצא ליד index.html';
            }
        });
    }
}

function updateMusicVolume() {
    backgroundMusic.volume = musicEnabled ? Math.max(0, Math.min(1, musicVolume)) : 0;

    if (musicEnabled) {
        startBackgroundMusic();
    } else {
        backgroundMusic.pause();
    }
}

backgroundMusic.addEventListener('error', () => {
    const status = document.getElementById('audioStatus');
    if (status) {
        status.textContent = 'שגיאה בטעינת save-me.mp3 — בדוק את שם הקובץ והמיקום';
    }
});

backgroundMusic.addEventListener('playing', () => {
    const status = document.getElementById('audioStatus');
    if (status) status.textContent = '♫ Save Me מתנגן עכשיו';
});

function buildAudioControls() {
    const controls = document.createElement('div');
    controls.id = 'audioControls';
    controls.style.cssText = `
        position:fixed; top:14px; right:14px; z-index:2500;
        display:flex; flex-wrap:wrap; justify-content:flex-end; gap:7px;
        max-width:min(430px, calc(100vw - 28px)); font-family:Arial,sans-serif;
    `;
    controls.innerHTML = `
        <button id="musicToggle" type="button">♫ מוזיקה: ${musicEnabled ? 'פעילה' : 'כבויה'}</button>
        <button id="soundToggle" type="button">🔊 צלילים: ${soundEnabled ? 'פעילים' : 'כבויים'}</button>
        <button id="audioSettingsToggle" type="button">⚙ הגדרות</button>
        <div id="audioSettingsPanel" style="display:none; flex-basis:100%; margin-top:4px; padding:13px; border:1px solid rgba(82,190,255,.75); border-radius:12px; background:rgba(5,15,43,.97); box-shadow:0 0 20px rgba(0,132,255,.25); color:white;">
            <label for="musicVolumeSlider" style="display:block; margin-bottom:5px;">עוצמת מוזיקת רקע</label>
            <input id="musicVolumeSlider" type="range" min="0" max="100" value="${Math.round(musicVolume * 100)}" style="width:100%; accent-color:#62eaff;">
            <label for="soundVolumeSlider" style="display:block; margin:10px 0 5px;">עוצמת אפקטים וקולות</label>
            <input id="soundVolumeSlider" type="range" min="0" max="100" value="${Math.round(soundVolume * 100)}" style="width:100%; accent-color:#62eaff;">
            <div style="font-size:12px; opacity:.75; margin-top:7px;">אפשר לשנות את העוצמה בכל רגע במהלך המשחק</div>
            <div id="audioStatus" style="font-size:12px; margin-top:7px; color:#62eaff;">לחץ על מוזיקה להפעלה</div>
        </div>
    `;
    document.body.appendChild(controls);

    const style = document.createElement('style');
    style.textContent = `
        #audioControls button { border:1px solid rgba(96,196,255,.65); border-radius:9px; padding:9px 11px; color:#fff; background:linear-gradient(110deg,#124b8d,#45258a); font-weight:700; cursor:pointer; text-shadow:0 1px 3px #000; }
        #audioControls button:hover { filter:brightness(1.2); box-shadow:0 0 12px rgba(53,183,255,.35); }
        @media(max-width:600px) { #audioControls { top:8px !important; right:8px !important; max-width:calc(100vw - 16px) !important; gap:4px !important; } #audioControls button { padding:7px 8px; font-size:11px; } }
    `;
    document.head.appendChild(style);

    document.getElementById('musicToggle').onclick = () => {
        // If music is enabled in settings but has not started yet, the first
        // click starts it instead of accidentally switching it off.
        if (musicEnabled && backgroundMusic.paused) {
            startBackgroundMusic();
        } else {
            musicEnabled = !musicEnabled;
            if (musicEnabled) startBackgroundMusic();
            else backgroundMusic.pause();
        }
        document.getElementById('musicToggle').textContent =
            `♫ מוזיקה: ${musicEnabled ? 'פעילה' : 'כבויה'}`;
        updateMusicVolume();
        saveAudioPreferences();
    };

    document.getElementById('soundToggle').onclick = () => {
        soundEnabled = !soundEnabled;
        document.getElementById('soundToggle').textContent = `🔊 צלילים: ${soundEnabled ? 'פעילים' : 'כבויים'}`;
        saveAudioPreferences();
    };

    document.getElementById('audioSettingsToggle').onclick = () => {
        const panel = document.getElementById('audioSettingsPanel');
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
        if (panel.style.display === 'block' && musicEnabled) startBackgroundMusic();
    };

    document.getElementById('musicVolumeSlider').oninput = event => {
        musicVolume = Number(event.target.value) / 100;
        updateMusicVolume();
        saveAudioPreferences();
    };

    document.getElementById('soundVolumeSlider').oninput = event => {
        soundVolume = Number(event.target.value) / 100;
        saveAudioPreferences();
    };
}

buildAudioControls();

const companionStyle = document.createElement('style');
companionStyle.textContent = `
.turret-base {
    position:absolute; left:5px; top:8px; width:32px; height:32px;
    border-radius:50%; border:3px solid #9df7ff;
    background:radial-gradient(circle,#147ba4 0 25%,#102c54 28% 65%,#061322 68%);
    box-shadow:0 0 9px #00dfff,inset 0 0 8px #00bfff;
}
.turret-barrel {
    position:absolute; left:50%; top:-8px; width:8px; height:28px;
    border-radius:5px; transform-origin:50% 29px;
    background:linear-gradient(90deg,#9efaff,#1678b5,#e9ffff);
    border:1px solid #d9ffff; box-shadow:0 0 8px #00eaff;
}
.turret-core {
    position:absolute; left:16px; top:19px; width:10px; height:10px;
    border-radius:50%; background:#dfffff; box-shadow:0 0 10px #00eaff;
}
.drone-body {
    position:absolute; width:21px; height:21px; border-radius:7px;
    display:flex; align-items:center; justify-content:center;
    color:#dfffff; background:linear-gradient(135deg,#54eaff,#14508d);
    border:1px solid #d5ffff; box-shadow:0 0 10px #00dfff;
}
.drone-wing {
    position:absolute; top:12px; width:17px; height:8px;
    border-radius:5px; background:linear-gradient(90deg,#b8ffff,#1474aa);
    box-shadow:0 0 7px #00cfff;
}
.drone-wing-left { left:0; transform:rotate(-18deg); }
.drone-wing-right { right:0; transform:rotate(18deg); }
.drone-engine {
    position:absolute; bottom:-3px; width:9px; height:8px;
    border-radius:50%; background:#63f7ff; box-shadow:0 0 12px #00eaff;
}
.ally-missile { transform:rotate(0deg); }
`;
document.head.appendChild(companionStyle);


// Browsers block autoplay until the player interacts with the page.
let audioStartedByUser = false;
function startAudioAfterFirstInteraction(event) {
    // Let the music button handle its own first click, otherwise pointerdown
    // would start the music and the following click would immediately pause it.
    if (event && event.target && event.target.closest &&
        event.target.closest('#musicToggle')) return;
    if (audioStartedByUser) return;
    audioStartedByUser = true;
    if (sfxAudioContext && sfxAudioContext.state === 'suspended') {
        sfxAudioContext.resume().catch(() => {});
    }
    if (musicEnabled) startBackgroundMusic();
    window.removeEventListener('pointerdown', startAudioAfterFirstInteraction);
    window.removeEventListener('keydown', startAudioAfterFirstInteraction);
}
window.addEventListener('pointerdown', startAudioAfterFirstInteraction);
window.addEventListener('keydown', startAudioAfterFirstInteraction);

// =================================
// SETTINGS
// =================================

let shipSpeed = 450;
let laserSpeed = 500;
let fireRate = 250;
let doubleShot = false;
let turretCount = 0;
let droneCount = 0;
let doubleCannon = false;

// Advanced companion-unit upgrades
let turretDamageLevel = 0;
let turretRapidLevel = 0;
let droneMissiles = false;
let droneArmorLevel = 0;
let targetLockEnabled = false;

const MAX_SHIP_SPEED = 700;
const MIN_FIRE_RATE = 125;
const asteroidSpawnRate = 1000;

// Each stage file describes a block of five levels.
// Difficulty rises steadily without making level 75 impossible.
function getStageSettings(currentLevel = level) {
    const stageNumber = Math.max(1, Math.floor((currentLevel - 1) / 5) + 1);
    const stageData = window.STAGE_CONFIGS?.[stageNumber] || {};
    const levelInStage = ((currentLevel - 1) % 5) + 1;
    const endlessBonus = Math.max(0, stageNumber - 20);

    return {
        spawnRate: Math.max(360, (stageData.spawnRate ?? 510) - (levelInStage - 1) * 24 - endlessBonus * 10),
        asteroidSpeed: Math.min(3.45, (stageData.asteroidSpeed ?? 2.35) * (1 + (levelInStage - 1) * 0.035) * (1 + endlessBonus * 0.045)),
        asteroidHealth: Math.max(1, (stageData.asteroidHealth ?? 7) + Math.floor((levelInStage - 1) / 3) + Math.floor(endlessBonus * 0.45)),
        bossHealth: (stageData.bossHealth ?? 1900) + (levelInStage - 1) * 55 + endlessBonus * 160,
        bossSpeed: (stageData.bossSpeed ?? 345) + (levelInStage - 1) * 7 + endlessBonus * 8,
        bossFireRate: Math.max(620, (stageData.bossFireRate ?? 840) - (levelInStage - 1) * 28 - endlessBonus * 12),
        bossBulletSpeed: (stageData.bossBulletSpeed ?? 525) + (levelInStage - 1) * 12 + endlessBonus * 15
    };
}


// =================================
// GAME VARIABLES
// =================================

let shipX = 0;

let money = 0;
let xp = 0;
let level = 1;

let lives = 3;
let MAX_LIVES = 3;

let laserDamage = 1;
let moneyMultiplier = 1;

let gameOver = false;
let invulnerable = false;

let lastDamageTime = 0;
let lastShot = 0;
let lastAsteroidSpawn = 0;

let shieldUntil = 0;
let slowUntil = 0;

const keys = {};
const lasers = [];
const asteroids = [];
const bossBullets = [];
const allyShots = [];
const allyUnits = [];

let lastAllyShot = 0;
let totalAsteroidsDestroyed = 0;
const powerUps = [];
let comboCount = 0;
let comboExpiresAt = 0;
let rapidFireUntil = 0;
let novaBombReadyAt = 0;
const NOVA_BOMB_COOLDOWN = 20000;

let boss = null;
let nextBossLevel = 5;

// =================================
// REDEEMED CODES
// =================================

let redeemedCodes = [];

try {
    redeemedCodes = JSON.parse(
        localStorage.getItem('redeemedCodes') || '[]'
    );

    if (!Array.isArray(redeemedCodes)) {
        redeemedCodes = [];
    }
} catch {
    redeemedCodes = [];
}

// =================================
// SAVE SYSTEM
// =================================

let deletingSave = false;

function saveGame() {
    if (deletingSave) return;

    const saveData = {
        money,
        xp,
        level,
        lives,
        MAX_LIVES,
        shipSpeed,
        fireRate,
        doubleShot,
        laserDamage,
        moneyMultiplier,
        turretCount,
        droneCount,
        doubleCannon,
        turretDamageLevel,
        turretRapidLevel,
        droneMissiles,
        droneArmorLevel,
        targetLockEnabled,
        nextBossLevel
    };

    try {
        localStorage.setItem(
            'spaceGameSave',
            JSON.stringify(saveData)
        );

        localStorage.setItem(
            'redeemedCodes',
            JSON.stringify(redeemedCodes)
        );
    } catch (error) {
        console.log('לא ניתן לשמור את המשחק', error);
    }
}

function loadGame() {
    try {
        const saved = JSON.parse(
            localStorage.getItem('spaceGameSave')
        );

        if (!saved) return;

        money = saved.money ?? money;
        xp = saved.xp ?? xp;
        level = saved.level ?? level;

        lives = saved.lives ?? lives;
        MAX_LIVES = saved.MAX_LIVES ?? MAX_LIVES;

        shipSpeed = saved.shipSpeed ?? shipSpeed;
        fireRate = saved.fireRate ?? fireRate;
        doubleShot = saved.doubleShot ?? doubleShot;

        laserDamage = saved.laserDamage ?? laserDamage;
        moneyMultiplier = saved.moneyMultiplier ?? moneyMultiplier;

        turretCount = saved.turretCount ?? 0;
        droneCount = saved.droneCount ?? 0;
        doubleCannon = saved.doubleCannon ?? false;
        turretDamageLevel = saved.turretDamageLevel ?? 0;
        turretRapidLevel = saved.turretRapidLevel ?? 0;
        droneMissiles = saved.droneMissiles ?? false;
        droneArmorLevel = saved.droneArmorLevel ?? 0;
        targetLockEnabled = saved.targetLockEnabled ?? false;

        nextBossLevel = Math.max(
            5,
            Number(saved.nextBossLevel) || 5
        );

        money = Math.max(0, money);
        level = Math.max(1, level);

        MAX_LIVES = Math.min(5, Math.max(3, MAX_LIVES));
        lives = Math.min(MAX_LIVES, Math.max(0, lives));
        if (lives <= 0) lives = MAX_LIVES;

        shipSpeed = Math.min(
            MAX_SHIP_SPEED,
            Math.max(450, shipSpeed)
        );

        fireRate = Math.min(
            250,
            Math.max(MIN_FIRE_RATE, fireRate)
        );

        laserDamage = Math.min(3, Math.max(1, laserDamage));
        moneyMultiplier = Math.min(3, Math.max(1, moneyMultiplier));

        turretCount = Math.min(2, Math.max(0, Number(turretCount) || 0));
        droneCount = Math.min(2, Math.max(0, Number(droneCount) || 0));

        doubleCannon = Boolean(doubleCannon);
        turretDamageLevel = Math.min(3, Math.max(0, Number(turretDamageLevel) || 0));
        turretRapidLevel = Math.min(3, Math.max(0, Number(turretRapidLevel) || 0));
        droneMissiles = Boolean(droneMissiles);
        droneArmorLevel = Math.min(3, Math.max(0, Number(droneArmorLevel) || 0));
        targetLockEnabled = Boolean(targetLockEnabled);

    } catch (error) {
        console.log('לא ניתן לטעון שמירה', error);
    }
}

loadGame();

// =================================
// ONE-TIME LEVEL 75 START
// =================================
// New and existing saves are moved to level 75 only once.
// The flag prevents every reload from forcing the player back to level 75.
const LEVEL_75_START_KEY = 'spaceShooterDeluxeLevel75Applied_v1';
let startedAtLevel75 = false;
let level75AlreadyApplied = false;

// Storage can be unavailable in privacy-restricted browser contexts.
try {
    level75AlreadyApplied = localStorage.getItem(LEVEL_75_START_KEY) === 'true';
} catch (error) {
    console.warn('Local storage is unavailable; applying level 75 for this session.', error);
}

if (!level75AlreadyApplied) {
    level = 75;
    xp = 0;
    money = Math.max(money, 8500);
    MAX_LIVES = 5;
    lives = 5;
    shipSpeed = Math.max(shipSpeed, 500);
    fireRate = Math.min(fireRate, 175);
    doubleShot = true;
    laserDamage = Math.max(laserDamage, 2);
    turretCount = Math.max(turretCount, 1);
    droneCount = Math.max(droneCount, 1);
    turretDamageLevel = Math.max(turretDamageLevel, 1);
    droneArmorLevel = Math.max(droneArmorLevel, 1);
    nextBossLevel = 80;
    startedAtLevel75 = true;

    try {
        localStorage.setItem(LEVEL_75_START_KEY, 'true');
    } catch (error) {
        console.warn('Could not persist the level 75 start flag.', error);
    }
    saveGame();
}

// =================================
// HUD
// =================================

const hud = document.createElement('div');
hud.id = 'gameHUD';
hud.className = 'game-hud';
hud.setAttribute('aria-live', 'polite');
hud.style.cssText = `
    position:fixed !important;
    top:48px !important;
    left:14px !important;
    z-index:5000 !important;
    display:block !important;
    visibility:visible !important;
    opacity:1 !important;
    min-width:190px;
    min-height:92px;
    padding:12px 16px;
    color:#fff !important;
    background:linear-gradient(145deg,rgba(3,12,35,.94),rgba(19,18,64,.92)) !important;
    border:1px solid rgba(75,210,255,.95);
    border-radius:13px;
    box-shadow:0 0 18px rgba(0,190,255,.35), inset 0 0 14px rgba(0,190,255,.10);
    font:700 16px/1.65 Arial, sans-serif !important;
    text-shadow:0 2px 4px #000;
    pointer-events:none;
    direction:rtl;
`;
document.body.appendChild(hud);

function updateHUD() {
    const comboActive = comboCount > 1 && Date.now() < comboExpiresAt;
    const bombSeconds = Math.max(0, Math.ceil((novaBombReadyAt - Date.now()) / 1000));
    hud.innerHTML = `
        <div class="hud-row"><span>💰 כסף</span><strong>${Math.floor(money).toLocaleString('he-IL')}</strong></div>
        <div class="hud-row"><span>⭐ רמה</span><strong>${level}</strong></div>
        <div class="hud-row"><span>🛰️ מקטע</span><strong>${Math.ceil(level / 5)}</strong></div>
        <div class="hud-row"><span>✨ XP</span><strong>${xp} / ${level * 100}</strong></div>
        <div class="hud-row"><span>❤️ חיים</span><strong>${lives}/${MAX_LIVES}</strong></div>
        <div class="hud-row ${comboActive ? 'hud-combo-active' : ''}"><span>🔥 קומבו</span><strong>${comboActive ? `x${comboCount}` : '—'}</strong></div>
        <div class="hud-row"><span>💣 פצצת נובה (X)</span><strong>${bombSeconds ? `${bombSeconds}s` : 'מוכנה'}</strong></div>
    `;
}
updateHUD();

// =================================
// SHOP SYSTEM
// =================================

let shopOpen = false;

const shop = document.createElement('div');
shop.className = 'game-shop';

shop.style.cssText = `
    display:none;
    position:fixed;
    top:50%;
    left:50%;
    transform:translate(-50%,-50%);
    z-index:2000;
    width:420px;
    max-width:95vw;
    max-height:90vh;
    overflow-y:auto;
    padding:22px;
    background:rgba(5,15,43,0.98);
    color:white;
    border:2px solid #38bfff;
    border-radius:18px;
    font-family:Arial;
    text-align:center;
`;

shop.innerHTML = `
    <h2>🚀 חנות שדרוגים</h2>

    <h3 id="shopMoney">💰 כסף: ${money}</h3>

    <hr>

    <h3>🔫 נשקים</h3>

    <button id="fireRateUpgrade"></button>
    <button id="doubleShotUpgrade"></button>
    <button id="strongLaserUpgrade"></button>
    <button id="powerfulLaserUpgrade"></button>
    <button id="doubleCannonUpgrade"></button>

    <hr>

    <h3>🛡️ הגנה</h3>

    <button id="repairLife"></button>
    <button id="shieldUpgrade"></button>
    <button id="betterShieldUpgrade"></button>
    <button id="maxLivesUpgrade"></button>

    <hr>

    <h3>🤖 יחידות קרב</h3>

    <button id="turretUpgrade"></button>
    <button id="secondTurretUpgrade"></button>
    <button id="droneUpgrade"></button>
    <button id="secondDroneUpgrade"></button>
    <button id="turretDamageUpgrade"></button>
    <button id="turretRapidUpgrade"></button>
    <button id="droneMissileUpgrade"></button>
    <button id="droneArmorUpgrade"></button>
    <button id="targetLockUpgrade"></button>

    <hr>

    <h3>⚙️ שדרוגים מיוחדים</h3>

    <button id="speedUpgrade"></button>
    <button id="moneyUpgrade"></button>
    <button id="slowTimeUpgrade"></button>

    <hr>

    <h3>🎁 קוד מתנה</h3>

    <input id="redeemInput"
        type="text"
        placeholder="הכנס קוד">

    <button id="redeemButton">הפעל קוד</button>

    <p id="redeemMessage"></p>

    <hr>

    <button id="closeShop">סגור חנות</button>
    <button id="resetSave">מחק שמירה</button>
`;

document.body.appendChild(shop);

// =================================
// SHOP BUTTON HELPER
// =================================

function setShopButton(id, text, canBuy = true) {
    const button = document.getElementById(id);

    if (!button) return;

    button.textContent = text;
    button.disabled = !canBuy;
}

// =================================
// UPDATE SHOP
// =================================

function updateShop() {
    document.getElementById('shopMoney').textContent =
        `💰 כסף: ${money}`;

    setShopButton(
        'fireRateUpgrade',
        `⚡ קצב ירי מהיר יותר – 50 מטבעות`,
        fireRate > MIN_FIRE_RATE && money >= 50
    );

    setShopButton(
        'doubleShotUpgrade',
        `🔫 ירי כפול – 150 מטבעות`,
        !doubleShot && money >= 150
    );

    setShopButton(
        'strongLaserUpgrade',
        `💥 לייזר חזק – 200 מטבעות`,
        laserDamage < 2 && money >= 200
    );

    setShopButton(
        'powerfulLaserUpgrade',
        `☄️ לייזר עוצמתי – 350 מטבעות`,
        laserDamage < 3 && money >= 350
    );

    setShopButton(
        'doubleCannonUpgrade',
        `🔫 תותחים כפולים – 900 מטבעות`,
        !doubleCannon && money >= 900
    );

    setShopButton(
        'repairLife',
        `❤️ תיקון חיים – 100 מטבעות`,
        lives < MAX_LIVES && money >= 100
    );

    setShopButton(
        'shieldUpgrade',
        `🛡️ מגן זמני – 150 מטבעות`,
        money >= 150
    );

    setShopButton(
        'betterShieldUpgrade',
        `🛡️ מגן משופר – 250 מטבעות`,
        money >= 250
    );

    setShopButton(
        'maxLivesUpgrade',
        `❤️ הגדלת חיים מקסימליים – 250 מטבעות`,
        MAX_LIVES < 5 && money >= 250
    );

    setShopButton(
        'turretUpgrade',
        `🎯 צריח הגנה ראשון – 500 מטבעות`,
        turretCount < 1 && money >= 500
    );

    setShopButton(
        'secondTurretUpgrade',
        `🎯 צריח הגנה שני – 850 מטבעות`,
        turretCount === 1 && money >= 850
    );

    setShopButton(
        'droneUpgrade',
        `🤖 רחפן קרב ראשון – 700 מטבעות`,
        droneCount < 1 && money >= 700
    );

    setShopButton(
        'secondDroneUpgrade',
        `🤖 רחפן קרב שני – 1,100 מטבעות`,
        droneCount === 1 && money >= 1100
    );

    setShopButton(
        'turretDamageUpgrade',
        `💥 שיפור נזק צריחים (${turretDamageLevel}/3) – ${[900, 1600, 2600][turretDamageLevel] || 'מקסימום'}`,
        turretCount > 0 && turretDamageLevel < 3 && money >= [900, 1600, 2600][turretDamageLevel]
    );

    setShopButton(
        'turretRapidUpgrade',
        `⚡ קצב ירי צריחים (${turretRapidLevel}/3) – ${[800, 1400, 2200][turretRapidLevel] || 'מקסימום'}`,
        turretCount > 0 && turretRapidLevel < 3 && money >= [800, 1400, 2200][turretRapidLevel]
    );

    setShopButton(
        'droneMissileUpgrade',
        `🚀 טילים מונחי מטרה לרחפנים – 1,800 מטבעות`,
        droneCount > 0 && !droneMissiles && money >= 1800
    );

    setShopButton(
        'droneArmorUpgrade',
        `🛡️ שריון רחפנים (${droneArmorLevel}/3) – ${[700, 1200, 1900][droneArmorLevel] || 'מקסימום'}`,
        droneCount > 0 && droneArmorLevel < 3 && money >= [700, 1200, 1900][droneArmorLevel]
    );

    setShopButton(
        'targetLockUpgrade',
        `🎯 נעילת מטרות חכמה – 1,200 מטבעות`,
        !targetLockEnabled && money >= 1200
    );

    setShopButton(
        'speedUpgrade',
        `💨 מהירות חללית – 100 מטבעות`,
        shipSpeed < MAX_SHIP_SPEED && money >= 100
    );

    setShopButton(
        'moneyUpgrade',
        `💰 מכפיל כסף – 300 מטבעות`,
        moneyMultiplier < 3 && money >= 300
    );

    setShopButton(
        'slowTimeUpgrade',
        `⏳ האטת אויבים – 150 מטבעות`,
        money >= 150
    );
}

// =================================
// OPEN / CLOSE SHOP
// =================================

function openShop() {
    if (gameOver) return;

    shopOpen = true;
    shop.style.display = 'block';

    updateShop();
}

function closeShop() {
    shopOpen = false;
    shop.style.display = 'none';
}

document.getElementById('closeShop').onclick = closeShop;

// =================================
// PURCHASE HELPER
// =================================

function purchaseUpgrade(cost, callback) {
    if (money < cost) {
        return false;
    }

    money -= cost;

    callback();

    updateHUD();
    updateShop();
    saveGame();

    return true;
}

// =================================
// WEAPON UPGRADES
// =================================

document.getElementById('fireRateUpgrade').onclick = () => {
    purchaseUpgrade(50, () => {
        fireRate = Math.max(MIN_FIRE_RATE, fireRate - 25);
    });
};

document.getElementById('doubleShotUpgrade').onclick = () => {
    purchaseUpgrade(150, () => {
        doubleShot = true;
    });
};

document.getElementById('strongLaserUpgrade').onclick = () => {
    purchaseUpgrade(200, () => {
        laserDamage = 2;
    });
};

document.getElementById('powerfulLaserUpgrade').onclick = () => {
    purchaseUpgrade(350, () => {
        laserDamage = 3;
    });
};

document.getElementById('doubleCannonUpgrade').onclick = () => {
    if (purchaseUpgrade(900, () => {
        doubleCannon = true;
    })) {
        createAllyUnits();
    }
};

// =================================
// DEFENSE UPGRADES
// =================================

document.getElementById('repairLife').onclick = () => {
    purchaseUpgrade(100, () => {
        lives = Math.min(MAX_LIVES, lives + 1);
    });
};

document.getElementById('shieldUpgrade').onclick = () => {
    purchaseUpgrade(150, () => {
        shieldUntil = Date.now() + 10000;
    });
};

document.getElementById('betterShieldUpgrade').onclick = () => {
    purchaseUpgrade(250, () => {
        shieldUntil = Date.now() + 20000;
    });
};

document.getElementById('maxLivesUpgrade').onclick = () => {
    purchaseUpgrade(250, () => {
        MAX_LIVES = Math.min(5, MAX_LIVES + 1);
        lives = Math.min(MAX_LIVES, lives + 1);
    });
};

// =================================
// TURRET UPGRADES
// =================================

document.getElementById('turretUpgrade').onclick = () => {
    purchaseUpgrade(500, () => {
        turretCount = 1;
        createAllyUnits();
    });
};

document.getElementById('secondTurretUpgrade').onclick = () => {
    purchaseUpgrade(850, () => {
        turretCount = 2;
        createAllyUnits();
    });
};

// =================================
// DRONE UPGRADES
// =================================

document.getElementById('droneUpgrade').onclick = () => {
    purchaseUpgrade(700, () => {
        droneCount = 1;
        createAllyUnits();
    });
};

document.getElementById('secondDroneUpgrade').onclick = () => {
    purchaseUpgrade(1100, () => {
        droneCount = 2;
        createAllyUnits();
    });
};

document.getElementById('turretDamageUpgrade').onclick = () => {
    const prices = [900, 1600, 2600];
    const cost = prices[turretDamageLevel];
    if (cost) purchaseUpgrade(cost, () => {
        turretDamageLevel++;
        createAllyUnits();
    });
};

document.getElementById('turretRapidUpgrade').onclick = () => {
    const prices = [800, 1400, 2200];
    const cost = prices[turretRapidLevel];
    if (cost) purchaseUpgrade(cost, () => {
        turretRapidLevel++;
        createAllyUnits();
    });
};

document.getElementById('droneMissileUpgrade').onclick = () => {
    purchaseUpgrade(1800, () => {
        droneMissiles = true;
        createAllyUnits();
    });
};

document.getElementById('droneArmorUpgrade').onclick = () => {
    const prices = [700, 1200, 1900];
    const cost = prices[droneArmorLevel];
    if (cost) purchaseUpgrade(cost, () => {
        droneArmorLevel++;
        createAllyUnits();
    });
};

document.getElementById('targetLockUpgrade').onclick = () => {
    purchaseUpgrade(1200, () => {
        targetLockEnabled = true;
    });
};

// =================================
// SPECIAL UPGRADES
// =================================

document.getElementById('speedUpgrade').onclick = () => {
    purchaseUpgrade(100, () => {
        shipSpeed = Math.min(MAX_SHIP_SPEED, shipSpeed + 50);
    });
};

document.getElementById('moneyUpgrade').onclick = () => {
    purchaseUpgrade(300, () => {
        moneyMultiplier = Math.min(3, moneyMultiplier + 1);
    });
};

document.getElementById('slowTimeUpgrade').onclick = () => {
    purchaseUpgrade(150, () => {
        slowUntil = Date.now() + 10000;
    });
};

// =================================
// REDEEM CODES
// =================================

document.getElementById('redeemButton').onclick = () => {
    const input = document.getElementById('redeemInput');
    const message = document.getElementById('redeemMessage');

    const code = input.value.trim();

    const rewards = {
        '$$$': 100000,
        '!!!': 10000
    };

    if (!rewards[code]) {
        message.textContent = '❌ קוד לא תקין';
        return;
    }

    if (redeemedCodes.includes(code)) {
        message.textContent = '❌ כבר השתמשת בקוד הזה';
        return;
    }

    money += rewards[code];
    redeemedCodes.push(code);

    message.textContent = `✅ קיבלת ${rewards[code]} מטבעות!`;

    input.value = '';

    updateHUD();
    updateShop();
    saveGame();
};

// =================================
// DELETE SAVE
// =================================

document.getElementById('resetSave').onclick = () => {
    const confirmed = confirm(
        'אתה בטוח שאתה רוצה למחוק את כל השמירה?'
    );

    if (!confirmed) return;

    deletingSave = true;

    localStorage.removeItem('spaceGameSave');
    localStorage.removeItem('redeemedCodes');
    localStorage.removeItem(LEVEL_75_START_KEY);

    location.reload();
};

// =================================
// INITIAL SHOP UPDATE
// =================================

updateShop();

// =================================
// KEYBOARD CONTROLS
// =================================

// Use physical keyboard codes, not the displayed character. This works
// even when Windows/macOS is currently set to Hebrew.
function getGameKey(event) {
    if (event.code === 'KeyA') return 'a';
    if (event.code === 'KeyD') return 'd';
    if (event.code === 'KeyB') return 'b';
    if (event.code === 'KeyX') return 'x';
    if (event.code === 'Space') return 'space';
    if (event.code === 'ArrowLeft') return 'arrowleft';
    if (event.code === 'ArrowRight') return 'arrowright';
    return event.key.toLowerCase();
}

document.addEventListener('keydown', event => {
    const targetTag = event.target?.tagName?.toLowerCase();
    const typing = targetTag === 'input' || targetTag === 'textarea' || event.target?.isContentEditable;
    if (typing) return;

    const key = getGameKey(event);
    keys[key] = true;

    if (key === 'space' || key === 'arrowleft' || key === 'arrowright') {
        event.preventDefault();
    }

    if (key === 'b' && !event.repeat) {
        if (shopOpen) closeShop();
        else openShop();
    }
    if (key === 'x' && !event.repeat) activateNovaBomb();
    if (key === 'escape' && shopOpen) closeShop();
});

window.addEventListener('keyup', event => {
    keys[getGameKey(event)] = false;
});

function buildTouchControls() {
    const panel = document.createElement('div');
    panel.id = 'touchControls';
    panel.innerHTML = `
        <button type="button" data-game-key="a" aria-label="שמאלה">◀</button>
        <button type="button" data-game-key="d" aria-label="ימינה">▶</button>
        <button type="button" data-game-key="space" aria-label="ירי">✦ ירי</button>
        <button type="button" data-game-action="bomb" aria-label="פצצת נובה">💣</button>
    `;
    document.body.appendChild(panel);

    panel.querySelector('[data-game-action="bomb"]').addEventListener('pointerdown', event => {
        event.preventDefault();
        activateNovaBomb();
    });

    panel.querySelectorAll('[data-game-key]').forEach(button => {
        const key = button.dataset.gameKey;
        const down = event => { event.preventDefault(); keys[key] = true; button.classList.add('pressed'); };
        const up = event => { event.preventDefault(); keys[key] = false; button.classList.remove('pressed'); };
        button.addEventListener('pointerdown', down);
        button.addEventListener('pointerup', up);
        button.addEventListener('pointercancel', up);
        button.addEventListener('pointerleave', up);
    });
}

buildTouchControls();

window.addEventListener('blur', () => {
    Object.keys(keys).forEach(key => { keys[key] = false; });
});

// =================================
// SHIP POSITION
// =================================

function initializeShip() {
    ship.style.position = 'fixed';
    ship.style.bottom = '20px';
    ship.style.transform = 'none';

    shipX = (window.innerWidth - ship.offsetWidth) / 2;
    ship.style.left = `${shipX}px`;
}

initializeShip();

window.addEventListener('resize', () => {
    shipX = Math.max(
        0,
        Math.min(window.innerWidth - ship.offsetWidth, shipX)
    );

    ship.style.left = `${shipX}px`;
});

// =================================
// SHIP MOVEMENT
// =================================

function moveShip(deltaTime) {
    if (shopOpen || gameOver) return;

    let direction = 0;

    if (keys['a'] || keys['arrowleft']) {
        direction -= 1;
    }

    if (keys['d'] || keys['arrowright']) {
        direction += 1;
    }

    shipX += direction * shipSpeed * deltaTime;

    shipX = Math.max(
        0,
        Math.min(window.innerWidth - ship.offsetWidth, shipX)
    );

    ship.style.left = `${shipX}px`;
}

// =================================
// LASER CREATION
// =================================

function createLaser(x, y, damage = laserDamage, source = 'player') {
    const laser = document.createElement('div');

    laser.className = 'game-laser';

    laser.style.position = 'fixed';
    laser.style.left = `${x}px`;
    laser.style.top = `${y}px`;
    laser.style.width = '8px';
    laser.style.height = '25px';
    laser.style.borderRadius = '5px';

    laser.style.background =
        'linear-gradient(to top, #00aaff, #ffffff)';

    laser.style.boxShadow =
        '0 0 10px #00eaff, 0 0 20px #008cff';

    laser.style.zIndex = '20';
    laser.style.pointerEvents = 'none';

    document.body.appendChild(laser);

    lasers.push({
        element: laser,
        x,
        y,
        damage,
        source
    });
}

// =================================
// PLAYER SHOOTING
// =================================

function shootLaser() {
    if (gameOver || shopOpen) return;

    const now = performance.now();
    const activeFireRate = Date.now() < rapidFireUntil ? Math.max(65, fireRate * 0.55) : fireRate;

    if (now - lastShot < activeFireRate) return;

    lastShot = now;

    const shipCenter = shipX + ship.offsetWidth / 2;
    const shipTop = window.innerHeight - ship.offsetHeight - 20;

    if (doubleShot) {
        createLaser(shipCenter - 18, shipTop);
        createLaser(shipCenter + 10, shipTop);
    } else {
        createLaser(shipCenter - 4, shipTop);
    }

    // Double cannons fire together with the main weapon.
    if (doubleCannon) {
        createLaser(shipX + 7, shipTop + 8, laserDamage, 'cannon');
        createLaser(
            shipX + ship.offsetWidth - 15,
            shipTop + 8,
            laserDamage,
            'cannon'
        );
    }

    playGameSound(laserSound, 0.45);
}

// =================================
// NOVA BOMB — AREA CLEAR / BOSS DAMAGE
// =================================

function activateNovaBomb() {
    if (gameOver || shopOpen) return;
    const now = Date.now();
    if (now < novaBombReadyAt) {
        showMessage(`💣 פצצת נובה נטענת: ${Math.ceil((novaBombReadyAt - now) / 1000)} שניות`);
        return;
    }

    novaBombReadyAt = now + NOVA_BOMB_COOLDOWN;
    const centerX = shipX + ship.offsetWidth / 2;
    const centerY = window.innerHeight - ship.offsetHeight - 20;

    const blast = document.createElement('div');
    blast.className = 'nova-blast';
    blast.style.left = `${centerX}px`;
    blast.style.top = `${centerY}px`;
    document.body.appendChild(blast);
    blast.addEventListener('animationend', () => blast.remove(), { once: true });

    for (let i = asteroids.length - 1; i >= 0; i--) {
        const asteroid = asteroids[i];
        asteroid.health -= 9;
        asteroid.element.classList.add('asteroid-hit-flash');
        if (asteroid.health <= 0) {
            asteroid.element.remove();
            asteroids.splice(i, 1);
            rewardAsteroid(asteroid);
        }
    }

    if (boss) damageBoss(140);
    playGameSound({ kind: 'hit' }, 1.15);
    showMessage('💣 פצצת נובה! האזור נפגע — 20 שניות לטעינה');
    updateHUD();
}

// =================================
// ASTEROID CREATION
// =================================

function createAsteroid() {
    if (gameOver || shopOpen) return;

    const asteroid = document.createElement('div');
    asteroid.className = 'asteroid';

    const roll = Math.random();

    const difficulty = getStageSettings();
    const rareChance = Math.min(0.18, 0.05 + level * 0.008);
    const largeChance = Math.min(0.42, 0.15 + level * 0.012);
    const fastChance = Math.min(0.42, 0.20 + level * 0.012);

    let type = 'normal';

    if (roll < rareChance) {
        type = 'rare';
    } else if (roll < rareChance + largeChance) {
        type = 'large';
    } else if (roll < rareChance + largeChance + fastChance) {
        type = 'fast';
    }

    const levelBonus = Math.floor((level - 1) / 8);
    const speedMultiplier = Math.min(3.45, difficulty.asteroidSpeed);

    let size = 55;
    let speed = 130;
    let health = Math.max(1, difficulty.asteroidHealth);
    let moneyReward = 10;
    let xpReward = 10;

    if (type === 'fast') {
        size = 40;
        speed = 220;
        health = Math.max(1, difficulty.asteroidHealth - 1);
        moneyReward = 15;
        xpReward = 12;
    }

    if (type === 'large') {
        size = 85;
        speed = 90;
        health = 3 + levelBonus + difficulty.asteroidHealth;
        moneyReward = 30;
        xpReward = 25;
    }

    if (type === 'rare') {
        size = 65;
        speed = 150;
        health = 2 + levelBonus + difficulty.asteroidHealth;
        moneyReward = 60;
        xpReward = 40;
    }

    speed *= speedMultiplier;

    moneyReward += levelBonus * 5;
    xpReward += levelBonus * 5;

    const x = Math.random() * (window.innerWidth - size);

    asteroid.style.position = 'fixed';
    asteroid.style.left = `${x}px`;
    asteroid.style.top = `${-size}px`;
    asteroid.style.width = `${size}px`;
    asteroid.style.height = `${size}px`;
    asteroid.style.borderRadius = '50%';
    asteroid.style.zIndex = '30';
    asteroid.style.pointerEvents = 'none';
    asteroid.style.opacity = '1';
    asteroid.style.visibility = 'visible';
    asteroid.style.border = '1px solid rgba(150,225,255,.25)';
    asteroid.style.filter = type === 'rare'
        ? 'drop-shadow(0 0 17px #00eaff) brightness(1.2)'
        : 'drop-shadow(0 0 12px rgba(90,190,255,.8)) brightness(1.18)';

    const asteroidImages = {
        normal: './assets/asteroid.png',
        large: './assets/asteroid-lava.png',
        fast: './assets/meteor.png',
        rare: './assets/crystal.png'
    };
    asteroid.style.backgroundImage = `url('${asteroidImages[type]}')`;
    asteroid.style.backgroundSize = 'contain';
    asteroid.style.backgroundPosition = 'center';
    asteroid.style.backgroundRepeat = 'no-repeat';
    asteroid.classList.add(`asteroid-${type}`);

    document.body.appendChild(asteroid);

    asteroids.push({
        element: asteroid,
        x,
        y: -size,
        size,
        speed,
        vx: (Math.random() - 0.5) * (type === 'fast' ? 55 : 24),
        health,
        maxHealth: health,
        moneyReward,
        xpReward,
        type
    });
}

// =================================
// ASTEROID REWARDS
// =================================

function rewardAsteroid(asteroid) {
    const now = Date.now();
    comboCount = now <= comboExpiresAt ? comboCount + 1 : 1;
    comboExpiresAt = now + 2600;

    const comboBonus = comboCount >= 3 ? Math.min(12, comboCount - 2) * 4 : 0;
    money += Math.round((asteroid.moneyReward + comboBonus) * moneyMultiplier);
    xp += asteroid.xpReward;

    maybeDropPowerUp(asteroid);
    playGameSound(asteroidHitSound, 0.7);

    totalAsteroidsDestroyed++;
    if (comboCount === 3 || (comboCount > 3 && comboCount % 5 === 0)) {
        showMessage(`🔥 קומבו x${comboCount}! בונוס ${comboBonus} מטבעות`);
    }

    while (xp >= level * 100) {
        xp -= level * 100;
        level++;
        money += 50;
        showMessage(`🏆 עלית לרמה ${level}! +50 מטבעות`);
    }

    updateHUD();
    updateShop();
    saveGame();
}

// Power-up drops make asteroid waves more rewarding.
function maybeDropPowerUp(asteroid) {
    const chance = asteroid.type === 'rare' ? 0.42 : asteroid.type === 'large' ? 0.18 : 0.105;
    if (Math.random() > chance || powerUps.length >= 4) return;

    const choices = ['repair', 'shield', 'rapid', 'coins'];
    const type = choices[Math.floor(Math.random() * choices.length)];
    const icons = { repair: '❤️', shield: '🛡️', rapid: '⚡', coins: '💰' };
    const pickup = document.createElement('div');
    pickup.className = `power-up power-up-${type}`;
    pickup.textContent = icons[type];
    pickup.style.left = `${asteroid.x + asteroid.size / 2 - 17}px`;
    pickup.style.top = `${asteroid.y + asteroid.size / 2 - 17}px`;
    document.body.appendChild(pickup);
    powerUps.push({ element: pickup, x: asteroid.x + asteroid.size / 2 - 17, y: asteroid.y + asteroid.size / 2 - 17, type, speed: 125 });
}

function updatePowerUps(deltaTime) {
    const shipCenterX = shipX + ship.offsetWidth / 2;
    const shipCenterY = window.innerHeight - 20 - ship.offsetHeight / 2;

    for (let i = powerUps.length - 1; i >= 0; i--) {
        const item = powerUps[i];
        item.y += item.speed * deltaTime;
        item.element.style.top = `${item.y}px`;

        const itemCenterX = item.x + 17;
        const itemCenterY = item.y + 17;
        if (Math.hypot(itemCenterX - shipCenterX, itemCenterY - shipCenterY) < 48) {
            if (item.type === 'repair') {
                lives = Math.min(MAX_LIVES, lives + 1);
                showMessage('❤️ ערכת תיקון נאספה! +1 חיים');
            } else if (item.type === 'shield') {
                shieldUntil = Date.now() + 10000;
                showMessage('🛡️ מגן פעיל ל־10 שניות!');
            } else if (item.type === 'rapid') {
                rapidFireUntil = Date.now() + 9000;
                showMessage('⚡ ירי מהיר ל־9 שניות!');
            } else {
                const reward = 180 + Math.min(420, level * 3);
                money += reward;
                showMessage(`💰 בונוס מטבעות: +${reward}`);
            }
            item.element.remove();
            powerUps.splice(i, 1);
            updateHUD();
            updateShop();
            saveGame();
            continue;
        }

        if (item.y > window.innerHeight + 50) {
            item.element.remove();
            powerUps.splice(i, 1);
        }
    }
}

// =================================
// FLOATING MESSAGE
// =================================

function showMessage(message) {
    let container = document.getElementById('gameNotifications');

    if (!container) {
        container = document.createElement('div');
        container.id = 'gameNotifications';
        container.setAttribute('aria-live', 'polite');
        container.style.cssText = `
            position:fixed;
            top:27%;
            left:50%;
            transform:translateX(-50%);
            z-index:7000;
            display:flex;
            flex-direction:column;
            align-items:center;
            gap:9px;
            width:min(92vw,560px);
            pointer-events:none;
        `;
        document.body.appendChild(container);
    }

    const popup = document.createElement('div');
    popup.className = 'game-toast';
    popup.textContent = message;
    popup.style.cssText = `
        max-width:100%;
        padding:11px 20px;
        border:1px solid rgba(123,230,255,.58);
        border-radius:14px;
        color:#f8fcff;
        background:linear-gradient(120deg,rgba(4,19,49,.94),rgba(43,23,94,.94));
        box-shadow:0 10px 28px rgba(0,0,0,.32),0 0 22px rgba(0,190,255,.2),inset 0 1px rgba(255,255,255,.12);
        font:800 clamp(15px,2.2vw,21px)/1.35 'Segoe UI',Arial,sans-serif;
        text-align:center;
        text-shadow:0 2px 5px #000,0 0 12px rgba(54,210,255,.3);
        direction:rtl;
        white-space:normal;
        backdrop-filter:blur(9px);
    `;

    container.prepend(popup);

    popup.animate(
        [
            { opacity: 0, transform: 'translateY(12px) scale(.96)' },
            { opacity: 1, transform: 'translateY(0) scale(1)', offset: .16 },
            { opacity: 1, transform: 'translateY(0) scale(1)', offset: .76 },
            { opacity: 0, transform: 'translateY(-10px) scale(.98)' }
        ],
        { duration: 2200, easing: 'ease-out' }
    );

    setTimeout(() => {
        popup.remove();
        if (container && !container.children.length) container.remove();
    }, 2250);
}

// =================================
// ALLY UNITS - TURRETS AND DRONES
// =================================

function createAllyUnits() {
    allyUnits.forEach(unit => {
        if (unit.element) unit.element.remove();
    });
    allyUnits.length = 0;

    for (let i = 0; i < turretCount; i++) {
        const turret = document.createElement('div');
        turret.className = 'ally-unit ally-turret';
        turret.innerHTML = `
            <img src="./assets/turret.png" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;">
            <div class="turret-barrel"></div>
        `;
        turret.style.cssText = `
            position:fixed; width:42px; height:42px; z-index:16;
            pointer-events:none; display:block;
            filter:drop-shadow(0 0 7px #00dfff);
        `;
        document.body.appendChild(turret);

        allyUnits.push({
            element: turret,
            barrel: turret.querySelector('.turret-barrel'),
            type: 'turret',
            index: i,
            angle: -Math.PI / 2,
            fireRate: Math.max(240, 720 - turretRapidLevel * 130),
            damage: 2 + turretDamageLevel * 2,
            range: targetLockEnabled ? 1200 : 850,
            lastShot: 0,
            target: null
        });
    }

    for (let i = 0; i < droneCount; i++) {
        const drone = document.createElement('div');
        drone.className = 'ally-unit ally-drone';
        drone.innerHTML = `<img src="./assets/drone.png" alt="" style="width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 9px #00eaff);">`;
        drone.style.cssText = `
            position:fixed; width:46px; height:34px; z-index:17;
            pointer-events:none; display:flex; align-items:center;
            justify-content:center; filter:drop-shadow(0 0 8px #4ff);
        `;
        document.body.appendChild(drone);

        allyUnits.push({
            element: drone,
            type: 'drone',
            index: i,
            angle: i * Math.PI,
            fireRate: droneMissiles ? 2100 : 780,
            damage: droneMissiles ? 9 : 3,
            armor: 2 + droneArmorLevel * 2,
            hp: 2 + droneArmorLevel * 2,
            maxHp: 2 + droneArmorLevel * 2,
            lastShot: 0,
            target: null,
            respawnAt: 0,
            lastCollision: 0
        });
    }
}

function findNearestEnemy(x, y, maxDistance = 900, prioritizeThreat = false) {
    let nearest = null;
    let bestScore = Infinity;

    for (const asteroid of asteroids) {
        if (!asteroid || !asteroid.element) continue;
        const targetX = asteroid.x + asteroid.size / 2;
        const targetY = asteroid.y + asteroid.size / 2;
        const distance = Math.hypot(targetX - x, targetY - y);
        if (distance > maxDistance) continue;

        // Threat priority favors asteroids closer to the player's ship.
        const threat = (window.innerHeight - targetY) * 0.35;
        const score = prioritizeThreat ? distance + threat : distance;

        if (score < bestScore) {
            bestScore = score;
            nearest = {
                type: 'asteroid',
                object: asteroid,
                x: targetX,
                y: targetY,
                distance,
                vx: asteroid.vx || 0,
                vy: asteroid.speed || 0
            };
        }
    }

    if (boss) {
        const targetX = boss.x + boss.width / 2;
        const targetY = boss.y + boss.height / 2;
        const distance = Math.hypot(targetX - x, targetY - y);
        if (distance <= maxDistance) {
            const score = distance * 0.72; // Boss is a valuable target.
            if (score < bestScore) {
                nearest = {
                    type: 'boss',
                    object: boss,
                    x: targetX,
                    y: targetY,
                    distance,
                    vx: boss.speed * boss.direction,
                    vy: 0
                };
            }
        }
    }

    return nearest;
}

function predictTarget(target, shooterX, shooterY, projectileSpeed) {
    if (!target) return null;
    const dx = target.x - shooterX;
    const dy = target.y - shooterY;
    const distance = Math.hypot(dx, dy);
    const time = Math.min(1.4, distance / projectileSpeed);

    return {
        x: target.x + (target.vx || 0) * time,
        y: target.y + (target.vy || 0) * time
    };
}

function createAllyShot(startX, startY, target, damage, source, homing = false) {
    if (!target) return;

    const shot = document.createElement('div');
    shot.className = homing ? 'ally-missile' : 'ally-shot';
    shot.style.cssText = homing ? `
        position:fixed; left:${startX}px; top:${startY}px;
        width:13px; height:22px; border-radius:5px;
        background:linear-gradient(90deg,#ff9b32,#fff5b0,#ff3b25);
        box-shadow:0 0 12px #ff642b,0 0 22px #ff2525;
        z-index:19; pointer-events:none;
    ` : `
        position:fixed; left:${startX}px; top:${startY}px;
        width:7px; height:19px; border-radius:6px;
        background:linear-gradient(to top,#00aaff,#eaffff);
        box-shadow:0 0 12px #00dfff,0 0 22px rgba(0,210,255,.5);
        z-index:18; pointer-events:none;
    `;
    document.body.appendChild(shot);

    const aim = predictTarget(target, startX, startY, homing ? 390 : 650);
    const dx = aim.x - startX;
    const dy = aim.y - startY;
    const distance = Math.hypot(dx, dy) || 1;
    const speed = homing ? 390 : (source === 'turret' ? 680 : 590);

    allyShots.push({
        element: shot,
        x: startX,
        y: startY,
        vx: dx / distance * speed,
        vy: dy / distance * speed,
        speed,
        damage,
        source,
        homing,
        targetType: target.type,
        targetObject: target.object,
        life: homing ? 4.5 : 2.5,
        splash: homing ? 55 : 0
    });
}

function applyAllyShotHit(shot, asteroidIndex = -1) {
    if (asteroidIndex >= 0) {
        const asteroid = asteroids[asteroidIndex];
        asteroid.health -= shot.damage;
        if (asteroid.health <= 0) {
            asteroid.element.remove();
            asteroids.splice(asteroidIndex, 1);
            rewardAsteroid(asteroid);
        }
    } else if (boss) {
        damageBoss(shot.damage);
    }

    if (shot.splash > 0) {
        const centerX = shot.x;
        const centerY = shot.y;
        for (let j = asteroids.length - 1; j >= 0; j--) {
            const asteroid = asteroids[j];
            const ax = asteroid.x + asteroid.size / 2;
            const ay = asteroid.y + asteroid.size / 2;
            if (Math.hypot(ax - centerX, ay - centerY) <= shot.splash) {
                asteroid.health -= Math.ceil(shot.damage * 0.45);
                if (asteroid.health <= 0) {
                    asteroid.element.remove();
                    asteroids.splice(j, 1);
                    rewardAsteroid(asteroid);
                }
            }
        }
    }
}

function updateAllyUnits(deltaTime) {
    if (gameOver || shopOpen) return;

    const now = performance.now();
    const shipCenterX = shipX + ship.offsetWidth / 2;
    const shipTop = window.innerHeight - ship.offsetHeight - 20;

    for (const unit of allyUnits) {
        if (!unit.element) continue;

        if (unit.type === 'turret') {
            const side = unit.index === 0 ? -1 : 1;
            const unitX = shipCenterX + side * 62 - 21;
            const unitY = shipTop + 3;
            unit.element.style.left = `${unitX}px`;
            unit.element.style.top = `${unitY}px`;

            const target = findNearestEnemy(
                unitX + 21, unitY + 21, unit.range, targetLockEnabled
            );
            unit.target = target;

            if (target) {
                const predicted = predictTarget(target, unitX + 21, unitY + 21, 680);
                const targetAngle = Math.atan2(
                    predicted.y - (unitY + 21),
                    predicted.x - (unitX + 21)
                );
                let difference = targetAngle - unit.angle;
                while (difference > Math.PI) difference -= Math.PI * 2;
                while (difference < -Math.PI) difference += Math.PI * 2;
                unit.angle += difference * Math.min(1, deltaTime * 10);

                if (unit.barrel) {
                    unit.barrel.style.transform = `translateX(-50%) rotate(${unit.angle + Math.PI / 2}rad)`;
                }

                // Fire only when the barrel is reasonably aligned.
                if (now - unit.lastShot >= unit.fireRate &&
                    (Math.abs(difference) < 0.5 || !targetLockEnabled)) {
                    unit.lastShot = now;
                    createAllyShot(unitX + 21, unitY + 21, target, unit.damage, 'turret');
                }
            }
        }

        if (unit.type === 'drone') {
            if (unit.respawnAt && now < unit.respawnAt) {
                unit.element.style.opacity = '0.2';
                continue;
            }
            if (unit.respawnAt && now >= unit.respawnAt) {
                unit.respawnAt = 0;
                unit.hp = unit.maxHp;
                unit.element.style.opacity = '1';
                showMessage('🤖 הרחפן חזר לקרב!');
            }

            unit.angle += deltaTime * (1.05 + unit.index * 0.18);
            const orbitRadius = 82 + unit.index * 34;
            const unitX = shipCenterX + Math.cos(unit.angle) * orbitRadius - 23;
            const unitY = shipTop + 18 + Math.sin(unit.angle * 1.6) * 42;
            unit.element.style.left = `${unitX}px`;
            unit.element.style.top = `${unitY}px`;

            const target = findNearestEnemy(unitX + 23, unitY + 17, 720, true);
            unit.target = target;

            if (target && now - unit.lastShot >= unit.fireRate) {
                unit.lastShot = now;
                createAllyShot(
                    unitX + 23, unitY + 17, target, unit.damage,
                    'drone', droneMissiles
                );
            }

            // Drones can be damaged by nearby asteroids and recover after a short repair cycle.
            if (now - unit.lastCollision >= 650) {
                for (const asteroid of asteroids) {
                    const ax = asteroid.x + asteroid.size / 2;
                    const ay = asteroid.y + asteroid.size / 2;
                    if (Math.hypot(ax - (unitX + 23), ay - (unitY + 17)) < asteroid.size / 2 + 13) {
                        unit.lastCollision = now;
                        unit.hp--;
                        if (unit.hp <= 0) {
                            unit.respawnAt = now + 4500;
                            unit.element.style.opacity = '0.2';
                            showMessage('⚠️ רחפן הושבת — מתקן את עצמו');
                        }
                        break;
                    }
                }
            }
        }
    }

    // Move and steer all ally projectiles.
    for (let i = allyShots.length - 1; i >= 0; i--) {
        const shot = allyShots[i];

        if (shot.homing) {
            const target = shot.targetType === 'boss'
                ? (boss ? {
                    x: boss.x + boss.width / 2,
                    y: boss.y + boss.height / 2
                } : null)
                : (asteroids.includes(shot.targetObject) ? {
                    x: shot.targetObject.x + shot.targetObject.size / 2,
                    y: shot.targetObject.y + shot.targetObject.size / 2
                } : null);

            if (target) {
                const dx = target.x - shot.x;
                const dy = target.y - shot.y;
                const distance = Math.hypot(dx, dy) || 1;
                const desiredVx = dx / distance * shot.speed;
                const desiredVy = dy / distance * shot.speed;
                const steer = Math.min(1, deltaTime * 3.5);
                shot.vx += (desiredVx - shot.vx) * steer;
                shot.vy += (desiredVy - shot.vy) * steer;
                const velocityLength = Math.hypot(shot.vx, shot.vy) || 1;
                shot.vx = shot.vx / velocityLength * shot.speed;
                shot.vy = shot.vy / velocityLength * shot.speed;
            }
        }

        shot.x += shot.vx * deltaTime;
        shot.y += shot.vy * deltaTime;
        shot.life -= deltaTime;
        shot.element.style.left = `${shot.x}px`;
        shot.element.style.top = `${shot.y}px`;

        if (shot.life <= 0 || shot.x < -50 || shot.x > innerWidth + 50 ||
            shot.y < -50 || shot.y > innerHeight + 50) {
            shot.element.remove();
            allyShots.splice(i, 1);
            continue;
        }

        let hitIndex = -1;
        for (let j = asteroids.length - 1; j >= 0; j--) {
            const asteroid = asteroids[j];
            const ax = asteroid.x + asteroid.size / 2;
            const ay = asteroid.y + asteroid.size / 2;
            if (Math.hypot(shot.x - ax, shot.y - ay) < asteroid.size / 2 + 9) {
                hitIndex = j;
                break;
            }
        }

        if (hitIndex >= 0) {
            applyAllyShotHit(shot, hitIndex);
            shot.element.remove();
            allyShots.splice(i, 1);
            continue;
        }

        if (boss && shot.x >= boss.x && shot.x <= boss.x + boss.width &&
            shot.y >= boss.y && shot.y <= boss.y + boss.height) {
            applyAllyShotHit(shot);
            shot.element.remove();
            allyShots.splice(i, 1);
        }
    }
}

// BOSS SYSTEM
// =================================

function createBoss() {
    if (boss || gameOver) return;

    const element = document.createElement('div');
    element.className = 'boss';
    const bossWidth = 148;
    const bossHeight = 116;
    const initialBossX = (window.innerWidth - bossWidth) / 2;

    element.style.cssText = `
        position:fixed;
        top:62px;
        left:${initialBossX}px;
        width:${bossWidth}px;
        height:${bossHeight}px;
        display:block;
        z-index:30;
        pointer-events:none;
        background-image:url('./assets/boss.png');
        background-size:contain;
        background-position:center;
        background-repeat:no-repeat;
        filter:drop-shadow(0 0 20px rgba(255,35,95,.9));
    `;

    document.body.appendChild(element);

    const healthBar = document.createElement('div');

    healthBar.className = 'boss-health-bar';

    healthBar.style.cssText = `
        position:fixed;
        top:12px;
        left:50%;
        transform:translateX(-50%);
        width:min(320px, 65vw);
        height:17px;
        z-index:1001;
    `;

    const healthFill = document.createElement('div');

    healthFill.className = 'boss-health-fill';

    healthFill.style.cssText = `
        width:100%;
        height:100%;
        background:#ff334f;
        transition:width .15s;
    `;

    const healthLabel = document.createElement('span');
    healthLabel.className = 'boss-health-label';
    healthLabel.textContent = 'בוס';
    healthBar.appendChild(healthFill);
    healthBar.appendChild(healthLabel);
    document.body.appendChild(healthBar);

    const difficulty = getStageSettings();
    boss = {
        element,
        healthBar,
        healthFill,
        healthLabel,
        x: initialBossX,
        y: 62,
        width: bossWidth,
        height: bossHeight,
        health: difficulty.bossHealth,
        maxHealth: difficulty.bossHealth,
        speed: difficulty.bossSpeed,
        fireRate: difficulty.bossFireRate,
        bulletSpeed: difficulty.bossBulletSpeed,
        direction: 1,
        lastShot: 0,
        phaseTwo: false,
        attackCycle: 0
    };
    boss.healthLabel.textContent = `בוס · ${boss.health.toLocaleString('he-IL')} / ${boss.maxHealth.toLocaleString('he-IL')}`;

    showMessage('⚠️ הבוס הגיע!');
}

function damageBoss(damage) {
    if (!boss) return;

    boss.health -= damage;

    boss.health = Math.max(0, boss.health);

    boss.healthFill.style.width =
        `${(boss.health / boss.maxHealth) * 100}%`;
    if (boss.healthLabel) {
        boss.healthLabel.textContent = `בוס · ${boss.health.toLocaleString('he-IL')} / ${boss.maxHealth.toLocaleString('he-IL')}`;
    }

    if (boss.health <= 0) {
        defeatBoss();
    }
}

function defeatBoss() {
    if (!boss) return;

    boss.element.remove();
    boss.healthBar.remove();

    boss = null;

    money += 200;
    xp += 100;

    showMessage('🏆 הבסת את הבוס! +200 מטבעות');

    while (xp >= level * 100) {
        xp -= level * 100;
        level++;
        money += 50;

        showMessage(`🏆 עלית לרמה ${level}!`);
    }

    nextBossLevel = Math.max(
        nextBossLevel + 5,
        (Math.floor(level / 5) + 1) * 5
    );

    updateHUD();
    updateShop();
    saveGame();
}

// =================================
// BOSS SHOOTING
// =================================

function createBossBullet(x, y, targetX, targetY) {
    const bullet = document.createElement('div');

    bullet.className = 'boss-bullet';

    bullet.style.cssText = `
        position:fixed;
        left:${x}px;
        top:${y}px;
        width:15px;
        height:15px;
        border-radius:50%;
        background:#ff334f;
        box-shadow:0 0 14px #ff263f;
        z-index:25;
        pointer-events:none;
    `;

    document.body.appendChild(bullet);

    const dx = targetX - x;
    const dy = targetY - y;
    const distance = Math.hypot(dx, dy) || 1;
    const speed = boss?.bulletSpeed || getStageSettings().bossBulletSpeed;

    bossBullets.push({
        element: bullet,
        x,
        y,
        vx: dx / distance * speed,
        vy: dy / distance * speed
    });
}

// =================================
// UPDATE BOSS
// =================================

function updateBoss(deltaTime) {
    if (!boss || gameOver || shopOpen) return;

    boss.x += boss.speed * boss.direction * deltaTime;

    if (boss.x <= 0) {
        boss.x = 0;
        boss.direction = 1;
    }

    if (boss.x + boss.width >= window.innerWidth) {
        boss.x = window.innerWidth - boss.width;
        boss.direction = -1;
    }

    boss.element.style.left = `${boss.x}px`;

    if (!boss.phaseTwo && boss.health <= boss.maxHealth * 0.5) {
        boss.phaseTwo = true;
        boss.speed *= 1.22;
        boss.fireRate = Math.max(520, boss.fireRate * 0.72);
        boss.element.classList.add('boss-enraged');
        showMessage('☠️ הבוס נכנס לשלב זעם! הירי שלו מהיר יותר');
    }

    const now = performance.now();
    if (now - boss.lastShot >= boss.fireRate) {
        boss.lastShot = now;
        boss.attackCycle++;
        const originX = boss.x + boss.width / 2;
        const originY = boss.y + boss.height;
        const shipCenterX = shipX + ship.offsetWidth / 2;
        const shipCenterY = window.innerHeight - 30;

        if (boss.phaseTwo) {
            // Three-shot fan in the enraged phase.
            createBossBullet(originX, originY, shipCenterX - 150, shipCenterY);
            createBossBullet(originX, originY, shipCenterX, shipCenterY);
            createBossBullet(originX, originY, shipCenterX + 150, shipCenterY);
        } else if (level >= 80 && boss.attackCycle % 3 === 0) {
            // Occasional double shot at later stages.
            createBossBullet(originX, originY, shipCenterX - 85, shipCenterY);
            createBossBullet(originX, originY, shipCenterX + 85, shipCenterY);
        } else {
            createBossBullet(originX, originY, shipCenterX, shipCenterY);
        }
    }
}

// =================================
// UPDATE BOSS BULLETS
// =================================

function updateBossBullets(deltaTime) {
    for (let i = bossBullets.length - 1; i >= 0; i--) {
        const bullet = bossBullets[i];

        bullet.x += bullet.vx * deltaTime;
        bullet.y += bullet.vy * deltaTime;

        bullet.element.style.left = `${bullet.x}px`;
        bullet.element.style.top = `${bullet.y}px`;

        if (
            bullet.x < -30 ||
            bullet.x > window.innerWidth + 30 ||
            bullet.y < -30 ||
            bullet.y > window.innerHeight + 30
        ) {
            bullet.element.remove();
            bossBullets.splice(i, 1);
            continue;
        }

        const shipCenterX = shipX + ship.offsetWidth / 2;
        const shipCenterY = window.innerHeight - 20 - ship.offsetHeight / 2;

        if (
            Math.hypot(
                bullet.x - shipCenterX,
                bullet.y - shipCenterY
            ) < 35
        ) {
            bullet.element.remove();
            bossBullets.splice(i, 1);

            loseLife();
        }
    }
}

// =================================
// PLAYER LASER COLLISIONS
// =================================

function updatePlayerLasers(deltaTime) {
    for (let i = lasers.length - 1; i >= 0; i--) {
        const laser = lasers[i];

        laser.y -= laserSpeed * deltaTime;

        laser.element.style.top = `${laser.y}px`;

        if (laser.y < -40) {
            laser.element.remove();
            lasers.splice(i, 1);
            continue;
        }

        let hit = false;

        // Check asteroid collisions.
        for (let j = asteroids.length - 1; j >= 0; j--) {
            const asteroid = asteroids[j];

            const laserX = laser.x + 4;
            const laserY = laser.y + 12;

            const asteroidCenterX =
                asteroid.x + asteroid.size / 2;

            const asteroidCenterY =
                asteroid.y + asteroid.size / 2;

            if (
                Math.hypot(
                    laserX - asteroidCenterX,
                    laserY - asteroidCenterY
                ) < asteroid.size / 2 + 8
            ) {
                asteroid.health -= laser.damage;

                laser.element.remove();
                lasers.splice(i, 1);

                hit = true;

                if (asteroid.health <= 0) {
                    asteroid.element.remove();
                    asteroids.splice(j, 1);

                    rewardAsteroid(asteroid);
                }

                break;
            }
        }

        if (hit) continue;

        // Check boss collision.
        if (boss) {
            const laserX = laser.x + 4;
            const laserY = laser.y + 12;

            if (
                laserX >= boss.x &&
                laserX <= boss.x + boss.width &&
                laserY >= boss.y &&
                laserY <= boss.y + boss.height
            ) {
                damageBoss(laser.damage);

                laser.element.remove();
                lasers.splice(i, 1);
            }
        }
    }
}

// =================================
// ASTEROID MOVEMENT AND COLLISIONS
// =================================

function updateAsteroids(deltaTime) {
    const slowMultiplier =
        Date.now() < slowUntil ? 0.5 : 1;

    for (let i = asteroids.length - 1; i >= 0; i--) {
        const asteroid = asteroids[i];

        asteroid.y +=
            asteroid.speed * slowMultiplier * deltaTime;
        asteroid.x += (asteroid.vx || 0) * deltaTime;

        if (asteroid.x < 0 || asteroid.x + asteroid.size > window.innerWidth) {
            asteroid.vx *= -1;
            asteroid.x = Math.max(0, Math.min(window.innerWidth - asteroid.size, asteroid.x));
        }

        asteroid.element.style.left = `${asteroid.x}px`;
        asteroid.element.style.top = `${asteroid.y}px`;

        const shipCenterX = shipX + ship.offsetWidth / 2;
        const shipCenterY =
            window.innerHeight - 20 - ship.offsetHeight / 2;

        const asteroidCenterX =
            asteroid.x + asteroid.size / 2;

        const asteroidCenterY =
            asteroid.y + asteroid.size / 2;

        const distance = Math.hypot(
            asteroidCenterX - shipCenterX,
            asteroidCenterY - shipCenterY
        );

        if (distance < asteroid.size / 2 + 30) {
            asteroid.element.remove();
            asteroids.splice(i, 1);

            loseLife();
            continue;
        }

        if (asteroid.y > window.innerHeight + 100) {
            asteroid.element.remove();
            asteroids.splice(i, 1);
        }
    }
}

// =================================
// LOSE LIFE
// =================================

function loseLife() {
    if (gameOver || invulnerable) return;

    if (Date.now() < shieldUntil) {
        showMessage('🛡️ המגן עצר את הפגיעה!');
        return;
    }

    lives--;

    invulnerable = true;
    lastDamageTime = Date.now();

    ship.style.filter =
        'drop-shadow(0 0 18px red)';

    showMessage('💥 איבדת חיים!');

    updateHUD();
    saveGame();

    if (lives <= 0) {
        endGame();
        return;
    }

    setTimeout(() => {
        invulnerable = false;

        if (ship) {
            ship.style.filter =
                'drop-shadow(0 0 10px rgba(68,220,255,.65))';
        }
    }, 1500);
}

// =================================
// GAME OVER
// =================================

function endGame() {
    if (gameOver) return;

    gameOver = true;

    backgroundMusic.pause();

    const screen = document.createElement('div');

    screen.className = 'game-over-screen';

    screen.innerHTML = `
        <h1>GAME OVER</h1>
        <h2>🏆 הגעת לרמה ${level}</h2>
        <h3>💰 כסף: ${money}</h3>
        <button id="restartGame">🔄 שחק שוב</button>
    `;

    document.body.appendChild(screen);

    document.getElementById('restartGame').onclick = () => {
        lives = MAX_LIVES;
        invulnerable = false;
        saveGame();
        location.reload();
    };
}

// =================================
// MAIN GAME LOOP
// =================================

let previousFrameTime = 0;

function gameLoop(timestamp) {
    if (gameOver) return;

    requestAnimationFrame(gameLoop);

    if (shopOpen) {
        previousFrameTime = timestamp;
        return;
    }

    if (!previousFrameTime) {
        previousFrameTime = timestamp;
    }

    const deltaTime = Math.min(
        (timestamp - previousFrameTime) / 1000,
        0.05
    );

    previousFrameTime = timestamp;

    // Player movement.
    moveShip(deltaTime);

    // Player shooting.
    if (keys['space']) {
        shootLaser();
    }

    // Update projectiles.
    updatePlayerLasers(deltaTime);

    // Update ally units and their projectiles.
    updateAllyUnits(deltaTime);

    // Update asteroids and collectible power-ups.
    updateAsteroids(deltaTime);
    updatePowerUps(deltaTime);
    if (comboCount > 0 && Date.now() > comboExpiresAt) comboCount = 0;

    // Update boss.
    updateBoss(deltaTime);

    // Update boss bullets.
    updateBossBullets(deltaTime);

    // Spawn asteroids.
    const currentSpawnRate = getStageSettings().spawnRate;

    const maxAsteroidsOnScreen = Math.min(16, 9 + Math.floor(level / 18));
    if (
        !boss &&
        asteroids.length < maxAsteroidsOnScreen &&
        timestamp - lastAsteroidSpawn >= currentSpawnRate
    ) {
        lastAsteroidSpawn = timestamp;
        createAsteroid();
    }

    // Spawn a boss at the required level.
    if (
        !boss &&
        level >= nextBossLevel
    ) {
        createBoss();
    }

    // Refresh HUD a few times per second instead of every animation frame.
    if (!gameLoop.lastHudUpdate || timestamp - gameLoop.lastHudUpdate >= 180) {
        updateHUD();
        gameLoop.lastHudUpdate = timestamp;
    }

    // Save periodically.
    if (Math.floor(timestamp / 1000) !==
        Math.floor((timestamp - deltaTime * 1000) / 1000)) {
        saveGame();
    }
}

// =================================
// START GAME
// =================================

function startGame() {
    gameOver = false;

    updateHUD();
    updateShop();

    createAllyUnits();

    // Put an enemy on screen immediately so the game never looks empty on load.
    if (asteroids.length === 0) {
        createAsteroid();
    }
    lastAsteroidSpawn = performance.now();

    updateHUD();
    previousFrameTime = 0;

    requestAnimationFrame(gameLoop);
    if (startedAtLevel75) {
        showMessage('🚀 ברוך הבא לשלב 75! הבוס הראשון יגיע בשלב 80');
    }
}

startGame();

// =================================
// SAVE WHEN LEAVING THE PAGE
// =================================

window.addEventListener('beforeunload', () => {
    saveGame();
});