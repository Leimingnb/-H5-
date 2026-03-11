// 浏览器兼容性检测
const BrowserCompatibility = {
    isMobile: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
    isQQBrowser: /QQ/i.test(navigator.userAgent),
    isUCBrowser: /UCBrowser|UC/i.test(navigator.userAgent),
    isSafari: /Safari/i.test(navigator.userAgent) && !/Chrome/i.test(navigator.userAgent),
    isChrome: /Chrome/i.test(navigator.userAgent),
    
    // 特性检测
    supportsTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    supportsWebAudio: typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined',
    supportsLocalStorage: (function() {
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
            return true;
        } catch (e) {
            return false;
        }
    })()
};

// 游戏配置
const CONFIG = {
    canvasWidth: 900,
    canvasHeight: 740,
    gridSize: 40,
    fps: BrowserCompatibility.isMobile ? 30 : 60
};

// 背景音乐管理器
class AudioManager {
    constructor() {
        this.bgmAudio = null;
        this.isPlaying = false;
        this.volume = 0.5;
    }

    init() {
        // 初始化音频
        this.bgmAudio = new Audio('tower_defense_bgm.mp3');
        this.bgmAudio.loop = true;
        this.bgmAudio.volume = this.volume;
    }

    startBGM() {
        if (this.bgmAudio && !this.isPlaying) {
            this.bgmAudio.play().catch(e => console.log('Audio play failed:', e));
            this.isPlaying = true;
        }
    }

    stopBGM() {
        if (this.bgmAudio) {
            this.bgmAudio.pause();
            this.bgmAudio.currentTime = 0;
            this.isPlaying = false;
        }
    }

    pauseBGM() {
        if (this.bgmAudio && this.isPlaying) {
            this.bgmAudio.pause();
            this.isPlaying = false;
        }
    }

    resumeBGM() {
        if (this.bgmAudio && !this.isPlaying) {
            this.bgmAudio.play().catch(e => console.log('Audio resume failed:', e));
            this.isPlaying = true;
        }
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.bgmAudio) {
            this.bgmAudio.volume = this.volume;
        }
    }
    
    triggerFlash() {
        const flash = document.getElementById('flashEffect');
        flash.classList.remove('active');
        void flash.offsetWidth;
        flash.classList.add('active');
    }

    vibrate(pattern = [10]) {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    }
}

const audio = new AudioManager();

// Buff系统
const BUFFS = {
    doubleGold: { name: '双倍金币', icon: '💰', duration: 30000, color: '#ffd700' },
    damageBoost: { name: '伤害提升', icon: '⚔️', duration: 25000, color: '#e74c3c' },
    speedBoost: { name: '攻速提升', icon: '⚡', duration: 20000, color: '#3498db' },
    freeGold: { name: '天降横财', icon: '🎁', instant: true, color: '#f1c40f' },
    heal: { name: '生命恢复', icon: '❤️', instant: true, color: '#2ecc71' },
    freezeEnemies: { name: '时间冻结', icon: '❄️', duration: 5000, color: '#5dade2' }
};

// 随机事件系统
const RANDOM_EVENTS = [
    { id: 'gold_rain', name: '金币雨', description: '获得额外金币！', effect: () => { gameState.gold += 100 + gameState.wave * 10; } },
    { id: 'buff_damage', name: '攻击强化', description: '所有塔伤害提升50%！', effect: () => { applyBuff('damageBoost'); } },
    { id: 'buff_speed', name: '急速射击', description: '攻速提升30%！', effect: () => { applyBuff('speedBoost'); } },
    { id: 'heal_life', name: '生命之泉', description: '恢复5点生命！', effect: () => { gameState.lives = Math.min(gameState.lives + 5, 30); } },
    { id: 'freeze', name: '时间静止', description: '敌人暂停5秒！', effect: () => { applyBuff('freezeEnemies'); } },
    { id: 'double_gold', name: '财运亨通', description: '30秒内金币翻倍！', effect: () => { applyBuff('doubleGold'); } },
    { id: 'treasure', name: '发现宝藏', description: '获得大量金币！', effect: () => { gameState.gold += 200 + gameState.wave * 20; } },
    { id: 'repair', name: '防御加固', description: '恢复3点生命！', effect: () => { gameState.lives = Math.min(gameState.lives + 3, 30); } }
];

// 游戏状态
const gameState = {
    gold: 500,
    lives: 20,
    wave: 1,
    score: 0,
    isPaused: false,
    gameSpeed: 1,
    isWaveActive: false,
    waveMode: 'manual', // 'manual' 或 'auto'
    selectedTower: null,
    selectedTowerInstance: null,
    enemies: [],
    towers: [],
    projectiles: [],
    particles: [],
    waveEnemies: [],
    waveTimer: 0,
    enemySpawnTimer: 0,
    mouseX: 0,
    mouseY: 0,
    comboCount: 0,
    comboTimer: 0,
    killCount: 0,
    skillReady: true,
    skillCooldown: 0,
    isFirstPlay: true,
    tutorialStep: 0,
    pathPoints: [],
    activeBuffs: {},
    encounteredEnemies: new Set(),
    lastEventWave: 0
};

// 像素风格颜色
const PIXEL_COLORS = {
    ground: '#2d5016',
    groundLight: '#3d6b1f',
    path: '#4a3728',
    pathLight: '#5c4433',
    shadow: 'rgba(0,0,0,0.3)'
};

// 防御塔类型定义 - 每种塔都有独特的攻击方式
const TOWER_TYPES = {
    archer: {
        id: 'archer',
        name: '弓箭手',
        icon: '🏹',
        emoji: '🏹',
        color: '#4ecca3',
        pixelColor: '#00ff88',
        cost: 80,
        damage: 15,
        range: 120,
        attackSpeed: 600,
        description: '快速三连射',
        upgradeCost: 60,
        maxLevel: 5,
        type: 'multi',
        shotCount: 3,
        shotInterval: 100
    },
    mage: {
        id: 'mage',
        name: '法师',
        icon: '🔮',
        emoji: '🔮',
        color: '#9b59b6',
        pixelColor: '#aa44ff',
        cost: 150,
        damage: 25,
        range: 100,
        attackSpeed: 1500,
        description: '穿透魔法弹',
        upgradeCost: 100,
        maxLevel: 5,
        type: 'pierce',
        pierceCount: 3
    },
    cannon: {
        id: 'cannon',
        name: '火炮',
        icon: '💣',
        emoji: '💣',
        color: '#e74c3c',
        pixelColor: '#ff4444',
        cost: 200,
        damage: 60,
        range: 140,
        attackSpeed: 2000,
        description: '抛物线爆炸弹',
        upgradeCost: 150,
        maxLevel: 5,
        type: 'splash',
        splashRadius: 100,
        arcHeight: 80
    },
    ice: {
        id: 'ice',
        name: '冰霜',
        icon: '❄️',
        emoji: '❄️',
        color: '#5dade2',
        pixelColor: '#44ddff',
        cost: 120,
        damage: 8,
        range: 110,
        attackSpeed: 1200,
        description: '扇形冰霜喷射',
        upgradeCost: 80,
        maxLevel: 5,
        type: 'cone',
        coneAngle: 60,
        slowFactor: 0.5,
        slowDuration: 2500
    },
    sniper: {
        id: 'sniper',
        name: '狙击',
        icon: '🎯',
        emoji: '🎯',
        color: '#f39c12',
        pixelColor: '#ffaa00',
        cost: 180,
        damage: 150,
        range: 300,
        attackSpeed: 3000,
        description: '蓄力暴击（可穿透）',
        upgradeCost: 120,
        maxLevel: 5,
        type: 'charge',
        chargeTime: 1500,
        pierce: true
    },
    poison: {
        id: 'poison',
        name: '剧毒',
        icon: '☠️',
        emoji: '☠️',
        color: '#27ae60',
        pixelColor: '#44ff44',
        cost: 140,
        damage: 3,
        range: 90,
        attackSpeed: 1000,
        description: '毒气云雾（持续AOE）',
        upgradeCost: 90,
        maxLevel: 5,
        type: 'cloud',
        cloudRadius: 70,
        cloudDuration: 4000,
        poisonDamage: 5,
        poisonInterval: 500
    },
    lightning: {
        id: 'lightning',
        name: '雷电',
        icon: '⚡',
        emoji: '⚡',
        color: '#f1c40f',
        pixelColor: '#ffff00',
        cost: 250,
        damage: 20,
        range: 130,
        attackSpeed: 800,
        description: '连锁闪电（弹射5次）',
        upgradeCost: 180,
        maxLevel: 5,
        type: 'chain',
        chainCount: 5,
        chainRange: 100,
        chainDamageDecay: 0.8
    },
    fire: {
        id: 'fire',
        name: '烈焰',
        icon: '🔥',
        emoji: '🔥',
        color: '#e67e22',
        pixelColor: '#ff6600',
        cost: 300,
        damage: 10,
        range: 100,
        attackSpeed: 100,
        description: '火焰喷射（持续伤害）',
        upgradeCost: 200,
        maxLevel: 5,
        type: 'beam',
        beamWidth: 30,
        tickDamage: 15,
        tickInterval: 200,
        maxBeamDuration: 3000
    },
    laser: {
        id: 'laser',
        name: '激光',
        icon: '🔴',
        emoji: '🔴',
        color: '#e74c3c',
        pixelColor: '#ff0000',
        cost: 350,
        damage: 5,
        range: 180,
        attackSpeed: 50,
        description: '持续激光（高频率低伤害）',
        upgradeCost: 250,
        maxLevel: 5,
        type: 'laser',
        laserWidth: 4,
        tickDamage: 8,
        canRotate: true
    },
    mortar: {
        id: 'mortar',
        name: '迫击炮',
        icon: '🎯',
        emoji: '🎯',
        color: '#795548',
        pixelColor: '#8d6e63',
        cost: 280,
        damage: 100,
        range: 200,
        attackSpeed: 3500,
        description: '超远程抛物线轰炸',
        upgradeCost: 200,
        maxLevel: 5,
        type: 'mortar',
        splashRadius: 120,
        arcHeight: 150,
        minRange: 80
    },
    tesla: {
        id: 'tesla',
        name: '特斯拉',
        icon: '⚡',
        emoji: '⚡',
        color: '#9c27b0',
        pixelColor: '#ba68c8',
        cost: 320,
        damage: 30,
        range: 110,
        attackSpeed: 2000,
        description: '范围电击（同时攻击范围内所有敌人）',
        upgradeCost: 220,
        maxLevel: 5,
        type: 'aoe',
        aoeRadius: 90
    }
};

// 敌人类型定义 (50+种)
const ENEMY_TYPES = {
    normal: { name: '小怪', icon: '👾', color: '#95a5a6', pixelColor: '#888888', hp: 50, speed: 1.5, reward: 10, score: 10, size: 10, tier: 1 },
    fast: { name: '疾风怪', icon: '⚡', color: '#f39c12', pixelColor: '#ffaa00', hp: 35, speed: 2.8, reward: 15, score: 15, size: 8, tier: 1 },
    tank: { name: '石头人', icon: '🛡️', color: '#7f8c8d', pixelColor: '#666666', hp: 150, speed: 0.8, reward: 25, score: 25, size: 14, tier: 2 },
    slime: { name: '史莱姆', icon: '🟢', color: '#27ae60', pixelColor: '#44ff44', hp: 40, speed: 1.8, reward: 12, score: 12, size: 9, tier: 1 },
    bat: { name: '蝙蝠', icon: '🦇', color: '#34495e', pixelColor: '#444488', hp: 25, speed: 3.0, reward: 14, score: 14, size: 7, tier: 1 },
    spider: { name: '蜘蛛', icon: '🕷️', color: '#2c3e50', pixelColor: '#222244', hp: 60, speed: 1.6, reward: 16, score: 16, size: 11, tier: 1 },
    zombie: { name: '僵尸', icon: '🧟', color: '#8e44ad', pixelColor: '#662288', hp: 80, speed: 1.0, reward: 18, score: 18, size: 13, tier: 2 },
    skeleton: { name: '骷髅', icon: '💀', color: '#ecf0f1', pixelColor: '#dddddd', hp: 70, speed: 1.3, reward: 20, score: 20, size: 11, tier: 2 },
    goblin: { name: '哥布林', icon: '👺', color: '#27ae60', pixelColor: '#22aa44', hp: 45, speed: 2.2, reward: 17, score: 17, size: 9, tier: 1 },
    orc: { name: '兽人', icon: '👹', color: '#27ae60', pixelColor: '#44aa22', hp: 120, speed: 1.1, reward: 28, score: 28, size: 15, tier: 2 },
    dragon_baby: { name: '小火龙', icon: '🐲', color: '#e74c3c', pixelColor: '#ff4422', hp: 90, speed: 1.7, reward: 32, score: 32, size: 12, tier: 2 },
    wolf: { name: '狼人', icon: '🐺', color: '#7f8c8d', pixelColor: '#888899', hp: 65, speed: 2.5, reward: 22, score: 22, size: 10, tier: 2 },
    ghost: { name: '幽灵', icon: '👻', color: '#ecf0f1', pixelColor: '#ffffff', hp: 20, speed: 2.0, reward: 25, score: 25, size: 8, ghost: true, tier: 2 },
    healer: { name: '恢复者', icon: '💚', color: '#2ecc71', pixelColor: '#00ff66', hp: 40, speed: 1.2, reward: 30, score: 30, size: 9, heal: true, healAmount: 5, healInterval: 2000, tier: 2 },
    sprinter: { name: '冲刺者', icon: '💨', color: '#1abc9c', pixelColor: '#00ddbb', hp: 25, speed: 3.5, reward: 20, score: 20, size: 7, burst: true, tier: 2 },
    fire_elemental: { name: '火元素', icon: '🔥', color: '#e74c3c', pixelColor: '#ff6600', hp: 75, speed: 1.5, reward: 35, score: 35, size: 11, tier: 2 },
    ice_elemental: { name: '冰元素', icon: '❄️', color: '#3498db', pixelColor: '#44ddff', hp: 85, speed: 1.4, reward: 36, score: 36, size: 12, tier: 2 },
    thunder_elemental: { name: '雷元素', icon: '⚡', color: '#f1c40f', pixelColor: '#ffff44', hp: 65, speed: 2.0, reward: 34, score: 34, size: 10, tier: 2 },
    earth_elemental: { name: '土元素', icon: '🪨', color: '#8b4513', pixelColor: '#aa6633', hp: 160, speed: 0.7, reward: 40, score: 40, size: 16, tier: 3 },
    shadow_assassin: { name: '暗影刺客', icon: '🗡️', color: '#2c3e50', pixelColor: '#334455', hp: 55, speed: 3.2, reward: 38, score: 38, size: 9, tier: 2 },
    knight: { name: '暗黑骑士', icon: '⚔️', color: '#34495e', pixelColor: '#445566', hp: 180, speed: 0.9, reward: 45, score: 45, size: 16, tier: 3 },
    mage_evil: { name: '邪恶法师', icon: '🧙', color: '#8e44ad', pixelColor: '#aa44aa', hp: 95, speed: 1.3, reward: 42, score: 42, size: 11, tier: 3 },
    golem: { name: '石像鬼', icon: '🗿', color: '#7f8c8d', pixelColor: '#888877', hp: 200, speed: 0.6, reward: 50, score: 50, size: 18, tier: 3 },
    hydra: { name: '九头蛇', icon: '🐍', color: '#27ae60', pixelColor: '#22aa66', hp: 250, speed: 0.8, reward: 60, score: 60, size: 17, tier: 3 },
    phoenix: { name: '凤凰', icon: '🐦', color: '#e74c3c', pixelColor: '#ff4444', hp: 140, speed: 2.2, reward: 55, score: 55, size: 14, tier: 3 },
    unicorn: { name: '暗黑独角兽', icon: '🦄', color: '#9b59b6', pixelColor: '#aa66bb', hp: 110, speed: 2.0, reward: 48, score: 48, size: 13, tier: 3 },
    cyclops: { name: '独眼巨人', icon: '👁️', color: '#e67e22', pixelColor: '#cc7744', hp: 220, speed: 0.7, reward: 65, score: 65, size: 19, tier: 3 },
    minotaur: { name: '牛头人', icon: '🐂', color: '#c0392b', pixelColor: '#aa3322', hp: 190, speed: 1.2, reward: 58, score: 58, size: 16, tier: 3 },
    siren: { name: '海妖', icon: '🧜', color: '#3498db', pixelColor: '#44aaff', hp: 80, speed: 2.5, reward: 52, score: 52, size: 12, tier: 3 },
    goblin_king: { name: '哥布林王', icon: '👑', color: '#f1c40f', pixelColor: '#ffdd44', hp: 300, speed: 1.0, reward: 80, score: 80, size: 18, tier: 4 },
    lich: { name: '巫妖王', icon: '💀', color: '#8e44ad', pixelColor: '#8844aa', hp: 350, speed: 0.9, reward: 90, score: 90, size: 17, tier: 4 },
    demon: { name: '恶魔', icon: '👿', color: '#c0392b', pixelColor: '#cc2233', hp: 400, speed: 1.1, reward: 100, score: 100, size: 19, tier: 4 },
    angel_evil: { name: '堕天使', icon: '😈', color: '#2c3e50', pixelColor: '#334466', hp: 380, speed: 1.3, reward: 95, score: 95, size: 18, tier: 4 },
    dragon_ancient: { name: '远古巨龙', icon: '🐉', color: '#e74c3c', pixelColor: '#ff3322', hp: 600, speed: 0.8, reward: 150, score: 150, size: 22, tier: 4 },
    kraken: { name: '海怪', icon: '🦑', color: '#1a5276', pixelColor: '#225588', hp: 450, speed: 0.7, reward: 120, score: 120, size: 21, tier: 4 },
    titan: { name: '泰坦', icon: '🗿', color: '#5d6d7e', pixelColor: '#667788', hp: 550, speed: 0.6, reward: 140, score: 140, size: 23, tier: 4 },
    giant_spider: { name: '巨型蜘蛛', icon: '🕷️', color: '#1c2833', pixelColor: '#223344', hp: 280, speed: 1.4, reward: 75, score: 75, size: 18, tier: 3 },
    swarm_queen: { name: '虫群女王', icon: '🐝', color: '#f1c40f', pixelColor: '#eecc22', hp: 320, speed: 1.0, reward: 85, score: 85, size: 17, tier: 4 },
    frost_giant: { name: '冰霜巨人', icon: '🧊', color: '#aed6f1', pixelColor: '#aaccee', hp: 420, speed: 0.7, reward: 110, score: 110, size: 20, tier: 4 },
    lava_beast: { name: '熔岩兽', icon: '🌋', color: '#e74c3c', pixelColor: '#ff5533', hp: 360, speed: 1.0, reward: 98, score: 98, size: 19, tier: 4 },
    void_creature: { name: '虚空生物', icon: '🌀', color: '#2c3e50', pixelColor: '#335566', hp: 300, speed: 1.5, reward: 105, score: 105, size: 16, ghost: true, tier: 4 },
    necromancer: { name: '死灵法师', icon: '🧙', color: '#4a235a', pixelColor: '#663366', hp: 340, speed: 1.1, reward: 108, score: 108, size: 15, tier: 4 },
    war_machine: { name: '战争机器', icon: '🤖', color: '#7f8c8d', pixelColor: '#889988', hp: 480, speed: 0.8, reward: 130, score: 130, size: 21, tier: 4 },
    crystal_guardian: { name: '水晶守卫', icon: '💎', color: '#3498db', pixelColor: '#44aaff', hp: 410, speed: 0.9, reward: 115, score: 115, size: 18, tier: 4 },
    giant: { name: '巨人', icon: '👊', color: '#c0392b', pixelColor: '#ff0000', hp: 300, speed: 0.6, reward: 50, score: 50, size: 20, tier: 3, skillType: 'defense', skillName: '铁壁', defenseBonus: 0.3 },
    boss: { name: 'BOSS', icon: '👹', color: '#8e44ad', pixelColor: '#aa00ff', hp: 500, speed: 0.5, reward: 100, score: 100, size: 18, tier: 4, skillType: 'attack', skillName: '重击', canAttackTower: true, attackRange: 70, attackDamage: 60, attackInterval: 2500 },
    boss_ultimate: { name: '终极BOSS', icon: '💀', color: '#1a1a2e', pixelColor: '#221144', hp: 1000, speed: 0.4, reward: 300, score: 300, size: 25, tier: 5, skillType: 'attack', skillName: '毁灭打击', canAttackTower: true, attackRange: 90, attackDamage: 120, attackInterval: 3000, aoeDamage: 50 },
    boss_chaos: { name: '混沌之王', icon: '🌀', color: '#e74c3c', pixelColor: '#ff2211', hp: 800, speed: 0.6, reward: 250, score: 250, size: 24, tier: 5, skillType: 'defense', skillName: '混沌护盾', defenseBonus: 0.4, reflectDamage: 10 },
    
    // 攻击型敌人
    bomber: { name: '炸弹人', icon: '💣', color: '#e74c3c', pixelColor: '#ff4444', hp: 60, speed: 1.8, reward: 35, score: 35, size: 11, tier: 2, skillType: 'attack', skillName: '自爆', canAttackTower: true, attackRange: 60, attackDamage: 40, attackInterval: 2000, explodeOnDeath: true, explodeDamage: 30, explodeRadius: 50 },
    destroyer: { name: '破坏者', icon: '🔨', color: '#8b4513', pixelColor: '#aa6633', hp: 120, speed: 1.0, reward: 45, score: 45, size: 14, tier: 3, skillType: 'attack', skillName: '破甲', canAttackTower: true, attackRange: 50, attackDamage: 50, attackInterval: 3000, armorPenetration: 0.3 },
    siege_engine: { name: '攻城车', icon: '🚗', color: '#795548', pixelColor: '#8d6e63', hp: 200, speed: 0.7, reward: 80, score: 80, size: 18, tier: 4, skillType: 'attack', skillName: '远程轰炸', canAttackTower: true, attackRange: 120, attackDamage: 80, attackInterval: 4000, splashRadius: 40 },
    assassin: { name: '刺客', icon: '🗡️', color: '#2c3e50', pixelColor: '#334455', hp: 45, speed: 2.5, reward: 40, score: 40, size: 9, tier: 2, skillType: 'attack', skillName: '背刺', canAttackTower: true, attackRange: 40, attackDamage: 25, attackInterval: 1500, critChance: 0.3, critDamage: 2 },
    boss_destroyer: { name: '毁灭者BOSS', icon: '👹', color: '#c0392b', pixelColor: '#ff0000', hp: 600, speed: 0.5, reward: 200, score: 200, size: 22, tier: 5, skillType: 'attack', skillName: '毁灭风暴', canAttackTower: true, attackRange: 80, attackDamage: 100, attackInterval: 2500, cleaveDamage: 40 },
    
    // 防御型敌人
    shield_bearer: { name: '盾卫', icon: '🛡️', color: '#3498db', pixelColor: '#5dade2', hp: 180, speed: 0.9, reward: 40, score: 40, size: 13, tier: 2, skillType: 'defense', skillName: '护盾格挡', defenseBonus: 0.5, blockChance: 0.25 },
    armored_knight: { name: '重甲骑士', icon: '⚔️', color: '#7f8c8d', pixelColor: '#95a5a6', hp: 250, speed: 0.7, reward: 55, score: 55, size: 15, tier: 3, skillType: 'defense', skillName: '钢铁意志', defenseBonus: 0.6, damageReduction: 10 },
    magic_resist: { name: '魔抗卫士', icon: '🔮', color: '#9b59b6', pixelColor: '#af7ac5', hp: 140, speed: 1.1, reward: 45, score: 45, size: 12, tier: 3, skillType: 'defense', skillName: '魔法免疫', magicImmunity: 0.7 },
    regenerator: { name: '再生怪', icon: '💚', color: '#27ae60', pixelColor: '#2ecc71', hp: 100, speed: 1.3, reward: 50, score: 50, size: 11, tier: 2, skillType: 'defense', skillName: '快速愈合', regenRate: 5, regenInterval: 1000 },
    phoenix_guard: { name: '凤凰守卫', icon: '🔥', color: '#e67e22', pixelColor: '#f39c12', hp: 220, speed: 0.8, reward: 70, score: 70, size: 14, tier: 4, skillType: 'defense', skillName: '涅槃重生', reviveChance: 0.3, reviveHealth: 0.3 },
    
    // 特殊技能型敌人
    teleporter: { name: '传送者', icon: '✨', color: '#1abc9c', pixelColor: '#48c9b0', hp: 80, speed: 1.5, reward: 60, score: 60, size: 10, tier: 3, skillType: 'special', skillName: '瞬间移动', teleportChance: 0.2, teleportDistance: 100 },
    splitter: { name: '分裂怪', icon: '👾', color: '#e74c3c', pixelColor: '#ec7063', hp: 150, speed: 1.0, reward: 80, score: 80, size: 14, tier: 3, skillType: 'special', skillName: '分裂', splitCount: 2, splitHealth: 0.4 },
    vampire: { name: '吸血鬼', icon: '🧛', color: '#8e44ad', pixelColor: '#a569bd', hp: 130, speed: 1.4, reward: 65, score: 65, size: 12, tier: 3, skillType: 'attack', skillName: '生命吸取', canAttackTower: true, attackRange: 55, attackDamage: 35, attackInterval: 2000, lifeSteal: 0.3 },
    berserker: { name: '狂战士', icon: '😤', color: '#c0392b', pixelColor: '#e74c3c', hp: 110, speed: 1.6, reward: 55, score: 55, size: 13, tier: 2, skillType: 'attack', skillName: '狂暴', rageThreshold: 0.3, rageBonus: 0.5 }
};

// Buff系统函数
function applyBuff(buffId) {
    const buff = BUFFS[buffId];
    if (!buff) return;
    
    if (buff.instant) {
        if (buffId === 'freeGold') {
            gameState.gold += 100;
        } else if (buffId === 'heal') {
            gameState.lives = Math.min(gameState.lives + 3, 30);
        }
    } else {
        gameState.activeBuffs[buffId] = Date.now() + buff.duration;
    }
    
    updateUIBuffs();
    // audio.playUpgrade();
}

function updateUIBuffs() {
    const buffsContainer = document.getElementById('buffsContainer');
    if (!buffsContainer) return;
    
    buffsContainer.innerHTML = '';
    const now = Date.now();
    
    for (const [buffId, endTime] of Object.entries(gameState.activeBuffs)) {
        if (now >= endTime) {
            delete gameState.activeBuffs[buffId];
            continue;
        }
        
        const buff = BUFFS[buffId];
        const remaining = Math.ceil((endTime - now) / 1000);
        const buffEl = document.createElement('div');
        buffEl.className = 'buff-item';
        buffEl.innerHTML = `${buff.icon} ${remaining}s`;
        buffEl.style.background = buff.color + '40';
        buffEl.style.borderColor = buff.color;
        buffsContainer.appendChild(buffEl);
    }
}

function hasBuff(buffId) {
    return gameState.activeBuffs[buffId] && Date.now() < gameState.activeBuffs[buffId];
}

// 随机事件触发
function triggerRandomEvent() {
    if (gameState.wave - gameState.lastEventWave < 3) return;
    if (Math.random() > 0.4) return;
    
    gameState.lastEventWave = gameState.wave;
    const event = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
    event.effect();
    
    const eventOverlay = document.createElement('div');
    eventOverlay.className = 'event-overlay';
    eventOverlay.innerHTML = `
        <div class="event-box">
            <h3>${event.name}</h3>
            <p>${event.description}</p>
        </div>
    `;
    document.body.appendChild(eventOverlay);
    
    setTimeout(() => eventOverlay.remove(), 2000);
}

// 获取随机敌人类型
function getRandomEnemyTypes(waveNum) {
    const allTypes = Object.keys(ENEMY_TYPES);
    const available = [];
    
    for (const type of allTypes) {
        const enemy = ENEMY_TYPES[type];
        if (enemy.tier <= Math.min(1 + Math.floor(waveNum / 3), 5)) {
            available.push(type);
        }
    }
    
    return available;
}

// 生成无限波次
function generateWave(waveNum) {
    const wave = { enemies: [] };
    const baseCount = 5 + Math.floor(waveNum * 1.5);
    const availableTypes = getRandomEnemyTypes(waveNum);
    
    const tier1 = availableTypes.filter(t => ENEMY_TYPES[t].tier === 1);
    const tier2 = availableTypes.filter(t => ENEMY_TYPES[t].tier === 2);
    const tier3 = availableTypes.filter(t => ENEMY_TYPES[t].tier === 3);
    const tier4 = availableTypes.filter(t => ENEMY_TYPES[t].tier === 4);
    const tier5 = availableTypes.filter(t => ENEMY_TYPES[t].tier === 5);
    
    if (waveNum % 15 === 0 && tier5.length > 0) {
        wave.enemies.push({ type: tier5[Math.floor(Math.random() * tier5.length)], count: 1, interval: 5000 });
        wave.enemies.push({ type: tier4[Math.floor(Math.random() * tier4.length)], count: Math.ceil(waveNum / 5), interval: 2000 });
        wave.enemies.push({ type: tier2[Math.floor(Math.random() * tier2.length)], count: Math.floor(baseCount * 0.6), interval: 600 });
    } else if (waveNum % 10 === 0 && tier4.length > 0) {
        wave.enemies.push({ type: tier4[Math.floor(Math.random() * tier4.length)], count: Math.ceil(waveNum / 10) + 1, interval: 3000 });
        wave.enemies.push({ type: tier3[Math.floor(Math.random() * tier3.length)], count: Math.floor(baseCount * 0.4), interval: 1000 });
        wave.enemies.push({ type: tier1[Math.floor(Math.random() * tier1.length)], count: Math.floor(baseCount * 0.5), interval: 700 });
    } else if (waveNum % 5 === 0 && tier3.length > 0) {
        wave.enemies.push({ type: tier3[Math.floor(Math.random() * tier3.length)], count: Math.ceil(waveNum / 5), interval: 1800 });
        wave.enemies.push({ type: tier2[Math.floor(Math.random() * tier2.length)], count: Math.floor(baseCount * 0.4), interval: 900 });
        wave.enemies.push({ type: tier1[Math.floor(Math.random() * tier1.length)], count: Math.floor(baseCount * 0.5), interval: 600 });
    } else if (waveNum % 3 === 0 && tier2.length > 0) {
        wave.enemies.push({ type: tier2[Math.floor(Math.random() * tier2.length)], count: Math.floor(baseCount * 0.4), interval: 700 });
        wave.enemies.push({ type: tier1[Math.floor(Math.random() * tier1.length)], count: Math.floor(baseCount * 0.8), interval: 500 });
    } else {
        wave.enemies.push({ type: tier1[Math.floor(Math.random() * tier1.length)], count: baseCount, interval: Math.max(400, 1000 - waveNum * 30) });
        if (waveNum > 3 && tier2.length > 0) {
            wave.enemies.push({ type: tier2[Math.floor(Math.random() * tier2.length)], count: Math.floor(baseCount * 0.3), interval: 600 });
        }
    }
    
    return wave;
}

// 获取波次配置
function getWaveConfig(waveNum) {
    if (waveNum <= 10) {
        return [
            { enemies: [{ type: 'normal', count: 8, interval: 1500 }] },
            { enemies: [{ type: 'normal', count: 12, interval: 1200 }] },
            { enemies: [{ type: 'normal', count: 8, interval: 1000 }, { type: 'fast', count: 5, interval: 800 }] },
            { enemies: [{ type: 'fast', count: 10, interval: 700 }] },
            { enemies: [{ type: 'tank', count: 3, interval: 2000 }, { type: 'normal', count: 10, interval: 1000 }] },
            { enemies: [{ type: 'normal', count: 15, interval: 800 }, { type: 'fast', count: 8, interval: 600 }] },
            { enemies: [{ type: 'tank', count: 5, interval: 1500 }, { type: 'fast', count: 10, interval: 500 }] },
            { enemies: [{ type: 'boss', count: 1, interval: 1000 }, { type: 'normal', count: 20, interval: 600 }] },
            { enemies: [{ type: 'tank', count: 8, interval: 1200 }, { type: 'fast', count: 15, interval: 400 }] },
            { enemies: [{ type: 'boss', count: 2, interval: 3000 }, { type: 'tank', count: 10, interval: 1000 }] }
        ][waveNum - 1];
    }
    return generateWave(waveNum);
}

// 生成随机路径
function generatePath() {
    const seed = gameState.wave || 1;
    const paths = [
        [
            { x: 0, y: 80 }, { x: 160, y: 80 }, { x: 160, y: 240 }, { x: 320, y: 240 },
            { x: 320, y: 120 }, { x: 480, y: 120 }, { x: 480, y: 320 }, { x: 280, y: 320 },
            { x: 280, y: 480 }, { x: 520, y: 480 }, { x: 520, y: 360 }, { x: 680, y: 360 },
            { x: 680, y: 520 }, { x: 800, y: 520 }, { x: 800, y: 200 }, { x: 900, y: 200 }
        ],
        [
            { x: 0, y: 200 }, { x: 200, y: 200 }, { x: 200, y: 400 }, { x: 400, y: 400 },
            { x: 400, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 500 }, { x: 800, y: 500 },
            { x: 800, y: 300 }, { x: 900, y: 300 }
        ],
        [
            { x: 0, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }, { x: 100, y: 300 },
            { x: 100, y: 500 }, { x: 500, y: 500 }, { x: 500, y: 200 }, { x: 700, y: 200 },
            { x: 700, y: 450 }, { x: 900, y: 450 }
        ]
    ];
    return paths[seed % paths.length];
}

let PATH_POINTS = [];

// 初始化画布
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

// 响应式画布调整
function resizeCanvas() {
    const container = document.getElementById('gameContainer');
    const containerRect = container.getBoundingClientRect();
    
    // QQ浏览器和UC浏览器特殊处理
    if (BrowserCompatibility.isQQBrowser || BrowserCompatibility.isUCBrowser) {
        canvas.style.imageRendering = 'optimizeSpeed';
        ctx.imageSmoothingEnabled = false;
    }
}

// 窗口大小变化时调整
window.addEventListener('resize', () => {
    resizeCanvas();
});

// 初始化时调整
resizeCanvas();

// 防御塔类
class Tower {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.level = 1;
        this.lastAttack = 0;
        this.target = null;
        this.angle = 0;
        this.config = TOWER_TYPES[type];
        this.shootFrame = 0;
        this.pulseScale = 1;
        this.maxHp = 100 + (this.level - 1) * 50;
        this.hp = this.maxHp;
        this.alive = true;
    }
    
    takeDamage(damage) {
        this.hp -= damage;
        if (this.hp <= 0) {
            this.destroy();
        }
    }
    
    destroy() {
        this.alive = false;
        // 创建爆炸特效
        for (let i = 0; i < 15; i++) {
            gameState.particles.push(new Particle(
                this.x + (Math.random() - 0.5) * 30,
                this.y + (Math.random() - 0.5) * 30,
                '#ff6600',
                2
            ));
        }
        // 从游戏状态中移除
        gameState.towers = gameState.towers.filter(t => t !== this);
    }

    update(enemies, now) {
        if (!this.alive) return;
        
        // 升级时恢复血量
        this.maxHp = 100 + (this.level - 1) * 50;
        
        if (!this.target || !this.target.alive || this.getDistance(this.target) > this.getRange()) {
            this.target = this.findTarget(enemies);
        }

        if (this.target && now - this.lastAttack > this.getAttackSpeed()) {
            this.attack(now);
        }

        if (this.target) {
            this.angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
        }

        this.pulseScale = 1 + Math.sin(now / 200) * 0.03;
    }

    findTarget(enemies) {
        let closest = null;
        let minDist = Infinity;
        const range = this.getRange();

        for (const enemy of enemies) {
            if (!enemy.alive) continue;
            const dist = this.getDistance(enemy);
            if (dist <= range && dist < minDist) {
                minDist = dist;
                closest = enemy;
            }
        }
        return closest;
    }

    getDistance(enemy) {
        return Math.sqrt((this.x - enemy.x) ** 2 + (this.y - enemy.y) ** 2);
    }

    getDamage() {
        let damage = this.config.damage * (1 + (this.level - 1) * 0.6);
        if (hasBuff('damageBoost')) {
            damage *= 1.5;
        }
        return damage;
    }

    getRange() {
        return this.config.range * (1 + (this.level - 1) * 0.15);
    }

    getAttackSpeed() {
        let speed = this.config.attackSpeed * (1 - (this.level - 1) * 0.12);
        if (hasBuff('speedBoost')) {
            speed *= 0.7;
        }
        return speed;
    }

    attack(now) {
        this.lastAttack = now;
        this.shootFrame = 10;
        
        const attackType = this.config.type;
        
        switch(attackType) {
            case 'multi':
                // 弓箭手：快速三连射
                for (let i = 0; i < (this.config.shotCount || 3); i++) {
                    setTimeout(() => {
                        if (this.target && this.target.alive) {
                            gameState.projectiles.push(new Projectile(
                                this.x, this.y, this.target, 
                                this.getDamage() * 0.4, 
                                this.config.color, 
                                { ...this.config, type: 'single' }
                            ));
                        }
                    }, i * (this.config.shotInterval || 100));
                }
                break;
                
            case 'pierce':
                // 法师：穿透魔法弹
                gameState.projectiles.push(new Projectile(
                    this.x, this.y, this.target,
                    this.getDamage(),
                    this.config.color,
                    this.config
                ));
                break;
                
            case 'splash':
                // 火炮：抛物线爆炸弹
                gameState.projectiles.push(new Projectile(
                    this.x, this.y, this.target,
                    this.getDamage(),
                    this.config.color,
                    this.config
                ));
                break;
                
            case 'cone':
                // 冰霜：扇形喷射
                this.attackCone();
                break;
                
            case 'charge':
                // 狙击：蓄力射击（已经在攻击前等待了）
                gameState.projectiles.push(new Projectile(
                    this.x, this.y, this.target,
                    this.getDamage(),
                    this.config.color,
                    this.config
                ));
                break;
                
            case 'cloud':
                // 剧毒：毒气云雾
                gameState.projectiles.push(new PoisonCloud(
                    this.target.x, this.target.y,
                    this.config
                ));
                break;
                
            case 'chain':
                // 雷电：连锁闪电
                this.attackChain();
                break;
                
            case 'beam':
                // 烈焰：火焰喷射
                this.attackBeam();
                break;
                
            case 'laser':
                // 激光：持续激光
                this.attackLaser();
                break;
                
            case 'mortar':
                // 迫击炮：超远程抛物线
                gameState.projectiles.push(new Projectile(
                    this.x, this.y, this.target,
                    this.getDamage(),
                    this.config.color,
                    { ...this.config, arcHeight: this.config.arcHeight || 150 }
                ));
                break;
                
            case 'aoe':
                // 特斯拉：范围电击
                this.attackAOE();
                break;
                
            default:
                // 默认单体攻击
                gameState.projectiles.push(new Projectile(
                    this.x, this.y, this.target,
                    this.getDamage(),
                    this.config.color,
                    this.config
                ));
        }
    }
    
    attackCone() {
        // 扇形攻击 - 冰霜特效
        const angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
        const coneAngle = (this.config.coneAngle || 60) * Math.PI / 180;
        const range = this.getRange();
        
        // 绘制扇形冰霜特效
        for (let i = 0; i < 20; i++) {
            const spreadAngle = angle + (Math.random() - 0.5) * coneAngle;
            const dist = Math.random() * range;
            const px = this.x + Math.cos(spreadAngle) * dist;
            const py = this.y + Math.sin(spreadAngle) * dist;
            gameState.particles.push(new Particle(px, py, '#5dade2', 2));
        }
        
        for (const enemy of gameState.enemies) {
            if (!enemy.alive) continue;
            const dist = this.getDistance(enemy);
            if (dist > range) continue;
            
            const enemyAngle = Math.atan2(enemy.y - this.y, enemy.x - this.x);
            let angleDiff = Math.abs(enemyAngle - angle);
            if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
            
            if (angleDiff <= coneAngle / 2) {
                enemy.takeDamage(this.getDamage(), this.config);
                // 冰霜特效
                for (let i = 0; i < 3; i++) {
                    gameState.particles.push(new Particle(enemy.x, enemy.y, '#aed6f1', 1));
                }
            }
        }
    }
    
    attackChain() {
        // 连锁闪电 - 雷电特效
        let currentTarget = this.target;
        let remainingChains = this.config.chainCount || 3;
        const hitEnemies = [this.target];
        
        // 初始电击特效
        for (let i = 0; i < 8; i++) {
            gameState.particles.push(new Particle(currentTarget.x, currentTarget.y, '#f1c40f', 2));
            gameState.particles.push(new Particle(currentTarget.x, currentTarget.y, '#ffffff', 1.5));
        }
        
        currentTarget.takeDamage(this.getDamage(), this.config);
        
        while (remainingChains > 0) {
            let closest = null;
            let minDist = this.config.chainRange || 80;
            
            for (const enemy of gameState.enemies) {
                if (!enemy.alive || hitEnemies.includes(enemy)) continue;
                const dist = Math.sqrt((currentTarget.x - enemy.x) ** 2 + (currentTarget.y - enemy.y) ** 2);
                if (dist < minDist) {
                    minDist = dist;
                    closest = enemy;
                }
            }
            
            if (closest) {
                // 多重闪电特效
                for (let i = 0; i < 3; i++) {
                    gameState.particles.push(new LightningParticle(
                        currentTarget.x + (Math.random() - 0.5) * 10, 
                        currentTarget.y + (Math.random() - 0.5) * 10, 
                        closest.x + (Math.random() - 0.5) * 10, 
                        closest.y + (Math.random() - 0.5) * 10, 
                        i === 0 ? '#f1c40f' : '#ffffff'
                    ));
                }
                
                const damage = this.getDamage() * Math.pow(this.config.chainDamageDecay || 0.8, hitEnemies.length);
                closest.takeDamage(damage, this.config);
                
                // 击中特效
                for (let i = 0; i < 5; i++) {
                    gameState.particles.push(new Particle(closest.x, closest.y, '#f1c40f', 1.5));
                }
                
                hitEnemies.push(closest);
                currentTarget = closest;
                remainingChains--;
            } else {
                break;
            }
        }
    }
    
    attackBeam() {
        // 火焰喷射 - 烈焰特效
        const beamDuration = this.config.maxBeamDuration || 3000;
        const tickInterval = this.config.tickInterval || 200;
        const angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
        
        this.isBeaming = true;
        this.beamAngle = angle;
        this.beamEndTime = Date.now() + beamDuration;
        
        // 火焰喷射特效
        const range = this.getRange();
        for (let i = 0; i < 30; i++) {
            const dist = Math.random() * range;
            const spread = (Math.random() - 0.5) * 0.5;
            const px = this.x + Math.cos(angle + spread) * dist;
            const py = this.y + Math.sin(angle + spread) * dist;
            gameState.particles.push(new Particle(px, py, '#ff6600', 2));
            gameState.particles.push(new Particle(px, py, '#ffcc00', 1.5));
        }
        
        const beamTick = () => {
            if (Date.now() > this.beamEndTime || !this.target || !this.target.alive) {
                this.isBeaming = false;
                return;
            }
            
            const range = this.getRange();
            for (const enemy of gameState.enemies) {
                if (!enemy.alive) continue;
                const dist = this.getDistance(enemy);
                if (dist > range) continue;
                
                const enemyAngle = Math.atan2(enemy.y - this.y, enemy.x - this.x);
                let angleDiff = Math.abs(enemyAngle - this.beamAngle);
                if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
                
                if (angleDiff <= 0.3) {
                    enemy.takeDamage(this.config.tickDamage || 15, this.config);
                    // 火焰灼烧特效
                    for (let i = 0; i < 2; i++) {
                        gameState.particles.push(new Particle(enemy.x, enemy.y, '#ff3300', 1));
                    }
                }
            }
            
            setTimeout(beamTick, tickInterval);
        };
        
        beamTick();
    }
    
    attackLaser() {
        // 持续激光攻击
        if (!this.laserTarget || !this.laserTarget.alive) {
            this.laserTarget = this.target;
        }
        
        if (this.laserTarget && this.laserTarget.alive) {
            const dist = this.getDistance(this.laserTarget);
            if (dist <= this.getRange()) {
                this.laserTarget.takeDamage(this.config.tickDamage || 8, this.config);
                gameState.particles.push(new LaserParticle(
                    this.x, this.y,
                    this.laserTarget.x, this.laserTarget.y,
                    this.config.color
                ));
            } else {
                this.laserTarget = null;
            }
        }
    }
    
    attackAOE() {
        // 范围电击 - 特斯拉特效
        const range = this.config.aoeRadius || 90;
        
        // 电击光环特效
        for (let i = 0; i < 36; i++) {
            const angle = (i / 36) * Math.PI * 2;
            const px = this.x + Math.cos(angle) * range;
            const py = this.y + Math.sin(angle) * range;
            gameState.particles.push(new Particle(px, py, '#9c27b0', 1.5));
        }
        
        // 中心电击特效
        for (let i = 0; i < 10; i++) {
            gameState.particles.push(new Particle(this.x, this.y, '#e1bee7', 2));
        }
        
        for (const enemy of gameState.enemies) {
            if (!enemy.alive) continue;
            const dist = this.getDistance(enemy);
            if (dist <= range) {
                enemy.takeDamage(this.getDamage(), this.config);
                gameState.particles.push(new LightningParticle(
                    this.x, this.y,
                    enemy.x, enemy.y,
                    this.config.color
                ));
            }
        }
    }

    draw(ctx) {
        const range = this.getRange();
        
        if (gameState.selectedTowerInstance === this) {
            ctx.beginPath();
            ctx.arc(this.x, this.y, range, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fill();
            ctx.strokeStyle = this.config.color + '60';
            ctx.lineWidth = 2;
            ctx.setLineDash([8, 8]);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        const baseSize = 20;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(this.x - baseSize, this.y - baseSize, baseSize * 2, baseSize * 2);
        ctx.fillStyle = '#2d2d4a';
        ctx.fillRect(this.x - baseSize + 2, this.y - baseSize + 2, baseSize * 2 - 4, baseSize * 2 - 4);

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.scale(this.pulseScale, this.pulseScale);
        
        const bodySize = 14;
        ctx.fillStyle = this.config.pixelColor || this.config.color;
        ctx.fillRect(-bodySize/2, -bodySize/2, bodySize, bodySize);
        
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(-bodySize/2, -bodySize/2, bodySize/3, bodySize/3);
        
        ctx.fillStyle = '#333';
        ctx.fillRect(0, -4, 18, 8);
        
        if (this.shootFrame > 0) {
            ctx.fillStyle = '#fff';
            ctx.fillRect(16, -6, 6, 12);
            this.shootFrame--;
        }
        
        ctx.restore();

        if (this.level > 1) {
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('★'.repeat(Math.min(this.level - 1, 5)), this.x, this.y - 28);
        }

        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.config.emoji, this.x, this.y);
        
        // 绘制塔的血条
        const hpPercent = Math.max(0, this.hp / this.maxHp);
        if (hpPercent < 1) {
            ctx.fillStyle = '#222';
            ctx.fillRect(this.x - 15, this.y - 32, 30, 4);
            ctx.fillStyle = hpPercent > 0.5 ? '#2ecc71' : hpPercent > 0.25 ? '#f39c12' : '#e74c3c';
            ctx.fillRect(this.x - 15, this.y - 32, 30 * hpPercent, 4);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.strokeRect(this.x - 15, this.y - 32, 30, 4);
        }
    }

    getUpgradeCost() {
        return Math.floor(this.config.upgradeCost * Math.pow(1.5, this.level - 1));
    }

    getSellPrice() {
        let totalCost = this.config.cost;
        for (let i = 1; i < this.level; i++) {
            totalCost += Math.floor(this.config.upgradeCost * Math.pow(1.5, i - 1));
        }
        return Math.floor(totalCost * 0.7);
    }
}

// 敌人类
class Enemy {
    constructor(type, waveNum, isSplit = false, splitHealth = 1) {
        this.type = type;
        this.config = ENEMY_TYPES[type];
        const difficulty = 1 + (waveNum - 1) * 0.2;
        this.hp = this.config.hp * difficulty * splitHealth;
        this.maxHp = this.hp;
        this.speed = this.config.speed;
        this.alive = true;
        this.pathIndex = 0;
        this.x = PATH_POINTS[0].x;
        this.y = PATH_POINTS[0].y;
        this.slowTimer = 0;
        this.poisonTimer = 0;
        this.poisonDamage = 0;
        this.burnTimer = 0;
        this.burnDamage = 0;
        this.lastHeal = 0;
        this.burstTimer = 0;
        this.wobble = Math.random() * Math.PI * 2;
        this.alpha = this.config.ghost ? 0.6 : 1;
        this.isSplit = isSplit;
        this.hasRevived = false;
        this.lastRegen = 0;
        this.lastTeleport = 0;
        this.isEnraged = false;
        
        // 攻击塔相关属性
        this.lastTowerAttack = 0;
        this.targetTower = null;
    }

    update(deltaTime) {
        if (!this.alive) return;

        if (hasBuff('freezeEnemies')) {
            return;
        }

        this.wobble += 0.1 * gameState.gameSpeed;

        let currentSpeed = this.speed;
        
        // 检查是否可以攻击塔
        if (this.config.canAttackTower) {
            this.updateTowerAttack(deltaTime);
            if (this.targetTower && this.targetTower.hp > 0) {
                // 如果正在攻击塔，停止移动
                return;
            }
        }
        
        if (this.slowTimer > 0) {
            currentSpeed *= 0.5;
            this.slowTimer -= deltaTime;
        }

        if (this.poisonTimer > 0) {
            this.hp -= this.poisonDamage * (deltaTime / 1000);
            this.poisonTimer -= deltaTime;
            if (this.hp <= 0) {
                this.die();
                return;
            }
        }

        if (this.burnTimer > 0) {
            this.hp -= this.burnDamage * (deltaTime / 1000);
            this.burnTimer -= deltaTime;
            if (Math.random() < 0.3) {
                gameState.particles.push(new Particle(this.x + (Math.random() - 0.5) * 10, this.y, '#ff6600', 0.5));
            }
            if (this.hp <= 0) {
                this.die();
                return;
            }
        }

        if (this.config.heal) {
            this.lastHeal += deltaTime;
            if (this.lastHeal >= this.config.healInterval) {
                this.lastHeal = 0;
                for (const enemy of gameState.enemies) {
                    if (!enemy.alive || enemy === this) continue;
                    const dist = Math.sqrt((this.x - enemy.x) ** 2 + (this.y - enemy.y) ** 2);
                    if (dist < 80) {
                        enemy.hp = Math.min(enemy.hp + this.config.healAmount, enemy.maxHp);
                        gameState.particles.push(new Particle(enemy.x, enemy.y - 10, '#2ecc71', 0.3));
                    }
                }
            }
        }

        if (this.config.burst && this.burstTimer <= 0) {
            this.burstTimer = 3000;
        }
        if (this.burstTimer > 0) {
            currentSpeed *= 1.8;
            this.burstTimer -= deltaTime;
        }
        
        // 狂暴技能
        if (this.config.rageThreshold && !this.isEnraged) {
            if (this.hp / this.maxHp <= this.config.rageThreshold) {
                this.isEnraged = true;
                this.speed *= (1 + this.config.rageBonus);
                // 狂暴特效
                for (let i = 0; i < 8; i++) {
                    gameState.particles.push(new Particle(this.x, this.y, '#ff0000', 1));
                }
            }
        }
        
        // 再生技能
        if (this.config.regenRate) {
            this.lastRegen += deltaTime;
            if (this.lastRegen >= this.config.regenInterval) {
                this.lastRegen = 0;
                this.hp = Math.min(this.hp + this.config.regenRate, this.maxHp);
                // 再生特效
                gameState.particles.push(new Particle(this.x, this.y - 10, '#2ecc71', 0.3));
            }
        }
        
        // 传送技能
        if (this.config.teleportChance) {
            this.lastTeleport += deltaTime;
            if (this.lastTeleport >= 2000 && Math.random() < this.config.teleportChance) {
                this.lastTeleport = 0;
                this.teleport();
            }
        }

        const target = PATH_POINTS[this.pathIndex + 1];
        if (!target) {
            this.reachEnd();
            return;
        }

        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 5) {
            this.pathIndex++;
            if (this.pathIndex >= PATH_POINTS.length - 1) {
                this.reachEnd();
                return;
            }
        } else {
            const moveDist = currentSpeed * (deltaTime / 16) * gameState.gameSpeed;
            this.x += (dx / dist) * moveDist;
            this.y += (dy / dist) * moveDist;
        }
    }

    takeDamage(damage, config = null) {
        // 防御技能：护盾格挡
        if (this.config.blockChance && Math.random() < this.config.blockChance) {
            // 格挡特效
            for (let i = 0; i < 5; i++) {
                gameState.particles.push(new Particle(this.x, this.y, '#3498db', 0.5));
            }
            return; // 完全格挡伤害
        }
        
        // 防御技能：伤害减免
        if (this.config.damageReduction) {
            damage = Math.max(1, damage - this.config.damageReduction);
        }
        
        // 防御技能：防御加成
        if (this.config.defenseBonus) {
            damage *= (1 - this.config.defenseBonus);
        }
        
        // 防御技能：魔法免疫
        if (this.config.magicImmunity && config && (config.type === 'mage' || config.type === 'lightning')) {
            damage *= (1 - this.config.magicImmunity);
        }
        
        // 破甲技能
        if (this.config.armorPenetration) {
            damage *= (1 + this.config.armorPenetration);
        }
        
        this.hp -= damage;
        
        for (let i = 0; i < 3; i++) {
            gameState.particles.push(new Particle(this.x, this.y, '#ffffff', 0.5));
        }
        
        if (config) {
            if (config.slow) {
                this.slowTimer = config.slowDuration;
            }
            if (config.poison) {
                this.poisonTimer = config.poisonDuration;
                this.poisonDamage = config.poisonDamage;
            }
            if (config.burn) {
                this.burnTimer = config.burnDuration;
                this.burnDamage = config.burnDamage;
            }
        }

        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        // 尝试复活
        if (this.tryRevive()) {
            return;
        }
        
        this.alive = false;
        let reward = this.config.reward;
        let score = this.config.score;
        
        // 分裂技能
        if (this.config.splitCount && !this.isSplit) {
            this.split();
        }
        
        // 自爆技能
        if (this.config.explodeOnDeath) {
            this.explode();
        }
        
        if (hasBuff('doubleGold')) {
            reward *= 2;
        }
        
        gameState.gold += reward;
        gameState.score += score;
        gameState.encounteredEnemies.add(this.type);
        
        gameState.comboCount++;
        gameState.comboTimer = 2000;
        gameState.killCount++;
        
        if (gameState.comboCount >= 3) {
            const comboBonus = gameState.comboCount * 5;
            gameState.gold += comboBonus;
            for (let i = 0; i < 10; i++) {
                gameState.particles.push(new Particle(this.x, this.y, '#ffd700', 1.5));
            }
        }
        
        // 显示分数弹出
        showScorePopup(this.x, this.y, `+${score}`);
        
        updateUI();
        
        // 反伤技能
        if (this.config.reflectDamage) {
            this.reflectDamage();
        }
        
        for (let i = 0; i < 12; i++) {
            gameState.particles.push(new Particle(this.x, this.y, this.config.pixelColor || this.config.color, 1));
        }
    }

    reachEnd() {
        this.alive = false;
        gameState.lives--;
        gameState.comboCount = 0;
        updateUI();
        audio.vibrate([50, 50, 50]);
        
        if (gameState.lives <= 0) {
            gameOver();
        }
    }
    
    updateTowerAttack(deltaTime) {
        const now = Date.now();
        const attackRange = this.config.attackRange || 50;
        const attackInterval = this.config.attackInterval || 2000;
        
        // 寻找范围内的塔
        if (!this.targetTower || this.targetTower.hp <= 0) {
            this.targetTower = null;
            let closestDist = Infinity;
            
            for (const tower of gameState.towers) {
                const dist = Math.sqrt((tower.x - this.x) ** 2 + (tower.y - this.y) ** 2);
                if (dist <= attackRange && dist < closestDist) {
                    closestDist = dist;
                    this.targetTower = tower;
                }
            }
        }
        
        // 攻击塔
        if (this.targetTower && this.targetTower.hp > 0) {
            const dist = Math.sqrt((this.targetTower.x - this.x) ** 2 + (this.targetTower.y - this.y) ** 2);
            if (dist <= attackRange) {
                if (now - this.lastTowerAttack > attackInterval) {
                    this.lastTowerAttack = now;
                    this.attackTower();
                }
            } else {
                this.targetTower = null;
            }
        }
    }
    
    attackTower() {
        if (!this.targetTower) return;
        
        let damage = this.config.attackDamage || 30;
        
        // 背刺暴击
        if (this.config.critChance && Math.random() < this.config.critChance) {
            damage *= this.config.critDamage;
            // 暴击特效
            for (let i = 0; i < 10; i++) {
                gameState.particles.push(new Particle(
                    this.targetTower.x + (Math.random() - 0.5) * 30,
                    this.targetTower.y + (Math.random() - 0.5) * 30,
                    '#ffff00',
                    1.5
                ));
            }
        }
        
        // 生命吸取
        if (this.config.lifeSteal) {
            const healAmount = damage * this.config.lifeSteal;
            this.hp = Math.min(this.hp + healAmount, this.maxHp);
        }
        
        this.targetTower.takeDamage(damage);
        
        // AOE伤害
        if (this.config.aoeDamage) {
            for (const tower of gameState.towers) {
                if (tower === this.targetTower || !tower.alive) continue;
                const dist = Math.sqrt((tower.x - this.targetTower.x) ** 2 + (tower.y - this.targetTower.y) ** 2);
                if (dist <= 50) {
                    tower.takeDamage(this.config.aoeDamage);
                }
            }
        }
        
        // 顺劈伤害
        if (this.config.cleaveDamage) {
            for (const tower of gameState.towers) {
                if (tower === this.targetTower || !tower.alive) continue;
                const dist = Math.sqrt((tower.x - this.x) ** 2 + (tower.y - this.y) ** 2);
                if (dist <= this.config.attackRange) {
                    tower.takeDamage(this.config.cleaveDamage);
                }
            }
        }
        
        // 创建攻击特效
        for (let i = 0; i < 5; i++) {
            gameState.particles.push(new Particle(
                this.targetTower.x + (Math.random() - 0.5) * 20,
                this.targetTower.y + (Math.random() - 0.5) * 20,
                '#ff0000',
                1
            ));
        }
        
        // 创建攻击连线特效
        gameState.particles.push(new LaserParticle(
            this.x, this.y,
            this.targetTower.x, this.targetTower.y,
            '#ff0000'
        ));
    }
    
    teleport() {
        // 向前传送一段距离
        const teleportDist = this.config.teleportDistance || 100;
        const target = PATH_POINTS[this.pathIndex + 1];
        if (target) {
            const dx = target.x - this.x;
            const dy = target.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 0) {
                // 传送特效
                for (let i = 0; i < 15; i++) {
                    gameState.particles.push(new Particle(this.x, this.y, '#1abc9c', 1.5));
                }
                
                this.x += (dx / dist) * teleportDist;
                this.y += (dy / dist) * teleportDist;
                
                // 传送到达特效
                for (let i = 0; i < 15; i++) {
                    gameState.particles.push(new Particle(this.x, this.y, '#1abc9c', 1.5));
                }
            }
        }
    }
    
    split() {
        if (!this.config.splitCount || this.isSplit) return;
        
        const count = this.config.splitCount;
        const healthPercent = this.config.splitHealth || 0.4;
        
        for (let i = 0; i < count; i++) {
            const splitEnemy = new Enemy(this.type, gameState.wave, true, healthPercent);
            splitEnemy.x = this.x + (Math.random() - 0.5) * 30;
            splitEnemy.y = this.y + (Math.random() - 0.5) * 30;
            splitEnemy.pathIndex = this.pathIndex;
            gameState.enemies.push(splitEnemy);
        }
    }
    
    tryRevive() {
        if (!this.config.reviveChance || this.hasRevived) return false;
        
        if (Math.random() < this.config.reviveChance) {
            this.hasRevived = true;
            this.hp = this.maxHp * this.config.reviveHealth;
            this.alive = true;
            
            // 复活特效
            for (let i = 0; i < 20; i++) {
                gameState.particles.push(new Particle(this.x, this.y, '#f39c12', 2));
            }
            
            return true;
        }
        return false;
    }
    
    explode() {
        const radius = this.config.explodeRadius || 50;
        const damage = this.config.explodeDamage || 30;
        
        // 爆炸特效
        for (let i = 0; i < 20; i++) {
            gameState.particles.push(new Particle(this.x, this.y, '#ff6600', 2));
        }
        
        // 对范围内的塔造成伤害
        for (const tower of gameState.towers) {
            if (!tower.alive) continue;
            const dist = Math.sqrt((tower.x - this.x) ** 2 + (tower.y - this.y) ** 2);
            if (dist <= radius) {
                tower.takeDamage(damage);
            }
        }
    }
    
    reflectDamage() {
        // 对最近攻击它的塔造成伤害
        let closestTower = null;
        let minDist = Infinity;
        
        for (const tower of gameState.towers) {
            const dist = Math.sqrt((tower.x - this.x) ** 2 + (tower.y - this.y) ** 2);
            if (dist < minDist) {
                minDist = dist;
                closestTower = tower;
            }
        }
        
        if (closestTower && minDist <= 150) {
            closestTower.takeDamage(this.config.reflectDamage);
            // 反伤特效
            gameState.particles.push(new LaserParticle(
                this.x, this.y,
                closestTower.x, closestTower.y,
                '#9b59b6'
            ));
        }
    }

    draw(ctx) {
        const size = this.config.size || 12;
        const wobbleX = Math.sin(this.wobble) * 2;
        
        ctx.globalAlpha = this.alpha;
        
        ctx.fillStyle = PIXEL_COLORS.shadow;
        ctx.fillRect(this.x - size + 3, this.y - size + 3, size * 2, size * 2);
        
        ctx.fillStyle = this.config.pixelColor || this.config.color;
        ctx.fillRect(this.x - size + wobbleX, this.y - size, size * 2, size * 2);
        
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(this.x - size + wobbleX, this.y - size, size * 0.8, size * 0.8);
        
        ctx.fillStyle = '#fff';
        ctx.font = `${size + 4}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.config.icon, this.x + wobbleX, this.y);

        const hpPercent = Math.max(0, this.hp / this.maxHp);
        ctx.fillStyle = '#222';
        ctx.fillRect(this.x - 15, this.y - size - 8, 30, 5);
        ctx.fillStyle = hpPercent > 0.5 ? '#2ecc71' : hpPercent > 0.25 ? '#f39c12' : '#e74c3c';
        ctx.fillRect(this.x - 15, this.y - size - 8, 30 * hpPercent, 5);
        
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.x - 15, this.y - size - 8, 30, 5);

        if (this.slowTimer > 0) {
            ctx.strokeStyle = '#5dade2';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x - size - 2, this.y - size - 2, size * 2 + 4, size * 2 + 4);
        }
        if (this.poisonTimer > 0) {
            ctx.fillStyle = 'rgba(39, 174, 96, 0.4)';
            ctx.fillRect(this.x - size, this.y - size, size * 2, size * 2);
        }
        if (this.burnTimer > 0) {
            ctx.fillStyle = 'rgba(230, 126, 34, 0.4)';
            ctx.fillRect(this.x - size, this.y - size, size * 2, size * 2);
        }

        ctx.globalAlpha = 1;
    }
}

// 投射物类
class Projectile {
    constructor(x, y, target, damage, color, config) {
        this.x = x;
        this.y = y;
        this.target = target;
        this.damage = damage;
        this.color = color;
        this.config = config;
        this.speed = 10;
        this.alive = true;
        this.trail = [];
    }

    update() {
        if (!this.target || !this.target.alive) {
            this.alive = false;
            return;
        }

        this.trail.push({ x: this.x, y: this.y, alpha: 1 });
        if (this.trail.length > 8) this.trail.shift();
        this.trail.forEach(t => t.alpha -= 0.12);

        const dx = this.target.x - this.x;
        const dy = this.target.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 12) {
            this.hit();
        } else {
            this.x += (dx / dist) * this.speed * gameState.gameSpeed;
            this.y += (dy / dist) * this.speed * gameState.gameSpeed;
        }
    }

    hit() {
        this.alive = false;

        if (this.config.type === 'splash') {
            for (const enemy of gameState.enemies) {
                if (!enemy.alive) continue;
                const dist = Math.sqrt((this.x - enemy.x) ** 2 + (this.y - enemy.y) ** 2);
                if (dist <= this.config.splashRadius) {
                    enemy.takeDamage(this.damage, this.config);
                }
            }
            for (let i = 0; i < 16; i++) {
                gameState.particles.push(new Particle(this.x, this.y, this.color, 2));
            }
        } else if (this.config.type === 'chain') {
            let currentTarget = this.target;
            let remainingChains = this.config.chainCount || 3;
            const hitEnemies = [this.target];
            
            currentTarget.takeDamage(this.damage, this.config);
            
            while (remainingChains > 0) {
                let closest = null;
                let minDist = this.config.chainRange;
                
                for (const enemy of gameState.enemies) {
                    if (!enemy.alive || hitEnemies.includes(enemy)) continue;
                    const dist = Math.sqrt((currentTarget.x - enemy.x) ** 2 + (currentTarget.y - enemy.y) ** 2);
                    if (dist < minDist) {
                        minDist = dist;
                        closest = enemy;
                    }
                }
                
                if (closest) {
                    gameState.particles.push(new LightningParticle(currentTarget.x, currentTarget.y, closest.x, closest.y, this.color));
                    closest.takeDamage(this.damage * 0.7, this.config);
                    hitEnemies.push(closest);
                    currentTarget = closest;
                    remainingChains--;
                } else {
                    break;
                }
            }
        } else {
            this.target.takeDamage(this.damage, this.config);
        }
    }

    draw(ctx) {
        const type = this.config.type;
        
        // 根据类型绘制不同的拖尾效果
        this.trail.forEach((t, i) => {
            if (t.alpha > 0) {
                ctx.globalAlpha = t.alpha * 0.5;
                
                if (type === 'fire' || type === 'beam') {
                    // 火焰拖尾
                    ctx.fillStyle = '#ff6600';
                    ctx.beginPath();
                    ctx.arc(t.x, t.y, 4 - i * 0.3, 0, Math.PI * 2);
                    ctx.fill();
                } else if (type === 'ice' || type === 'cone') {
                    // 冰霜拖尾
                    ctx.fillStyle = '#5dade2';
                    ctx.fillRect(t.x - 4, t.y - 4, 8, 8);
                } else if (type === 'lightning' || type === 'chain') {
                    // 闪电拖尾
                    ctx.fillStyle = '#f1c40f';
                    ctx.fillRect(t.x - 2, t.y - 6, 4, 12);
                } else if (type === 'poison' || type === 'cloud') {
                    // 毒液拖尾
                    ctx.fillStyle = '#27ae60';
                    ctx.beginPath();
                    ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // 默认拖尾
                    ctx.fillStyle = this.color;
                    ctx.fillRect(t.x - 3, t.y - 3, 6, 6);
                }
            }
        });
        ctx.globalAlpha = 1;

        // 根据类型绘制不同的投射物
        if (type === 'fire' || type === 'beam') {
            // 火球
            ctx.fillStyle = '#ff3300';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffcc00';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'ice' || type === 'cone') {
            // 冰晶
            ctx.fillStyle = '#5dade2';
            ctx.fillRect(this.x - 5, this.y - 5, 10, 10);
            ctx.fillStyle = '#aed6f1';
            ctx.fillRect(this.x - 3, this.y - 3, 6, 6);
        } else if (type === 'lightning' || type === 'chain') {
            // 闪电球
            ctx.fillStyle = '#f1c40f';
            ctx.fillRect(this.x - 3, this.y - 8, 6, 16);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(this.x - 1, this.y - 6, 2, 12);
        } else if (type === 'poison' || type === 'cloud') {
            // 毒液球
            ctx.fillStyle = '#27ae60';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2ecc71';
            ctx.beginPath();
            ctx.arc(this.x - 2, this.y - 2, 2, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'splash') {
            // 炮弹
            ctx.fillStyle = '#333';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // 默认箭矢
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - 4, this.y - 4, 8, 8);
            ctx.fillStyle = '#fff';
            ctx.fillRect(this.x - 2, this.y - 2, 3, 3);
        }
    }
}

// 闪电特效
class LightningParticle {
    constructor(x1, y1, x2, y2, color) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.color = color;
        this.life = 1;
        this.decay = 0.15;
    }

    update() {
        this.life -= this.decay * gameState.gameSpeed;
    }

    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y1);
        
        const midX = (this.x1 + this.x2) / 2 + (Math.random() - 0.5) * 20;
        const midY = (this.y1 + this.y2) / 2 + (Math.random() - 0.5) * 20;
        ctx.lineTo(midX, midY);
        ctx.lineTo(this.x2, this.y2);
        ctx.stroke();
        
        ctx.globalAlpha = 1;
    }
}

// 粒子特效类
class Particle {
    constructor(x, y, color, speed = 1) {
        this.x = x;
        this.y = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const velocity = Math.random() * 4 * speed;
        this.vx = Math.cos(angle) * velocity;
        this.vy = Math.sin(angle) * velocity - 1;
        this.life = 1;
        this.decay = 0.02 + Math.random() * 0.03;
        this.size = 3 + Math.random() * 3;
    }

    update() {
        this.x += this.vx * gameState.gameSpeed;
        this.y += this.vy * gameState.gameSpeed;
        this.vy += 0.1 * gameState.gameSpeed;
        this.life -= this.decay * gameState.gameSpeed;
        this.size *= 0.97;
    }

    draw(ctx) {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        const s = Math.max(1, this.size);
        ctx.fillRect(this.x - s/2, this.y - s/2, s, s);
        ctx.globalAlpha = 1;
    }
}

// 毒气云雾类
class PoisonCloud {
    constructor(x, y, config) {
        this.x = x;
        this.y = y;
        this.config = config;
        this.radius = config.cloudRadius || 70;
        this.duration = config.cloudDuration || 4000;
        this.startTime = Date.now();
        this.lastDamageTime = 0;
        this.alive = true;
    }

    update() {
        const elapsed = Date.now() - this.startTime;
        if (elapsed > this.duration) {
            this.alive = false;
            return;
        }

        // 对范围内敌人造成伤害
        if (Date.now() - this.lastDamageTime > (this.config.poisonInterval || 500)) {
            this.lastDamageTime = Date.now();
            for (const enemy of gameState.enemies) {
                if (!enemy.alive) continue;
                const dist = Math.sqrt((enemy.x - this.x) ** 2 + (enemy.y - this.y) ** 2);
                if (dist <= this.radius) {
                    enemy.takeDamage(this.config.poisonDamage || 5, this.config);
                }
            }
        }
    }

    draw(ctx) {
        const elapsed = Date.now() - this.startTime;
        const progress = elapsed / this.duration;
        const alpha = 0.6 * (1 - progress);
        
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.config.color || '#27ae60';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制云雾效果
        for (let i = 0; i < 5; i++) {
            const offsetX = Math.sin(Date.now() / 500 + i) * 10;
            const offsetY = Math.cos(Date.now() / 600 + i) * 10;
            ctx.beginPath();
            ctx.arc(this.x + offsetX, this.y + offsetY, this.radius * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = (this.config.pixelColor || '#44ff44') + '40';
            ctx.fill();
        }
        
        ctx.globalAlpha = 1;
    }
}

// 激光粒子类
class LaserParticle {
    constructor(x1, y1, x2, y2, color) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.color = color;
        this.life = 1;
        this.decay = 0.1;
    }

    update() {
        this.life -= this.decay * gameState.gameSpeed;
    }

    draw(ctx) {
        if (this.life <= 0) return;
        
        ctx.globalAlpha = this.life;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        // 绘制主激光
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y1);
        ctx.lineTo(this.x2, this.y2);
        ctx.stroke();
        
        // 绘制发光效果
        ctx.lineWidth = 6;
        ctx.strokeStyle = this.color + '60';
        ctx.stroke();
        
        ctx.globalAlpha = 1;
    }
}

// 新手引导
const TUTORIAL_STEPS = [
    {
        title: '👋 欢迎来到塔防奇兵！',
        content: '这是一款简单好玩的塔防游戏。放置防御塔，阻止敌人到达终点！'
    },
    {
        title: '🏰 选择防御塔',
        content: '点击右侧的防御塔卡片来选择你想要放置的类型。'
    },
    {
        title: '🎯 放置防御塔',
        content: '在地图空白处点击，即可放置防御塔。不能放在紫色路径上哦！'
    },
    {
        title: '⚔️ 开始战斗',
        content: '点击"开始波次"按钮，敌人就会来袭！'
    },
    {
        title: '💪 准备好了吗？',
        content: '记得升级防御塔来增强火力！祝你好运！'
    }
];

function showTutorial(step) {
    if (step >= TUTORIAL_STEPS.length) {
        localStorage.setItem('hasPlayed', 'true');
        gameState.isFirstPlay = false;
        return;
    }

    const data = TUTORIAL_STEPS[step];
    const overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    overlay.innerHTML = `
        <div class="tutorial-box">
            <h3>${data.title}</h3>
            <p>${data.content}</p>
            <button class="btn btn-primary" onclick="nextTutorial(${step})">
                ${step === TUTORIAL_STEPS.length - 1 ? '开始游戏' : '下一步'}
            </button>
        </div>
    `;
    document.body.appendChild(overlay);
}

function nextTutorial(currentStep) {
    // audio.playClick();
    const overlay = document.querySelector('.tutorial-overlay');
    if (overlay) {
        overlay.remove();
    }
    showTutorial(currentStep + 1);
}

// 初始化游戏
function initGame() {
    PATH_POINTS = generatePath();
    audio.init();
    
    if (!localStorage.getItem('hasPlayed')) {
        showTutorial(0);
    }
    
    renderTowerGrid();
    updateUI();
    gameLoop();
}

// 渲染防御塔选择网格
function renderTowerGrid() {
    const grid = document.getElementById('towerGrid');
    grid.innerHTML = '';

    for (const [key, tower] of Object.entries(TOWER_TYPES)) {
        const card = document.createElement('div');
        card.className = 'tower-card';
        card.dataset.tower = key;
        card.onclick = () => selectTower(key);
        
        card.innerHTML = `
            <div class="tower-icon" style="background: ${tower.color}20; color: ${tower.color}">
                ${tower.emoji}
            </div>
            <div class="tower-name">${tower.name}</div>
            <div class="tower-cost">💰${tower.cost}</div>
        `;
        
        grid.appendChild(card);
    }
}

// 选择防御塔
function selectTower(towerType) {
    audio.vibrate([10]);
    
    if (gameState.selectedTower === towerType) {
        gameState.selectedTower = null;
    } else {
        gameState.selectedTower = towerType;
    }
    
    document.querySelectorAll('.tower-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.tower === gameState.selectedTower);
    });
}

// 画布点击事件 - 点击即可放置默认塔（弓箭手）
canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 检查是否点击了已有的塔（检测半径15像素，塔的实际大小）
    const clickedTower = gameState.towers.find(t => {
        const dist = Math.sqrt((t.x - x) ** 2 + (t.y - y) ** 2);
        return dist < 15;
    });

    if (clickedTower) {
        e.stopPropagation();
        showSellMenu(clickedTower, e.clientX, e.clientY);
        return;
    }

    // 如果没有选择塔类型，默认使用弓箭手
    const towerType = gameState.selectedTower || 'archer';
    placeTower(x, y, towerType);
});

// 放置防御塔
function placeTower(x, y, towerType) {
    const towerConfig = TOWER_TYPES[towerType];
    const gridSize = CONFIG.gridSize;
    
    // 先计算网格中心点
    const gridX = Math.round(x / gridSize) * gridSize;
    const gridY = Math.round(y / gridSize) * gridSize;
    
    // 检查金币是否足够
    if (gameState.gold < towerConfig.cost) {
        console.log('金币不足，当前金币:', gameState.gold, '需要:', towerConfig.cost);
        return;
    }

    // 检查该位置是否已有塔
    const existingTower = gameState.towers.find(t => {
        const dist = Math.sqrt((t.x - gridX) ** 2 + (t.y - gridY) ** 2);
        return dist < gridSize * 0.8;
    });
    if (existingTower) {
        console.log('该位置已有塔');
        return;
    }

    // 使用网格坐标检查是否在路径上
    if (isPointNearPath(gridX, gridY)) {
        console.log('不能放置在路径上');
        return;
    }

    console.log('放置塔成功！位置:', gridX, gridY);

    gameState.gold -= towerConfig.cost;
    gameState.towers.push(new Tower(gridX, gridY, towerType));
    
    audio.vibrate([30]);
    
    // 根据塔类型显示不同的放置特效
    createPlaceEffect(gridX, gridY, towerType);
    
    updateUI();
}

// 创建放置特效
function createPlaceEffect(x, y, towerType) {
    const effects = {
        archer: { color: '#4ecca3', particleCount: 8 },
        mage: { color: '#9b59b6', particleCount: 12 },
        cannon: { color: '#e74c3c', particleCount: 10 },
        ice: { color: '#5dade2', particleCount: 10 },
        sniper: { color: '#f39c12', particleCount: 8 },
        poison: { color: '#27ae60', particleCount: 10 },
        lightning: { color: '#f1c40f', particleCount: 12 },
        fire: { color: '#e67e22', particleCount: 15 },
        laser: { color: '#e74c3c', particleCount: 10 },
        mortar: { color: '#795548', particleCount: 8 },
        tesla: { color: '#9c27b0', particleCount: 12 }
    };
    
    const effect = effects[towerType] || effects.archer;
    for (let i = 0; i < effect.particleCount; i++) {
        gameState.particles.push(new Particle(x, y, effect.color, 1.5));
    }
}

// 检查位置是否有效
function isValidPosition(x, y) {
    for (let i = 0; i < PATH_POINTS.length - 1; i++) {
        const p1 = PATH_POINTS[i];
        const p2 = PATH_POINTS[i + 1];
        
        if (isPointNearLine(x, y, p1.x, p1.y, p2.x, p2.y, 35)) {
            return false;
        }
    }

    for (const tower of gameState.towers) {
        const dist = Math.sqrt((tower.x - x) ** 2 + (tower.y - y) ** 2);
        if (dist < CONFIG.gridSize) {
            return false;
        }
    }

    return true;
}

// 检查点是否在线段附近
function isPointNearLine(px, py, x1, y1, x2, y2, threshold) {
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    
    if (lenSq !== 0) {
        param = dot / lenSq;
    }

    let xx, yy;

    if (param < 0) {
        xx = x1;
        yy = y1;
    } else if (param > 1) {
        xx = x2;
        yy = y2;
    } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
    }

    const dx = px - xx;
    const dy = py - yy;
    return Math.sqrt(dx * dx + dy * dy) < threshold;
}

// 检查点是否在路径附近
function isPointNearPath(x, y) {
    for (let i = 0; i < PATH_POINTS.length - 1; i++) {
        const p1 = PATH_POINTS[i];
        const p2 = PATH_POINTS[i + 1];
        if (isPointNearLine(x, y, p1.x, p1.y, p2.x, p2.y, 35)) {
            return true;
        }
    }
    return false;
}

// 显示出售菜单
function showSellMenu(tower, x, y) {
    gameState.selectedTowerInstance = tower;
    const menu = document.getElementById('sellMenu');
    const container = document.getElementById('gameContainer');
    const containerRect = container.getBoundingClientRect();
    
    document.getElementById('sellTowerName').textContent = `${tower.config.name} Lv.${tower.level}`;
    document.getElementById('sellPrice').textContent = tower.getSellPrice();

    menu.style.display = 'block';
    const menuLeft = x - containerRect.left;
    const menuTop = y - containerRect.top;
    menu.style.left = Math.max(10, Math.min(menuLeft, containerRect.width - 200)) + 'px';
    menu.style.top = Math.max(10, Math.min(menuTop, containerRect.height - 150)) + 'px';
}

// 关闭出售菜单
function closeSellMenu() {
    document.getElementById('sellMenu').style.display = 'none';
    gameState.selectedTowerInstance = null;
}

// 出售防御塔
function sellTower() {
    const tower = gameState.selectedTowerInstance;
    if (!tower) return;
    
    gameState.gold += tower.getSellPrice();
    gameState.towers = gameState.towers.filter(t => t !== tower);
    
    for (let i = 0; i < 10; i++) {
        gameState.particles.push(new Particle(tower.x, tower.y, '#e74c3c', 1));
    }
    
    updateUI();
    closeSellMenu();
}

// 开始波次
function startWave() {
    if (gameState.isWaveActive) return;
    
    audio.init();
    audio.startBGM();
    audio.vibrate([10, 50, 10]);
    
    // 根据波次切换背景
    updateBossBackground();
    
    if (gameState.wave % 3 === 1) {
        PATH_POINTS = generatePath();
    }
    
    gameState.isWaveActive = true;
    gameState.waveEnemies = [];
    
    const waveConfig = getWaveConfig(gameState.wave);
    
    for (const group of waveConfig.enemies) {
        for (let i = 0; i < group.count; i++) {
            gameState.waveEnemies.push({
                type: group.type,
                delay: i * group.interval
            });
        }
    }
    
    gameState.enemySpawnTimer = 0;
    document.getElementById('startWaveBtn').disabled = true;
    document.getElementById('startWaveBtn').textContent = '波次进行中...';
}

// 更新UI
function updateUI() {
    document.getElementById('gold').textContent = gameState.gold;
    document.getElementById('lives').textContent = gameState.lives;
    document.getElementById('wave').textContent = gameState.wave;
    document.getElementById('score').textContent = gameState.score;
    
    // 计算总分
    const totalScore = gameState.score + (gameState.wave - 1) * 100 + gameState.killCount * 10;
    document.getElementById('totalScoreDisplay').textContent = `总分: ${totalScore}`;

    document.querySelectorAll('.tower-card').forEach(card => {
        const towerType = card.dataset.tower;
        const cost = TOWER_TYPES[towerType].cost;
        card.classList.toggle('disabled', gameState.gold < cost);
    });

    const nextWaveConfig = getWaveConfig(gameState.wave + 1);
    let enemyInfo = [];
    for (const group of nextWaveConfig.enemies) {
        enemyInfo.push(`${ENEMY_TYPES[group.type].name} x ${group.count}`);
    }
    document.getElementById('nextWaveInfo').textContent = enemyInfo.join(', ');
}

// 游戏主循环
let lastTime = 0;
function gameLoop(currentTime = 0) {
    const deltaTime = currentTime - lastTime;
    lastTime = currentTime;

    if (!gameState.isPaused) {
        update(deltaTime);
        draw();
    }

    requestAnimationFrame(gameLoop);
}

// 图鉴系统
function openBestiary() {
    const bestiary = document.getElementById('bestiaryScreen');
    bestiary.style.display = 'flex';
    renderBestiary();
}

function closeBestiary() {
    document.getElementById('bestiaryScreen').style.display = 'none';
}

function renderBestiary() {
    const grid = document.getElementById('bestiaryGrid');
    grid.innerHTML = '';
    
    const allTypes = Object.entries(ENEMY_TYPES);
    const sorted = allTypes.sort((a, b) => (a[1].tier || 1) - (b[1].tier || 1));
    
    document.getElementById('totalCount').textContent = allTypes.length;
    document.getElementById('discoveredCount').textContent = gameState.encounteredEnemies.size;
    
    for (const [type, config] of sorted) {
        const encountered = gameState.encounteredEnemies.has(type);
        const card = document.createElement('div');
        card.className = 'bestiary-card' + (encountered ? '' : ' locked');
        
        if (encountered) {
            card.innerHTML = `
                <div class="bestiary-icon" style="background: ${config.color}30; color: ${config.color}">
                    ${config.icon}
                </div>
                <div class="bestiary-name">${config.name}</div>
                <div class="bestiary-info">
                    <span>❤️ ${config.hp}</span>
                    <span>⚡ ${config.speed}</span>
                    <span>💰 ${config.reward}</span>
                </div>
                <div class="bestiary-tier">Tier ${config.tier || 1}</div>
            `;
        } else {
            card.innerHTML = `
                <div class="bestiary-icon" style="background: #333; color: #666">
                    ?
                </div>
                <div class="bestiary-name">???</div>
                <div class="bestiary-info">
                    <span>未发现</span>
                </div>
            `;
        }
        
        grid.appendChild(card);
    }
}

// 更新游戏逻辑
function update(deltaTime) {
    const now = Date.now();
    
    updateUIBuffs();

    if (gameState.comboTimer > 0) {
        gameState.comboTimer -= deltaTime * gameState.gameSpeed;
    } else {
        gameState.comboCount = 0;
    }

    if (gameState.isWaveActive) {
        if (gameState.waveEnemies.length > 0) {
            gameState.enemySpawnTimer += deltaTime * gameState.gameSpeed;
            
            while (gameState.waveEnemies.length > 0 && gameState.waveEnemies[0].delay <= gameState.enemySpawnTimer) {
                const enemyData = gameState.waveEnemies.shift();
                gameState.enemies.push(new Enemy(enemyData.type, gameState.wave));
            }
        }
        
        if (gameState.waveEnemies.length === 0 && gameState.enemies.length === 0) {
            endWave();
        }
    }

    for (const enemy of gameState.enemies) {
        enemy.update(deltaTime);
    }
    gameState.enemies = gameState.enemies.filter(e => e.alive);

    for (const tower of gameState.towers) {
        tower.update(gameState.enemies, now);
    }

    for (const projectile of gameState.projectiles) {
        projectile.update();
    }
    gameState.projectiles = gameState.projectiles.filter(p => p.alive);

    for (const particle of gameState.particles) {
        particle.update();
    }
    gameState.particles = gameState.particles.filter(p => p.life > 0 && p.alive !== false);
}

// 绘制游戏
function draw() {
    // 清除画布，保持透明以显示CSS背景图片
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawGrid();
    drawPath();

    for (const tower of gameState.towers) {
        tower.draw(ctx);
    }

    for (const enemy of gameState.enemies) {
        enemy.draw(ctx);
    }

    for (const projectile of gameState.projectiles) {
        projectile.draw(ctx);
    }

    for (const particle of gameState.particles) {
        particle.draw(ctx);
    }

    if (gameState.comboCount >= 3) {
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${gameState.comboCount}x COMBO!`, canvas.width / 2, 80);
    }

    if (gameState.selectedTower) {
        drawPlacementPreview();
    }
}

// 绘制网格
function drawGrid() {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.lineWidth = 1;
    
    for (let x = 0; x <= canvas.width; x += CONFIG.gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    for (let y = 0; y <= canvas.height; y += CONFIG.gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

// 绘制路径
function drawPath() {
    ctx.strokeStyle = PIXEL_COLORS.shadow;
    ctx.lineWidth = 44;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'bevel';
    ctx.beginPath();
    ctx.moveTo(PATH_POINTS[0].x + 3, PATH_POINTS[0].y + 3);
    for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x + 3, PATH_POINTS[i].y + 3);
    }
    ctx.stroke();

    ctx.strokeStyle = PIXEL_COLORS.path;
    ctx.lineWidth = 40;
    ctx.beginPath();
    ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
    for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = PIXEL_COLORS.pathLight;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y - 2);
    for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y - 2);
    }
    ctx.stroke();

    ctx.fillStyle = '#27ae60';
    ctx.fillRect(PATH_POINTS[0].x - 12, PATH_POINTS[0].y - 12, 24, 24);
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(PATH_POINTS[0].x - 8, PATH_POINTS[0].y - 8, 8, 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('S', PATH_POINTS[0].x, PATH_POINTS[0].y + 4);

    const endPoint = PATH_POINTS[PATH_POINTS.length - 1];
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(endPoint.x - 12, endPoint.y - 12, 24, 24);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(endPoint.x - 8, endPoint.y - 8, 8, 8);
    ctx.fillStyle = '#fff';
    ctx.fillText('E', endPoint.x, endPoint.y + 4);
}

// 绘制放置预览
function drawPlacementPreview() {
    if (!gameState.selectedTower) return;
    
    const towerConfig = TOWER_TYPES[gameState.selectedTower];
    const gridSize = CONFIG.gridSize;
    
    // 计算当前鼠标所在的网格坐标
    const gridX = Math.round(gameState.mouseX / gridSize) * gridSize;
    const gridY = Math.round(gameState.mouseY / gridSize) * gridSize;
    
    // 计算网格方块的边界（显示整个40x40的网格区域）
    const cellLeft = gridX - gridSize / 2;
    const cellTop = gridY - gridSize / 2;
    const cellSize = gridSize;
    
    // 检查当前网格是否可放置（使用网格中心点检查）
    const isValid = isValidPosition(gridX, gridY);
    const isPath = isPointNearPath(gridX, gridY);
    const hasTower = gameState.towers.some(t => {
        const dist = Math.sqrt((t.x - gridX) ** 2 + (t.y - gridY) ** 2);
        return dist < gridSize * 0.8;
    });
    
    // 绘制攻击范围（以网格中心为圆心）
    ctx.beginPath();
    ctx.arc(gridX, gridY, towerConfig.range, 0, Math.PI * 2);
    ctx.fillStyle = isValid ? 'rgba(78, 204, 163, 0.15)' : 'rgba(231, 76, 60, 0.2)';
    ctx.fill();
    ctx.strokeStyle = isValid ? '#4ecca3' : '#e74c3c';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 绘制放置区域指示
    let statusColor, statusText;
    if (isValid) {
        statusColor = '#4ecca3';
        statusText = '✓ 可放置';
    } else if (isPath) {
        statusColor = '#e94560';
        statusText = '✗ 路径上';
    } else if (hasTower) {
        statusColor = '#f39c12';
        statusText = '⚠ 已有塔';
    } else {
        statusColor = '#e94560';
        statusText = '✗ 不可放置';
    }
    
    // 绘制整个网格方块高亮
    ctx.fillStyle = isValid ? 'rgba(78, 204, 163, 0.3)' : statusColor + '40';
    ctx.fillRect(cellLeft, cellTop, cellSize, cellSize);
    
    // 绘制网格边框
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(cellLeft, cellTop, cellSize, cellSize);
    
    // 绘制内部小方块（塔的位置）
    ctx.fillStyle = statusColor + '80';
    ctx.fillRect(gridX - 15, gridY - 15, 30, 30);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(gridX - 15, gridY - 15, 30, 30);
    
    // 绘制状态文字
    ctx.fillStyle = statusColor;
    ctx.font = 'bold 12px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(statusText, gridX, cellTop - 5);
    
    // 绘制塔图标
    ctx.fillStyle = '#fff';
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(towerConfig.emoji, gridX, gridY);
    
    // 绘制塔名称
    ctx.fillStyle = '#fff';
    ctx.font = '11px Microsoft YaHei';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(towerConfig.name, gridX, gridY + 22);
}

// 鼠标移动事件
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    gameState.mouseX = e.clientX - rect.left;
    gameState.mouseY = e.clientY - rect.top;
});

// 触摸事件支持
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length > 0) {
        const rect = canvas.getBoundingClientRect();
        gameState.mouseX = e.touches[0].clientX - rect.left;
        gameState.mouseY = e.touches[0].clientY - rect.top;
    }
}, { passive: false });

// 触摸开始事件
canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) {
        const rect = canvas.getBoundingClientRect();
        const x = e.touches[0].clientX - rect.left;
        const y = e.touches[0].clientY - rect.top;
        gameState.mouseX = x;
        gameState.mouseY = y;
        
        // 检查是否点击了已有的塔（检测半径20像素，触摸需要稍大区域）
        const clickedTower = gameState.towers.find(t => {
            const dist = Math.sqrt((t.x - x) ** 2 + (t.y - y) ** 2);
            return dist < 20;
        });

        if (clickedTower) {
            e.stopPropagation();
            showSellMenu(clickedTower, e.touches[0].clientX, e.touches[0].clientY);
            return;
        }
        
        // 放置塔
        const towerType = gameState.selectedTower || 'archer';
        placeTower(x, y, towerType);
    }
}, { passive: true });

// 结束波次
function endWave() {
    gameState.isWaveActive = false;
    gameState.wave++;
    gameState.gold += 50 + gameState.wave * 5;
    
    for (let i = 0; i < 30; i++) {
        gameState.particles.push(new Particle(
            Math.random() * canvas.width,
            Math.random() * canvas.height,
            ['#ffd700', '#ff6b6b', '#4ecca3', '#5dade2'][Math.floor(Math.random() * 4)],
            2
        ));
    }
    
    audio.triggerFlash();
    updateUI();
    
    triggerRandomEvent();
    
    document.getElementById('startWaveBtn').disabled = false;
    document.getElementById('startWaveBtn').textContent = '开始波次';
    
    // 检查自动波次
    checkAutoWave();
}

// 游戏结束
function gameOver() {
    audio.stopBGM();
    audio.vibrate([100, 50, 100, 50, 100]);
    
    // 计算最终总分
    const finalScore = gameState.score + (gameState.wave - 1) * 100 + gameState.killCount * 10;
    
    document.getElementById('gameOverScreen').style.display = 'flex';
    document.getElementById('finalScore').textContent = finalScore;
    document.getElementById('scoreBreakdown').innerHTML = `
        <div>击杀得分: ${gameState.score}</div>
        <div>波次奖励: ${(gameState.wave - 1) * 100}</div>
        <div>击杀数奖励: ${gameState.killCount * 10}</div>
        <div style="margin-top: 10px; font-size: 24px; color: #ffd700;">总分: ${finalScore}</div>
    `;
    
    const highScore = parseInt(localStorage.getItem('highScore') || '0');
    const isNewHighScore = finalScore > highScore;
    
    if (isNewHighScore) {
        localStorage.setItem('highScore', finalScore);
        document.getElementById('highScore').textContent = finalScore;
        document.getElementById('highScoreText').style.display = 'block';
        audio.triggerFlash();
    } else {
        document.getElementById('highScore').textContent = highScore;
        document.getElementById('highScoreText').style.display = 'block';
    }
    
    document.getElementById('gameOverTitle').textContent = isNewHighScore ? '新纪录！🏆' : '游戏结束';
}

// 重新开始
function restartGame() {
    audio.init();
    audio.startBGM();
    
    // 重置背景
    document.body.classList.remove('boss-normal', 'boss-dragon', 'boss-ice', 'boss-dark', 'boss-chaos');
    
    gameState.gold = 500;
    gameState.lives = 20;
    gameState.wave = 1;
    gameState.score = 0;
    gameState.isPaused = false;
    gameState.gameSpeed = 1;
    gameState.isWaveActive = false;
    gameState.selectedTower = null;
    gameState.selectedTowerInstance = null;
    gameState.enemies = [];
    gameState.towers = [];
    gameState.projectiles = [];
    gameState.particles = [];
    gameState.waveEnemies = [];
    gameState.comboCount = 0;
    gameState.killCount = 0;
    
    PATH_POINTS = generatePath();
    
    // 关闭出售菜单
    const sellMenu = document.getElementById('sellMenu');
    if (sellMenu) {
        sellMenu.style.display = 'none';
    }
    gameState.selectedTowerInstance = null;
    
    document.getElementById('gameOverScreen').style.display = 'none';
    document.getElementById('startWaveBtn').disabled = false;
    document.getElementById('startWaveBtn').textContent = '开始波次';
    
    updateUI();
}

// 开始游戏
function startGame() {
    audio.init();
    audio.startBGM();
    
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'block';
    initGame();
}

// 暂停/继续
function togglePause() {
    gameState.isPaused = !gameState.isPaused;
    event.target.textContent = gameState.isPaused ? '继续' : '暂停';
    if (gameState.isPaused) {
        audio.pauseBGM();
    } else {
        audio.resumeBGM();
    }
}

// 切换速度
function toggleSpeed() {
    const speeds = [1, 1.5, 2, 3];
    const currentIndex = speeds.indexOf(gameState.gameSpeed);
    gameState.gameSpeed = speeds[(currentIndex + 1) % speeds.length];
    event.target.textContent = gameState.gameSpeed + 'x';
}

// 显示分数弹出效果
function showScorePopup(x, y, text) {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    popup.textContent = text;
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    document.getElementById('gameContainer').appendChild(popup);
    
    setTimeout(() => {
        popup.remove();
    }, 1000);
}

// 根据波次更新BOSS背景
function updateBossBackground() {
    const body = document.body;
    const wave = gameState.wave;
    
    // 移除所有BOSS背景类
    body.classList.remove('boss-normal', 'boss-dragon', 'boss-ice', 'boss-dark', 'boss-chaos');
    
    // 根据波次添加对应的背景类
    if (wave % 15 === 0) {
        // 每15波：混沌之王
        body.classList.add('boss-chaos');
        showBossWarning('混沌之王即将降临！', '#e74c3c');
    } else if (wave % 10 === 0) {
        // 每10波：终极BOSS
        body.classList.add('boss-dark');
        showBossWarning('终极BOSS出现！', '#8e44ad');
    } else if (wave % 5 === 0) {
        // 每5波：冰霜/火焰主题
        if (wave % 15 === 5 || wave % 15 === 10) {
            body.classList.add('boss-ice');
            showBossWarning('冰霜BOSS来袭！', '#5dade2');
        } else {
            body.classList.add('boss-dragon');
            showBossWarning('火焰巨龙苏醒！', '#e74c3c');
        }
    } else if (wave % 3 === 0) {
        // 每3波：普通BOSS
        body.classList.add('boss-normal');
    }
}

// 显示BOSS警告
function showBossWarning(text, color) {
    const warning = document.createElement('div');
    warning.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0,0,0,0.9);
        color: ${color};
        padding: 30px 60px;
        border-radius: 20px;
        font-size: 32px;
        font-weight: bold;
        border: 3px solid ${color};
        z-index: 10000;
        animation: bossWarningPulse 2s ease-in-out;
        text-align: center;
        box-shadow: 0 0 50px ${color}80;
    `;
    warning.textContent = text;
    document.body.appendChild(warning);
    
    setTimeout(() => {
        warning.remove();
    }, 3000);
}

// 设置面板
function toggleSettings() {
    const panel = document.getElementById('settingsPanel');
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
}

// 更新背景音乐音量
function updateBGMVolume(value) {
    const volume = value / 100;
    audio.setVolume(volume);
}

// 帮助面板
function toggleHelp() {
    const panel = document.getElementById('helpPanel');
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
}

// 波次模式切换
function toggleWaveMode() {
    const mode = document.getElementById('waveMode').value;
    gameState.waveMode = mode;
}

// 自动波次检查
function checkAutoWave() {
    if (gameState.waveMode === 'auto' && !gameState.isWaveActive && gameState.lives > 0) {
        // 延迟2秒自动开始下一波
        setTimeout(() => {
            if (gameState.waveMode === 'auto' && !gameState.isWaveActive && gameState.lives > 0) {
                startWave();
            }
        }, 2000);
    }
}

// 键盘控制
document.addEventListener('keydown', (e) => {
    // 空格键：开始/暂停波次
    if (e.code === 'Space') {
        e.preventDefault();
        if (gameState.isWaveActive) {
            togglePause();
        } else {
            startWave();
        }
    }
    
    // P键：暂停/继续
    if (e.code === 'KeyP') {
        togglePause();
    }
    
    // 数字键1-9：快速选择防御塔
    const towerKeys = ['archer', 'mage', 'cannon', 'ice', 'sniper', 'poison', 'lightning', 'fire', 'laser'];
    const keyNum = parseInt(e.key);
    if (keyNum >= 1 && keyNum <= 9 && towerKeys[keyNum - 1]) {
        selectTower(towerKeys[keyNum - 1]);
    }
    
    // ESC键：取消选择
    if (e.code === 'Escape') {
        gameState.selectedTower = null;
        document.querySelectorAll('.tower-card').forEach(card => {
            card.classList.remove('selected');
        });
    }
});

// 右键取消选择
canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    gameState.selectedTower = null;
    document.querySelectorAll('.tower-card').forEach(card => {
        card.classList.remove('selected');
    });
});

// 点击空白处关闭设置、帮助和出售面板
document.addEventListener('click', (e) => {
    const settingsPanel = document.getElementById('settingsPanel');
    const helpPanel = document.getElementById('helpPanel');
    const sellMenu = document.getElementById('sellMenu');
    const canvasEl = document.getElementById('gameCanvas');
    
    // 点击其他地方关闭出售菜单
    if (sellMenu && sellMenu.style.display === 'block' && 
        !sellMenu.contains(e.target) && e.target !== canvasEl && !e.target.closest('.tower-card')) {
        closeSellMenu();
    }
    
    // 点击其他地方关闭设置面板
    if (!settingsPanel.contains(e.target) && e.target.id !== 'settingsBtn') {
        settingsPanel.style.display = 'none';
    }
    
    // 点击其他地方关闭帮助面板
    if (!helpPanel.contains(e.target) && e.target.id !== 'helpBtn') {
        helpPanel.style.display = 'none';
    }
});
