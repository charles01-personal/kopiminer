// ===== Miner Data =====
const MINERS = {
    dc02: { name: 'DC02', hashrate: 105, power: 38, priceMYR: 1300 },
    dc04: { name: 'DC04', hashrate: 210, power: 78, priceMYR: 1870 },
    dc06: { name: 'DC06', hashrate: 315, power: 90, priceMYR: 2090 },
    dc08: { name: 'DC08', hashrate: 420, power: 150, priceMYR: 2830 },
};

// Malaysian residential electricity rate (TNB 201-300 kWh tier)
const ELEC_RATE_MYR = 0.334;

// Dogecoin constants
const BLOCK_TIME_SEC = 60;
const BLOCK_REWARD = 10000;
const BLOCKS_PER_DAY = 1440;
const BLOCKS_PER_YEAR = 525600;

// 4D lottery constants
const LOTTERY_PRIZE = 2500; // RM first prize

// State
let dogePrice = null; // MYR per DOGE
let networkHashrate = null; // MH/s
let selectedModel = 'dc02';

// ===== API Fetch =====
async function fetchDogePrice() {
    try {
        const res = await fetch(
            'https://api.coingecko.com/api/v3/simple/price?ids=dogecoin&vs_currencies=myr'
        );
        const data = await res.json();
        return data.dogecoin.myr;
    } catch (e) {
        console.error('Failed to fetch DOGE price:', e);
        return null;
    }
}

async function fetchNetworkHashrate() {
    try {
        const res = await fetch(
            'https://api.blockchair.com/dogecoin/stats'
        );
        const data = await res.json();
        // Blockchair returns hashrate in hash/s, convert to MH/s
        const hashPerSec = data.data.hashrate_24h;
        return hashPerSec / 1e6;
    } catch (e) {
        console.error('Failed to fetch network hashrate:', e);
        return null;
    }
}

async function loadLiveData() {
    const [price, hashrate] = await Promise.all([
        fetchDogePrice(),
        fetchNetworkHashrate(),
    ]);

    dogePrice = price;
    networkHashrate = hashrate;

    updateHeroStats();
    updateComparison();
}

// ===== UI Updates =====
function updateHeroStats() {
    const priceEl = document.getElementById('doge-price');
    const rewardEl = document.getElementById('block-reward-value');
    const hashrateEl = document.getElementById('network-hashrate');

    if (dogePrice !== null) {
        priceEl.textContent = `RM ${dogePrice.toFixed(4)}`;
        const rewardMYR = dogePrice * BLOCK_REWARD;
        rewardEl.textContent = `RM ${rewardMYR.toLocaleString('en-MY', { maximumFractionDigits: 0 })}`;
    } else {
        priceEl.textContent = 'Unavailable';
        rewardEl.textContent = 'Unavailable';
    }

    if (networkHashrate !== null) {
        const thPerSec = networkHashrate / 1e6; // MH/s to TH/s
        if (thPerSec >= 1000) {
            hashrateEl.textContent = `${(thPerSec / 1000).toFixed(2)} PH/s`;
        } else {
            hashrateEl.textContent = `${thPerSec.toFixed(2)} TH/s`;
        }
    } else {
        hashrateEl.textContent = 'Unavailable';
    }
}

function updateComparison() {
    const miner = MINERS[selectedModel];

    // Update model name
    document.getElementById('comp-model-name').textContent = miner.name;

    // Cost per block (electricity for 1 minute of mining)
    const kwPerMin = (miner.power / 1000) / 60;
    const costPerBlock = kwPerMin * ELEC_RATE_MYR;
    document.getElementById('comp-cost-per-block').textContent =
        `RM ${costPerBlock.toFixed(4)}`;

    // Yearly electricity cost
    const kwPerYear = (miner.power / 1000) * 24 * 365;
    const yearlyCost = kwPerYear * ELEC_RATE_MYR;
    document.getElementById('comp-yearly-cost').textContent =
        `RM ${yearlyCost.toFixed(0)}`;

    if (networkHashrate !== null) {
        // Win probability per block
        const prob = miner.hashrate / networkHashrate;
        document.getElementById('comp-win-prob').textContent = formatProbability(prob);
    } else {
        document.getElementById('comp-win-prob').textContent = 'Loading...';
    }

    // Block reward in MYR
    if (dogePrice !== null) {
        const rewardMYR = dogePrice * BLOCK_REWARD;
        document.getElementById('comp-reward').textContent =
            `10,000 DOGE (~RM ${rewardMYR.toLocaleString('en-MY', { maximumFractionDigits: 0 })})`;
    } else {
        document.getElementById('comp-reward').textContent = '10,000 DOGE';
    }

    // Summary
    updateSummary(miner, costPerBlock);
}

function updateSummary(miner, costPerBlock) {
    const summaryEl = document.getElementById('lottery-summary');

    if (networkHashrate === null || dogePrice === null) {
        summaryEl.innerHTML = '<p>Loading live data...</p>';
        return;
    }

    const prob = miner.hashrate / networkHashrate;
    const rewardMYR = dogePrice * BLOCK_REWARD;

    // Per-draw odds
    const minerOddsStr = formatProbability(prob);

    // Monthly electricity cost
    const monthlyCost = (miner.power / 1000) * 24 * 30 * ELEC_RATE_MYR;

    // Draws per RM 1
    const minerDrawsPerRM1 = Math.floor(1 / costPerBlock);

    const rewardFmt = rewardMYR.toLocaleString('en-MY', { maximumFractionDigits: 0 });

    // Per RM 1: combined probability of winning across all draws that RM 1 buys
    const minerProbPerRM = 1 - Math.pow(1 - prob, minerDrawsPerRM1);
    const minerOddsPerRM = Math.round(1 / minerProbPerRM);

    summaryEl.innerHTML = `
        <p>
            You spend <strong>RM 1</strong> on a 4D ticket. Your odds? <strong>1 in 10,000</strong>. Prize: <strong>RM 2,500</strong>.
        </p>
        <p>
            You spend <strong>RM 1</strong> on the ${miner.name}'s electricity. Your odds? <strong>1 in ${minerOddsPerRM.toLocaleString()}</strong>. Prize: <strong>RM ${rewardFmt}</strong>.
        </p>
    `;

}

function formatProbability(prob) {
    if (prob <= 0) return 'N/A';
    const inverse = Math.round(1 / prob);
    return `1 in ${inverse.toLocaleString()}`;
}

// ===== Model Selector =====
document.querySelectorAll('.model-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.model-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedModel = btn.dataset.model;
        updateComparison();
    });
});

// ===== Waitlist Form =====
document.getElementById('waitlist-form').addEventListener('submit', function (e) {
    e.preventDefault();

    const formData = new FormData(this);
    const data = Object.fromEntries(formData);

    // For now, store in localStorage as a simple solution
    // Replace with actual form backend (Formspree, Google Sheets, etc.)
    const waitlist = JSON.parse(localStorage.getItem('kopiminer-waitlist') || '[]');
    waitlist.push({ ...data, timestamp: new Date().toISOString() });
    localStorage.setItem('kopiminer-waitlist', JSON.stringify(waitlist));

    // Show success
    this.style.display = 'none';
    document.getElementById('waitlist-success').style.display = 'block';

    console.log('Waitlist signup:', data);
});

// ===== Smooth scroll for anchor links =====
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

// ===== Init =====
loadLiveData();

// Refresh data every 5 minutes
setInterval(loadLiveData, 5 * 60 * 1000);
